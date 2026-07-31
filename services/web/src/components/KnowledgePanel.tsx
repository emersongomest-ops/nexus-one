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
import {
  KI_BODY_MAX,
  KI_FILE_MAX_BYTES,
  KI_TITLE_MAX,
  classifyKnowledgeFile,
  extractKnowledgeFromFile,
} from "@/lib/knowledgeFile";

export function KnowledgePanel() {
  const { t } = usePrefs();
  const manage = canManageTenant();
  const [query, setQuery] = useState("boleto");
  const [hits, setHits] = useState<KnowledgeHit[]>([]);
  const [backend, setBackend] = useState<string>("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageDesc, setImageDesc] = useState("");
  const [pendingFileKind, setPendingFileKind] = useState<"text" | "image" | null>(
    null,
  );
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

  async function onFileChange(file: File | null) {
    setError(null);
    setNotice(null);
    if (!file) {
      setPendingFileKind(null);
      return;
    }
    if (file.size > KI_FILE_MAX_BYTES) {
      setError(t.knowledgeFileTooLarge);
      setPendingFileKind(null);
      return;
    }
    const kind = classifyKnowledgeFile(file.name);
    if (kind === "unsupported") {
      setError(t.knowledgeFileUnsupported);
      setPendingFileKind(null);
      return;
    }
    if (kind === "image") {
      setPendingFileKind("image");
      if (!title.trim()) setTitle(file.name.replace(/\.[^.]+$/, "").slice(0, KI_TITLE_MAX));
      return;
    }
    const extracted = await extractKnowledgeFromFile(file);
    if (!extracted.ok) {
      setError(
        extracted.code === "too_large"
          ? t.knowledgeFileTooLarge
          : extracted.code === "unsupported"
            ? t.knowledgeFileUnsupported
            : extracted.code === "empty"
              ? t.knowledgeFileEmpty
              : t.knowledgeFileReadFail,
      );
      setPendingFileKind(null);
      return;
    }
    setPendingFileKind("text");
    if (!title.trim()) setTitle(extracted.titleSuggestion);
    setBody(extracted.body);
    setNotice(t.knowledgeFileLoaded.replace("{name}", extracted.fileName));
  }

  async function onIngest(e: FormEvent) {
    e.preventDefault();
    if (!manage) return;
    setPending(true);
    setNotice(null);
    setError(null);
    try {
      const fileInput = (e.target as HTMLFormElement).elements.namedItem(
        "knowledge-file",
      ) as HTMLInputElement | null;
      const file = fileInput?.files?.[0] ?? null;
      let nextTitle = title.trim();
      let nextBody = body.trim();

      if (file && classifyKnowledgeFile(file.name) === "image") {
        const extracted = await extractKnowledgeFromFile(file, imageDesc);
        if (!extracted.ok) {
          setError(
            extracted.code === "empty"
              ? t.knowledgeFileEmpty
              : t.knowledgeFileReadFail,
          );
          setPending(false);
          return;
        }
        if (!nextTitle) nextTitle = extracted.titleSuggestion;
        nextBody = extracted.body;
        setTitle(nextTitle);
        setBody(nextBody);
      }

      if (nextBody.length > KI_BODY_MAX) {
        setError(t.knowledgeBodyTooLong);
        setPending(false);
        return;
      }
      await ingestKnowledgeDocument({
        title: nextTitle.slice(0, KI_TITLE_MAX),
        body: nextBody,
        approved: true,
      });
      setTitle("");
      setBody("");
      setImageDesc("");
      setPendingFileKind(null);
      if (fileInput) fileInput.value = "";
      setNotice(t.knowledgeIngestOk);
      await runSearch(query || nextTitle);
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
          <p className="nx-lede nx-lede--soft">{t.knowledgeLimitsHint}</p>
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
          maxLength={200}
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
            <span>{t.knowledgeFileLabel}</span>
            <input
              type="file"
              name="knowledge-file"
              accept=".txt,.md,.csv,.tsv,.json,.log,.png,.jpg,.jpeg,.webp,.gif,text/plain,text/csv,text/markdown,image/png,image/jpeg,image/webp,image/gif"
              className="nx-input-plain"
              data-testid="knowledge-file"
              onChange={(e) => void onFileChange(e.target.files?.[0] ?? null)}
            />
            <span className="nx-lede nx-lede--soft">{t.knowledgeFileHint}</span>
          </label>
          {pendingFileKind === "image" ? (
            <label className="nx-field">
              <span>{t.knowledgeFileImageDesc}</span>
              <textarea
                className="nx-input-plain"
                required
                rows={3}
                maxLength={KI_BODY_MAX}
                value={imageDesc}
                onChange={(e) => setImageDesc(e.target.value)}
                data-testid="knowledge-file-image-desc"
              />
            </label>
          ) : null}
          <label className="nx-field">
            <span>
              {t.knowledgeDocTitle} ({title.length}/{KI_TITLE_MAX})
            </span>
            <input
              className="nx-input-plain"
              required
              maxLength={KI_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="knowledge-doc-title"
            />
          </label>
          <label className="nx-field">
            <span>
              {t.knowledgeDocBody} ({body.length}/{KI_BODY_MAX})
            </span>
            <textarea
              className="nx-input-plain"
              required
              rows={5}
              maxLength={KI_BODY_MAX}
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
