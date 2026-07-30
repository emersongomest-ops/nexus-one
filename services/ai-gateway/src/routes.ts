import { z } from 'zod';
import type { FastifyInstance } from 'fastify';
import type { MetricsRegistry } from '@nexus-one/satellite-kit';
import { randomUUID } from 'node:crypto';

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

const completionBody = z.object({
  prompt: z.string().trim().min(1).max(4000),
  prompt_id: z.string().trim().min(1).max(120).optional(),
  conversation_id: z.string().trim().min(1).max(120).optional(),
});

/** Stub provider — no outbound LLM HTTP (SSRF/cost guard). */
export function registerAiRoutes(app: FastifyInstance, metrics: MetricsRegistry): void {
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

    const { prompt, prompt_id, conversation_id } = parsed.data;
    const promptMeta =
      PROMPT_REGISTRY.find((p) => p.id === (prompt_id ?? 'nx.generic.assist')) ??
      PROMPT_REGISTRY[1];

    metrics.incDomainOp();

    const answer =
      promptMeta.id === 'nx.tickets.suggest_reply'
        ? [
            'Olá — obrigado pelo contato.',
            '',
            'Entendi o contexto do chamado e já priorizei a análise no tenant ativo.',
            'Enquanto validamos, pode confirmar: horário do incidente, impacto (usuários/loja) e se há workaround?',
            '',
            'Assim que tivermos o diagnóstico, atualizo este ticket com próximos passos.',
            '',
            `[stub · trecho do prompt: ${prompt.slice(0, 120)}]`,
          ].join('\n')
        : `Resposta stub (sem provider externo): ${prompt.slice(0, 200)}`;

    return {
      id: randomUUID(),
      conversation_id: conversation_id ?? randomUUID(),
      provider: 'stub',
      model: 'stub-v1',
      prompt_id: promptMeta.id,
      prompt_version: promptMeta.version,
      answer,
      confidence: promptMeta.id === 'nx.tickets.suggest_reply' ? 0.55 : 0.42,
      citations: [
        {
          source:
            promptMeta.id === 'nx.tickets.suggest_reply'
              ? 'policy://tenant/cs-desk'
              : 'policy://tenant/financial',
          title:
            promptMeta.id === 'nx.tickets.suggest_reply'
              ? 'Playbook CS desk (stub)'
              : 'Política financeira (stub)',
          excerpt:
            promptMeta.id === 'nx.tickets.suggest_reply'
              ? 'Sugestões de resposta devem ser revisadas por humano antes do envio.'
              : 'Respostas financeiras exigem citação de playbook.',
        },
      ],
      correlation_id: request.correlationId,
      tenant_id: request.principal?.tenantId,
    };
  });
}
