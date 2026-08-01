import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { MetricsRegistry } from '@nexus-one/satellite-kit';
import { randomUUID } from 'node:crypto';
import type { KnowledgeSearchFn } from './kiSearch.js';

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

/** Stub LLM — citations from KI when available (honest empty if none). */
export function registerAiRoutes(
  app: FastifyInstance,
  metrics: MetricsRegistry,
  searchKnowledge: KnowledgeSearchFn,
): void {
  app.get('/api/v1/ai/prompts', async () => ({
    data: PROMPT_REGISTRY,
    provider: 'stub',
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

    const answer =
      promptMeta.id === 'nx.tickets.suggest_reply'
        ? stubTicketReply(prompt, replyLocale)
        : stubMultiTurnAware(prompt, replyLocale, history.length);

    const citations = await searchKnowledge({
      query: prompt,
      tenantId: request.principal?.tenantId ?? '',
      userId: String(request.principal?.userId ?? ''),
      authorization: request.headers.authorization,
      correlationId: request.correlationId,
    });

    return {
      id: randomUUID(),
      conversation_id: conversationId,
      provider: 'stub',
      model: 'stub-v1',
      prompt_id: promptMeta.id,
      prompt_version: promptMeta.version,
      answer,
      confidence: promptMeta.id === 'nx.tickets.suggest_reply' ? 0.55 : 0.42,
      citations,
      citations_source: 'knowledge-intelligence',
      locale: replyLocale,
      correlation_id: request.correlationId,
      tenant_id: request.principal?.tenantId,
      turns_received: history.length,
    };
  });
}
