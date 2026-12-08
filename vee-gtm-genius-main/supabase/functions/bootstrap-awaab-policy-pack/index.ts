import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";
import pdfParse from "npm:pdf-parse@1.1.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SOURCES = [
  {
    key: "mhclg-awaabs-law-phase-2-guidance-2026",
    title: "Awaab's Law Phase 2: guidance for social landlords",
    sourceUrl: "https://assets.publishing.service.gov.uk/media/6a5649369e6315445441365f/Awaab_s_Law_Phase_2_Guidance_for_social_landlords.pdf",
    publisher: "Ministry of Housing, Communities and Local Government",
    documentType: "statutory_guidance",
    authorityLevel: 85,
    bindingStatus: "advisory",
    purpose: "authority",
    precedence: 10,
    effectiveFrom: "2026-11-30",
    versionLabel: "July 2026",
    ontologyMappings: ["HazardCase", "StatutoryClock", "Resident", "Vulnerability", "Remediation"],
  },
  {
    key: "mhclg-awaabs-law-phase-2-triage-guidance-2026",
    title: "Awaab's Law Phase 2: guidance to support triaging of hazards",
    sourceUrl: "https://assets.publishing.service.gov.uk/media/6a54cfa1a4890e65cce64dc2/Awaab_s_Law_Phase_2_Guidance_to_support_triaging_of_hazards.pdf",
    publisher: "Ministry of Housing, Communities and Local Government",
    documentType: "statutory_guidance",
    authorityLevel: 85,
    bindingStatus: "advisory",
    purpose: "interpretation",
    precedence: 20,
    effectiveFrom: "2026-11-30",
    versionLabel: "July 2026",
    ontologyMappings: ["Hazard", "HazardCase", "Vulnerability", "TriageDecision", "EvidenceRequirement"],
  },
  {
    key: "mhclg-awaabs-law-phase-1-test-learn-2026",
    title: "Awaab's Law Phase 1 Test and Learn research: executive summary",
    sourceUrl: "https://www.gov.uk/government/publications/awaabs-law-phase-1-test-and-learn-research-report/awaabs-law-test-and-learn-research-report-executive-summary-accessible-version",
    publisher: "Ministry of Housing, Communities and Local Government",
    documentType: "research",
    authorityLevel: 55,
    bindingStatus: "informative",
    purpose: "evidence",
    precedence: 50,
    effectiveFrom: "2026-01-01",
    versionLabel: "2026",
    ontologyMappings: ["HazardCase", "TriageDecision", "CaseOwnership", "ResidentCommunication"],
  },
] as const;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function htmlToText(html: string): string {
  const withoutNoise = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ");
  return withoutNoise
    .replace(/<\/(h[1-6]|p|li|section|article|div)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function fetchSourceText(url: string): Promise<{ content: string; contentType: string }> {
  const response = await fetch(url, {
    headers: { "User-Agent": "Made-Tech-Autonomy-Policy-Ingest/1.0" },
    redirect: "follow",
  });
  if (!response.ok) throw new Error(`Could not fetch ${url}: ${response.status}`);

  const contentType = response.headers.get("content-type") ?? "application/octet-stream";
  if (contentType.includes("pdf") || url.toLowerCase().endsWith(".pdf")) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    const parsed = await pdfParse(bytes);
    const content = String(parsed.text ?? "").replace(/\n{3,}/g, "\n\n").trim();
    if (content.length < 500) throw new Error(`PDF text extraction produced too little content for ${url}`);
    return { content, contentType: "application/pdf" };
  }

  const html = await response.text();
  const content = htmlToText(html);
  if (content.length < 500) throw new Error(`HTML extraction produced too little content for ${url}`);
  return { content, contentType };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  try {
    const body = await req.json() as {
      organization_id?: string;
      service_area_id?: string;
      created_by?: string;
      force_reindex?: boolean;
    };
    if (!body.organization_id) return json({ error: "organization_id is required" }, 400);
    if (!body.service_area_id) return json({ error: "service_area_id is required" }, 400);

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, serviceKey);

    const { data: pack, error: packError } = await (supabase as any)
      .from("policy_packs")
      .upsert({
        organization_id: body.organization_id,
        service_area_id: body.service_area_id,
        pack_key: "awaabs-law-phase-2-england",
        name: "Awaab's Law Phase 2 — England",
        description: "Authoritative Phase 2 guidance, triage guidance and Phase 1 Test and Learn evidence.",
        status: "review",
        version: 1,
        jurisdiction: "England",
        effective_from: "2026-11-30",
        owner_role: "Housing assurance lead",
        created_by: body.created_by ?? null,
      }, { onConflict: "organization_id,pack_key,version" })
      .select("id")
      .single();
    if (packError) throw new Error(packError.message);

    const results: unknown[] = [];
    for (const source of SOURCES) {
      const { data: existing } = await (supabase as any)
        .from("knowledge_documents")
        .select("id,indexing_status,chunk_count")
        .eq("organization_id", body.organization_id)
        .eq("document_key", source.key)
        .maybeSingle();

      if (existing?.indexing_status === "indexed" && !body.force_reindex) {
        await (supabase as any).from("policy_pack_documents").upsert({
          policy_pack_id: pack.id,
          knowledge_document_id: existing.id,
          precedence: source.precedence,
          purpose: source.purpose,
        }, { onConflict: "policy_pack_id,knowledge_document_id" });
        results.push({ key: source.key, status: "already_indexed", chunks: existing.chunk_count });
        continue;
      }

      const { data: document, error: documentError } = await (supabase as any)
        .from("knowledge_documents")
        .upsert({
          organization_id: body.organization_id,
          service_area_id: body.service_area_id,
          document_key: source.key,
          title: source.title,
          document_type: source.documentType,
          authority_level: source.authorityLevel,
          binding_status: source.bindingStatus,
          jurisdiction: "England",
          source_url: source.sourceUrl,
          source_publisher: source.publisher,
          effective_from: source.effectiveFrom,
          version_label: source.versionLabel,
          indexing_status: "fetching",
          owner_role: "Housing assurance lead",
          review_cycle: "On government update",
          citation_behaviour: "always",
          ontology_mappings: source.ontologyMappings,
          created_by: body.created_by ?? null,
        }, { onConflict: "organization_id,document_key" })
        .select("id")
        .single();
      if (documentError) throw new Error(documentError.message);

      await (supabase as any).from("policy_pack_documents").upsert({
        policy_pack_id: pack.id,
        knowledge_document_id: document.id,
        precedence: source.precedence,
        purpose: source.purpose,
      }, { onConflict: "policy_pack_id,knowledge_document_id" });

      try {
        const fetched = await fetchSourceText(source.sourceUrl);
        await (supabase as any).from("knowledge_documents").update({
          content_type: fetched.contentType,
          metadata: { fetched_from: source.sourceUrl, fetched_at: new Date().toISOString() },
        }).eq("id", document.id);

        const ingest = await fetch(`${supabaseUrl}/functions/v1/ingest-knowledge`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            organization_id: body.organization_id,
            service_area_id: body.service_area_id,
            knowledge_document_id: document.id,
            document_id: document.id,
            title: source.title,
            source: source.publisher,
            uri: source.sourceUrl,
            content: fetched.content,
            created_by: body.created_by,
          }),
        });
        const ingestResult = await ingest.json();
        if (!ingest.ok) throw new Error(ingestResult.error ?? `Ingest failed: ${ingest.status}`);
        results.push({ key: source.key, status: "indexed", ...ingestResult });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await (supabase as any).from("knowledge_documents").update({
          indexing_status: "failed",
          error_message: message.slice(0, 1000),
        }).eq("id", document.id);
        results.push({ key: source.key, status: "failed", error: message });
      }
    }

    return json({ policy_pack_id: pack.id, sources: results });
  } catch (error) {
    console.error("bootstrap-awaab-policy-pack error", error);
    return json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
});