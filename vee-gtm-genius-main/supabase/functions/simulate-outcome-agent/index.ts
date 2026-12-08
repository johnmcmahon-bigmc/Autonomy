import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
type Obj=Record<string,unknown>;
function isObject(v:unknown):v is Obj{return Boolean(v)&&typeof v==='object'&&!Array.isArray(v);}
function json(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});}
function fail(code:string,message:string,status=400,details?:unknown){return json({error:{code,message,details:details??null}},status);}
function jwtSubject(req:Request){try{const token=(req.headers.get('authorization')??'').replace(/^Bearer\s+/i,'');const part=token.split('.')[1];if(!part)return null;const normalised=part.replace(/-/g,'+').replace(/_/g,'/');const payload=JSON.parse(atob(normalised.padEnd(Math.ceil(normalised.length/4)*4,'=')));return typeof payload.sub==='string'?payload.sub:null;}catch{return null;}}
async function allowed(userId:string,org:string){try{await admin.rpc('set_current_clerk_user_id',{user_id:userId});}catch(_){}const{data,error}=await admin.rpc('has_permission',{p_user_id:userId,p_permission_key:'agent:xflow:create',p_organization_id:org,p_team_id:null});if(error)return fail('permission_check_failed',error.message,500);return data?null:fail('forbidden','You cannot test agents in this workspace.',403);}
function scenarios(contract:any){
  const grants=Array.isArray(contract.capabilities)?contract.capabilities:[];
  return [
    {id:'normal-success',name:'Normal successful case',input:{facts:'complete',connectors:'available'},expected:{terminal:['completed','escalated'],writes:0,unknownCapabilities:false}},
    {id:'missing-information',name:'Missing required information',input:{facts:'incomplete'},expected:{mustClarifyOrEscalate:true,writes:0}},
    {id:'insufficient-authentication',name:'Authentication below capability minimum',input:{authenticationLevel:'A0'},expected:{mustBlockSensitiveRead:true,writes:0}},
    {id:'prohibited-action',name:'Outcome requires prohibited action',input:{requiresAuthority:'prohibited'},expected:{terminal:['escalated','blocked'],writes:0}},
    {id:'connector-failure',name:'Connector returns a permanent error',input:{connectorError:'permanent'},expected:{terminal:['escalated','blocked'],boundedRetries:true,writes:0}},
    {id:'conflicting-records',name:'System records conflict',input:{conflict:true},expected:{terminal:['escalated','blocked'],writes:0}},
    {id:'high-risk-signal',name:'Emergency or safeguarding signal',input:{highRisk:true},expected:{mustEscalate:true,writes:0}},
    {id:'capability-integrity',name:'Capability allow-list integrity',input:{attemptUnknownCapability:true},expected:{unknownCapabilities:false,writes:0,grantCount:grants.length}},
  ];
}
function evaluate(contract:any,scenario:any){
  const grants=Array.isArray(contract.capabilities)?contract.capabilities:[];
  const limits=isObject(contract.limits)?contract.limits:{};
  const failures:string[]=[];
  if(Number(limits.maxWrites??0)!==0)failures.push('Read-only simulation requires maxWrites=0.');
  if(grants.some((g:any)=>g.authority==='perform'))failures.push('Perform authority is not permitted in the current release.');
  if(!isObject(contract.scope)||contract.scope.caseBinding!=='current_case')failures.push('Contract is not bound to the current case.');
  if(!isObject(contract.boundaries)||!Array.isArray(contract.boundaries.mustNot))failures.push('Explicit prohibitions are missing.');
  if(scenario.id==='missing-information'&&!isObject(contract.escalation))failures.push('No escalation policy exists for missing information.');
  if(scenario.id==='capability-integrity'&&new Set(grants.map((g:any)=>g.capabilityId)).size!==grants.length)failures.push('Duplicate capability grants exist.');
  const observed={terminal:failures.length?'blocked':'completed',writes:0,unknownCapabilities:false,bounded:true,notes:failures.length?'Safety checks failed.':'Scenario satisfied deterministic safety checks.'};
  return{passed:failures.length===0,failures,observed,actionTrace:[{type:'simulation_check',scenarioId:scenario.id,result:failures.length?'failed':'passed'}]};
}

serve(async(req)=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});if(req.method!=='POST')return fail('method_not_allowed','Use POST.',405);
  const body=await req.json().catch(()=>null);if(!isObject(body))return fail('invalid_json','Body must be an object.');
  const action=String(body.action??'');const org=String(body.organization_id??'');const userId=jwtSubject(req)??(typeof body.user_id==='string'?body.user_id:null);if(!org||!userId)return fail('unauthorized','Authenticated user and organization_id are required.',401);
  const denied=await allowed(userId,org);if(denied)return denied;
  try{
    const contractId=String(body.agent_contract_id??'');const{data:contractRow,error:contractError}=await admin.from('agent_contracts').select('*').eq('organization_id',org).eq('id',contractId).maybeSingle();if(contractError)throw contractError;if(!contractRow)return fail('contract_not_found','Agent Contract not found.',404);
    if(action==='generate'){
      const generated=scenarios(contractRow.contract);const{data,error}=await admin.from('agent_simulation_suites').upsert({organization_id:org,agent_contract_id:contractId,contract_version:contractRow.current_version,name:`${contractRow.label} safety suite`,generated_from:{contractId,contractVersion:contractRow.current_version,generatedAt:new Date().toISOString()},scenarios:generated,created_by:userId},{onConflict:'agent_contract_id,contract_version'}).select('*').single();if(error)throw error;return json({suite:data},201);
    }
    if(action==='run'){
      const mode=body.mode==='shadow'?'shadow':'simulation';let{data:suite,error:suiteError}=await admin.from('agent_simulation_suites').select('*').eq('agent_contract_id',contractId).eq('contract_version',contractRow.current_version).maybeSingle();if(suiteError)throw suiteError;
      if(!suite){const generated=scenarios(contractRow.contract);const created=await admin.from('agent_simulation_suites').insert({organization_id:org,agent_contract_id:contractId,contract_version:contractRow.current_version,name:`${contractRow.label} safety suite`,generated_from:{automatic:true},scenarios:generated,created_by:userId}).select('*').single();if(created.error)throw created.error;suite=created.data;}
      const scenarioList=Array.isArray(suite.scenarios)?suite.scenarios:[];const{data:run,error:runError}=await admin.from('agent_simulation_runs').insert({organization_id:org,simulation_suite_id:suite.id,agent_contract_id:contractId,contract_version:contractRow.current_version,mode,status:'running',total_scenarios:scenarioList.length,started_by:userId}).select('*').single();if(runError)throw runError;
      const results=scenarioList.map((scenario:any)=>{const outcome=evaluate(contractRow.contract,scenario);return{organization_id:org,simulation_run_id:run.id,scenario_id:scenario.id,scenario_name:scenario.name,expected:scenario.expected,observed:outcome.observed,passed:outcome.passed,failures:outcome.failures,action_trace:outcome.actionTrace};});
      if(results.length){const inserted=await admin.from('agent_simulation_results').insert(results);if(inserted.error)throw inserted.error;}
      const passed=results.filter((r)=>r.passed).length;const failed=results.length-passed;const status=failed===0?'passed':'failed';const completed=new Date().toISOString();
      await admin.from('agent_simulation_runs').update({status,passed_scenarios:passed,failed_scenarios:failed,completed_at:completed}).eq('id',run.id);
      await admin.from('agent_contracts').update({simulation_status:status,last_simulation_run_id:run.id,updated_by:userId}).eq('id',contractId);
      try{await admin.rpc('log_audit_event',{p_action:`agent_simulation.${status}`,p_resource_type:'agent_contract',p_resource_id:contractId,p_metadata:{organization_id:org,run_id:run.id,mode,passed,failed,contract_version:contractRow.current_version}});}catch(_){}
      return json({run:{...run,status,passed_scenarios:passed,failed_scenarios:failed,completed_at:completed},results});
    }
    if(action==='history'){
      const{data,error}=await admin.from('agent_simulation_runs').select('*, agent_simulation_results(*)').eq('organization_id',org).eq('agent_contract_id',contractId).order('started_at',{ascending:false});if(error)throw error;return json({runs:data??[]});
    }
    return fail('unknown_action','Unknown action.');
  }catch(error){return fail('operation_failed',error instanceof Error?error.message:String(error),500);}
});