import type { AppConfig } from './config.js';
import { parseNativeToolCalls, toOpenAiTools, type ToolPlanItem } from './tools.js';

export type ChatTurn = { role: 'user' | 'assistant' | 'system'; content: string };

export type OpenRouterResult = {
  answer: string;
  model: string;
  provider: 'openrouter';
  /** Allowlisted native tool calls requested by the model (ADR-NX-035). */
  native_tool_plan: ToolPlanItem[];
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
 * OpenRouter chat completions (OpenAI-compatible) + allowlisted tools.
 * @see https://openrouter.ai/docs/api/api-reference/chat/send-chat-completion-request
 */
export async function completeViaOpenRouter(
  cfg: AppConfig,
  input: { messages: ChatTurn[]; model?: string; tools?: boolean },
): Promise<OpenRouterResult> {
  if (!cfg.openRouterApiKey) {
    throw new OpenRouterError(
      'OPENROUTER_API_KEY is required for AI_PROVIDER=openrouter.',
      503,
      'OPENROUTER_KEY_MISSING',
    );
  }

  const model = input.model ?? cfg.openRouterModel;
  const useTools = input.tools !== false;
  // Security review P1 (2nd pass) — no timeout meant a slow/hung OpenRouter response could tie
  // up a request indefinitely; a stuck upstream call is itself a resource-exhaustion vector.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.openRouterTimeoutMs);
  let res: Response;
  try {
    res = await fetch(`${cfg.openRouterBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        ...openRouterHeaders(cfg),
        Accept: 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: input.messages,
        ...(useTools
          ? { tools: toOpenAiTools(), tool_choice: 'auto' }
          : {}),
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if ((err as { name?: string }).name === 'AbortError') {
      throw new OpenRouterError(
        `OpenRouter request timed out after ${cfg.openRouterTimeoutMs}ms.`,
        504,
        'OPENROUTER_TIMEOUT',
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const raw = await res.text();
  let body: {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{
          id?: string;
          type?: string;
          function?: { name?: string; arguments?: string };
        }>;
      };
    }>;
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

  const message = body.choices?.[0]?.message;
  const native_tool_plan = parseNativeToolCalls(message?.tool_calls ?? []);
  const content = message?.content?.trim() ?? '';
  if (!content && native_tool_plan.length === 0) {
    throw new OpenRouterError(
      'OpenRouter returned empty content.',
      502,
      'OPENROUTER_EMPTY',
    );
  }

  const answer =
    content ||
    `Tools requested: ${native_tool_plan.map((t) => t.name).join(', ')}.`;

  return {
    answer,
    model: body.model ?? model,
    provider: 'openrouter',
    native_tool_plan,
  };
}

/**
 * Stream OpenRouter chat completions (SSE, OpenAI-compatible).
 * Caller must buffer tokens before output moderation (ADR-NX-035).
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
  // Security review P1 (2nd pass) — same timeout guard as the non-streaming path; a stream
  // that never sends its first byte would otherwise hold the connection open forever.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.openRouterTimeoutMs);
  let res: Response;
  try {
    res = await fetch(`${cfg.openRouterBaseUrl}/chat/completions`, {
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
      signal: controller.signal,
    });
  } catch (err) {
    clearTimeout(timer);
    if ((err as { name?: string }).name === 'AbortError') {
      throw new OpenRouterError(
        `OpenRouter request timed out after ${cfg.openRouterTimeoutMs}ms.`,
        504,
        'OPENROUTER_TIMEOUT',
      );
    }
    throw err;
  }

  if (!res.ok) {
    clearTimeout(timer);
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

  // Headers arrived within the timeout window — clear it. The remainder of the stream (token
  // delivery) is bounded by the SSE connection itself, not this connect/response-headers timer.
  clearTimeout(timer);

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

/** Drain stream into a single answer (for buffered moderation). */
export async function collectOpenRouterStream(
  cfg: AppConfig,
  input: { messages: ChatTurn[]; model?: string },
): Promise<{ answer: string; model: string }> {
  let answer = '';
  let model = input.model ?? cfg.openRouterModel;
  for await (const ev of streamViaOpenRouter(cfg, input)) {
    if (ev.type === 'token') answer += ev.text;
    else if (ev.type === 'model') model = ev.model;
  }
  return { answer, model };
}
