/**
 * Chunking O(n) no comprimento do texto — split por parágrafos, depois janela maxChars.
 * Embeddings aplicados no publish (embedTextStub), não aqui.
 */
export type TextChunk = { ordinal: number; text: string };

export type ChunkOptions = {
  maxChars?: number;
};

export function chunkText(body: string, options: ChunkOptions = {}): TextChunk[] {
  const maxChars = Math.max(40, options.maxChars ?? 480);
  const normalized = body.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: TextChunk[] = [];
  let ordinal = 0;

  for (const para of paragraphs) {
    if (para.length <= maxChars) {
      chunks.push({ ordinal: ordinal++, text: para });
      continue;
    }
    let start = 0;
    while (start < para.length) {
      let end = Math.min(para.length, start + maxChars);
      if (end < para.length) {
        const space = para.lastIndexOf(' ', end);
        if (space > start + maxChars / 2) end = space;
      }
      const slice = para.slice(start, end).trim();
      if (slice) chunks.push({ ordinal: ordinal++, text: slice });
      start = end;
    }
  }

  return chunks;
}
