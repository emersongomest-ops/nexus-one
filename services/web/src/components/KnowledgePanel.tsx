"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  canManageTenant,
  ingestKnowledgeDocument,
  searchKnowledge,
  type KnowledgeHit,
} from "@/lib/api";

export function KnowledgePanel() {
  const { t } = usePrefs();
  const manage = canManageTenant();
  const [query, setQuery] = useState("boleto");
  const [hits, setHits] = useState<KnowledgeHit[]>([]);
  const [backend, setBackend] = useState<string>("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const runSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (!trimmed) return;
      setPending(true);
      try {
        const res = await searchKnowledge(trimmed);
        setHits(res.data);
        setBackend(res.backend);
        setError(null);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : t.knowledgeSearchFail);
      } finally {
        setPending(false);
      }
    },
    [t],
  );

  useEffect(() => {
    void runSearch("boleto");
  }, [runSearch]);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    await runSearch(query);
  }

  async function onIngest(e: FormEvent) {
    e.preventDefault();
    if (!manage) return;
    setPending(true);
    setNotice(null);
    try {
      await ingestKnowledgeDocument({
        title: title.trim(),
        body: body.trim(),
        approved: true,
      });
      setTitle("");
      setBody("");
      setNotice(t.knowledgeIngestOk);
      await runSearch(query || title);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.knowledgeIngestFail);
    } finally {
      setPending(false);
    }
  }

  return (
    <section data-testid="knowledge-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navKnowledge}</p>
          <h1>{t.knowledgeTitle}</h1>
          <p className="nx-lede">{t.knowledgeLede}</p>
        </div>
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="nx-notice" role="status">
          {notice}
        </p>
      ) : null}

      <form className="nx-filters" onSubmit={onSearch}>
        <input
          className="nx-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.knowledgeSearchPlaceholder}
          data-testid="knowledge-search"
        />
        <button
          type="submit"
          className="nx-btn nx-btn-primary"
          disabled={pending}
          data-testid="knowledge-search-submit"
        >
          {t.knowledgeSearch}
        </button>
        {backend ? (
          <span className="nx-lede nx-lede--soft">backend: {backend}</span>
        ) : null}
      </form>

      <ul className="nx-list" data-testid="knowledge-hits">
        {hits.length === 0 ? (
          <li className="nx-lede nx-lede--soft">{t.knowledgeEmpty}</li>
        ) : (
          hits.map((hit) => (
            <li key={hit.id} className="nx-list__item">
              <strong>{hit.title}</strong>
              <p className="nx-lede nx-lede--soft">{hit.excerpt}</p>
            </li>
          ))
        )}
      </ul>

      {manage ? (
        <form
          className="nx-account-form"
          onSubmit={onIngest}
          data-testid="knowledge-ingest-form"
        >
          <h2 className="nx-account-form__title">{t.knowledgeIngestTitle}</h2>
          <label className="nx-field">
            <span>{t.knowledgeDocTitle}</span>
            <input
              className="nx-input-plain"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="knowledge-doc-title"
            />
          </label>
          <label className="nx-field">
            <span>{t.knowledgeDocBody}</span>
            <textarea
              className="nx-input-plain"
              required
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              data-testid="knowledge-doc-body"
            />
          </label>
          <button
            type="submit"
            className="nx-btn nx-btn-primary"
            disabled={pending}
            data-testid="knowledge-ingest-submit"
          >
            {t.knowledgeIngest}
          </button>
        </form>
      ) : (
        <p className="nx-lede nx-lede--soft">{t.knowledgeReadonly}</p>
      )}
    </section>
  );
}
