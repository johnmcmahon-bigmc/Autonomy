// Client-side attachment classifier + reader.
//
// Splits user-selected files into one of three "kinds":
//
//   - text   → UTF-8 string, truncated for token safety. Sent verbatim.
//   - image  → base64 data URL, forwarded as a multimodal `image_url` part.
//   - binary → raw base64 bytes; the edge function extracts text server-side
//              (PDF / DOCX / XLSX / CSV) using pdf-parse / mammoth / xlsx.
//
// Hard limits (matches the Lovable upload ceiling): 10 files / 10 MB each.

export type AttachmentKind = "text" | "image" | "binary";

export interface ProcessedAttachment {
  kind: AttachmentKind;
  filename: string;
  mimeType: string;
  /** Present when kind === 'text'. */
  text?: string;
  /** Present when kind === 'image'. */
  dataUrl?: string;
  /** Present when kind === 'binary'. */
  base64?: string;
}

export const MAX_FILES = 10;
export const MAX_BYTES_PER_FILE = 10 * 1024 * 1024; // 10 MB
export const MAX_TEXT_CHARS = 30_000;

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "csv",
  "json",
  "log",
  "yml",
  "yaml",
  "tsv",
  "xml",
  "html",
]);

const TEXT_MIME_PREFIXES = ["text/"];
const TEXT_MIME_EXACT = new Set([
  "application/json",
  "application/xml",
  "application/x-yaml",
  "application/yaml",
  "application/csv",
]);

const BINARY_MIME_EXACT = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

const ACCEPTED_EXTENSIONS_LIST =
  ".png,.jpg,.jpeg,.webp,.gif,.pdf,.docx,.doc,.xlsx,.xls,.csv,.txt,.md,.json,.log,.yml,.yaml,.html,.xml";

export const ACCEPT_ATTRIBUTE = `image/png,image/jpeg,image/webp,image/gif,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/*,application/json,${ACCEPTED_EXTENSIONS_LIST}`;

function getExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : "";
}

function classify(file: File): AttachmentKind {
  const mime = (file.type || "").toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (BINARY_MIME_EXACT.has(mime)) return "binary";
  if (TEXT_MIME_PREFIXES.some((p) => mime.startsWith(p))) return "text";
  if (TEXT_MIME_EXACT.has(mime)) return "text";

  const ext = getExtension(file.name);
  if (TEXT_EXTENSIONS.has(ext)) return "text";
  if (["pdf", "doc", "docx", "xls", "xlsx"].includes(ext)) return "binary";
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "image";
  // Fallback — treat as text and let the model decide; safer than silently
  // dropping an unfamiliar file.
  return "text";
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"));
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.readAsText(file, "utf-8");
  });
}

function readAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file"));
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  });
}

async function readAsBase64(file: File): Promise<string> {
  // Read as data URL then strip the "data:*;base64," prefix.
  const dataUrl = await readAsDataURL(file);
  const commaIdx = dataUrl.indexOf(",");
  return commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
}

export async function processAttachment(file: File): Promise<ProcessedAttachment> {
  const kind = classify(file);
  const filename = file.name;
  const mimeType = file.type || "application/octet-stream";

  if (kind === "text") {
    let text = await readAsText(file);
    if (text.length > MAX_TEXT_CHARS) {
      text = text.slice(0, MAX_TEXT_CHARS) + "\n\n[truncated]";
    }
    return { kind, filename, mimeType, text };
  }
  if (kind === "image") {
    const dataUrl = await readAsDataURL(file);
    return { kind, filename, mimeType, dataUrl };
  }
  const base64 = await readAsBase64(file);
  return { kind: "binary", filename, mimeType, base64 };
}

export async function processAttachments(files: File[]): Promise<ProcessedAttachment[]> {
  const out: ProcessedAttachment[] = [];
  for (const f of files) {
    try {
      out.push(await processAttachment(f));
    } catch (err) {
      console.error("attachmentProcessor: failed to read", f.name, err);
    }
  }
  return out;
}

export interface AttachmentValidationResult {
  ok: boolean;
  reason?: string;
}

export function validateFiles(files: File[], existingCount: number): AttachmentValidationResult {
  if (existingCount + files.length > MAX_FILES) {
    return { ok: false, reason: `You can attach up to ${MAX_FILES} files per turn.` };
  }
  for (const f of files) {
    if (f.size > MAX_BYTES_PER_FILE) {
      const mb = (MAX_BYTES_PER_FILE / 1024 / 1024).toFixed(0);
      return { ok: false, reason: `"${f.name}" is larger than ${mb} MB.` };
    }
  }
  return { ok: true };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
