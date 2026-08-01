import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { MetricsRegistry } from '@nexus-one/satellite-kit';
import { randomUUID } from 'node:crypto';
import type { AppConfig } from './config.js';
import type { KnowledgeSearchFn } from './kiSearch.js';
import {
  completeViaOpenRouter,
  OpenRouterError,
  type ChatTurn,
} from './openrouter.js';

const PROMPT_REGISTRY = [
  {
    id: 'nx.finance.boleto',
    version: '1',
    description: 'Playbook financeiro com citação obrigatória (ADR-NX-005)',
  },
  {
    id: 'nx.generic.assist',
    version: '1',
    description: 'Assistente genérico com guardrail de citação',
  },
  {
    id: 'nx.tickets.suggest_reply',
    version: '1',
    description: 'Sugestão de resposta operacional para ticket (CS)',
  },
] as const;

const chatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(4000),
});

const completionBody = z.object({
  prompt: z.string().trim().min(1).max(4000),
  prompt_id: z.string().trim().min(1).max(120).optional(),
  conversation_id: z.string().trim().min(1).max(120).optional(),
  locale: z.enum(['pt-BR', 'en', 'es']).optional(),
  /** Prior turns (oldest → newest). Last user turn should match `prompt`. */
  messages: z.array(chatMessageSchema).max(40).optional(),
});

function stubTicketReply(prompt: string, locale: 'pt-BR' | 'en' | 'es'): string {
  const snippet = prompt.slice(0, 120);
  if (locale === 'en') {
    return [
      'Hi — thanks for reaching out.',
      '',
      'I understood the ticket context and prioritized analysis in the active tenant.',
      'While we validate, can you confirm: incident time, impact (users/store), and any workaround?',
      '',
      'Once we have a diagnosis, I will update this ticket with next steps.',
      '',
      `[stub · prompt snippet: ${snippet}]`,
    ].join('\n');
  }
  if (locale === 'es') {
    return [
      'Hola — gracias por contactarnos.',
      '',
      'Entendí el contexto del ticket y prioricé el análisis en el tenant activo.',
      'Mientras validamos, ¿puedes confirmar: horario del incidente, impacto (usuarios/tienda) y si hay workaround?',
      '',
      'Cuando tengamos el diagnóstico, actualizo este ticket con los próximos pasos.',
      '',
      `[stub · fragmento del prompt: ${snippet}]`,
    ].join('\n');
  }
  return [
    'Olá — obrigado pelo contato.',
    '',
    'Entendi o contexto do chamado e já priorizei a análise no tenant ativo.',
    'Enquanto validamos, pode confirmar: horário do incidente, impacto (usuários/loja) e se há workaround?',
    '',
    'Assim que tivermos o diagnóstico, atualizo este ticket com próximos passos.',
    '',
    `[stub · trecho do prompt: ${snippet}]`,
  ].join('\n');
}

function stubMultiTurnAware(
  prompt: string,
  locale: 'pt-BR' | 'en' | 'es',
  historyLen: number,
): string {
  const turnNote =
    historyLen > 1
      ? locale === 'en'
        ? `(continuing conversation · ${historyLen} prior messages)`
        : locale === 'es'
          ? `(continuando la conversación · ${historyLen} mensajes previos)`
          : `(continuando a conversa · ${historyLen} mensagens anteriores)`
      : null;

  const base =
    locale === 'en'
      ? `Stub reply (no external provider): ${prompt.slice(0, 200)}`
      : locale === 'es'
        ? `Respuesta stub (sin provider externo): ${prompt.slice(0, 200)}`
        : `Resposta stub (sem provider externo): ${prompt.slice(0, 200)}`;

  return turnNote ? `${base}\n\n${turnNote}` : base;
}

function systemPromptFor(
  promptId: string,
  locale: 'pt-BR' | 'en' | 'es',
  citationsText: string,
): string {
  const lang =
    locale === 'en' ? 'English' : locale === 'es' ? 'Spanish' : 'Portuguese (Brazil)';
  const base = [
    'You are the Nexus One AI assistant. Follow tenant knowledge citations when present.',
    `Respond in ${lang}.`,
    'Do not invent policy numbers. If citations are empty, say so honestly.',
    `Active prompt mode: ${promptId}.`,
  ];
  if (promptId === 'nx.tickets.suggest_reply') {
    base.push(
      'Draft a professional customer-support reply the agent can send; keep it concise.',
    );
  }
  if (promptId === 'nx.finance.boleto') {
    base.push(
      'Use the finance playbook. Prefer citing overdue-boleto handling from knowledge excerpts.',
    );
  }
  if (citationsText) {
    base.push('Knowledge excerpts:\n' + citationsText);
  }
  return base.join('\n');
}

function buildChatMessages(input: {
  promptId: string;
  locale: 'pt-BR' | 'en' | 'es';
  prompt: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  citationsText: string;
}): ChatTurn[] {
  const system = systemPromptFor(input.promptId, input.locale, input.citationsText);
  const turns: ChatTurn[] = [{ role: 'system', content: system }];
  if (input.history.length > 0) {
    for (const m of input.history) {
      turns.push({ role: m.role, content: m.content });
    }
    const last = input.history[input.history.length - 1];
    if (!last || last.role !== 'user' || last.content !== input.prompt) {
      turns.push({ role: 'user', content: input.prompt });
    }
  } else {
    turns.push({ role: 'user', content: input.prompt });
  }
  return turns;
}

/** LLM via stub or OpenRouter — citations from KI when available. */
export function registerAiRoutes(
  app: FastifyInstance,
  metrics: MetricsRegistry,
  searchKnowledge: KnowledgeSearchFn,
  cfg: AppConfig,
): void {
  app.get('/api/v1/ai/prompts', async () => ({
    data: PROMPT_REGISTRY,
    provider: cfg.aiProvider,
    model: cfg.aiProvider === 'openrouter' ? cfg.openRouterModel : 'stub-v1',
    openrouter_configured: Boolean(cfg.openRouterApiKey),
  }));

  app.post('/api/v1/ai/completions', async (request, reply) => {
    const parsed = completionBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Invalid completion payload.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
        correlation_id: request.correlationId,
      });
    }

    const { prompt, prompt_id, conversation_id, locale, messages } = parsed.data;
    const promptMeta =
      PROMPT_REGISTRY.find((p) => p.id === (prompt_id ?? 'nx.generic.assist')) ??
      PROMPT_REGISTRY[1];
    const replyLocale = locale ?? 'pt-BR';
    const history = messages ?? [];
    const conversationId = conversation_id ?? randomUUID();

    metrics.incDomainOp();

    const citations = await searchKnowledge({
      query: prompt,
      tenantId: request.principal?.tenantId ?? '',
      userId: String(request.principal?.userId ?? ''),
      authorization: request.headers.authorization,
      correlationId: request.correlationId,
    });

    const citationsText = citations
      .map(
        (c, i) =>
          `[${i + 1}] ${c.title ?? c.source ?? 'source'}: ${c.excerpt ?? ''}`.trim(),
      )
      .join('\n');

    let answer: string;
    let provider: string = cfg.aiProvider;
    let model: string =
      cfg.aiProvider === 'openrouter' ? cfg.openRouterModel : 'stub-v1';

    if (cfg.aiProvider === 'openrouter') {
      try {
        const llm = await completeViaOpenRouter(cfg, {
          messages: buildChatMessages({
            promptId: promptMeta.id,
            locale: replyLocale,
            prompt,
            history,
            citationsText,
          }),
        });
        answer = llm.answer;
        provider = llm.provider;
        model = llm.model;
      } catch (err) {
        if (err instanceof OpenRouterError) {
          return reply.status(err.status >= 400 ? err.status : 502).send({
            message: err.message,
            error: err.code,
            correlation_id: request.correlationId,
          });
        }
        throw err;
      }
    } else {
      answer =
        promptMeta.id === 'nx.tickets.suggest_reply'
          ? stubTicketReply(prompt, replyLocale)
          : stubMultiTurnAware(prompt, replyLocale, history.length);
    }

    return {
      id: randomUUID(),
      conversation_id: conversationId,
      provider,
      model,
      prompt_id: promptMeta.id,
      prompt_version: promptMeta.version,
      answer,
      confidence:
        provider === 'openrouter'
          ? 0.7
          : promptMeta.id === 'nx.tickets.suggest_reply'
            ? 0.55
            : 0.42,
      citations,
      citations_source: 'knowledge-intelligence',
      locale: replyLocale,
      correlation_id: request.correlationId,
      tenant_id: request.principal?.tenantId,
      turns_received: history.length,
    };
  });
}
