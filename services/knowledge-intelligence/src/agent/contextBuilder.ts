/**
 * Context builder — packed, citable prompt block for AIG (ADR-NX-009).
 * Big-O: O(K) citations; truncates to maxChars.
 */
import type { Citation } from './hybridRetrieve.js';

export type ContextPackOptions = {
  maxChars?: number;
  maxCitations?: number;
};

export type ContextPack = {
  query: string;
  empty: boolean;
  text: string;
  citation_count: number;
  truncated: boolean;
};

function citationUri(c: Citation): string {
  return `knowledge://${c.doc_id}#${c.chunk_id}`;
}

export function buildContextPack(
  query: string,
  citations: Citation[],
  options: ContextPackOptions = {},
): ContextPack {
  const maxChars = Math.max(200, options.maxChars ?? 3500);
  const maxCitations = Math.max(1, Math.min(20, options.maxCitations ?? 8));
  const q = query.trim();

  if (citations.length === 0) {
    return {
      query: q,
      empty: true,
      text:
        'No approved knowledge citations matched this query. Do not invent sources.',
      citation_count: 0,
      truncated: false,
    };
  }

  const lines: string[] = [
    `Query: ${q}`,
    'Citations (use these sources only; cite by number):',
  ];
  let truncated = false;
  let used = 0;
  let citationCount = 0;
  const headerLen = lines.join('\n').length + 1;

  for (let i = 0; i < citations.length && i < maxCitations; i++) {
    const c = citations[i]!;
    const block = [
      `[${i + 1}] ${c.title} (${citationUri(c)} v${c.version} score=${c.score})`,
      c.excerpt.trim(),
    ].join('\n');
    const nextLen = headerLen + used + block.length + 2;
    if (nextLen > maxChars && used > 0) {
      truncated = true;
      break;
    }
    if (nextLen > maxChars && used === 0) {
      const room = Math.max(40, maxChars - headerLen - 20);
      lines.push(block.slice(0, room) + '…');
      used += room;
      citationCount = 1;
      truncated = true;
      break;
    }
    lines.push(block);
    used += block.length + 1;
    citationCount += 1;
  }

  if (citations.length > maxCitations) truncated = true;

  return {
    query: q,
    empty: false,
    text: lines.join('\n\n'),
    citation_count: citationCount,
    truncated,
  };
}
