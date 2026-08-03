import { describe, expect, it } from "vitest";
import { buildKnowledgeQuery, buildSuggestReplyPrompt } from "./agentHub";

describe("agentHub D-KI-AGENT / ADR-NX-042", () => {
  it("builds capped knowledge query from ticket fields", () => {
    expect(
      buildKnowledgeQuery({
        subject: "POS fora",
        theme: "technical",
        description: "sem rede",
      }),
    ).toBe("POS fora technical sem rede");
    expect(buildKnowledgeQuery({})).toBe("");
    expect(buildKnowledgeQuery({ subject: "a".repeat(250) }).length).toBe(200);
  });

  it("builds suggest prompt and appends knowledge pack", () => {
    const base = buildSuggestReplyPrompt({
      subject: "Boleto",
      theme: "billing",
      status: "open",
      description: "422",
    });
    expect(base).toContain("Assunto: Boleto");
    expect(base).toContain("Tema: billing");
    expect(base).not.toContain("Contexto da base");

    const withKb = buildSuggestReplyPrompt(
      { subject: "Boleto", theme: "billing", status: "open", description: "422" },
      "  citation pack  ",
    );
    expect(withKb).toContain("Contexto da base de conhecimento:");
    expect(withKb).toContain("citation pack");
  });
});
