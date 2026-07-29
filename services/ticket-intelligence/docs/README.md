# Docs — ticket-intelligence

Stack: **Node (TypeScript)** · Fastify · SQLite (local).

Triagem, classificação, priorização, SLA, sugestões, sentimento.

Realtime: updates de ticket e presença de atendentes na room do chamado
(`tenant.{id}.ticket.{ticketId}`). Evento de domínio `ticket.sla_breached` (RN-TI-001)
emite no serviço; broadcast Reverb ainda no Core até proxy de rooms.

Observabilidade: `X-Correlation-Id`, `/health`, `/up`, `/metrics` (RNF-NX-005).
