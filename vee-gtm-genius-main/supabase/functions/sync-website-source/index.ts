import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";

// Website synchronisation crawler (Add Source PRD Phase 3 / FR3, FR9, FR10).
// Given a website_sources config, crawls within its scope, inventories each URL
// in website_source_pages with a content hash, and — for new or substantively
// changed pages — creates/refreshes a governed knowledge_document and indexes
// it. Unchanged pages are skipped; pages that disappear are marked removed (not
// deleted). Never crawls outside the configured scope; hard caps depth + pages.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

const HARD_MAX_PAGES = 200;
const HARD_MAX_DEPTH = 4;

function decodeEntities(s: string): string {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}
function extractReadable(html: string): { title: string; text: string; links: string[] } {
  const titleTag = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeEntities((titleTag?.[1] ?? "").trim());
  const links = Array.from(html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["']/gi)).map((m) => m[1]);
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ?? html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  let body = main ? main[1] : html;
  body = body
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<(nav|header|footer|aside|form|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|br)>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ");
  const text = decodeEntities(body).replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return { title, text, links };
}

function globToRe(p: string): RegExp {
  return new RegExp("^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$", "i");
}
async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function nextSyncAt(schedule: string): string | null {
  const now = Date.now();
  const d = schedule === "daily" ? 1 : schedule === "weekly" ? 7 : schedule === "monthly" ? 30 : 0;
  return d ? new Date(now + d * 86400000).toISOString() : null;
}

interface WebsiteSource {
  id: string; organization_id: string; service_area_id: string | null;
  start_url: string; scope_type: string; allowed_domains: string[];
  include_patterns: string[]; exclude_patterns: string[]; crawl_depth: number;
  max_pages: number; schedule: string; on_change: string;
  default_governance: Record<string, unknown>; created_by: string | null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, serviceKey);
  let sourceId: string | undefined;

  try {
    const body = (await req.json()) as { website_source_id?: string };
    sourceId = body.website_source_id;
    if (!sourceId) return json({ error: "website_source_id is required" }, 400);

    const { data: srcRow, error: srcErr } = await supabase
      .from("website_sources").select("*").eq("id", sourceId).maybeSingle();
    if (srcErr || !srcRow) return json({ error: "Website source not found" }, 404);
    const src = srcRow as WebsiteSource;

    await supabase.from("website_sources").update({ sync_status: "syncing", last_error: null }).eq("id", sourceId);

    const start = new URL(src.start_url);
    const maxPages = Math.min(src.max_pages ?? 25, HARD_MAX_PAGES);
    const maxDepth = Math.min(src.crawl_depth ?? 1, HARD_MAX_DEPTH);
    const includeRes = (src.include_patterns ?? []).map(globToRe);
    const excludeRes = (src.exclude_patterns ?? []).map(globToRe);
    const allowedHosts = new Set([start.host, ...(src.allowed_domains ?? [])]);

    const inScope = (u: URL): boolean => {
      if (!allowedHosts.has(u.host)) return false;
      if (excludeRes.some((re) => re.test(u.href))) return false;
      if (includeRes.length && !includeRes.some((re) => re.test(u.href))) return false;
      if (src.scope_type === "single_page") return u.href.split("#")[0] === src.start_url.split("#")[0];
      if (src.scope_type === "section") return u.host === start.host && u.pathname.startsWith(start.pathname.replace(/[^/]*$/, ""));
      return true; // domain / sitemap
    };

    // Seed the queue. For a sitemap, read <loc> entries; otherwise BFS from start.
    let queue: { url: string; depth: number }[] = [];
    if (src.scope_type === "sitemap") {
      const res = await fetch(src.start_url);
      const xml = await res.text();
      queue = Array.from(xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi))
        .map((m) => ({ url: m[1], depth: 0 }))
        .filter((q) => { try { return inScope(new URL(q.url)); } catch { return false; } })
        .slice(0, maxPages);
    } else {
      queue = [{ url: src.start_url, depth: 0 }];
    }

    const seen = new Set<string>();
    const seenThisRun: string[] = [];
    let created = 0, changed = 0, unchanged = 0, errors = 0;

    while (queue.length && seenThisRun.length < maxPages) {
      const { url, depth } = queue.shift()!;
      const norm = url.split("#")[0];
      if (seen.has(norm)) continue;
      seen.add(norm);

      let pageHtml = "";
      try {
        const res = await fetch(norm, {
          redirect: "follow",
          headers: { "User-Agent": "Autonomy-KnowledgeBot/1.0", "Accept": "text/html,application/xhtml+xml" },
        });
        if (!res.ok || !/text\/html|xhtml/i.test(res.headers.get("content-type") ?? "")) continue;
        pageHtml = await res.text();
      } catch {
        continue;
      }

      const { title, text, links } = extractReadable(pageHtml);
      seenThisRun.push(norm);

      // Enqueue same-scope links for the next depth.
      if (depth < maxDepth && src.scope_type !== "single_page" && src.scope_type !== "sitemap") {
        for (const href of links) {
          try {
            const abs = new URL(href, norm);
            const child = abs.href.split("#")[0];
            if (!seen.has(child) && inScope(abs)) queue.push({ url: child, depth: depth + 1 });
          } catch { /* skip malformed */ }
        }
      }

      if (text.length < 40) continue;
      const hash = await sha256(text);

      const { data: existing } = await supabase
        .from("website_source_pages").select("*")
        .eq("website_source_id", sourceId).eq("url", norm).maybeSingle();

      const prior = existing as { id: string; content_hash: string | null; knowledge_document_id: string | null } | null;
      if (prior && prior.content_hash === hash) {
        unchanged++;
        await supabase.from("website_source_pages").update({ status: "active", last_seen_at: new Date().toISOString() }).eq("id", prior.id);
        continue;
      }

      // New or changed → create/refresh a governed knowledge_document and index it.
      const gov = src.default_governance ?? {};
      let docId = prior?.knowledge_document_id ?? null;
      try {
        if (!docId) {
          const { data: doc, error: docErr } = await supabase.from("knowledge_documents").insert({
            organization_id: src.organization_id,
            service_area_id: src.service_area_id,
            document_key: "web-" + (await sha256(norm)).slice(0, 16),
            title: title || norm,
            document_type: (gov.document_type as string) ?? "operational_guidance",
            authority_level: (gov.authority_level as number) ?? 50,
            binding_status: (gov.binding_status as string) ?? "advisory",
            citation_behaviour: (gov.citation_behaviour as string) ?? "when_relevant",
            jurisdiction: (gov.jurisdiction as string) ?? null,
            source_url: norm,
            source_publisher: (gov.source_publisher as string) ?? start.host,
            source_method: "website_sync",
            indexing_status: "pending",
            metadata: { website_source_id: sourceId },
            created_by: src.created_by,
          }).select("id").single();
          if (docErr) throw new Error(docErr.message);
          docId = (doc as { id: string }).id;
        } else {
          await supabase.from("knowledge_documents").update({ title: title || norm, indexing_status: "pending" }).eq("id", docId);
        }

        await fetch(`${supabaseUrl}/functions/v1/ingest-knowledge`, {
          method: "POST",
          headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            organization_id: src.organization_id,
            service_area_id: src.service_area_id,
            knowledge_document_id: docId,
            title: title || norm,
            source: start.host,
            uri: norm,
            content: text,
            created_by: src.created_by,
          }),
        });

        await supabase.from("website_source_pages").upsert({
          website_source_id: sourceId, url: norm, canonical_url: norm, title,
          content_hash: hash, status: prior ? "changed" : "active",
          last_seen_at: new Date().toISOString(), knowledge_document_id: docId, error_message: null,
        }, { onConflict: "website_source_id,url" });

        if (prior) changed++; else created++;
      } catch (e) {
        errors++;
        await supabase.from("website_source_pages").upsert({
          website_source_id: sourceId, url: norm, title, status: "error",
          error_message: String((e as Error)?.message ?? "index failed").slice(0, 500),
          last_seen_at: new Date().toISOString(),
        }, { onConflict: "website_source_id,url" });
      }
    }

    // Pages previously inventoried but not seen this run → removed (kept for audit).
    const { data: allPages } = await supabase
      .from("website_source_pages").select("id,url,status").eq("website_source_id", sourceId);
    const seenSet = new Set(seenThisRun);
    let removed = 0;
    for (const p of (allPages ?? []) as { id: string; url: string; status: string }[]) {
      if (!seenSet.has(p.url) && p.status !== "removed") {
        removed++;
        await supabase.from("website_source_pages").update({ status: "removed", removed_at: new Date().toISOString() }).eq("id", p.id);
      }
    }

    const summary = { pages: seenThisRun.length, created, changed, unchanged, removed, errors };
    await supabase.from("website_sources").update({
      sync_status: errors && !created && !changed ? "failed" : "ok",
      last_sync_at: new Date().toISOString(),
      last_success_at: new Date().toISOString(),
      next_sync_at: nextSyncAt(src.schedule),
      page_count: seenThisRun.length,
      last_error: null,
    }).eq("id", sourceId);

    return json({ ok: true, ...summary });
  } catch (err) {
    console.error("sync-website-source error:", err);
    if (sourceId) {
      await supabase.from("website_sources").update({
        sync_status: "failed",
        last_error: String((err as Error)?.message ?? "sync failed").slice(0, 1000),
        last_sync_at: new Date().toISOString(),
      }).eq("id", sourceId);
    }
    return json({ error: (err as Error)?.message ?? "Sync failed" }, 500);
  }
});
