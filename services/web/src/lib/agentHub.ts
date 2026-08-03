/** Prompt builders for Ticket + Knowledge + AI agent hub (D-KI-AGENT / ADR-NX-042). */

export type AgentTicketContext = {
  subject?: string | null;
  theme?: string | null;
  status?: string | null;
  description?: string | null;
};

/** Lexical/retrieve query derived from ticket fields (capped for KI). */
export function buildKnowledgeQuery(
  ticket: AgentTicketContext,
  maxLen = 200,
): string {
  const raw = [ticket.subject, ticket.theme, ticket.description]
    .map((p) => (p ?? "").trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!raw) return "";
  return raw.length <= maxLen ? raw : raw.slice(0, maxLen);
}

/** LLM prompt for nx.tickets.suggest_reply including optional knowledge pack. */
export function buildSuggestReplyPrompt(
  ticket: AgentTicketContext,
  knowledgePackText?: string | null,
): string {
  const blocks = [
    `Assunto: ${ticket.subject ?? ""}`,
    `Tema: ${ticket.theme ?? "general"}`,
    `Status: ${ticket.status ?? ""}`,
    `Descrição: ${ticket.description ?? ""}`,
  ];
  const pack = (knowledgePackText ?? "").trim();
  if (pack) {
    blocks.push("", "Contexto da base de conhecimento:", pack.slice(0, 4000));
  }
  return blocks.join("\n");
}
