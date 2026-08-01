import type { AppConfig } from './config.js';

export type ChatTurn = { role: 'user' | 'assistant' | 'system'; content: string };

export type OpenRouterResult = {
  answer: string;
  model: string;
  provider: 'openrouter';
};

export class OpenRouterError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'OpenRouterError';
  }
}

function openRouterHeaders(cfg: AppConfig): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${cfg.openRouterApiKey}`,
    'Content-Type': 'application/json',
  };
  if (cfg.openRouterHttpReferer) {
    headers['HTTP-Referer'] = cfg.openRouterHttpReferer;
  }
  if (cfg.openRouterAppTitle) {
    headers['X-Title'] = cfg.openRouterAppTitle;
  }
  return headers;
}

/**
 * OpenRouter chat completions (OpenAI-compatible).
 * @see https://openrouter.ai/docs/api/api-reference/chat/send-chat-completion-request
 */
export async function completeViaOpenRouter(
  cfg: AppConfig,
  input: { messages: ChatTurn[]; model?: string },
): Promise<OpenRouterResult> {
  if (!cfg.openRouterApiKey) {
    throw new OpenRouterError(
      'OPENROUTER_API_KEY is required for AI_PROVIDER=openrouter.',
      503,
      'OPENROUTER_KEY_MISSING',
    );
  }

  const model = input.model ?? cfg.openRouterModel;
  const res = await fetch(`${cfg.openRouterBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      ...openRouterHeaders(cfg),
      Accept: 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: input.messages,
    }),
  });

  const raw = await res.text();
  let body: {
    choices?: Array<{ message?: { content?: string | null } }>;
    model?: string;
    error?: { message?: string };
  };
  try {
    body = JSON.parse(raw) as typeof body;
  } catch {
    throw new OpenRouterError(
      'OpenRouter returned non-JSON response.',
      502,
      'OPENROUTER_BAD_RESPONSE',
    );
  }

  if (!res.ok) {
    throw new OpenRouterError(
      body.error?.message ?? `OpenRouter HTTP ${res.status}`,
      res.status >= 400 && res.status < 600 ? res.status : 502,
      'OPENROUTER_HTTP_ERROR',
    );
  }

  const answer = body.choices?.[0]?.message?.content?.trim();
  if (!answer) {
    throw new OpenRouterError(
      'OpenRouter returned empty content.',
      502,
      'OPENROUTER_EMPTY',
    );
  }

  return {
    answer,
    model: body.model ?? model,
    provider: 'openrouter',
  };
}

/**
 * Stream OpenRouter chat completions (SSE, OpenAI-compatible).
 */
export async function* streamViaOpenRouter(
  cfg: AppConfig,
  input: { messages: ChatTurn[]; model?: string },
): AsyncGenerator<
  { type: 'token'; text: string } | { type: 'model'; model: string }
> {
  if (!cfg.openRouterApiKey) {
    throw new OpenRouterError(
      'OPENROUTER_API_KEY is required for AI_PROVIDER=openrouter.',
      503,
      'OPENROUTER_KEY_MISSING',
    );
  }

  const model = input.model ?? cfg.openRouterModel;
  const res = await fetch(`${cfg.openRouterBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      ...openRouterHeaders(cfg),
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      model,
      messages: input.messages,
      stream: true,
    }),
  });

  if (!res.ok) {
    const raw = await res.text();
    let message = `OpenRouter HTTP ${res.status}`;
    try {
      const body = JSON.parse(raw) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      /* keep default */
    }
    throw new OpenRouterError(
      message,
      res.status >= 400 && res.status < 600 ? res.status : 502,
      'OPENROUTER_HTTP_ERROR',
    );
  }

  if (!res.body) {
    throw new OpenRouterError(
      'OpenRouter stream body missing.',
      502,
      'OPENROUTER_BAD_RESPONSE',
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let resolvedModel = model;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n');
    buffer = parts.pop() ?? '';
    for (const line of parts) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      let json: {
        model?: string;
        choices?: Array<{ delta?: { content?: string | null } }>;
      };
      try {
        json = JSON.parse(payload) as typeof json;
      } catch {
        continue;
      }
      if (json.model) resolvedModel = json.model;
      const text = json.choices?.[0]?.delta?.content;
      if (text) yield { type: 'token', text };
    }
  }

  yield { type: 'model', model: resolvedModel };
}
