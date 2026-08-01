/**
 * Embedding provider — OpenRouter /embeddings when API key present; else stub.
 * Fail-open to stub on HTTP/timeout (lab never blocks publish/retrieve).
 * SSRF: allowlist host openrouter.ai + https only (06-seguranca).
 * Docs: OpenRouter POST /api/v1/embeddings (Context7 /websites/openrouter_ai).
 */
import { embedTextStub } from './embeddings.js';

export type EmbedProvider = 'stub' | 'openrouter';

export type EmbedResult = {
  vector: number[];
  provider: EmbedProvider;
};

export type EmbedFn = (text: string) => Promise<EmbedResult>;

export type EmbedderConfig = {
  apiKey: string | null;
  baseUrl?: string;
  model?: string;
  httpReferer?: string | null;
  appTitle?: string | null;
  timeoutMs?: number;
};

const ALLOWED_HOSTS = new Set(['openrouter.ai']);

export function assertEmbedBaseUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`Invalid EMBED_BASE_URL: ${url}`);
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('EMBED_BASE_URL must use https.');
  }
  if (!ALLOWED_HOSTS.has(parsed.hostname)) {
    throw new Error(`EMBED_BASE_URL host not allowlisted (got ${parsed.hostname}).`);
  }
  return parsed.toString().replace(/\/$/, '');
}

async function openRouterEmbed(
  text: string,
  cfg: Required<
    Pick<EmbedderConfig, 'apiKey' | 'baseUrl' | 'model' | 'timeoutMs'>
  > &
    Pick<EmbedderConfig, 'httpReferer' | 'appTitle'>,
): Promise<number[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
  try {
    const res = await fetch(`${cfg.baseUrl}/embeddings`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(cfg.httpReferer ? { 'HTTP-Referer': cfg.httpReferer } : {}),
        ...(cfg.appTitle ? { 'X-Title': cfg.appTitle } : {}),
      },
      body: JSON.stringify({
        model: cfg.model,
        input: text.slice(0, 8000),
      }),
    });
    if (!res.ok) {
      throw new Error(`embed_http_${res.status}`);
    }
    const body = (await res.json()) as {
      data?: Array<{ embedding?: number[] }>;
    };
    const vector = body.data?.[0]?.embedding;
    if (!Array.isArray(vector) || vector.length === 0) {
      throw new Error('embed_empty');
    }
    return vector.map(Number);
  } finally {
    clearTimeout(timer);
  }
}

export function createEmbedder(cfg: EmbedderConfig): EmbedFn {
  const apiKey = cfg.apiKey?.trim() || null;
  if (!apiKey) {
    return async (text) => ({
      vector: embedTextStub(text),
      provider: 'stub',
    });
  }

  const baseUrl = assertEmbedBaseUrl(
    cfg.baseUrl?.trim() || 'https://openrouter.ai/api/v1',
  );
  const model = cfg.model?.trim() || 'openai/text-embedding-3-small';
  const timeoutMs = Math.max(500, cfg.timeoutMs ?? 4000);

  return async (text) => {
    try {
      const vector = await openRouterEmbed(text, {
        apiKey,
        baseUrl,
        model,
        timeoutMs,
        httpReferer: cfg.httpReferer,
        appTitle: cfg.appTitle,
      });
      return { vector, provider: 'openrouter' };
    } catch {
      return { vector: embedTextStub(text), provider: 'stub' };
    }
  };
}
