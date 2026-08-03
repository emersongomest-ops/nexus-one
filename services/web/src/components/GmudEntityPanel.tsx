"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { NxModal } from "@/components/NxModal";
import { NxMultiPick, type NxMultiPickOption } from "@/components/NxMultiPick";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  advanceGmud,
  approveGmud,
  cancelGmud,
  createGmud,
  fetchApproverGroups,
  fetchChatDirectory,
  fetchGmud,
  fetchGmuds,
  fetchOpsSectors,
  fetchOpsTeams,
  fetchTickets,
  GMUD_STAGE_ORDER,
  patchGmud,
  type DirectoryPerson,
  type GmudPlanning,
  type GmudRow,
  type GmudStage,
  type NamedOrgGroup,
  type TicketRow,
} from "@/lib/api";

const EMPTY_PLANNING = (): GmudPlanning => ({
  what_why: "",
  scheduled_at: "",
  risk_level: "",
  impl_window: "",
  validation_window: "",
  rollback_plan: "",
  pre_tests: "",
  impacted_areas: "",
  user_impact_during: "",
  user_impact_after: "",
  end_users_impacts: "",
  post_verification: "",
  closing_notes: "",
});

function personLabel(p: DirectoryPerson): string {
  return p.name?.trim() || p.email?.trim() || `#${p.user_id}`;
}

function planningText(
  planning: GmudPlanning | undefined,
  key: keyof GmudPlanning,
): string {
  const v = planning?.[key];
  return typeof v === "string" && v.trim() ? v.trim() : "";
}

function expandApproverKeys(
  keys: string[],
  groups: NamedOrgGroup[],
): number[] {
  const ids = new Set<number>();
  for (const key of keys) {
    if (key.startsWith("g:")) {
      const gid = key.slice(2);
      const group = groups.find((g) => g.id === gid);
      for (const uid of group?.user_ids ?? []) {
        if (Number.isInteger(uid) && uid > 0) ids.add(uid);
      }
    } else if (key.startsWith("u:")) {
      const n = Number.parseInt(key.slice(2), 10);
      if (Number.isInteger(n) && n > 0) ids.add(n);
    }
  }
  return [...ids];
}

function buildPlanningPayload(form: GmudPlanning): GmudPlanning {
  const out: GmudPlanning = {};
  for (const [k, v] of Object.entries(form)) {
    if (typeof v === "string" && v.trim()) {
      out[k] = v.trim();
    }
  }
  return out;
}

/**
 * GMUD entity list + drawer (ADR-NX-043 Fatia F4).
 */
export function GmudEntityPanel() {
  const { t } = usePrefs();
  const [rows, setRows] = useState<GmudRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<GmudRow | null>(null);
  const [pending, setPending] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);

  const [groups, setGroups] = useState<NamedOrgGroup[]>([]);
  const [teams, setTeams] = useState<NamedOrgGroup[]>([]);
  const [sectors, setSectors] = useState<NamedOrgGroup[]>([]);
  const [directory, setDirectory] = useState<DirectoryPerson[]>([]);
  const [tickets, setTickets] = useState<TicketRow[]>([]);

  const [sectorId, setSectorId] = useState("");
  const [area, setArea] = useState("");
  const [planning, setPlanning] = useState<GmudPlanning>(EMPTY_PLANNING);
  const [approverKeys, setApproverKeys] = useState<string[]>([]);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [selectedImplUserKeys, setSelectedImplUserKeys] = useState<string[]>(
    [],
  );
  const [linkTicketId, setLinkTicketId] = useState("");
  const [linkCardId, setLinkCardId] = useState("");

  const stageLabel = useMemo(
    () =>
      ({
        aguardando_aprovacao: t.gmudStageAwaiting,
        aprovado: t.gmudStageApproved,
        analise: t.gmudStageAnalysis,
        desenvolvimento: t.gmudStageDevelopment,
        testes: t.gmudStageTesting,
        encerrada: t.gmudStageClosed,
        cancelada: t.gmudStageCancelled,
      }) satisfies Record<GmudStage, string>,
    [t],
  );

  const directoryMap = useMemo(() => {
    const map = new Map<number, DirectoryPerson>();
    for (const p of directory) map.set(p.user_id, p);
    for (const g of groups) {
      for (const u of g.users ?? []) {
        if (u.id && !map.has(u.id)) {
          map.set(u.id, {
            user_id: u.id,
            name: u.name,
            email: u.email,
          });
        }
      }
    }
    return map;
  }, [directory, groups]);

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
        const [g, tm, sec, dir, tk] = await Promise.all([
          fetchApproverGroups().catch(() => [] as NamedOrgGroup[]),
          fetchOpsTeams().catch(() => [] as NamedOrgGroup[]),
          fetchOpsSectors().catch(() => [] as NamedOrgGroup[]),
          fetchChatDirectory().catch(() => [] as DirectoryPerson[]),
          fetchTickets().catch(() => [] as TicketRow[]),
        ]);
        setGroups(g);
        setTeams(tm);
        setSectors(sec);
        setDirectory(dir);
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

  const teamMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const tm of teams) map.set(tm.id, tm.name);
    return map;
  }, [teams]);

  const approverOptions = useMemo((): NxMultiPickOption[] => {
    const opts: NxMultiPickOption[] = [];
    for (const g of groups) {
      opts.push({
        id: `g:${g.id}`,
        label: g.name,
        hint: t.orgGroupMembersCount.replace(
          "{n}",
          String(g.user_ids?.length ?? 0),
        ),
        group: t.approverGroupsTitle,
      });
    }
    for (const p of directory) {
      opts.push({
        id: `u:${p.user_id}`,
        label: personLabel(p),
        group: t.orgGroupMembers,
      });
    }
    return opts;
  }, [groups, directory, t]);

  const teamOptions = useMemo(
    (): NxMultiPickOption[] =>
      teams.map((tm) => ({ id: tm.id, label: tm.name })),
    [teams],
  );

  const implUserOptions = useMemo(
    (): NxMultiPickOption[] =>
      directory.map((p) => ({
        id: `u:${p.user_id}`,
        label: personLabel(p),
      })),
    [directory],
  );

  function resetCompose() {
    setSectorId("");
    setArea("");
    setPlanning(EMPTY_PLANNING());
    setApproverKeys([]);
    setSelectedTeamIds([]);
    setSelectedImplUserKeys([]);
  }

  async function openDetail(id: string) {
    try {
      setSelected(await fetchGmud(id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.ticketsLoadFail);
    }
  }

  function setPlanningField(key: keyof GmudPlanning, value: string) {
    setPlanning((prev) => ({ ...prev, [key]: value }));
  }

  function expandImplUserIds(keys: string[]): number[] {
    return keys
      .map((k) => Number.parseInt(k.startsWith("u:") ? k.slice(2) : k, 10))
      .filter((n) => Number.isInteger(n) && n > 0);
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const approverIds = expandApproverKeys(approverKeys, groups);
    if (!area.trim() || approverIds.length < 1) {
      setError(t.gmudValidationAreaApprovers);
      return;
    }
    setPending(true);
    try {
      const whatWhy =
        planningText(planning, "what_why") || planning.what_why?.toString() || "";
      const row = await createGmud({
        requesting_area: area.trim(),
        description: whatWhy,
        approver_user_ids: approverIds,
        impl_team_ids: selectedTeamIds,
        impl_user_ids: expandImplUserIds(selectedImplUserKeys),
        planning: buildPlanningPayload({
          ...planning,
          what_why: whatWhy || undefined,
        }),
      });
      setComposeOpen(false);
      resetCompose();
      await reload();
      setSelected(row);
      setError(null);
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

  function renderPlanningField(
    label: string,
    value: string,
    testId?: string,
  ) {
    return (
      <div className="nx-gmud-planning__row" data-testid={testId}>
        <span className="nx-gmud-planning__label">{label}</span>
        <p className="nx-gmud-planning__value">{value || t.gmudNoValue}</p>
      </div>
    );
  }

  const selectedPlanning = selected?.planning ?? {};
  const whatWhyDisplay =
    planningText(selectedPlanning, "what_why") ||
    selected?.description?.trim() ||
    "";

  return (
    <section className="nx-panel" data-testid="gmud-entity-panel">
      <header className="nx-panel__head">
        <span className="nx-eyebrow">{t.navGmud}</span>
        <h1>{t.gmudTitle}</h1>
        <p className="nx-lede">{t.gmudLede}</p>
        <button
          type="button"
          className="nx-btn nx-btn-primary"
          onClick={() => {
            resetCompose();
            setComposeOpen(true);
          }}
          data-testid="gmud-create-open"
        >
          {t.gmudCreateAction}
        </button>
      </header>
      {error ? (
        <p className="nx-error" data-testid="gmud-entity-error">
          {error}
        </p>
      ) : null}
      {loading ? <p className="nx-loading">{t.loadingContext}</p> : null}
      {!loading ? (
        <section
          className="nx-gmud-queue"
          data-testid="gmud-queue"
          aria-label={t.gmudQueueTitle}
        >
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
                    <em>{stageLabel[row.stage as GmudStage] ?? row.stage}</em>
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
        title={selected?.number ?? t.gmudTitle}
        variant="drawer"
        size="lg"
        testId="gmud-drawer"
      >
        {selected ? (
          <div className="nx-gmud-drawer" data-testid="gmud-detail">
            <header className="nx-gmud-drawer__head">
              <p className="nx-gmud-drawer__area">{selected.requesting_area}</p>
              <p className="nx-lede nx-gmud-drawer__summary">
                {whatWhyDisplay || t.gmudNoValue}
              </p>
            </header>

            <nav
              className="nx-gmud-stages"
              aria-label={t.gmudStagesTitle}
              data-testid="gmud-stages"
            >
              <ol className="nx-gmud-stages__list">
                {GMUD_STAGE_ORDER.map((stage) => {
                  const idx = GMUD_STAGE_ORDER.indexOf(
                    selected.stage as GmudStage,
                  );
                  const stageIdx = GMUD_STAGE_ORDER.indexOf(stage);
                  const isCurrent = selected.stage === stage;
                  const isPast =
                    selected.stage !== "cancelada" &&
                    idx >= 0 &&
                    stageIdx >= 0 &&
                    stageIdx < idx;
                  const isCancelled = selected.stage === "cancelada";
                  return (
                    <li
                      key={stage}
                      className="nx-gmud-stages__item"
                      data-state={
                        isCancelled
                          ? "cancelled"
                          : isCurrent
                            ? "current"
                            : isPast
                              ? "done"
                              : "todo"
                      }
                    >
                      <span className="nx-gmud-stages__dot" aria-hidden />
                      <span className="nx-gmud-stages__label">
                        {stageLabel[stage]}
                      </span>
                    </li>
                  );
                })}
              </ol>
              {selected.stage === "cancelada" ? (
                <p className="nx-gmud-stages__cancelled">{t.gmudStageCancelled}</p>
              ) : null}
            </nav>

            <section
              className="nx-gmud-drawer__section"
              data-testid="gmud-approvers"
            >
              <h3>{t.gmudApprovers}</h3>
              <ul className="nx-gmud-approver-list">
                {selected.approvers.map((a) => {
                  const person = directoryMap.get(a.user_id);
                  return (
                    <li
                      key={a.user_id}
                      className="nx-gmud-approver-list__item"
                      data-approved={a.approved ? "true" : "false"}
                    >
                      <span>
                        {person
                          ? personLabel(person)
                          : `#${a.user_id}`}
                      </span>
                      <em>
                        {a.approved
                          ? t.gmudApproverApproved
                          : t.gmudApproverPending}
                      </em>
                    </li>
                  );
                })}
              </ul>
            </section>

            {(selected.impl_team_ids?.length ?? 0) > 0 ||
            (selected.impl_user_ids?.length ?? 0) > 0 ? (
              <section className="nx-gmud-drawer__section">
                <h3>{t.gmudSectionPeople}</h3>
                {(selected.impl_team_ids?.length ?? 0) > 0 ? (
                  <p className="nx-gmud-drawer__tags">
                    <span className="nx-mute">{t.gmudImplTeams}: </span>
                    {selected.impl_team_ids
                      .map((id) => teamMap.get(id) ?? id)
                      .join(", ")}
                  </p>
                ) : null}
                {(selected.impl_user_ids?.length ?? 0) > 0 ? (
                  <p className="nx-gmud-drawer__tags">
                    <span className="nx-mute">{t.gmudImplUsers}: </span>
                    {selected.impl_user_ids
                      .map((id) => {
                        const p = directoryMap.get(id);
                        return p ? personLabel(p) : `#${id}`;
                      })
                      .join(", ")}
                  </p>
                ) : null}
              </section>
            ) : null}

            <section
              className="nx-gmud-drawer__section nx-gmud-planning"
              data-testid="gmud-planning"
            >
              <h3>{t.gmudPlanningTitle}</h3>
              <div className="nx-gmud-planning__grid">
                {renderPlanningField(
                  t.gmudWhatWhy,
                  whatWhyDisplay,
                  "gmud-plan-what-why",
                )}
                {renderPlanningField(
                  t.gmudScheduledAt,
                  planningText(selectedPlanning, "scheduled_at"),
                  "gmud-plan-scheduled",
                )}
                {renderPlanningField(
                  t.gmudRiskLevel,
                  planningText(selectedPlanning, "risk_level"),
                  "gmud-plan-risk",
                )}
                {renderPlanningField(
                  t.gmudImplWindow,
                  planningText(selectedPlanning, "impl_window"),
                )}
                {renderPlanningField(
                  t.gmudValidationWindow,
                  planningText(selectedPlanning, "validation_window"),
                )}
                {renderPlanningField(
                  t.gmudRollbackPlan,
                  planningText(selectedPlanning, "rollback_plan"),
                )}
                {renderPlanningField(
                  t.gmudPreTests,
                  planningText(selectedPlanning, "pre_tests"),
                )}
                {renderPlanningField(
                  t.gmudImpactedAreas,
                  planningText(selectedPlanning, "impacted_areas"),
                )}
                {renderPlanningField(
                  t.gmudUserImpactDuring,
                  planningText(selectedPlanning, "user_impact_during"),
                )}
                {renderPlanningField(
                  t.gmudUserImpactAfter,
                  planningText(selectedPlanning, "user_impact_after"),
                )}
                {renderPlanningField(
                  t.gmudEndUsersImpacts,
                  planningText(selectedPlanning, "end_users_impacts"),
                )}
                {renderPlanningField(
                  t.gmudPostVerification,
                  planningText(selectedPlanning, "post_verification"),
                )}
                {renderPlanningField(
                  t.gmudClosingNotes,
                  planningText(selectedPlanning, "closing_notes"),
                )}
              </div>
            </section>

            <section
              data-testid="gmud-links"
              className="nx-gmud-drawer__section nx-gmud-links"
            >
              <h3>{t.gmudSectionLinks}</h3>
              <p className="nx-mute">{t.gmudLinkedTickets}</p>
              <ul data-testid="gmud-linked-tickets" className="nx-gmud-links__list">
                {(selected.linked_ticket_ids ?? []).length === 0 ? (
                  <li className="nx-mute">{t.gmudNoValue}</li>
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
                  placeholder={t.gmudLinkTicketPlaceholder}
                  maxLength={64}
                  data-testid="gmud-link-ticket"
                />
                <button type="submit" className="nx-btn" disabled={pending}>
                  {t.gmudLinkTicket}
                </button>
              </form>
              <p className="nx-mute">{t.gmudLinkedCards}</p>
              <ul data-testid="gmud-linked-cards" className="nx-gmud-links__list">
                {(selected.linked_card_ids ?? []).length === 0 ? (
                  <li className="nx-mute">{t.gmudNoValue}</li>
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
                  placeholder={t.gmudLinkCardPlaceholder}
                  maxLength={64}
                  data-testid="gmud-link-card"
                />
                <button type="submit" className="nx-btn" disabled={pending}>
                  {t.gmudLinkCard}
                </button>
              </form>
            </section>

            <div className="nx-modal__footer nx-gmud-drawer__actions">
              <button
                type="button"
                className="nx-btn"
                disabled={pending}
                onClick={() => void runAction("approve")}
                data-testid="gmud-approve"
              >
                {t.gmudApprove}
              </button>
              <button
                type="button"
                className="nx-btn"
                disabled={pending}
                onClick={() => void runAction("advance")}
                data-testid="gmud-advance"
              >
                {t.gmudAdvance}
              </button>
              <button
                type="button"
                className="nx-btn nx-btn-ghost"
                disabled={pending}
                onClick={() => void runAction("cancel")}
                data-testid="gmud-cancel"
              >
                {t.gmudCancelAction}
              </button>
            </div>
          </div>
        ) : null}
      </NxModal>

      <NxModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title={t.gmudCreateTitle}
        size="xl"
        testId="gmud-compose"
      >
        <form className="nx-gmud-compose" onSubmit={onCreate}>
          <fieldset className="nx-gmud-compose__section">
            <legend>{t.gmudSectionRequest}</legend>
            {sectors.length > 0 ? (
              <label className="nx-field">
                <span>{t.gmudRequestingSector}</span>
                <select
                  className="nx-input-plain"
                  value={sectorId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSectorId(id);
                    const sec = sectors.find((s) => s.id === id);
                    if (sec) setArea(sec.name);
                  }}
                  data-testid="gmud-sector"
                >
                  <option value="">{t.gmudSectorPlaceholder}</option>
                  {sectors.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="nx-field">
              <span>{t.gmudRequestingArea}</span>
              <input
                value={area}
                onChange={(e) => setArea(e.target.value)}
                required
                maxLength={120}
                placeholder={t.gmudAreaManualHint}
                data-testid="gmud-area"
              />
            </label>
          </fieldset>

          <fieldset className="nx-gmud-compose__section">
            <legend>{t.gmudSectionPlanning}</legend>
            <label className="nx-field">
              <span>{t.gmudWhatWhy}</span>
              <textarea
                value={String(planning.what_why ?? "")}
                onChange={(e) => setPlanningField("what_why", e.target.value)}
                maxLength={4000}
                rows={4}
                data-testid="gmud-what-why"
              />
            </label>
            <div className="nx-gmud-compose__grid">
              <label className="nx-field">
                <span>{t.gmudScheduledAt}</span>
                <input
                  type="datetime-local"
                  value={String(planning.scheduled_at ?? "")}
                  onChange={(e) =>
                    setPlanningField("scheduled_at", e.target.value)
                  }
                  maxLength={64}
                  data-testid="gmud-scheduled-at"
                />
              </label>
              <label className="nx-field">
                <span>{t.gmudRiskLevel}</span>
                <select
                  className="nx-input-plain"
                  value={String(planning.risk_level ?? "")}
                  onChange={(e) =>
                    setPlanningField("risk_level", e.target.value)
                  }
                  data-testid="gmud-risk-level"
                >
                  <option value="">{t.gmudRiskUnset}</option>
                  <option value="low">{t.gmudRiskLow}</option>
                  <option value="medium">{t.gmudRiskMedium}</option>
                  <option value="high">{t.gmudRiskHigh}</option>
                </select>
              </label>
            </div>
            {(
              [
                ["impl_window", t.gmudImplWindow],
                ["validation_window", t.gmudValidationWindow],
                ["rollback_plan", t.gmudRollbackPlan],
                ["pre_tests", t.gmudPreTests],
                ["impacted_areas", t.gmudImpactedAreas],
                ["user_impact_during", t.gmudUserImpactDuring],
                ["user_impact_after", t.gmudUserImpactAfter],
                ["end_users_impacts", t.gmudEndUsersImpacts],
                ["post_verification", t.gmudPostVerification],
                ["closing_notes", t.gmudClosingNotes],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="nx-field">
                <span>{label}</span>
                <textarea
                  value={String(planning[key] ?? "")}
                  onChange={(e) => setPlanningField(key, e.target.value)}
                  maxLength={4000}
                  rows={2}
                />
              </label>
            ))}
          </fieldset>

          <fieldset className="nx-gmud-compose__section">
            <legend>{t.gmudSectionPeople}</legend>
            <label className="nx-field">
              <span>{t.gmudApprovers}</span>
              <p className="nx-lede nx-lede--soft">{t.gmudApproversHint}</p>
              <NxMultiPick
                options={approverOptions}
                selected={approverKeys}
                onChange={setApproverKeys}
                placeholder={t.gmudApproversPlaceholder}
                searchPlaceholder={t.gmudMultiPickSearch}
                emptyLabel={t.gmudMultiPickEmpty}
                testId="gmud-approvers-pick"
              />
            </label>
            <label className="nx-field">
              <span>{t.gmudImplTeams}</span>
              <NxMultiPick
                options={teamOptions}
                selected={selectedTeamIds}
                onChange={setSelectedTeamIds}
                placeholder={t.gmudImplTeamsPlaceholder}
                searchPlaceholder={t.gmudMultiPickSearch}
                emptyLabel={t.gmudMultiPickEmpty}
                testId="gmud-impl-teams-pick"
              />
            </label>
            <label className="nx-field">
              <span>{t.gmudImplUsers}</span>
              <NxMultiPick
                options={implUserOptions}
                selected={selectedImplUserKeys}
                onChange={setSelectedImplUserKeys}
                placeholder={t.gmudImplUsersPlaceholder}
                searchPlaceholder={t.gmudMultiPickSearch}
                emptyLabel={t.gmudMultiPickEmpty}
                testId="gmud-impl-users-pick"
              />
            </label>
          </fieldset>

          <div className="nx-modal__footer">
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              onClick={() => setComposeOpen(false)}
            >
              {t.accountsCancel}
            </button>
            <button
              type="submit"
              className="nx-btn nx-btn-primary"
              disabled={pending}
              data-testid="gmud-create"
            >
              {pending ? t.ticketsCreating : t.gmudCreateAction}
            </button>
          </div>
        </form>
      </NxModal>
    </section>
  );
}
