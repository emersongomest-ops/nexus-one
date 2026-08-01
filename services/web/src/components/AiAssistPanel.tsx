"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  canUseAiAssist,
  completeAi,
  fetchAiPrompts,
  type AiCitation,
  type AiPromptMeta,
} from "@/lib/api";

export function AiAssistPanel() {
  const { t, locale } = usePrefs();
  const allowed = canUseAiAssist();
  const [prompts, setPrompts] = useState<AiPromptMeta[]>([]);
  const [promptId, setPromptId] = useState("nx.tickets.suggest_reply");
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [citations, setCitations] = useState<AiCitation[]>([]);
  const [provider, setProvider] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const reload = useCallback(async () => {
    if (!allowed) return;
    try {
      const list = await fetchAiPrompts();
      setPrompts(list);
      setError(null);
      setPromptId((current) =>
        list.length > 0 && !list.some((p) => p.id === current)
          ? list[0].id
          : current,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.aiLoadFail);
    }
  }, [allowed, t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function onRun(e: FormEvent) {
    e.preventDefault();
    if (!allowed || !prompt.trim()) return;
    setPending(true);
    setError(null);
    try {
      const completion = await completeAi({
        prompt: prompt.trim(),
        promptId,
        locale,
      });
      setAnswer(completion.answer);
      setCitations(completion.citations ?? []);
      setProvider(completion.provider);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.aiRunFail);
    } finally {
      setPending(false);
    }
  }

  if (!allowed) {
    return (
      <section data-testid="ai-panel">
        <div className="nx-dash-head">
          <div>
            <p className="nx-dash-badge">{t.navAi}</p>
            <h1>{t.aiTitle}</h1>
            <p className="nx-lede">{t.aiForbidden}</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section data-testid="ai-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navAi}</p>
          <h1>{t.aiTitle}</h1>
          <p className="nx-lede">{t.aiLede}</p>
        </div>
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}

      <h2 className="nx-account-form__title">{t.aiPrompts}</h2>
      <ul className="nx-list" data-testid="ai-prompts">
        {prompts.length === 0 ? (
          <li className="nx-lede nx-lede--soft">{t.aiPromptsEmpty}</li>
        ) : (
          prompts.map((row) => (
            <li key={row.id} className="nx-list__item">
              <button
                type="button"
                className="nx-btn nx-btn-ghost"
                data-active={promptId === row.id ? "true" : "false"}
                data-testid={`ai-prompt-${row.id}`}
                onClick={() => setPromptId(row.id)}
              >
                {row.id}
              </button>
              <p className="nx-lede nx-lede--soft">
                v{row.version} · {row.description}
              </p>
            </li>
          ))
        )}
      </ul>

      <form
        className="nx-account-form"
        onSubmit={(e) => void onRun(e)}
        data-testid="ai-run-form"
      >
        <h2 className="nx-account-form__title">{t.aiTry}</h2>
        <label className="nx-field">
          <span>{t.aiPromptId}</span>
          <select
            className="nx-select"
            value={promptId}
            onChange={(e) => setPromptId(e.target.value)}
            data-testid="ai-prompt-select"
          >
            {(prompts.length > 0
              ? prompts
              : [{ id: promptId, version: "1", description: "" }]
            ).map((row) => (
              <option key={row.id} value={row.id}>
                {row.id}
              </option>
            ))}
          </select>
        </label>
        <label className="nx-field">
          <span>{t.aiPromptBody}</span>
          <textarea
            className="nx-input-plain"
            required
            rows={4}
            maxLength={4000}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t.aiPromptPlaceholder}
            data-testid="ai-prompt-body"
          />
        </label>
        <button
          type="submit"
          className="nx-btn nx-btn-primary"
          disabled={pending}
          data-testid="ai-run"
        >
          {pending ? t.aiRunning : t.aiRun}
        </button>
      </form>

      {answer ? (
        <div data-testid="ai-answer">
          <h2 className="nx-account-form__title">{t.aiAnswer}</h2>
          <p className="nx-lede nx-lede--soft">
            {t.aiProvider}: {provider || "stub"}
          </p>
          <pre className="nx-lede" style={{ whiteSpace: "pre-wrap" }}>
            {answer}
          </pre>
          {citations.length > 0 ? (
            <>
              <h3 className="nx-account-form__title">{t.ticketsCitations}</h3>
              <ul className="nx-list">
                {citations.map((c, i) => (
                  <li key={`${c.source ?? i}-${i}`} className="nx-list__item">
                    <strong>{c.title ?? c.source ?? t.ticketsCitationSource}</strong>
                    {c.excerpt ? (
                      <p className="nx-lede nx-lede--soft">{c.excerpt}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="nx-lede nx-lede--soft">{t.aiNoCitations}</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
