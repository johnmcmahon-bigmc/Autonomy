import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
type Obj=Record<string,unknown>;
function isObject(v:unknown):v is Obj{return Boolean(v)&&typeof v==='object'&&!Array.isArray(v);}
function json(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});}
function fail(code:string,message:string,status=400,details?:unknown){return json({error:{code,message,details:details??null}},status);}
function jwtSubject(req:Request){try{const token=(req.headers.get('authorization')??'').replace(/^Bearer\s+/i,'');const part=token.split('.')[1];if(!part)return null;const normalised=part.replace(/-/g,'+').replace(/_/g,'/');const payload=JSON.parse(atob(normalised.padEnd(Math.ceil(normalised.length/4)*4,'=')));return typeof payload.sub==='string'?payload.sub:null;}catch{return null;}}
async function sha256(value:unknown){const bytes=new TextEncoder().encode(JSON.stringify(value));const digest=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(digest)).map((b)=>b.toString(16).padStart(2,'0')).join('');}
async function event(org:string,runId:string,type:string,payload:Obj,actionId:string){const{error}=await admin.from('agent_events').insert({organization_id:org,agent_run_id:runId,action_id:actionId,event_type:type,payload,visibility:'audit'});if(error)throw error;}
async function invokeBinding(binding:any,envelope:Obj){const{data,error}=await admin.functions.invoke(binding.target,{body:{operation:binding.operation,...binding.request_template,...envelope}});if(error)throw new Error(error.message);if(data?.error)throw new Error(data.error.message??String(data.error));return data;}

serve(async(req)=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});if(req.method!=='POST')return fail('method_not_allowed','Use POST.',405);
  const body=await req.json().catch(()=>null);if(!isObject(body))return fail('invalid_json','Body must be an object.');
  const org=String(body.organization_id??'');const userId=jwtSubject(req)??(typeof body.user_id==='string'?body.user_id:null);const actionId=String(body.action_id??'');const idempotencyKey=String(body.idempotency_key??'');
  if(!org||!userId||!actionId||!idempotencyKey||!isObject(body.payload))return fail('required_fields','Organisation, authenticated user, action, idempotency key and payload are required.',422);
  try{await admin.rpc('set_current_clerk_user_id',{user_id:userId});}catch(_){}
  const{data:allowed,error:permissionError}=await admin.rpc('has_permission',{p_user_id:userId,p_permission_key:'agent:xflow:create',p_organization_id:org,p_team_id:null});if(permissionError)return fail('permission_check_failed',permissionError.message,500);if(!allowed)return fail('forbidden','You cannot execute agents in this workspace.',403);
  try{
    const{data:action,error:actionError}=await admin.from('agent_actions').select('*').eq('organization_id',org).eq('id',actionId).maybeSingle();if(actionError)throw actionError;if(!action)return fail('action_not_found','Agent action not found.',404);
    const{data:run,error:runError}=await admin.from('agent_runs').select('*').eq('organization_id',org).eq('id',action.agent_run_id).maybeSingle();if(runError)throw runError;if(!run)return fail('run_not_found','Agent run not found.',404);
    const{data:contractRow,error:contractError}=await admin.from('agent_contracts').select('*').eq('organization_id',org).eq('id',run.agent_contract_id).eq('status','published').maybeSingle();if(contractError)throw contractError;if(!contractRow)return fail('published_contract_required','Published contract not found.',422);
    const grants=Array.isArray(contractRow.contract.capabilities)?contractRow.contract.capabilities:[];const grant=grants.find((item:any)=>item.capabilityId===action.capability_definition_id);
    if(!grant)return fail('capability_not_granted','Capability is not granted by the published contract.',403);
    const approved=action.status==='authorised'&&action.approval_id;
    if(grant.authority!=='perform'&&!approved)return fail('authority_required','Perform authority or an approved Gatekeeper decision is required.',403);
    const{data:capability,error:capError}=await admin.from('capability_definitions').select('*').eq('organization_id',org).eq('id',action.capability_definition_id).eq('enabled',true).maybeSingle();if(capError)throw capError;if(!capability)return fail('capability_not_found','Capability not found.',404);
    if(capability.current_version!==action.capability_version||capability.certification!=='autonomous_ready')return fail('capability_not_executable','Capability version is stale or not autonomous-ready.',422);
    if(!['write','communicate'].includes(capability.effect)||!capability.idempotent)return fail('capability_not_safe','Only idempotent certified write or communication capabilities can execute.',422);
    const{data:binding,error:bindingError}=await admin.from('agent_capability_bindings').select('*').eq('organization_id',org).eq('capability_definition_id',capability.id).eq('capability_version',capability.current_version).eq('enabled',true).maybeSingle();if(bindingError)throw bindingError;if(!binding)return fail('binding_missing','No enabled internal execution binding exists.',422);
    if(capability.dry_run_required&&(!binding.supports_dry_run||!capability.dry_run_supported))return fail('dry_run_unavailable','Mandatory dry run is unavailable.',422);

    const requestHash=await sha256({capabilityId:capability.id,version:capability.current_version,payload:body.payload,scope:run.scope_snapshot});
    const{data:existing}=await admin.from('agent_capability_executions').select('*').eq('organization_id',org).eq('capability_definition_id',capability.id).eq('idempotency_key',idempotencyKey).maybeSingle();
    if(existing){if(existing.request_hash!==requestHash)return fail('idempotency_conflict','The idempotency key was already used for a different request.',409);return json({execution:existing,duplicate:true});}
    const{data:execution,error:createError}=await admin.from('agent_capability_executions').insert({organization_id:org,agent_run_id:run.id,action_id:action.id,capability_definition_id:capability.id,capability_version:capability.current_version,binding_id:binding.id,idempotency_key:idempotencyKey,status:'pending',requested_payload:body.payload,request_hash:requestHash,requested_by:userId,started_at:new Date().toISOString()}).select('*').single();if(createError)throw createError;

    const envelope={agent_invocation:true,organization_id:org,agent_run_id:run.id,action_id:action.id,capability_id:capability.id,capability_version:capability.current_version,scope:run.scope_snapshot,payload:body.payload,idempotency_key:idempotencyKey};
    let dryRunResult:unknown=null;
    if(capability.dry_run_required){
      try{dryRunResult=await invokeBinding(binding,{...envelope,dry_run:true});}
      catch(error){const err={code:'dry_run_failed',message:error instanceof Error?error.message:String(error)};await admin.from('agent_capability_executions').update({status:'dry_run_failed',dry_run_result:dryRunResult,error:err,completed_at:new Date().toISOString()}).eq('id',execution.id);await event(org,run.id,'agent.capability.dry_run_failed',{capabilityId:capability.id,error:err},action.id);return fail('dry_run_failed',err.message,422);}
    }
    await admin.from('agent_capability_executions').update({status:'executing',dry_run_result:dryRunResult}).eq('id',execution.id);
    try{
      const result=await invokeBinding(binding,{...envelope,dry_run:false});const externalReference=String(result?.external_reference??result?.id??result?.reference??'')||null;
      let notificationResult:unknown=null;
      if(typeof body.notify_capability_id==='string'){
        const notifyGrant=grants.find((item:any)=>item.capabilityId===body.notify_capability_id);if(!notifyGrant||!['perform','propose'].includes(notifyGrant.authority))throw new Error('Notify capability is not granted.');
        const{data:notifyCap}=await admin.from('capability_definitions').select('*').eq('organization_id',org).eq('id',body.notify_capability_id).eq('enabled',true).maybeSingle();if(!notifyCap||notifyCap.effect!=='communicate'||notifyCap.certification!=='autonomous_ready'||!notifyCap.idempotent)throw new Error('Notify capability is not safely executable.');
        const{data:notifyBinding}=await admin.from('agent_capability_bindings').select('*').eq('capability_definition_id',notifyCap.id).eq('capability_version',notifyCap.current_version).eq('enabled',true).maybeSingle();if(!notifyBinding)throw new Error('Notify binding is missing.');
        notificationResult=await invokeBinding(notifyBinding,{...envelope,capability_id:notifyCap.id,capability_version:notifyCap.current_version,payload:{...(isObject(body.notification_payload)?body.notification_payload:{}),actionResult:result},idempotency_key:`${idempotencyKey}:notify`,dry_run:false});
      }
      const completedAt=new Date().toISOString();const{data:completed,error:completeError}=await admin.from('agent_capability_executions').update({status:'completed',external_result:result,external_reference:externalReference,notification_result:notificationResult,completed_at:completedAt}).eq('id',execution.id).select('*').single();if(completeError)throw completeError;
      await Promise.all([admin.from('agent_actions').update({status:'completed',observation:{status:'completed',externalReference,result,notificationResult},completed_at:completedAt}).eq('id',action.id),admin.from('agent_runs').update({write_count:Number(run.write_count??0)+1}).eq('id',run.id)]);
      await event(org,run.id,'agent.capability.executed',{capabilityId:capability.id,externalReference,notified:Boolean(notificationResult)},action.id);return json({execution:completed,duplicate:false});
    }catch(error){const err={code:'execution_failed',message:error instanceof Error?error.message:String(error)};await Promise.all([admin.from('agent_capability_executions').update({status:'failed',error:err,completed_at:new Date().toISOString()}).eq('id',execution.id),admin.from('agent_actions').update({status:'failed',error:err,completed_at:new Date().toISOString()}).eq('id',action.id)]);await event(org,run.id,'agent.capability.failed',{capabilityId:capability.id,error:err},action.id);return fail('execution_failed',err.message,502);}
  }catch(error){return fail('operation_failed',error instanceof Error?error.message:String(error),500);}
});