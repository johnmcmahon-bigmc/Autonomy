import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

// Acquisition layer for the Add Source flow: turn an uploaded PDF or DOCX into
// plain text so the existing ingest-knowledge function (which expects text) can
// chunk + embed it. Text-family formats are handled client-side; this function
// exists for the binary formats a browser can't read directly.

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function decodeBase64Content(input: string): Uint8Array {
  const base64 = input.includes(",") ? input.split(",").pop() ?? "" : input;
  const binary = atob(base64.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function tidy(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

async function extractPdf(bytes: Uint8Array): Promise<string> {
  const { getDocumentProxy, extractText } = await import("https://esm.sh/unpdf@0.12.1");
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: true });
  return tidy(Array.isArray(text) ? text.join("\n\n") : String(text ?? ""));
}

async function extractDocx(bytes: Uint8Array): Promise<string> {
  const JSZip = (await import("https://esm.sh/jszip@3.10.1")).default;
  const zip = await JSZip.loadAsync(bytes);
  const doc = zip.file("word/document.xml");
  if (!doc) throw new Error("Not a valid .docx (missing word/document.xml)");
  const xml = await doc.async("string");
  const withBreaks = xml
    .replace(/<\/w:p>/g, "\n")
    .replace(/<w:tab[^>]*\/>/g, "\t")
    .replace(/<w:br[^>]*\/>/g, "\n");
  const stripped = withBreaks
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'");
  return tidy(stripped);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = (await req.json()) as { filename?: string; content_base64?: string; mime?: string };
    const name = (body.filename ?? "").toLowerCase();
    if (!body.content_base64) return json({ error: "content_base64 is required" }, 400);

    const bytes = decodeBase64Content(body.content_base64);
    const isPdf = name.endsWith(".pdf") || body.mime === "application/pdf";
    const isDocx = name.endsWith(".docx") ||
      body.mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    let text = "";
    if (isPdf) {
      text = await extractPdf(bytes);
    } else if (isDocx) {
      text = await extractDocx(bytes);
    } else {
      // Fall back to a UTF-8 decode for anything else the browser handed us.
      text = tidy(new TextDecoder("utf-8", { fatal: false }).decode(bytes));
    }

    if (!text.trim()) {
      return json({
        error: "No extractable text found. Scanned PDFs need OCR — upload a text-accessible version.",
      }, 422);
    }

    return json({ text, characters: text.length });
  } catch (err) {
    console.error("extract-document-text error:", err);
    return json({ error: (err as Error)?.message ?? "Extraction failed" }, 500);
  }
});
