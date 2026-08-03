"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { NxModal } from "@/components/NxModal";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  advanceGmud,
  approveGmud,
  cancelGmud,
  createGmud,
  fetchApproverGroups,
  fetchGmud,
  fetchGmuds,
  fetchOpsTeams,
  fetchTickets,
  patchGmud,
  type GmudRow,
  type NamedOrgGroup,
  type TicketRow,
} from "@/lib/api";

/**
 * GMUD entity list + drawer (ADR-NX-043).
 * Replaces legacy ticket-status=gmud queue for new work.
 */
export function GmudEntityPanel() {
  const { t } = usePrefs();
  const [rows, setRows] = useState<GmudRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<GmudRow | null>(null);
  const [pending, setPending] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [area, setArea] = useState("");
  const [description, setDescription] = useState("");
  const [groups, setGroups] = useState<NamedOrgGroup[]>([]);
  const [teams, setTeams] = useState<NamedOrgGroup[]>([]);
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [extraApproverIds, setExtraApproverIds] = useState("");
  const [linkTicketId, setLinkTicketId] = useState("");
  const [linkCardId, setLinkCardId] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await fetchGmuds());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsLoadFail);
    } finally {
      setLoading(false);
    }
  }, [t.ticketsLoadFail]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    void (async () => {
      try {
        const [g, tm, tk] = await Promise.all([
          fetchApproverGroups().catch(() => [] as NamedOrgGroup[]),
          fetchOpsTeams().catch(() => [] as NamedOrgGroup[]),
          fetchTickets().catch(() => [] as TicketRow[]),
        ]);
        setGroups(g);
        setTeams(tm);
        setTickets(tk);
      } catch {
        /* directory optional on compose */
      }
    })();
  }, []);

  const ticketLabel = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of tickets) {
      map.set(row.id, row.number ?? row.id);
    }
    return map;
  }, [tickets]);

  async function openDetail(id: string) {
    try {
      setSelected(await fetchGmud(id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsLoadFail);
    }
  }

  function expandApproverIds(): number[] {
    const ids = new Set<number>();
    for (const gid of selectedGroupIds) {
      const group = groups.find((g) => g.id === gid);
      for (const uid of group?.user_ids ?? []) {
        if (Number.isInteger(uid) && uid > 0) ids.add(uid);
      }
    }
    for (const raw of extraApproverIds.split(/[,\s]+/)) {
      const n = Number.parseInt(raw, 10);
      if (Number.isInteger(n) && n > 0) ids.add(n);
    }
    return [...ids];
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const ids = expandApproverIds();
    if (!area.trim() || ids.length < 1) {
      setError("Área e ≥1 aprovador (grupo e/ou user) obrigatórios.");
      return;
    }
    setPending(true);
    try {
      const row = await createGmud({
        requesting_area: area.trim(),
        description: description.trim(),
        approver_user_ids: ids,
        impl_team_ids: selectedTeamIds,
      });
      setComposeOpen(false);
      setArea("");
      setDescription("");
      setSelectedGroupIds([]);
      setSelectedTeamIds([]);
      setExtraApproverIds("");
      await reload();
      setSelected(row);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsCreateFail);
    } finally {
      setPending(false);
    }
  }

  async function runAction(kind: "approve" | "advance" | "cancel") {
    if (!selected) return;
    setPending(true);
    try {
      const next =
        kind === "approve"
          ? await approveGmud(selected.id)
          : kind === "advance"
            ? await advanceGmud(selected.id)
            : await cancelGmud(selected.id);
      setSelected(next);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsStatusFail);
    } finally {
      setPending(false);
    }
  }

  async function onLinkTicket(e: FormEvent) {
    e.preventDefault();
    if (!selected || !linkTicketId.trim()) return;
    const id = linkTicketId.trim();
    const resolved =
      tickets.find((tk) => tk.id === id || tk.number === id)?.id ?? id;
    setPending(true);
    try {
      const next = await patchGmud(selected.id, {
        linked_ticket_ids: [
          ...new Set([...(selected.linked_ticket_ids ?? []), resolved]),
        ],
      });
      setSelected(next);
      setLinkTicketId("");
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsStatusFail);
    } finally {
      setPending(false);
    }
  }

  async function onLinkCard(e: FormEvent) {
    e.preventDefault();
    if (!selected || !linkCardId.trim()) return;
    setPending(true);
    try {
      const next = await patchGmud(selected.id, {
        linked_card_ids: [
          ...new Set([...(selected.linked_card_ids ?? []), linkCardId.trim()]),
        ],
      });
      setSelected(next);
      setLinkCardId("");
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsStatusFail);
    } finally {
      setPending(false);
    }
  }

  function toggleId(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  return (
    <section className="nx-panel" data-testid="gmud-entity-panel">
      <header className="nx-panel__head">
        <span className="nx-eyebrow">{t.navGmud}</span>
        <h1>{t.gmudTitle}</h1>
        <p className="nx-lede">{t.gmudLede}</p>
        <button
          type="button"
          className="nx-btn nx-btn-primary"
          onClick={() => setComposeOpen(true)}
          data-testid="gmud-create-open"
        >
          {t.ticketsCreate}
        </button>
      </header>
      {error ? (
        <p className="nx-error" data-testid="gmud-entity-error">
          {error}
        </p>
      ) : null}
      {loading ? <p className="nx-loading">{t.loadingContext}</p> : null}
      {!loading ? (
        <section className="nx-gmud-queue" data-testid="gmud-queue" aria-label={t.gmudQueueTitle}>
          <header className="nx-gmud-queue__head">
            <h2>{t.gmudQueueTitle}</h2>
            <span className="nx-mute">{rows.length}</span>
          </header>
          {rows.length === 0 ? (
            <p className="nx-lede" data-testid="gmud-queue-empty">
              {t.gmudQueueEmpty}
            </p>
          ) : (
            <ul className="nx-gmud-queue__list">
              {rows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className="nx-gmud-queue__item"
                    data-testid={`gmud-queue-${row.id}`}
                    data-selected={selected?.id === row.id ? "true" : "false"}
                    onClick={() => void openDetail(row.id)}
                  >
                    <strong>{row.number}</strong>
                    <span>{row.requesting_area}</span>
                    <em>{row.stage}</em>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      <NxModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.number ?? "GMUD"}
        variant="drawer"
        testId="gmud-drawer"
      >
        {selected ? (
          <div className="nx-gmud-drawer" data-testid="gmud-detail">
            <p>
              <strong>{selected.requesting_area}</strong>
            </p>
            <p className="nx-lede">{selected.description || "—"}</p>
            <p data-testid="gmud-stage">Stage: {selected.stage}</p>
            <ul data-testid="gmud-approvers">
              {selected.approvers.map((a) => (
                <li key={a.user_id}>
                  user {a.user_id}: {a.approved ? "approved" : "pending"}
                </li>
              ))}
            </ul>

            <section data-testid="gmud-links" className="nx-gmud-links">
              <h3>Links</h3>
              <p className="nx-mute">Tickets</p>
              <ul data-testid="gmud-linked-tickets">
                {(selected.linked_ticket_ids ?? []).length === 0 ? (
                  <li className="nx-mute">—</li>
                ) : (
                  (selected.linked_ticket_ids ?? []).map((id) => (
                    <li key={id}>
                      <code>{ticketLabel.get(id) ?? id}</code>
                    </li>
                  ))
                )}
              </ul>
              <form className="nx-inline-form" onSubmit={onLinkTicket}>
                <input
                  value={linkTicketId}
                  onChange={(e) => setLinkTicketId(e.target.value)}
                  placeholder="TK-… ou id"
                  maxLength={64}
                  data-testid="gmud-link-ticket"
                />
                <button type="submit" className="nx-btn" disabled={pending}>
                  Link ticket
                </button>
              </form>
              <p className="nx-mute">Cards</p>
              <ul data-testid="gmud-linked-cards">
                {(selected.linked_card_ids ?? []).length === 0 ? (
                  <li className="nx-mute">—</li>
                ) : (
                  (selected.linked_card_ids ?? []).map((id) => (
                    <li key={id}>
                      <code>{id}</code>
                    </li>
                  ))
                )}
              </ul>
              <form className="nx-inline-form" onSubmit={onLinkCard}>
                <input
                  value={linkCardId}
                  onChange={(e) => setLinkCardId(e.target.value)}
                  placeholder="card id"
                  maxLength={64}
                  data-testid="gmud-link-card"
                />
                <button type="submit" className="nx-btn" disabled={pending}>
                  Link card
                </button>
              </form>
            </section>

            <div className="nx-modal__footer">
              <button
                type="button"
                className="nx-btn"
                disabled={pending}
                onClick={() => void runAction("approve")}
                data-testid="gmud-approve"
              >
                Approve
              </button>
              <button
                type="button"
                className="nx-btn"
                disabled={pending}
                onClick={() => void runAction("advance")}
                data-testid="gmud-advance"
              >
                Advance
              </button>
              <button
                type="button"
                className="nx-btn nx-btn-ghost"
                disabled={pending}
                onClick={() => void runAction("cancel")}
                data-testid="gmud-cancel"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </NxModal>

      <NxModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title={t.gmudTitle}
        testId="gmud-compose"
      >
        <form onSubmit={onCreate}>
          <label className="nx-field">
            <span>Requesting area</span>
            <input
              value={area}
              onChange={(e) => setArea(e.target.value)}
              required
              maxLength={120}
              data-testid="gmud-area"
            />
          </label>
          <label className="nx-field">
            <span>Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={8000}
              rows={4}
              data-testid="gmud-description"
            />
          </label>
          <fieldset className="nx-field" data-testid="gmud-approver-groups">
            <legend>Grupos aprovadores</legend>
            {groups.length === 0 ? (
              <p className="nx-mute">Nenhum grupo — use user ids.</p>
            ) : (
              groups.map((g) => (
                <label key={g.id} className="nx-check">
                  <input
                    type="checkbox"
                    checked={selectedGroupIds.includes(g.id)}
                    onChange={() =>
                      setSelectedGroupIds((prev) => toggleId(prev, g.id))
                    }
                  />
                  <span>
                    {g.name}{" "}
                    <em className="nx-mute">({g.user_ids.length})</em>
                  </span>
                </label>
              ))
            )}
          </fieldset>
          <fieldset className="nx-field" data-testid="gmud-impl-teams">
            <legend>Equipes implantação</legend>
            {teams.length === 0 ? (
              <p className="nx-mute">Nenhuma equipe.</p>
            ) : (
              teams.map((tm) => (
                <label key={tm.id} className="nx-check">
                  <input
                    type="checkbox"
                    checked={selectedTeamIds.includes(tm.id)}
                    onChange={() =>
                      setSelectedTeamIds((prev) => toggleId(prev, tm.id))
                    }
                  />
                  <span>{tm.name}</span>
                </label>
              ))
            )}
          </fieldset>
          <label className="nx-field">
            <span>Aprovadores extra (user ids)</span>
            <input
              value={extraApproverIds}
              onChange={(e) => setExtraApproverIds(e.target.value)}
              placeholder="7, 12"
              data-testid="gmud-approvers-input"
            />
          </label>
          <div className="nx-modal__footer">
            <button type="button" className="nx-btn nx-btn-ghost" onClick={() => setComposeOpen(false)}>
              {t.accountsCancel}
            </button>
            <button
              type="submit"
              className="nx-btn nx-btn-primary"
              disabled={pending}
              data-testid="gmud-create"
            >
              {pending ? t.ticketsCreating : t.ticketsCreate}
            </button>
          </div>
        </form>
      </NxModal>
    </section>
  );
}
