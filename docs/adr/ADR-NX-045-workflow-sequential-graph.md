# ADR-NX-045 — Workflow swimlane fixo vs grafo sequencial (R5-04)

## Status

Aceito — 2026-08-04

## Contexto

Auditoria R5 (`R5-04`, `AUDIT_2026-08-04_R5.md`): o canvas visual pode sugerir um fluxo
sequencial livre (estilo n8n / node graph), mas o **motor** permanece o modelo
ADR-NX-031:

1. **Evento** — nó âncora fixo (gatilho implícito / contexto de execução; não editável).
2. Lane **SE** — `when_all[]` (condições em AND; ordem só afeta UX, não semântica lógica).
3. Lane **ENTÃO** — `then_actions[]` (lista linear executada em ordem).
4. Lane **SENÃO** — `else_actions[]` (opcional; mesma semântica linear).

ADR-NX-034 entregou canvas swimlane + persistência SQLite. ADR-NX-038 entregou DnD de
reorder **dentro** de cada lane (sem misturar lanes nem criar arestas livres).

Gaps R5-04 confirmados:

- Paleta com `draggable` + `onClick` no mesmo elemento — clique frequentemente engolido
  pelo HTML5 DnD (fragilidade conhecida).
- Expectativa de usuário de "workflow sequencial" entre nós/lanes ≠ modelo real de
  swimlane fixo.

## Decisão

1. **Modelo vigente = swimlane fixo (Evento + SE / ENTÃO / SENÃO)**, **não** grafo
   sequencial livre: três colunas ligadas por setas de leitura; sem arestas
   customizáveis, sem nós fora de lane, sem branching visual além do else.
2. **Fatia B7 (esta micro-tarefa):** ADR explícito + correção de interação da paleta
   (handle de drag separado do botão "adicionar" — clique confiável sem competir com DnD).
3. **Epic futuro `D-WF-NOCODE`:** cadeia sequencial de nós / graph editor com
   `next` ou `edges` no workflow-engine + UI dedicada — **fora** de B7; candidato B8
   ou backlog pós-R5.

## Alternativas consideradas

| Opção | Prós | Contras | Veredito |
|-------|------|---------|----------|
| Implementar grafo livre agora | Atende expectativa n8n | Schema, engine, UI e testes grandes; fora do escopo R5 | **Rejeitada** nesta fatia |
| Remover DnD da paleta (só botões) | Simples | Perde affordance de arrastar blocos | **Rejeitada** — DnD é desejável |
| Swimlane + ADR + fix paleta | Alinha docs, motor e UX; entrega R5-04 mínimo | Graph sequencial fica residual | **Aceita** |

## Consequências

- UI e documentação alinhadas ao motor real; não fingir n8n completo.
- `D-WF-NOCODE` residual: swimlane interativo **OK**; graph sequencial = epic futuro
  (referência ADR-NX-045).
- B8 pode entregar fatia mínima (ex.: 2 nós encadeados em ordem explícita) **ou** defer
  se ADR + fix de paleta bastarem para fechar R5-04 no parecer.

## Referências

- ADR-NX-031, ADR-NX-034, ADR-NX-038
- `WorkflowsPanel.tsx` — canvas swimlane
- `projects/nexus-one/services/workflow-engine/` — `when_all` / `then_actions` / `else_actions`
