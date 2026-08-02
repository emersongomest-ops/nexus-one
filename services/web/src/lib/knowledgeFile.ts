/** Limites alinhados ao KI (`title` ≤200, `body` ≤20_000). */
export const KI_TITLE_MAX = 200;
export const KI_BODY_MAX = 20_000;
export const KI_FILE_MAX_BYTES = 512 * 1024;

const TEXT_EXT = new Set([".txt", ".md", ".csv", ".tsv", ".json", ".log"]);
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const OFFICE_EXT = new Set([".pdf", ".docx", ".xlsx"]);

export type KnowledgeFileKind = "text" | "image" | "office" | "unsupported";

export type KnowledgeFileResult =
  | {
      ok: true;
      kind: "text" | "image" | "office";
      fileName: string;
      titleSuggestion: string;
      body: string;
      bytes: number;
    }
  | {
      ok: false;
      code: "too_large" | "unsupported" | "empty" | "read_fail" | "bad_magic";
    };

function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
}

export function classifyKnowledgeFile(fileName: string): KnowledgeFileKind {
  const ext = extOf(fileName);
  if (TEXT_EXT.has(ext)) return "text";
  if (IMAGE_EXT.has(ext)) return "image";
  if (OFFICE_EXT.has(ext)) return "office";
  return "unsupported";
}

function titleFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, "").trim() || fileName;
  return base.slice(0, KI_TITLE_MAX);
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error ?? new Error("read_fail"));
    reader.readAsText(file);
  });
}

function readAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error("read_fail"));
    reader.readAsArrayBuffer(file);
  });
}

function clampBody(body: string): string {
  return body.trim().slice(0, KI_BODY_MAX);
}

/**
 * Extrai texto indexável.
 * - txt/md/csv/tsv/json: UTF-8
 * - pdf/docx/xlsx: parsers nativos (magic bytes)
 * - imagens: OCR (tesseract.js) + descrição opcional (ADR-NX-026)
 */
export async function extractKnowledgeFromFile(
  file: File,
  imageDescription?: string,
): Promise<KnowledgeFileResult> {
  if (file.size > KI_FILE_MAX_BYTES) {
    return { ok: false, code: "too_large" };
  }
  const kind = classifyKnowledgeFile(file.name);
  if (kind === "unsupported") {
    return { ok: false, code: "unsupported" };
  }

  try {
    if (kind === "text") {
      const raw = await readAsText(file);
      const body = clampBody(raw);
      if (!body) return { ok: false, code: "empty" };
      return {
        ok: true,
        kind: "text",
        fileName: file.name,
        titleSuggestion: titleFromFileName(file.name),
        body,
        bytes: file.size,
      };
    }

    if (kind === "office") {
      const buf = await readAsArrayBuffer(file);
      const bytes = new Uint8Array(buf);
      const ext = extOf(file.name);
      const {
        extractDocxText,
        extractPdfText,
        extractXlsxTextFromZip,
        looksLikePdf,
        looksLikeZip,
      } = await import("./knowledgeOffice");

      let raw = "";
      if (ext === ".pdf") {
        if (!looksLikePdf(bytes)) return { ok: false, code: "bad_magic" };
        raw = await extractPdfText(buf);
      } else if (ext === ".docx") {
        if (!looksLikeZip(bytes)) return { ok: false, code: "bad_magic" };
        raw = await extractDocxText(buf);
      } else if (ext === ".xlsx") {
        if (!looksLikeZip(bytes)) return { ok: false, code: "bad_magic" };
        raw = extractXlsxTextFromZip(bytes);
      } else {
        return { ok: false, code: "unsupported" };
      }

      const body = clampBody(raw);
      if (!body) return { ok: false, code: "empty" };
      return {
        ok: true,
        kind: "office",
        fileName: file.name,
        titleSuggestion: titleFromFileName(file.name),
        body,
        bytes: file.size,
      };
    }

    const { buildImageKnowledgeBody, ocrImageToText } = await import(
      "./knowledgeOcr"
    );
    let ocrText = "";
    try {
      const ocr = await ocrImageToText(file);
      ocrText = ocr.text;
    } catch {
      ocrText = "";
    }
    const desc = (imageDescription ?? "").trim();
    if (!ocrText && !desc) {
      return { ok: false, code: "empty" };
    }
    const body = clampBody(
      buildImageKnowledgeBody({
        fileName: file.name,
        mimeType: file.type,
        bytes: file.size,
        ocrText,
        description: desc,
      }),
    );
    if (!body) return { ok: false, code: "empty" };
    return {
      ok: true,
      kind: "image",
      fileName: file.name,
      titleSuggestion: titleFromFileName(file.name),
      body,
      bytes: file.size,
    };
  } catch {
    return { ok: false, code: "read_fail" };
  }
}
