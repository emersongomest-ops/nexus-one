"use client";

import { DragEvent, FormEvent, useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  createBoard,
  createBoardCard,
  createBoardColumn,
  fetchBoardDetail,
  fetchBoards,
  moveBoardCard,
  type WorkBoard,
  type WorkCard,
  type WorkColumn,
} from "@/lib/api";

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
  const [newColName, setNewColName] = useState("");
  const [dragCardId, setDragCardId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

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
      setColumns(
        [...detail.columns].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)),
      );
      setCards(detail.cards);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsLoadFail);
    } finally {
      setLoading(false);
    }
  }, [boardId, t.ticketsLoadFail]);

  useEffect(() => {
    void reloadBoards();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount once
  }, []);

  async function onCreateCard(e: FormEvent) {
    e.preventDefault();
    if (!boardId || !columns[0] || !newTitle.trim()) return;
    setPending(true);
    try {
      await createBoardCard(boardId, {
        column_id: columns[0].id,
        title: newTitle.trim(),
      });
      setNewTitle("");
      const detail = await fetchBoardDetail(boardId);
      setCards(detail.cards);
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
    try {
      await createBoardColumn(boardId, {
        name: newColName.trim(),
        position: columns.length,
      });
      setNewColName("");
      const detail = await fetchBoardDetail(boardId);
      setColumns(
        [...detail.columns].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsCreateFail);
    } finally {
      setPending(false);
    }
  }

  async function onMove(cardId: string, columnId: string) {
    if (!boardId) return;
    setPending(true);
    try {
      const moved = await moveBoardCard(boardId, cardId, { column_id: columnId });
      setCards((prev) => prev.map((c) => (c.id === cardId ? moved : c)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsStatusFail);
    } finally {
      setPending(false);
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
      {!loading && boards.length > 1 ? (
        <label className="nx-field">
          <span>Board</span>
          <select
            value={boardId ?? ""}
            onChange={(e) => {
              setBoardId(e.target.value);
              void fetchBoardDetail(e.target.value).then((d) => {
                setColumns(d.columns);
                setCards(d.cards);
              });
            }}
            data-testid="work-board-select"
          >
            {boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {!loading ? (
        <form className="nx-inline-form" onSubmit={onCreateColumn}>
          <input
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            placeholder="Nova coluna"
            maxLength={80}
            data-testid="work-column-name"
          />
          <button
            type="submit"
            className="nx-btn"
            disabled={pending || !newColName.trim()}
            data-testid="work-column-create"
          >
            Coluna
          </button>
        </form>
      ) : null}
      {!loading ? (
        <form className="nx-inline-form" onSubmit={onCreateCard}>
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={t.ticketsSubjectPlaceholder}
            maxLength={255}
            data-testid="work-card-title"
          />
          <button
            type="submit"
            className="nx-btn nx-btn-primary"
            disabled={pending || !newTitle.trim() || columns.length === 0}
            data-testid="work-card-create"
          >
            {t.ticketsCreate}
          </button>
        </form>
      ) : null}
      {!loading ? (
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
                  <h2>{col.name}</h2>
                  <span className="nx-mute">{colCards.length}</span>
                </header>
                <ul>
                  {colCards.map((card) => (
                    <li key={card.id}>
                      <article
                        className="nx-ticket-kanban__card"
                        draggable
                        data-testid={`work-card-${card.id}`}
                        onDragStart={(e: DragEvent) => {
                          setDragCardId(card.id);
                          e.dataTransfer.setData("text/plain", card.id);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => setDragCardId(null)}
                      >
                        <strong>{card.number}</strong>
                        <span>{card.title}</span>
                        {card.ticket_id ? (
                          <em className="nx-mute" data-testid={`work-card-ticket-${card.id}`}>
                            ticket {card.ticket_id}
                          </em>
                        ) : null}
                        <select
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
                      </article>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
