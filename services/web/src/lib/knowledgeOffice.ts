/**
 * Office/PDF text extractors (browser + Node).
 * XLSX via OOXML+fflate (no sheetjs — audit GHSA). DOCX=mammoth. PDF=pdfjs-dist.
 * Big-O: O(n) no tamanho do arquivo / páginas (PDF capped).
 */
import { unzipSync, strFromU8 } from "fflate";

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46]; // %PDF
const ZIP_MAGIC = [0x50, 0x4b]; // PK

export function looksLikePdf(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  return PDF_MAGIC.every((b, i) => bytes[i] === b);
}

export function looksLikeZip(bytes: Uint8Array): boolean {
  if (bytes.length < 2) return false;
  return ZIP_MAGIC.every((b, i) => bytes[i] === b);
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Extract plain text from sharedStrings + first worksheet (lab). */
export function extractXlsxTextFromZip(bytes: Uint8Array): string {
  const files = unzipSync(bytes);
  const sharedFile = files["xl/sharedStrings.xml"];
  const shared: string[] = [];
  if (sharedFile) {
    const xml = strFromU8(sharedFile);
    const re = /<si>([\s\S]*?)<\/si>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml))) {
      const parts = [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) =>
        decodeXmlEntities(x[1]),
      );
      shared.push(parts.join(""));
    }
  }

  const sheetName =
    Object.keys(files).find((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k)) ??
    null;
  if (!sheetName || !files[sheetName]) {
    return shared.filter(Boolean).join("\n");
  }
  const sheetXml = strFromU8(files[sheetName]);
  const cells: string[] = [];
  const cellRe = /<c([^>]*)>([\s\S]*?)<\/c>/g;
  let cm: RegExpExecArray | null;
  while ((cm = cellRe.exec(sheetXml))) {
    const attrs = cm[1];
    const inner = cm[2];
    const isShared = /\bt="s"/.test(attrs);
    const v = inner.match(/<v>([\s\S]*?)<\/v>/);
    if (!v) continue;
    const raw = v[1].trim();
    if (isShared) {
      const idx = Number(raw);
      if (Number.isFinite(idx) && shared[idx] != null) cells.push(shared[idx]);
    } else {
      cells.push(decodeXmlEntities(raw));
    }
  }
  const inline = [...sheetXml.matchAll(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/g)].map(
    (x) => decodeXmlEntities(x[1]),
  );
  return [...cells, ...inline].map((s) => s.trim()).filter(Boolean).join("\n");
}

export async function extractDocxText(bytes: ArrayBuffer): Promise<string> {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ arrayBuffer: bytes });
  return (result.value ?? "").trim();
}

export async function extractPdfText(bytes: ArrayBuffer): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  // Worker via CDN versioned with package — client-only; lab OK.
  if (typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
  }
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
  });
  const pdf = await loadingTask.promise;
  const maxPages = Math.min(pdf.numPages, 40);
  const parts: string[] = [];
  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const line = content.items
      .map((item) => ("str" in item ? String(item.str) : ""))
      .filter(Boolean)
      .join(" ");
    if (line.trim()) parts.push(line.trim());
  }
  return parts.join("\n\n").trim();
}
