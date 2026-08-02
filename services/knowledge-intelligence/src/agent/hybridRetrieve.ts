/**
 * Hybrid retrieve: lexical + semantic (cosine when embeddings; Jaccard fallback).
 * Big-O: O(C · (T + D)) — C chunks, T tokens query, D dims embedding.
 */
import { allowsAiRetrievalByDefault } from './classification.js';
import { cosineSimilarity } from './embeddings.js';

export type IndexedChunk = {
  chunk_id: string;
  doc_id: string;
  title: string;
  version: number;
  text: string;
  tenant_id: string;
  approved: boolean;
  expires_at: string | null;
  classification?: import('./classification.js').DataClassification;
  embedding?: number[];
};

export type Citation = {
  chunk_id: string;
  doc_id: string;
  title: string;
  version: number;
  excerpt: string;
  score: number;
  lexical_score: number;
  semantic_stub_score: number;
  graph_score?: number;
};

function tokens(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((t) => t.length > 1),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

function lexicalScore(query: string, text: string): number {
  const q = query.toLowerCase();
  const hay = text.toLowerCase();
  if (!q) return 0;
  if (hay.includes(q)) return 1;
  const qt = [...tokens(q)];
  if (qt.length === 0) return 0;
  const hits = qt.filter((t) => hay.includes(t)).length;
  return hits / qt.length;
}

function isActive(chunk: IndexedChunk, now: Date): boolean {
  if (!chunk.approved) return false;
  if (chunk.expires_at && new Date(chunk.expires_at).getTime() <= now.getTime()) {
    return false;
  }
  const classification = chunk.classification ?? 'internal';
  if (!allowsAiRetrievalByDefault(classification)) return false;
  return true;
}

export function hybridRetrieveStub(
  chunks: IndexedChunk[],
  query: string,
  limit = 8,
  queryEmbedding?: number[],
): Citation[] {
  const now = new Date();
  const qTokens = tokens(query);
  const scored: Citation[] = [];
  const useEmbed =
    Array.isArray(queryEmbedding) &&
    queryEmbedding.length > 0 &&
    chunks.some((c) => Array.isArray(c.embedding) && c.embedding.length > 0);

  for (const c of chunks) {
    if (!isActive(c, now)) continue;
    const lex = lexicalScore(query, `${c.title} ${c.text}`);
    let sem: number;
    if (useEmbed && queryEmbedding && c.embedding && c.embedding.length > 0) {
      if (queryEmbedding.length === c.embedding.length) {
        sem = Math.max(0, cosineSimilarity(queryEmbedding, c.embedding));
      } else {
        sem = jaccard(qTokens, tokens(c.text));
      }
    } else {
      sem = jaccard(qTokens, tokens(c.text));
    }
    const score = 0.55 * lex + 0.45 * sem;
    if (score <= 0) continue;
    scored.push({
      chunk_id: c.chunk_id,
      doc_id: c.doc_id,
      title: c.title,
      version: c.version,
      excerpt: c.text.slice(0, 240),
      score: Number(score.toFixed(4)),
      lexical_score: Number(lex.toFixed(4)),
      semantic_stub_score: Number(sem.toFixed(4)),
    });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, Math.max(1, Math.min(50, limit)));
}

/**
 * Mix relationship-graph boost into hybrid scores and re-sort.
 * weight default 0.15 keeps lexical+semantic dominant.
 */
export function applyGraphBoost(
  citations: Citation[],
  boosts: Map<string, number>,
  weight = 0.15,
): Citation[] {
  if (boosts.size === 0) return citations;
  const w = Math.max(0, Math.min(0.4, weight));
  const next = citations.map((c) => {
    const g = boosts.get(c.chunk_id) ?? 0;
    const score = Number((c.score * (1 - w) + g * w).toFixed(4));
    return { ...c, score, graph_score: Number(g.toFixed(4)) };
  });
  next.sort((a, b) => b.score - a.score);
  return next;
}
