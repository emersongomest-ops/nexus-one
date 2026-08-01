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

  const headers: Record<string, string> = {
    Authorization: `Bearer ${cfg.openRouterApiKey}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (cfg.openRouterHttpReferer) {
    headers['HTTP-Referer'] = cfg.openRouterHttpReferer;
  }
  if (cfg.openRouterAppTitle) {
    headers['X-Title'] = cfg.openRouterAppTitle;
  }

  const model = input.model ?? cfg.openRouterModel;
  const res = await fetch(`${cfg.openRouterBaseUrl}/chat/completions`, {
    method: 'POST',
    headers,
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
