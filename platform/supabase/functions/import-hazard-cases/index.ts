import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { z } from 'https://esm.sh/zod@3.22.4';

const corsHeaders={
  'Access-Control-Allow-Origin':'*',
  'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-autonomy-internal-key',
  'Content-Type':'application/json',
};
const url=Deno.env.get('SUPABASE_URL')!;
const serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const internalKey=Deno.env.get('AUTONOMY_INTERNAL_KEY') ?? '';
const db=createClient(url,serviceKey);

const RecordSchema=z.object({
  source_case_id:z.string().min(1),
  reference:z.string().nullable().optional(),
  title:z.string().default('Housing hazard'),
  summary:z.string().default(''),
  status:z.string().default('reported'),
  priority:z.string().default('normal'),
  resident_id:z.string().nullable().optional(),
  property_id:z.string().nullable().optional(),
  reported_at:z.string().datetime().nullable().optional(),
  properties:z.record(z.unknown()).default({}),
  warnings:z.array(z.string()).default([]),
});
const RequestSchema=z.object({
  organization_id:z.string().uuid(),
  service_area_id:z.string().uuid(),
  source_system:z.string().min(1),
  mode:z.enum(['dry_run','commit','delta']).default('dry_run'),
  started_by:z.string().default('migration-operator'),
  records:z.array(RecordSchema).min(1).max(500),
});

function response(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:corsHeaders});}
function authorised(req:Request){
  const bearer=req.headers.get('authorization')?.replace(/^Bearer\s+/i,'') ?? '';
  const internal=req.headers.get('x-autonomy-internal-key') ?? '';
  return bearer===serviceKey || (internalKey.length>0 && internal===internalKey);
}
function mapStatus(source:string){
  const key=source.trim().toLowerCase().replace(/[^a-z0-9]+/g,'_');
  const aliases:Record<string,string>={
    new:'reported',open:'reported',categorised:'categorisation_required',investigation_booked:'investigation_scheduled',
    investigation_complete:'investigated',summary_published:'summary_issued',works_complete:'works_completed',
    case_completed:'closed',completed:'closed',out_of_scope:'out_of_scope',cancelled:'cancelled',
  };
  return aliases[key] ?? key;
}
async function hash(value:unknown){
  const bytes=new TextEncoder().encode(JSON.stringify(value));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest)).map((b)=>b.toString(16).padStart(2,'0')).join('');
}

serve(async(req)=>{
  if(req.method==='OPTIONS') return new Response(null,{headers:corsHeaders});
  if(req.method!=='POST') return response({error:'POST required'},405);
  if(!authorised(req)) return response({error:'Internal migration authentication failed'},401);
  try{
    const input=RequestSchema.parse(await req.json());
    const {data:caseType,error:typeError}=await db.from('case_types').select('id').eq('organization_id',input.organization_id).eq('service_area_id',input.service_area_id).eq('case_type_key','housing-hazard').maybeSingle();
    if(typeError) throw typeError;
    if(!caseType) return response({error:'Housing Hazard case type is not seeded for this service area'},409);

    const {data:run,error:runError}=await db.from('case_migration_runs').insert({
      organization_id:input.organization_id,service_area_id:input.service_area_id,case_type_id:caseType.id,
      source_system:input.source_system,mode:input.mode,status:'running',source_count:input.records.length,started_by:input.started_by,
    }).select('*').single();
    if(runError) throw runError;

    const totals={mapped:0,created:0,updated:0,skipped:0,errors:0};
    const results:unknown[]=[];
    for(const source of input.records){
      const mapped={
        reference:source.reference ?? undefined,title:source.title,summary:source.summary,status:mapStatus(source.status),
        priority:source.priority,primary_party_id:source.resident_id ?? null,primary_location_id:source.property_id ?? null,
        properties:{...source.properties,legacy_source_system:input.source_system,legacy_source_case_id:source.source_case_id,legacy_reported_at:source.reported_at ?? null},
      };
      const sourceHash=await hash(source);
      try{
        if(input.mode==='dry_run'){
          await db.from('case_migration_rows').insert({migration_run_id:run.id,source_record_id:source.source_case_id,status:'mapped',source_hash:sourceHash,mapping:mapped,warnings:source.warnings});
          totals.mapped+=1;results.push({source_case_id:source.source_case_id,status:'mapped',mapping:mapped});continue;
        }
        const {data:created,error:createError}=await db.rpc('create_service_case',{
          p_organization_id:input.organization_id,p_service_area_id:input.service_area_id,p_case_type_id:caseType.id,
          p_title:mapped.title,p_summary:mapped.summary,p_properties:mapped.properties,p_source_channel:'migration',
          p_actor_type:'migration',p_actor_id:input.started_by,p_idempotency_key:`hazard-import:${input.source_system}:${source.source_case_id}`,
          p_initial_status:mapped.status,p_priority:mapped.priority,p_primary_party_id:mapped.primary_party_id,
          p_primary_location_id:mapped.primary_location_id,p_execution_id:null,p_node_id:null,p_reference:mapped.reference ?? null,
        });
        if(createError) throw createError;
        await db.from('case_migration_rows').insert({migration_run_id:run.id,source_record_id:source.source_case_id,target_case_id:created.id,target_reference:created.reference,status:'created',source_hash:sourceHash,mapping:mapped,warnings:source.warnings});
        totals.created+=1;results.push({source_case_id:source.source_case_id,status:'created',case_id:created.id,reference:created.reference});
      }catch(error){
        const message=error instanceof Error ? error.message : String(error);
        await db.from('case_migration_rows').insert({migration_run_id:run.id,source_record_id:source.source_case_id,status:'error',source_hash:sourceHash,mapping:mapped,warnings:source.warnings,errors:[message]});
        totals.errors+=1;results.push({source_case_id:source.source_case_id,status:'error',error:message});
      }
    }
    const finalStatus=totals.errors===0 ? 'completed' : totals.errors<input.records.length ? 'completed_with_errors' : 'failed';
    await db.from('case_migration_runs').update({status:finalStatus,mapped_count:totals.mapped,created_count:totals.created,updated_count:totals.updated,skipped_count:totals.skipped,error_count:totals.errors,reconciliation:totals,completed_at:new Date().toISOString()}).eq('id',run.id);
    return response({migration_run_id:run.id,mode:input.mode,status:finalStatus,totals,results});
  }catch(error){
    console.error('[import-hazard-cases]',error);
    if(error instanceof z.ZodError) return response({error:'Invalid migration request',details:error.issues},400);
    return response({error:error instanceof Error ? error.message : String(error)},500);
  }
});
