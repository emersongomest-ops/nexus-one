/**
 * Browser OCR for Knowledge image ingest (ADR-NX-026 / D-KI-02).
 * Uses tesseract.js (WASM) — no server upload of pixels beyond publish body text.
 */

export type OcrResult = {
  text: string;
  engine: "tesseract.js";
  langs: string;
};

const OCR_LANGS = "por+eng";

export async function ocrImageToText(file: File | Blob): Promise<OcrResult> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(OCR_LANGS);
  try {
    const {
      data: { text },
    } = await worker.recognize(file);
    return {
      text: (text ?? "").trim(),
      engine: "tesseract.js",
      langs: OCR_LANGS,
    };
  } finally {
    await worker.terminate();
  }
}

/** Compose indexable body from OCR + optional human caption. */
export function buildImageKnowledgeBody(input: {
  fileName: string;
  mimeType: string;
  bytes: number;
  ocrText: string;
  description?: string;
}): string {
  const desc = (input.description ?? "").trim();
  const ocr = input.ocrText.trim();
  const parts = [
    `[imagem anexada]`,
    `arquivo: ${input.fileName}`,
    `tipo: ${input.mimeType || "image"}`,
    `tamanho_bytes: ${input.bytes}`,
    `ocr: tesseract.js (${OCR_LANGS})`,
  ];
  if (ocr) {
    parts.push(``, `--- OCR ---`, ocr);
  }
  if (desc) {
    parts.push(``, `--- descrição ---`, desc);
  }
  return parts.join("\n");
}
