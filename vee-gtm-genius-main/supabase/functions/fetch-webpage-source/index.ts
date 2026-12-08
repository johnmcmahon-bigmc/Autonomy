import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

// Add-webpage acquisition (Add Source PRD, Phase 2 / FR2): fetch a single
// authoritative page and return readable text + metadata so it can be governed
// and indexed via the existing create_knowledge_source → ingest-knowledge path.
// This does NOT crawl — it retrieves exactly the URL given (following redirects).

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function attr(tag: string, name: string): string | undefined {
  const m = tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, "i"));
  return m ? m[1] : undefined;
}

function meta(html: string, matcher: RegExp): string | undefined {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const t of tags) {
    if (matcher.test(t)) {
      const c = attr(t, "content");
      if (c) return decodeEntities(c.trim());
    }
  }
  return undefined;
}

/** Heuristic readable-text extraction — good enough for gov/council policy pages. */
function extractReadable(html: string): string {
  let body = html;
  // Prefer the main content region when present.
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ?? html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  if (main) body = main[1];

  const cleaned = body
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<(nav|header|footer|aside|form|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|br)>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ");

  return decodeEntities(cleaned)
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { url } = (await req.json()) as { url?: string };
    if (!url || !/^https?:\/\//i.test(url)) return json({ error: "A valid http(s) URL is required" }, 400);

    let res: Response;
    try {
      res = await fetch(url, {
        redirect: "follow",
        headers: { "User-Agent": "Autonomy-KnowledgeBot/1.0 (+public-sector knowledge ingestion)", "Accept": "text/html,application/xhtml+xml" },
      });
    } catch (e) {
      return json({ error: `Could not reach the page: ${(e as Error).message}` }, 502);
    }
    if (!res.ok) return json({ error: `The page returned ${res.status}.` }, 502);

    const contentType = res.headers.get("content-type") ?? "";
    if (!/text\/html|xhtml|text\/plain/i.test(contentType)) {
      return json({ error: `Unsupported content type (${contentType || "unknown"}). For PDFs, download and upload the file.` }, 415);
    }

    const html = await res.text();
    const text = extractReadable(html);
    if (text.length < 40) {
      return json({ error: "No readable text found — the page may be rendered dynamically. Paste the text instead." }, 422);
    }

    const titleTag = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const title = decodeEntities((meta(html, /property\s*=\s*["']og:title["']/i) ?? titleTag?.[1] ?? "").trim());
    const canonicalTag = (html.match(/<link\b[^>]*>/gi) ?? []).find((t) => /rel\s*=\s*["']canonical["']/i.test(t));
    const canonical_url = canonicalTag ? attr(canonicalTag, "href") : undefined;

    return json({
      url: res.url,
      canonical_url: canonical_url || res.url,
      title: title || res.url,
      publisher: meta(html, /property\s*=\s*["']og:site_name["']/i),
      published_date: meta(html, /property\s*=\s*["']article:published_time["']/i)?.slice(0, 10),
      etag: res.headers.get("etag") ?? undefined,
      last_modified: res.headers.get("last-modified") ?? undefined,
      text,
      characters: text.length,
    });
  } catch (err) {
    console.error("fetch-webpage-source error:", err);
    return json({ error: (err as Error)?.message ?? "Fetch failed" }, 500);
  }
});
