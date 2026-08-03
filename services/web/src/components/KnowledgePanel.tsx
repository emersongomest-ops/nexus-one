"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  askKnowledgeAgent,
  canManageTenant,
  ingestKnowledgeDocument,
  listKnowledgeDocuments,
  type KnowledgeCitation,
  type KnowledgeContextPack,
  type KnowledgeDocSummary,
} from "@/lib/api";
import {
  KI_BODY_MAX,
  KI_FILE_MAX_BYTES,
  KI_TITLE_MAX,
  classifyKnowledgeFile,
  extractKnowledgeFromFile,
} from "@/lib/knowledgeFile";

/** Extension badge (no emoji) — best-effort from title suffix. */
function knowledgeDocExt(title: string): string {
  const ext = /\.([a-z0-9]{2,4})$/i.exec(title.trim())?.[1]?.toLowerCase();
  switch (ext) {
    case "pdf":
      return "PDF";
    case "doc":
    case "docx":
      return "DOC";
    case "xls":
    case "xlsx":
    case "csv":
      return "XLS";
    case "png":
    case "jpg":
    case "jpeg":
    case "gif":
    case "webp":
      return "IMG";
    case "md":
    case "txt":
    case "json":
    case "log":
      return "TXT";
    default:
      return "DOC";
  }
}

export function KnowledgePanel() {
  const { t } = usePrefs();
  const manage = canManageTenant();
  const [query, setQuery] = useState("");
  const [citations, setCitations] = useState<KnowledgeCitation[]>([]);
  const [contextPack, setContextPack] = useState<KnowledgeContextPack | null>(
    null,
  );
  const [mode, setMode] = useState("");
  const [backend, setBackend] = useState("");
  const [showPack, setShowPack] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [imageDesc, setImageDesc] = useState("");
  const [visibleToUsers, setVisibleToUsers] = useState(false);
  const [pendingFileKind, setPendingFileKind] = useState<"text" | "image" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [docs, setDocs] = useState<KnowledgeDocSummary[]>([]);
  const [docsError, setDocsError] = useState<string | null>(null);

  const loadDocs = useCallback(async () => {
    try {
      const res = await listKnowledgeDocuments(50);
      setDocs(res.data);
      setDocsError(null);
    } catch (err) {
      setDocsError(err instanceof ApiError ? err.message : t.knowledgeDocsFail);
    }
  }, [t]);

  const runAsk = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (!trimmed) return;
      setPending(true);
      try {
        const res = await askKnowledgeAgent(trimmed, 8);
        setCitations(res.citations);
        setContextPack(res.context_pack);
        setMode(res.mode);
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
    void loadDocs();
  }, [loadDocs]);

  async function onAsk(e: FormEvent) {
    e.preventDefault();
    await runAsk(query);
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
      if (!title.trim())
        setTitle(file.name.replace(/\.[^.]+$/, "").slice(0, KI_TITLE_MAX));
      setPending(true);
      setNotice(t.knowledgeOcrRunning);
      try {
        const extracted = await extractKnowledgeFromFile(file, imageDesc);
        if (!extracted.ok) {
          setError(
            extracted.code === "empty"
              ? t.knowledgeFileEmpty
              : t.knowledgeFileReadFail,
          );
          return;
        }
        if (!title.trim()) setTitle(extracted.titleSuggestion);
        setBody(extracted.body);
        setNotice(t.knowledgeOcrOk.replace("{name}", extracted.fileName));
      } catch {
        setError(t.knowledgeOcrFail);
      } finally {
        setPending(false);
      }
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
              : extracted.code === "bad_magic"
                ? t.knowledgeFileBadMagic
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

  async function onPublish(e: FormEvent) {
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
        visibleToUsers,
      });
      setTitle("");
      setBody("");
      setImageDesc("");
      setVisibleToUsers(false);
      setPendingFileKind(null);
      if (fileInput) fileInput.value = "";
      setNotice(t.knowledgeIngestOk);
      await Promise.all([runAsk(query || nextTitle), loadDocs()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.knowledgeIngestFail);
    } finally {
      setPending(false);
    }
  }

  return (
    <section data-testid="knowledge-panel" className="nx-knowledge">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navKnowledge}</p>
          <h1>{t.knowledgeTitle}</h1>
          <p className="nx-lede">{t.knowledgeLede}</p>
          <p className="nx-lede nx-lede--soft" data-testid="panel-role-note">
            {t.knowledgeScopeNote}
          </p>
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

      <div className="nx-knowledge-shell">
        <section className="nx-knowledge-zone" data-testid="knowledge-retrieve">
          <h2 className="nx-knowledge-zone__title">{t.knowledgeSearch}</h2>
          <form className="nx-knowledge-search" onSubmit={onAsk}>
            <input
              className="nx-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.knowledgeSearchPlaceholder}
              maxLength={500}
              data-testid="knowledge-search"
              aria-label={t.knowledgeSearch}
            />
            <button
              type="submit"
              className="nx-btn nx-btn-primary"
              disabled={pending || !query.trim()}
              data-testid="knowledge-search-submit"
            >
              {t.knowledgeSearch}
            </button>
            {mode || backend ? (
              <span className="nx-panel-meta nx-lede--soft" data-testid="knowledge-mode">
                {mode ? `${t.knowledgeMode}: ${mode}` : null}
                {mode && backend ? " · " : null}
                {backend ? `backend: ${backend}` : null}
              </span>
            ) : null}
          </form>

          <div data-testid="knowledge-citations">
            <h3 className="nx-knowledge-zone__subtitle">{t.knowledgeCitationsTitle}</h3>
            {citations.length === 0 && !pending ? (
              <div className="nx-empty nx-empty--compact">
                <p className="nx-empty__title">{t.knowledgeEmpty}</p>
                <p className="nx-empty__hint">{t.knowledgeEmptyHint}</p>
              </div>
            ) : citations.length === 0 ? null : (
              <ol className="nx-list">
                {citations.map((c, i) => (
                  <li key={c.chunk_id} className="nx-list__item">
                    <strong>
                      [{i + 1}] {c.title}
                    </strong>
                    <p className="nx-lede nx-lede--soft">{c.excerpt}</p>
                  </li>
                ))}
              </ol>
            )}
            {contextPack && !contextPack.empty ? (
              <div className="nx-knowledge-context">
                <button
                  type="button"
                  className="nx-btn"
                  data-testid="knowledge-context-toggle"
                  onClick={() => setShowPack((v) => !v)}
                >
                  {showPack ? t.knowledgeHideContext : t.knowledgeShowContext}
                </button>
                {showPack ? (
                  <pre
                    className="nx-knowledge-context__pack"
                    data-testid="knowledge-context-pack"
                  >
                    {contextPack.text}
                  </pre>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        <section className="nx-knowledge-zone" data-testid="knowledge-docs-list">
          <h2 className="nx-knowledge-zone__title">{t.knowledgeDocsTitle}</h2>
          {docsError ? (
            <p className="nx-error" role="alert">
              {docsError}
            </p>
          ) : docs.length === 0 ? (
            <div className="nx-empty nx-empty--compact">
              <p className="nx-empty__title">{t.knowledgeDocsEmpty}</p>
              <p className="nx-empty__hint">{t.knowledgeEmptyHint}</p>
            </div>
          ) : (
            <ul className="nx-knowledge-docs" data-testid="knowledge-docs-grid">
              {docs.map((d) => (
                <li key={d.id} className="nx-knowledge-doc">
                  <span className="nx-knowledge-doc__ext" aria-hidden>
                    {knowledgeDocExt(d.title)}
                  </span>
                  <div className="nx-knowledge-doc__body">
                    <strong className="nx-knowledge-doc__title" title={d.title}>
                      {d.title}
                    </strong>
                    <div className="nx-knowledge-doc__meta">
                      <span
                        className="nx-status-pill"
                        data-status={d.approved ? "open" : undefined}
                      >
                        {d.approved ? t.knowledgeDocsApproved : t.knowledgeDocsDraft}
                      </span>
                      {d.visible_to_users ? (
                        <span className="nx-status-pill">{t.knowledgeVisibleToUsers}</span>
                      ) : null}
                      <span className="nx-lede nx-lede--soft">
                        {t.knowledgeDocsVersion.replace("{n}", String(d.version))}
                        {" · "}
                        {new Date(d.created_at).toLocaleDateString()}
                        {d.expires_at
                          ? ` · exp ${new Date(d.expires_at).toLocaleDateString()}`
                          : null}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {manage ? (
          <form
            className="nx-knowledge-publish"
            onSubmit={onPublish}
            data-testid="knowledge-ingest-form"
          >
            <h2 className="nx-knowledge-zone__title">{t.knowledgeIngestTitle}</h2>
            <p className="nx-field-hint">{t.knowledgePublishHint}</p>
            <label className="nx-field">
              <span>{t.knowledgeFileLabel}</span>
              <input
                type="file"
                name="knowledge-file"
                accept=".txt,.md,.csv,.tsv,.json,.log,.pdf,.docx,.xlsx,.png,.jpg,.jpeg,.webp,.gif,text/plain,text/csv,text/markdown,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/png,image/jpeg,image/webp,image/gif"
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
                  rows={3}
                  maxLength={KI_BODY_MAX}
                  value={imageDesc}
                  onChange={(e) => setImageDesc(e.target.value)}
                  data-testid="knowledge-file-image-desc"
                />
                <span className="nx-lede nx-lede--soft">{t.knowledgeOcrHint}</span>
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
            <label className="nx-field nx-field--check">
              <input
                type="checkbox"
                checked={visibleToUsers}
                onChange={(e) => setVisibleToUsers(e.target.checked)}
                data-testid="knowledge-visible-to-users"
              />
              <span>{t.knowledgeVisibleToUsers}</span>
            </label>
            <p className="nx-lede nx-lede--soft">{t.knowledgeLimitsHint}</p>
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
          <p className="nx-lede nx-lede--soft nx-knowledge-shell__readonly">
            {t.knowledgeReadonly}
          </p>
        )}
      </div>
    </section>
  );
}
