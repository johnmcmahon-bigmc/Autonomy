import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
type Obj = Record<string, unknown>;
function isObject(v: unknown): v is Obj { return Boolean(v) && typeof v === 'object' && !Array.isArray(v); }
function json(body: unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});}
function fail(code:string,message:string,status=400,details?:unknown){return json({error:{code,message,details:details??null}},status);}
function jwtSubject(req:Request):string|null{try{const token=(req.headers.get('authorization')??'').replace(/^Bearer\s+/i,'');const part=token.split('.')[1];if(!part)return null;const normalised=part.replace(/-/g,'+').replace(/_/g,'/');const payload=JSON.parse(atob(normalised.padEnd(Math.ceil(normalised.length/4)*4,'=')));return typeof payload.sub==='string'?payload.sub:null;}catch{return null;}}
async function permitted(userId:string,key:string,organizationId:string){try{await admin.rpc('set_current_clerk_user_id',{user_id:userId});}catch(_){}const{data,error}=await admin.rpc('has_permission',{p_user_id:userId,p_permission_key:key,p_organization_id:organizationId,p_team_id:null});if(error)return fail('permission_check_failed',error.message,500);return data?null:fail('forbidden','You do not have permission for this action.',403);}
async function event(org:string,runId:string,type:string,payload:Obj,actionId?:string){const{error}=await admin.from('agent_events').insert({organization_id:org,agent_run_id:runId,action_id:actionId??null,event_type:type,payload,visibility:'service'});if(error)throw error;}
async function audit(action:string,id:string,metadata:Obj){try{await admin.rpc('log_audit_event',{p_action:action,p_resource_type:'agent_approval',p_resource_id:id,p_metadata:metadata});}catch(error){console.error('[agent-approval] audit failed',error);}}
async function hashToken(token:string){const data=new TextEncoder().encode(token);const digest=await crypto.subtle.digest('SHA-256',data);return Array.from(new Uint8Array(digest)).map((b)=>b.toString(16).padStart(2,'0')).join('');}

serve(async(req)=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:corsHeaders});
  if(req.method!=='POST')return fail('method_not_allowed','Use POST.',405);
  const body=await req.json().catch(()=>null);if(!isObject(body))return fail('invalid_json','Body must be an object.');
  const action=String(body.action??'');const organizationId=String(body.organization_id??'');const userId=jwtSubject(req)??(typeof body.user_id==='string'?body.user_id:null);
  if(!userId||!organizationId)return fail('unauthorized','Authenticated user and organization_id are required.',401);
  const decisionActions=new Set(['approve','reject']);
  const denied=await permitted(userId,decisionActions.has(action)?'gatekeeper:review:approve':action==='list'?'gatekeeper:dashboard:view':'agent:xflow:create',organizationId);if(denied)return denied;
  try{
    await admin.rpc('expire_pending_agent_approvals');
    if(action==='list'){
      let query=admin.from('agent_approvals').select('*').eq('organization_id',organizationId).order('requested_at',{ascending:false});
      if(typeof body.status==='string')query=query.eq('status',body.status);
      const{data,error}=await query;if(error)throw error;return json({approvals:data??[]});
    }
    if(action==='get'){
      const{data,error}=await admin.from('agent_approvals').select('*').eq('organization_id',organizationId).eq('id',body.id).maybeSingle();if(error)throw error;if(!data)return fail('not_found','Approval not found.',404);return json({approval:data});
    }
    if(action==='request'){
      const runId=String(body.agent_run_id??'');const actionId=String(body.action_id??'');if(!runId||!actionId||!isObject(body.proposed_action))return fail('request_invalid','Run, action and proposed action are required.',422);
      const{data:run,error:runError}=await admin.from('agent_runs').select('*').eq('organization_id',organizationId).eq('id',runId).maybeSingle();if(runError)throw runError;if(!run)return fail('run_not_found','Agent run not found.',404);
      const timeout=Math.min(604800,Math.max(300,Number(body.timeout_seconds??86400)));const resumeToken=crypto.randomUUID();const resumeTokenHash=await hashToken(resumeToken);
      const insert={organization_id:organizationId,agent_run_id:runId,action_id:actionId,capability_definition_id:body.capability_definition_id??null,requested_authority:'approval_required',proposed_action:body.proposed_action,evidence_snapshot:Array.isArray(body.evidence)?body.evidence:[],control_snapshot:Array.isArray(body.controls)?body.controls:[],review_criteria:String(body.review_criteria??'Confirm the action is appropriate, evidenced and within policy.'),review_surface:String(body.review_surface??'gatekeeper'),requested_by:userId,expires_at:new Date(Date.now()+timeout*1000).toISOString(),resume_token_hash:resumeTokenHash};
      const{data,error}=await admin.from('agent_approvals').insert(insert).select('*').single();if(error)throw error;
      await Promise.all([admin.from('agent_actions').update({approval_id:data.id,status:'blocked'}).eq('id',actionId),admin.from('agent_runs').update({status:'awaiting_approval'}).eq('id',runId)]);
      await event(organizationId,runId,'agent.approval.requested',{approvalId:data.id,reviewCriteria:data.review_criteria,expiresAt:data.expires_at},actionId);await audit('agent_approval.requested',data.id,{organization_id:organizationId,run_id:runId,action_id:actionId});
      return json({approval:data,resume_token:resumeToken},201);
    }
    if(action==='approve'||action==='reject'){
      const{data:approval,error:loadError}=await admin.from('agent_approvals').select('*').eq('organization_id',organizationId).eq('id',body.id).maybeSingle();if(loadError)throw loadError;if(!approval)return fail('not_found','Approval not found.',404);if(approval.status!=='pending')return fail('not_pending','Approval has already been decided.',409);
      if(approval.expires_at&&new Date(approval.expires_at)<=new Date())return fail('expired','Approval has expired.',409);
      const status=action==='approve'?'approved':'rejected';const{data,error}=await admin.from('agent_approvals').update({status,decided_by:userId,decided_at:new Date().toISOString(),decision_reason:String(body.reason??''),decision_metadata:isObject(body.metadata)?body.metadata:{}}).eq('id',approval.id).select('*').single();if(error)throw error;
      await admin.from('agent_actions').update({status:action==='approve'?'authorised':'denied',permission_decision:{type:'human',approvalId:data.id,decision:status,decidedBy:userId,reason:data.decision_reason}}).eq('id',approval.action_id);
      if(action==='reject')await admin.from('agent_runs').update({status:'escalated',completion_result:{status:'escalated',reason:data.decision_reason||'Proposed action was rejected.'},completed_at:new Date().toISOString()}).eq('id',approval.agent_run_id);
      await event(organizationId,approval.agent_run_id,`agent.approval.${status}`,{approvalId:data.id,reason:data.decision_reason},approval.action_id);await audit(`agent_approval.${status}`,data.id,{organization_id:organizationId,run_id:approval.agent_run_id});return json({approval:data});
    }
    if(action==='resume'){
      const token=String(body.resume_token??'');if(!token)return fail('resume_token_required','resume_token is required.',422);const tokenHash=await hashToken(token);
      const{data:approval,error}=await admin.from('agent_approvals').select('*').eq('organization_id',organizationId).eq('id',body.id).eq('status','approved').maybeSingle();if(error)throw error;if(!approval)return fail('approved_approval_required','An approved decision is required.',409);if(approval.resume_token_hash!==tokenHash)return fail('invalid_resume_token','Resume token is invalid.',403);if(approval.resumed_at)return fail('already_resumed','This approval has already resumed the run.',409);
      await Promise.all([admin.from('agent_approvals').update({resumed_at:new Date().toISOString()}).eq('id',approval.id),admin.from('agent_runs').update({status:'running'}).eq('id',approval.agent_run_id)]);
      await event(organizationId,approval.agent_run_id,'agent.run.resumed',{approvalId:approval.id},approval.action_id);await audit('agent_approval.resumed',approval.id,{organization_id:organizationId,run_id:approval.agent_run_id});return json({resumed:true,agent_run_id:approval.agent_run_id,action_id:approval.action_id});
    }
    return fail('unknown_action','Unknown action.');
  }catch(error){const message=error instanceof Error?error.message:String(error);return fail(/duplicate|unique/i.test(message)?'conflict':'operation_failed',message,/duplicate|unique/i.test(message)?409:500);}
});