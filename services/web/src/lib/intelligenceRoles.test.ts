import { describe, expect, it } from "vitest";
import { dictionaries } from "./i18n";
import type { Locale } from "./prefs";

/**
 * T4 / ADR-NX-042 — Agente ≠ Base ≠ IA: titles must not collapse into one “agent” brand.
 */
describe("intelligenceRoles copy (T4)", () => {
  const locales: Locale[] = ["pt-BR", "en", "es"];

  for (const locale of locales) {
    it(`${locale}: three surfaces stay semantically distinct`, () => {
      const t = dictionaries[locale];

      expect(t.navAgent).toBeTruthy();
      expect(t.navKnowledge).toBeTruthy();
      expect(t.navAi).toBeTruthy();
      expect(new Set([t.navAgent, t.navKnowledge, t.navAi]).size).toBe(3);

      expect(t.agentTitle.toLowerCase()).not.toEqual(t.knowledgeTitle.toLowerCase());
      expect(t.agentTitle.toLowerCase()).not.toEqual(t.aiTitle.toLowerCase());
      expect(t.knowledgeTitle.toLowerCase()).not.toEqual(t.aiTitle.toLowerCase());

      expect(t.agentScopeNote.length).toBeGreaterThan(20);
      expect(t.knowledgeScopeNote.length).toBeGreaterThan(20);
      expect(t.aiScopeNote.length).toBeGreaterThan(20);

      // Base/Knowledge must not brand itself as the ticket Agent.
      expect(t.knowledgeTitle.toLowerCase()).not.toMatch(
        /agente de conhecimento|agente de conocimiento|knowledge agent/,
      );
      expect(t.knowledgeIngestTitle.toLowerCase()).not.toMatch(
        /publicar no agente|publicar al agente|publish to agent/,
      );
    });
  }

  it("pt-BR: Base de conhecimento + Agente de atendimento + Assistente IA", () => {
    const t = dictionaries["pt-BR"];
    expect(t.knowledgeTitle).toMatch(/Base de conhecimento/i);
    expect(t.agentTitle).toMatch(/Agente de atendimento/i);
    expect(t.aiTitle).toMatch(/Assistente IA/i);
  });
});
