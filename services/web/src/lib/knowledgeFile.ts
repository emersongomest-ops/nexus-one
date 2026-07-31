/** Limites alinhados ao KI (`title` ≤200, `body` ≤20_000). */
export const KI_TITLE_MAX = 200;
export const KI_BODY_MAX = 20_000;
export const KI_FILE_MAX_BYTES = 512 * 1024;

const TEXT_EXT = new Set([".txt", ".md", ".csv", ".tsv", ".json", ".log"]);
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);

export type KnowledgeFileKind = "text" | "image" | "unsupported";

export type KnowledgeFileResult =
  | {
      ok: true;
      kind: "text" | "image";
      fileName: string;
      titleSuggestion: string;
      body: string;
      bytes: number;
    }
  | { ok: false; code: "too_large" | "unsupported" | "empty" | "read_fail" };

function extOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
}

export function classifyKnowledgeFile(fileName: string): KnowledgeFileKind {
  const ext = extOf(fileName);
  if (TEXT_EXT.has(ext)) return "text";
  if (IMAGE_EXT.has(ext)) return "image";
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

/**
 * Extrai texto indexável sem deps novas.
 * - txt/md/csv/tsv/json: conteúdo UTF-8
 * - imagens: metadados + descrição obrigatória (sem OCR)
 * - pdf/docx/xlsx: unsupported (exportar CSV / colar texto)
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
      const body = raw.trim();
      if (!body) return { ok: false, code: "empty" };
      if (body.length > KI_BODY_MAX) {
        return {
          ok: true,
          kind: "text",
          fileName: file.name,
          titleSuggestion: titleFromFileName(file.name),
          body: body.slice(0, KI_BODY_MAX),
          bytes: file.size,
        };
      }
      return {
        ok: true,
        kind: "text",
        fileName: file.name,
        titleSuggestion: titleFromFileName(file.name),
        body,
        bytes: file.size,
      };
    }

    const desc = (imageDescription ?? "").trim();
    if (!desc) {
      return { ok: false, code: "empty" };
    }
    const header = [
      `[imagem anexada]`,
      `arquivo: ${file.name}`,
      `tipo: ${file.type || "image"}`,
      `tamanho_bytes: ${file.size}`,
      ``,
      desc,
    ].join("\n");
    return {
      ok: true,
      kind: "image",
      fileName: file.name,
      titleSuggestion: titleFromFileName(file.name),
      body: header.slice(0, KI_BODY_MAX),
      bytes: file.size,
    };
  } catch {
    return { ok: false, code: "read_fail" };
  }
}
