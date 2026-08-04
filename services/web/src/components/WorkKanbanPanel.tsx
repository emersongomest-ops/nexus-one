"use client";

import {
  DragEvent,
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { NxModal } from "@/components/NxModal";
import { usePrefs } from "@/components/PrefsProvider";
import { ticketCardClassName } from "@/lib/ticketBorder3d";
import {
  ApiError,
  createBoard,
  createBoardCard,
  createBoardColumn,
  deleteBoardCard,
  deleteBoardColumn,
  fetchBoardDetail,
  fetchBoards,
  moveBoardCard,
  updateBoardCard,
  updateBoardColumn,
  type WorkBoard,
  type WorkCard,
  type WorkColumn,
} from "@/lib/api";

type PendingDelete =
  | { kind: "column"; id: string; name: string; cardCount: number }
  | { kind: "card"; id: string; name: string };

function NxIconEdit() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path
        d="M8.2 1.8 10.2 3.8 4.5 9.5H2.5V7.5L8.2 1.8zm.8-.8 1 1c.2.2.2.5 0 .7L9 3.7 7.3 2l.7-.7c.2-.2.5-.2.7 0z"
        fill="currentColor"
      />
    </svg>
  );
}

function NxIconClose() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path
        d="M2.4 2.4c.2-.2.5-.2.7 0L6 5.3l2.9-2.9c.2-.2.5-.2.7 0 .2.2.2.5 0 .7L6.7 6l2.9 2.9c.2.2.2.5 0 .7-.2.2-.5.2-.7 0L6 6.7 3.1 9.6c-.2.2-.5.2-.7 0-.2-.2-.2-.5 0-.7L5.3 6 2.4 3.1c-.2-.2-.2-.5 0-.7z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Work Kanban (ADR-NX-043) — boards/columns/cards with KB-YYYY-NNNN.
 * Distinct from ticket status columns (legacy ADR-NX-014).
 */
export function WorkKanbanPanel() {
  const { t } = usePrefs();
  const [boards, setBoards] = useState<WorkBoard[]>([]);
  const [boardId, setBoardId] = useState<string | null>(null);
  const [columns, setColumns] = useState<WorkColumn[]>([]);
  const [cards, setCards] = useState<WorkCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState<
    "low" | "normal" | "high" | "urgent"
  >("normal");
  const [newDueAt, setNewDueAt] = useState("");
  const [newColName, setNewColName] = useState("");
  const [newBoardName, setNewBoardName] = useState("");
  const [targetColumnId, setTargetColumnId] = useState("");
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [editingColumnId, setEditingColumnId] = useState<string | null>(null);
  const [columnDraft, setColumnDraft] = useState("");
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cardDraft, setCardDraft] = useState("");
  const columnInputRef = useRef<HTMLInputElement | null>(null);
  const cardInputRef = useRef<HTMLInputElement | null>(null);

  const sortColumns = useCallback(
    (list: WorkColumn[]) =>
      [...list].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)),
    [],
  );

  const reloadBoards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let list = await fetchBoards();
      if (list.length === 0) {
        const created = await createBoard({ name: "Work board" });
        list = [created.board];
      }
      setBoards(list);
      const active = boardId && list.some((b) => b.id === boardId) ? boardId : list[0]!.id;
      setBoardId(active);
      const detail = await fetchBoardDetail(active);
      setColumns(sortColumns(detail.columns));
      setCards(detail.cards);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsLoadFail);
    } finally {
      setLoading(false);
    }
  }, [boardId, sortColumns, t.ticketsLoadFail]);

  useEffect(() => {
    void reloadBoards();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once
  }, []);

  useEffect(() => {
    if (editingColumnId) {
      columnInputRef.current?.focus();
      columnInputRef.current?.select();
    }
  }, [editingColumnId]);

  useEffect(() => {
    if (editingCardId) {
      cardInputRef.current?.focus();
      cardInputRef.current?.select();
    }
  }, [editingCardId]);

  useEffect(() => {
    if (columns.length === 0) {
      setTargetColumnId("");
      return;
    }
    if (!columns.some((c) => c.id === targetColumnId)) {
      setTargetColumnId(columns[0]!.id);
    }
  }, [columns, targetColumnId]);

  async function refreshDetail(id: string) {
    const detail = await fetchBoardDetail(id);
    setColumns(sortColumns(detail.columns));
    setCards(detail.cards);
  }

  async function onCreateBoard(e: FormEvent) {
    e.preventDefault();
    const name = newBoardName.trim() || t.kanbanBoardNamePlaceholder;
    setPending(true);
    setError(null);
    try {
      const created = await createBoard({ name });
      setNewBoardName("");
      const list = await fetchBoards();
      setBoards(list);
      setBoardId(created.board.id);
      await refreshDetail(created.board.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsCreateFail);
    } finally {
      setPending(false);
    }
  }

  async function onCreateCard(e: FormEvent) {
    e.preventDefault();
    const columnId = targetColumnId || columns[0]?.id;
    if (!boardId || !columnId || !newTitle.trim()) return;
    setPending(true);
    setError(null);
    try {
      await createBoardCard(boardId, {
        column_id: columnId,
        title: newTitle.trim(),
        priority: newPriority,
        due_at: newDueAt.trim() ? new Date(newDueAt).toISOString() : null,
      });
      setNewTitle("");
      setNewPriority("normal");
      setNewDueAt("");
      await refreshDetail(boardId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsCreateFail);
    } finally {
      setPending(false);
    }
  }

  async function onCreateColumn(e: FormEvent) {
    e.preventDefault();
    if (!boardId || !newColName.trim()) return;
    setPending(true);
    setError(null);
    try {
      await createBoardColumn(boardId, {
        name: newColName.trim(),
        position: columns.length,
      });
      setNewColName("");
      await refreshDetail(boardId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsCreateFail);
    } finally {
      setPending(false);
    }
  }

  async function onMove(cardId: string, columnId: string) {
    if (!boardId) return;
    setPending(true);
    setError(null);
    try {
      const moved = await moveBoardCard(boardId, cardId, { column_id: columnId });
      setCards((prev) => prev.map((c) => (c.id === cardId ? moved : c)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsStatusFail);
    } finally {
      setPending(false);
    }
  }

  function startRenameColumn(col: WorkColumn) {
    setEditingColumnId(col.id);
    setColumnDraft(col.name);
  }

  async function commitRenameColumn(columnId: string) {
    if (!boardId) return;
    const next = columnDraft.replace(/\s+/g, " ").trim();
    const current = columns.find((c) => c.id === columnId);
    setEditingColumnId(null);
    if (!next || !current || next === current.name) return;
    setPending(true);
    setError(null);
    try {
      const updated = await updateBoardColumn(boardId, columnId, { name: next });
      setColumns((prev) => sortColumns(prev.map((c) => (c.id === columnId ? updated : c))));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsStatusFail);
    } finally {
      setPending(false);
    }
  }

  function requestDeleteColumn(columnId: string, name: string, cardCount: number) {
    if (cardCount > 0) {
      setError(`Mova ou exclua os cards da coluna "${name}" antes de removê-la.`);
      return;
    }
    setPendingDelete({ kind: "column", id: columnId, name, cardCount });
  }

  async function onDeleteColumn(columnId: string) {
    if (!boardId) return;
    setPending(true);
    setError(null);
    try {
      await deleteBoardColumn(boardId, columnId);
      setPendingDelete(null);
      await refreshDetail(boardId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsStatusFail);
    } finally {
      setPending(false);
    }
  }

  function startEditCard(card: WorkCard) {
    setEditingCardId(card.id);
    setCardDraft(card.title);
  }

  async function commitEditCard(cardId: string) {
    if (!boardId) return;
    const next = cardDraft.replace(/\s+/g, " ").trim();
    const current = cards.find((c) => c.id === cardId);
    setEditingCardId(null);
    if (!next || !current || next === current.title) return;
    setPending(true);
    setError(null);
    try {
      const updated = await updateBoardCard(boardId, cardId, { title: next });
      setCards((prev) => prev.map((c) => (c.id === cardId ? updated : c)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsStatusFail);
    } finally {
      setPending(false);
    }
  }

  function requestDeleteCard(cardId: string, title: string) {
    setPendingDelete({ kind: "card", id: cardId, name: title });
  }

  async function onDeleteCard(cardId: string) {
    if (!boardId) return;
    setPending(true);
    setError(null);
    try {
      await deleteBoardCard(boardId, cardId);
      setPendingDelete(null);
      setCards((prev) => prev.filter((c) => c.id !== cardId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsStatusFail);
    } finally {
      setPending(false);
    }
  }

  async function confirmPendingDelete() {
    if (!pendingDelete) return;
    if (pendingDelete.kind === "column") {
      await onDeleteColumn(pendingDelete.id);
      return;
    }
    await onDeleteCard(pendingDelete.id);
  }

  function onColumnKeyDown(e: KeyboardEvent<HTMLInputElement>, columnId: string) {
    if (e.key === "Enter") {
      e.preventDefault();
      void commitRenameColumn(columnId);
    }
    if (e.key === "Escape") {
      setEditingColumnId(null);
    }
  }

  function onCardKeyDown(e: KeyboardEvent<HTMLInputElement>, cardId: string) {
    if (e.key === "Enter") {
      e.preventDefault();
      void commitEditCard(cardId);
    }
    if (e.key === "Escape") {
      setEditingCardId(null);
    }
  }

  return (
    <section className="nx-panel" data-testid="work-kanban-panel">
      <header className="nx-panel__head">
        <span className="nx-eyebrow">{t.navKanban}</span>
        <h1>{t.kanbanTitle}</h1>
        <p className="nx-lede">{t.kanbanLede}</p>
      </header>

      {error ? (
        <p className="nx-error" data-testid="work-kanban-error">
          {error}
        </p>
      ) : null}

      {loading ? <p className="nx-loading">{t.loadingContext}</p> : null}

      {!loading ? (
        <div className="nx-work-kanban__toolbar">
          <div className="nx-work-kanban__toolbar-primary">
            <label className="nx-field nx-work-kanban__board-field">
              <span>{t.kanbanBoardLabel}</span>
              <select
                className="nx-select"
                value={boardId ?? ""}
                onChange={(e) => {
                  const next = e.target.value;
                  setBoardId(next);
                  void refreshDetail(next);
                }}
                disabled={!boardId || boards.length === 0}
                data-testid="work-board-select"
              >
                {boards.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <details className="nx-work-kanban__add">
            <summary>{t.kanbanAddMore}</summary>
            <div className="nx-work-kanban__add-body">
              <form className="nx-inline-form" onSubmit={onCreateBoard}>
                <input
                  className="nx-input-plain"
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  placeholder={t.kanbanBoardNamePlaceholder}
                  maxLength={80}
                  data-testid="work-board-name"
                />
                <button
                  type="submit"
                  className="nx-btn"
                  disabled={pending}
                  data-testid="work-board-create"
                >
                  {t.kanbanNewBoard}
                </button>
              </form>

              <form className="nx-inline-form" onSubmit={onCreateColumn}>
                <input
                  className="nx-input-plain"
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder={t.kanbanColumnPlaceholder}
                  maxLength={80}
                  data-testid="work-column-name"
                />
                <button
                  type="submit"
                  className="nx-btn"
                  disabled={pending || !newColName.trim() || !boardId}
                  data-testid="work-column-create"
                >
                  {t.kanbanNewColumn}
                </button>
              </form>

              <form className="nx-inline-form" onSubmit={onCreateCard}>
                {columns.length > 0 ? (
                  <label className="nx-field nx-field--inline">
                    <span className="nx-visually-hidden">{t.kanbanTargetColumn}</span>
                    <select
                      className="nx-select"
                      value={targetColumnId}
                      onChange={(e) => setTargetColumnId(e.target.value)}
                      data-testid="work-card-column"
                      aria-label={t.kanbanTargetColumn}
                    >
                      {columns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <input
                  className="nx-input-plain"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder={t.kanbanCardPlaceholder}
                  maxLength={255}
                  data-testid="work-card-title"
                />
                <select
                  className="nx-select"
                  value={newPriority}
                  onChange={(e) =>
                    setNewPriority(
                      e.target.value as "low" | "normal" | "high" | "urgent",
                    )
                  }
                  data-testid="work-card-priority"
                  aria-label="priority"
                >
                  <option value="low">low</option>
                  <option value="normal">normal</option>
                  <option value="high">high</option>
                  <option value="urgent">urgent</option>
                </select>
                <input
                  className="nx-input-plain"
                  type="datetime-local"
                  value={newDueAt}
                  onChange={(e) => setNewDueAt(e.target.value)}
                  data-testid="work-card-due"
                  aria-label="due"
                />
                <button
                  type="submit"
                  className="nx-btn nx-btn-primary"
                  disabled={pending || !newTitle.trim() || columns.length === 0}
                  data-testid="work-card-create"
                >
                  {t.kanbanNewCard}
                </button>
              </form>
            </div>
          </details>
        </div>
      ) : null}

      {!loading && columns.length === 0 ? (
        <p className="nx-work-kanban__empty" data-testid="work-kanban-no-columns">
          {t.kanbanNoColumnsHint}
        </p>
      ) : null}

      {!loading && columns.length > 0 ? (
        <div className="nx-ticket-kanban" data-testid="tickets-kanban">
          {columns.map((col) => {
            const colCards = cards
              .filter((c) => c.column_id === col.id)
              .sort((a, b) => a.position - b.position);
            return (
              <section
                key={col.id}
                className="nx-ticket-kanban__col"
                data-testid={`kanban-col-${col.id}`}
                data-drag-over={dragOverCol === col.id ? "true" : "false"}
                onDragOver={(e: DragEvent) => {
                  e.preventDefault();
                  setDragOverCol(col.id);
                }}
                onDragLeave={() =>
                  setDragOverCol((prev) => (prev === col.id ? null : prev))
                }
                onDrop={(e: DragEvent) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain") || dragCardId;
                  setDragCardId(null);
                  setDragOverCol(null);
                  if (!id) return;
                  const current = cards.find((c) => c.id === id);
                  if (current?.column_id === col.id) return;
                  void onMove(id, col.id);
                }}
              >
                <header>
                  {editingColumnId === col.id ? (
                    <input
                      ref={columnInputRef}
                      className="nx-ticket-kanban__col-rename"
                      value={columnDraft}
                      maxLength={80}
                      disabled={pending}
                      data-testid={`work-column-rename-${col.id}`}
                      onChange={(e) => setColumnDraft(e.target.value)}
                      onBlur={() => void commitRenameColumn(col.id)}
                      onKeyDown={(e) => onColumnKeyDown(e, col.id)}
                    />
                  ) : (
                    <h3>{col.name}</h3>
                  )}
                  <div className="nx-ticket-kanban__col-actions">
                    <span className="nx-mute">{colCards.length}</span>
                    <button
                      type="button"
                      className="nx-btn nx-btn-ghost nx-btn-xs"
                      disabled={pending}
                      aria-label={`Renomear coluna ${col.name}`}
                      data-testid={`work-column-edit-${col.id}`}
                      onClick={() => startRenameColumn(col)}
                    >
                      <NxIconEdit />
                    </button>
                    <button
                      type="button"
                      className="nx-btn nx-btn-ghost nx-btn-xs"
                      disabled={pending || colCards.length > 0}
                      aria-label={`Excluir coluna ${col.name}`}
                      title={
                        colCards.length > 0
                          ? "Esvazie a coluna antes de excluir"
                          : `Excluir coluna ${col.name}`
                      }
                      data-testid={`work-column-delete-${col.id}`}
                      onClick={() =>
                        requestDeleteColumn(col.id, col.name, colCards.length)
                      }
                    >
                      <NxIconClose />
                    </button>
                  </div>
                </header>
                <ul>
                  {colCards.length === 0 ? (
                    <li className="nx-ticket-kanban__empty-slot" aria-hidden="true">
                      Arraste cards aqui
                    </li>
                  ) : null}
                  {colCards.map((card) => (
                    <li key={card.id}>
                      <article
                        className={ticketCardClassName("nx-ticket-kanban__card")}
                        draggable={editingCardId !== card.id}
                        data-testid={`work-card-${card.id}`}
                        data-dragging={dragCardId === card.id ? "true" : "false"}
                        onDragStart={(e: DragEvent) => {
                          if (editingCardId === card.id) {
                            e.preventDefault();
                            return;
                          }
                          setDragCardId(card.id);
                          e.dataTransfer.setData("text/plain", card.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => setDragCardId(null)}
                      >
                        <div className="nx-ticket-kanban__card-head">
                          <strong>{card.number}</strong>
                          <div className="nx-ticket-kanban__card-actions">
                            <button
                              type="button"
                              className="nx-btn nx-btn-ghost nx-btn-xs"
                              disabled={pending}
                              aria-label={`Editar ${card.title}`}
                              data-testid={`work-card-edit-${card.id}`}
                              onClick={() => startEditCard(card)}
                            >
                              <NxIconEdit />
                            </button>
                            <button
                              type="button"
                              className="nx-btn nx-btn-ghost nx-btn-xs"
                              disabled={pending}
                              aria-label={`Excluir ${card.title}`}
                              data-testid={`work-card-delete-${card.id}`}
                              onClick={() =>
                                requestDeleteCard(card.id, card.title)
                              }
                            >
                              <NxIconClose />
                            </button>
                          </div>
                        </div>
                        {editingCardId === card.id ? (
                          <input
                            ref={cardInputRef}
                            className="nx-ticket-kanban__card-edit"
                            value={cardDraft}
                            maxLength={255}
                            disabled={pending}
                            data-testid={`work-card-rename-${card.id}`}
                            onChange={(e) => setCardDraft(e.target.value)}
                            onBlur={() => void commitEditCard(card.id)}
                            onKeyDown={(e) => onCardKeyDown(e, card.id)}
                          />
                        ) : (
                          <span className="nx-ticket-kanban__card-title">{card.title}</span>
                        )}
                        <span
                          className="nx-mute nx-work-card-meta"
                          data-testid={`work-card-meta-${card.id}`}
                        >
                          {card.priority ?? "normal"}
                          {card.due_at
                            ? ` · ${new Date(card.due_at).toLocaleDateString()}`
                            : ""}
                          {card.assignee_user_id
                            ? ` · #${card.assignee_user_id}`
                            : ""}
                        </span>
                        {card.ticket_id ? (
                          <em className="nx-mute" data-testid={`work-card-ticket-${card.id}`}>
                            ticket {card.ticket_id}
                          </em>
                        ) : null}
                        <label className="nx-ticket-kanban__move">
                          <span className="nx-visually-hidden">{t.filterStatus}</span>
                          <select
                            className="nx-select"
                            aria-label="Move"
                            value={card.column_id}
                            disabled={pending}
                            onChange={(e) => void onMove(card.id, e.target.value)}
                          >
                            {columns.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      </article>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}

      <NxModal
        open={pendingDelete !== null}
        title={
          pendingDelete?.kind === "card"
            ? t.kanbanDeleteCardTitle
            : t.kanbanDeleteColumnTitle
        }
        description={
          pendingDelete
            ? `${pendingDelete.name}. ${t.kanbanDeleteConfirmBody}`
            : undefined
        }
        onClose={() => {
          if (!pending) setPendingDelete(null);
        }}
        size="sm"
        testId="work-kanban-delete-modal"
      >
        <div className="nx-modal__footer">
          <button
            type="button"
            className="nx-btn nx-btn-ghost"
            disabled={pending}
            onClick={() => setPendingDelete(null)}
            data-testid="work-kanban-delete-cancel"
          >
            {t.kanbanCancel}
          </button>
          <button
            type="button"
            className="nx-btn nx-btn-primary"
            disabled={pending}
            onClick={() => void confirmPendingDelete()}
            data-testid="work-kanban-delete-confirm"
          >
            {t.kanbanConfirmDelete}
          </button>
        </div>
      </NxModal>
    </section>
  );
}
