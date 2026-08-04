"use client";

import {
  DragEvent,
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import type Echo from "laravel-echo";
import { NxModal } from "@/components/NxModal";
import { usePrefs } from "@/components/PrefsProvider";
import { userFacingApiMessage } from "@/lib/userFacingError";
import { ticketCardClassName } from "@/lib/ticketBorder3d";
import {
  ApiError,
  canUseAiAssist,
  createTicket,
  ensureDemoTicketsForTenant,
  fetchChatDirectory,
  fetchGmuds,
  fetchOpsSectors,
  fetchOpsTeams,
  fetchTicketDashboard,
  fetchTicketDetail,
  fetchTickets,
  markTicketSlaBreach,
  enqueueNotification,
  replyToTicket,
  searchKnowledge,
  suggestTicketReply,
  updateTicketStatus,
  updateTicket,
  type AiCitation,
  type DirectoryPerson,
  type GmudRow,
  type NamedOrgGroup,
  type TicketDashboard,
  type TicketMessage,
  type TicketRow,
  type TicketTheme,
} from "@/lib/api";
import {
  buildKnowledgeQuery,
  buildSuggestReplyPrompt,
} from "@/lib/agentHub";
import { createEchoClient, ticketChannel } from "@/lib/echo";
import { getAccessToken, getTenantId, getTenants } from "@/lib/session";

const THEMES: TicketTheme[] = [
  "general",
  "billing",
  "technical",
  "onboarding",
  "other",
];

/** Legacy filter/board values; `gmud` status is back-compat only (ADR-NX-043). */
const STATUSES = ["open", "gmud", "sla_breached", "closed"] as const;
/** Status transitions from list/drawer — do not create new `gmud` tickets. */
const MUTABLE_STATUSES = ["open", "sla_breached", "closed"] as const;
const KANBAN_COLUMNS = ["open", "gmud", "sla_breached", "closed"] as const;
const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

/**
 * @deprecated Prefer WorkKanbanPanel / GmudEntityPanel (ADR-NX-043).
 * `kanban`/`gmud` modes kept for residual tests only — not mounted in workspace nav.
 */
export type TicketsPanelMode = "list" | "kanban" | "gmud";

function ticketNumber(row: TicketRow): string {
  return row.number ?? `#${row.id.slice(-8).toUpperCase()}`;
}

function exportTicketsCsv(rows: TicketRow[]): void {
  const header = [
    "number",
    "id",
    "subject",
    "theme",
    "status",
    "description",
    "sla_due_at",
  ];
  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [
        ticketNumber(r),
        r.id,
        JSON.stringify(r.subject ?? ""),
        r.theme ?? "",
        r.status,
        JSON.stringify(r.description ?? ""),
        r.sla_due_at ?? "",
      ].join(","),
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nexus-tickets-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function TicketsPanel({ mode = "list" }: { mode?: TicketsPanelMode }) {
  const { t, locale } = usePrefs();
  const [rows, setRows] = useState<TicketRow[]>([]);
  const [dash, setDash] = useState<TicketDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [theme, setTheme] = useState<TicketTheme>("general");
  const [team, setTeam] = useState("");
  const [area, setArea] = useState("");
  const [composeTeamId, setComposeTeamId] = useState("");
  const [composeSectorId, setComposeSectorId] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    "all" | (typeof STATUSES)[number]
  >("all");
  const [themeFilter, setThemeFilter] = useState<"all" | TicketTheme>("all");
  const [teamFilter, setTeamFilter] = useState("");
  const [areaFilter, setAreaFilter] = useState("");
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [slaPending, setSlaPending] = useState<string | null>(null);
  const [statusPending, setStatusPending] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<TicketRow | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [reply, setReply] = useState("");
  const [replyPending, setReplyPending] = useState(false);
  const [aiPending, setAiPending] = useState(false);
  const [kbPending, setKbPending] = useState(false);
  const [citations, setCitations] = useState<AiCitation[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [directory, setDirectory] = useState<DirectoryPerson[]>([]);
  const [opsTeams, setOpsTeams] = useState<NamedOrgGroup[]>([]);
  const [opsSectors, setOpsSectors] = useState<NamedOrgGroup[]>([]);
  const [draggedTicketId, setDraggedTicketId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<(typeof STATUSES)[number] | null>(null);
  const [presenceCount, setPresenceCount] = useState<number | null>(null);
  const [presenceLabel, setPresenceLabel] = useState<string>("");
  const [linkedGmuds, setLinkedGmuds] = useState<GmudRow[]>([]);
  const showAi = canUseAiAssist();

  useEffect(() => {
    void Promise.all([
      fetchOpsTeams().catch(() => [] as NamedOrgGroup[]),
      fetchOpsSectors().catch(() => [] as NamedOrgGroup[]),
    ]).then(([teams, sectors]) => {
      setOpsTeams(teams);
      setOpsSectors(sectors);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setLinkedGmuds([]);
      return;
    }
    void fetchGmuds()
      .then((list) =>
        setLinkedGmuds(
          list.filter((g) => (g.linked_ticket_ids ?? []).includes(selectedId)),
        ),
      )
      .catch(() => setLinkedGmuds([]));
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) {
      setPresenceCount(null);
      setPresenceLabel("");
      return;
    }
    const token = getAccessToken();
    const tenantId = getTenantId();
    if (!token || !tenantId || !process.env.NEXT_PUBLIC_REVERB_KEY) {
      setPresenceCount(null);
      setPresenceLabel(t.ticketsPresenceOffline);
      return;
    }

    let cancelled = false;
    let echo: Echo<"reverb"> | null = null;
    const channelName = ticketChannel(tenantId, selectedId);

    try {
      echo = createEchoClient({ accessToken: token, tenantId });
      const channel = echo.join(channelName);
      channel
        .here((users: unknown[]) => {
          if (!cancelled) {
            setPresenceCount(users.length);
            setPresenceLabel(
              t.ticketsPresenceCount.replace("{count}", String(users.length)),
            );
          }
        })
        .joining(() => {
          if (cancelled) return;
          setPresenceCount((n) => {
            const next = (n ?? 0) + 1;
            setPresenceLabel(
              t.ticketsPresenceCount.replace("{count}", String(next)),
            );
            return next;
          });
        })
        .leaving(() => {
          if (cancelled) return;
          setPresenceCount((n) => {
            const next = Math.max(0, (n ?? 1) - 1);
            setPresenceLabel(
              t.ticketsPresenceCount.replace("{count}", String(next)),
            );
            return next;
          });
        })
        .error(() => {
          if (!cancelled) {
            setPresenceCount(null);
            setPresenceLabel(t.ticketsPresenceOffline);
          }
        });
    } catch {
      setPresenceCount(null);
      setPresenceLabel(t.ticketsPresenceOffline);
    }

    return () => {
      cancelled = true;
      try {
        echo?.leave(channelName);
        echo?.disconnect();
      } catch {
        /* ignore */
      }
    };
  }, [selectedId, t.ticketsPresenceCount, t.ticketsPresenceOffline]);

  const themeLabel = (value: string) => {
    const map: Record<string, string> = {
      general: t.ticketThemeGeneral,
      billing: t.ticketThemeBilling,
      technical: t.ticketThemeTechnical,
      onboarding: t.ticketThemeOnboarding,
      other: t.ticketThemeOther,
    };
    return map[value] ?? value;
  };

  const statusLabel = (value: string) => {
    const map: Record<string, string> = {
      open: t.statusOpen,
      gmud: t.statusGmud,
      sla_breached: t.statusSlaBreached,
      closed: t.statusClosed,
    };
    return map[value] ?? value;
  };

  const activeSlug = () => {
    const id = getTenantId();
    return getTenants().find((row) => row.id === id)?.slug;
  };

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [list, dashboard] = await Promise.all([
        ensureDemoTicketsForTenant(activeSlug()),
        fetchTicketDashboard().catch(() => null),
      ]);
      setRows(list);
      setDash(dashboard);
      setError(null);
    } catch (err) {
      try {
        const [list, dashboard] = await Promise.all([
          fetchTickets(),
          fetchTicketDashboard().catch(() => null),
        ]);
        setRows(list);
        setDash(dashboard);
        setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsLoadFail);
      } catch (listErr) {
        setError(
          listErr instanceof ApiError ? listErr.message : t.ticketsLoadFail,
        );
        setRows([]);
        setDash(null);
      }
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Resolves "who opened this ticket" (created_by is just a numeric id) — best-effort, a
  // directory fetch failure just means the id shows raw instead of a name.
  useEffect(() => {
    fetchChatDirectory("tenant")
      .then(setDirectory)
      .catch(() => setDirectory([]));
  }, []);

  const resolvePerson = useCallback(
    (userId: number | null | undefined): DirectoryPerson | null => {
      if (userId == null) return null;
      return directory.find((p) => p.user_id === userId) ?? null;
    },
    [directory],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const teamQ = teamFilter.trim().toLowerCase();
    const areaQ = areaFilter.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (themeFilter !== "all" && (row.theme ?? "general") !== themeFilter) {
        return false;
      }
      if (teamQ && (row.team ?? "").toLowerCase() !== teamQ) return false;
      if (areaQ && (row.area ?? "").toLowerCase() !== areaQ) return false;
      if (!q) return true;
      const hay = [
        ticketNumber(row),
        row.subject ?? "",
        row.title ?? "",
        row.description ?? "",
        row.team ?? "",
        row.area ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [rows, statusFilter, themeFilter, teamFilter, areaFilter, query]);

  const gmudQueue = useMemo(
    () => filtered.filter((row) => row.status === "gmud"),
    [filtered],
  );

  const panelMeta = useMemo(() => {
    if (mode === "kanban") {
      return { badge: t.navKanban, title: t.kanbanTitle, lede: t.kanbanLede };
    }
    if (mode === "gmud") {
      return { badge: t.navGmud, title: t.gmudTitle, lede: t.gmudLede };
    }
    return { badge: t.navTickets, title: t.ticketsTitle, lede: t.ticketsLede };
  }, [mode, t]);

  const openDetail = useCallback(
    async (ticketId: string) => {
      setSelectedId(ticketId);
      setReply("");
      setCitations([]);
      setDetailLoading(true);
      try {
        const payload = await fetchTicketDetail(ticketId);
        setDetail(payload.ticket);
        setMessages(payload.messages);
        setError(null);
      } catch (err) {
        setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsLoadFail);
      } finally {
        setDetailLoading(false);
      }
    },
    [t],
  );

  function closeDetail() {
    setSelectedId(null);
    setDetail(null);
    setMessages([]);
    setReply("");
    setCitations([]);
    setDetailLoading(false);
  }

  function resetCompose() {
    setSubject("");
    setDescription("");
    setTheme("general");
    setTeam("");
    setArea("");
    setComposeTeamId("");
    setComposeSectorId("");
    setComposeOpen(false);
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    const value = subject.trim();
    if (!value) return;
    setPending(true);
    try {
      const created = await createTicket({
        subject: value,
        description: description.trim(),
        theme,
        team: team.trim() || null,
        area: area.trim() || null,
      });
      resetCompose();
      setSelectedId(created.id);
      setDetail(created);
      setMessages([]);
      await reload();
      await openDetail(created.id);
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsCreateFail);
    } finally {
      setPending(false);
    }
  }

  async function onSlaBreach(ticketId: string) {
    setSlaPending(ticketId);
    try {
      await markTicketSlaBreach(ticketId);
      try {
        await enqueueNotification({
          channel: "email",
          template: "ticket_sla_breached",
          idempotencyKey: `sla:${ticketId}`,
        });
      } catch {
        /* SLA already persisted; notification is best-effort */
      }
      await reload();
      if (selectedId === ticketId) await openDetail(ticketId);
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsSlaFail);
    } finally {
      setSlaPending(null);
    }
  }

  async function onStatusChange(next: (typeof STATUSES)[number]) {
    if (!selectedId || !detail) return;
    setStatusPending(true);
    try {
      const updated = await updateTicketStatus(selectedId, next);
      setDetail(updated);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsStatusFail);
    } finally {
      setStatusPending(false);
    }
  }

  async function onKanbanMove(
    ticketId: string,
    next: (typeof STATUSES)[number],
  ) {
    setStatusPending(true);
    try {
      const updated = await updateTicketStatus(ticketId, next);
      if (selectedId === ticketId) setDetail(updated);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsStatusFail);
    } finally {
      setStatusPending(false);
    }
  }

  // Native HTML5 drag-and-drop — no extra dependency needed for "drag a card between
  // columns"; the <select> in each card stays as the accessible/no-JS fallback.
  function onCardDragStart(e: DragEvent, ticketId: string) {
    setDraggedTicketId(ticketId);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", ticketId);
    document.body.classList.add("nx-dragging");
  }

  function onCardDragEnd() {
    setDraggedTicketId(null);
    setDragOverCol(null);
    document.body.classList.remove("nx-dragging");
  }

  function onColumnDragOver(e: DragEvent, col: (typeof STATUSES)[number]) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverCol !== col) setDragOverCol(col);
  }

  function onColumnDragLeave(col: (typeof STATUSES)[number]) {
    setDragOverCol((prev) => (prev === col ? null : prev));
  }

  function onColumnDrop(e: DragEvent, col: (typeof STATUSES)[number]) {
    e.preventDefault();
    const ticketId = e.dataTransfer.getData("text/plain") || draggedTicketId;
    setDraggedTicketId(null);
    setDragOverCol(null);
    if (!ticketId) return;
    const current = filtered.find((row) => row.id === ticketId)?.status;
    if (current === col) return;
    void onKanbanMove(ticketId, col);
  }

  async function onPriorityChange(next: (typeof PRIORITIES)[number]) {
    if (!selectedId || !detail) return;
    setStatusPending(true);
    try {
      const updated = await updateTicket(selectedId, { priority: next });
      setDetail(updated);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsStatusFail);
    } finally {
      setStatusPending(false);
    }
  }

  async function onAssigneeChange(raw: string) {
    if (!selectedId || !detail) return;
    const trimmed = raw.trim();
    const assignee =
      trimmed === "" ? null : Number.parseInt(trimmed, 10);
    if (trimmed !== "" && (!Number.isFinite(assignee) || (assignee ?? 0) < 1)) {
      setError(t.ticketsAssigneePlaceholder);
      return;
    }
    setStatusPending(true);
    try {
      const updated = await updateTicket(selectedId, {
        assignee_user_id: assignee,
      });
      setDetail(updated);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsStatusFail);
    } finally {
      setStatusPending(false);
    }
  }

  async function onTeamAreaChange(field: "team" | "area", raw: string) {
    if (!selectedId || !detail) return;
    const value = raw.trim() || null;
    if ((detail[field] ?? null) === value) return;
    setStatusPending(true);
    try {
      const updated = await updateTicket(selectedId, { [field]: value });
      setDetail(updated);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsStatusFail);
    } finally {
      setStatusPending(false);
    }
  }

  async function onReply(e: FormEvent) {
    e.preventDefault();
    if (!selectedId || !reply.trim()) return;
    setReplyPending(true);
    try {
      await replyToTicket(selectedId, reply.trim());
      setReply("");
      await openDetail(selectedId);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsReplyFail);
    } finally {
      setReplyPending(false);
    }
  }

  async function onAiSuggest() {
    if (!detail) return;
    setAiPending(true);
    try {
      const prompt = buildSuggestReplyPrompt(detail);
      const completion = await suggestTicketReply(prompt, locale);
      setReply(completion.answer);
      setCitations(completion.citations ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsAiFail);
    } finally {
      setAiPending(false);
    }
  }

  async function onKbSearch() {
    if (!detail) return;
    setKbPending(true);
    try {
      const q = buildKnowledgeQuery(detail) || "boleto";
      const res = await searchKnowledge(q);
      if (res.data.length === 0) {
        setError(t.ticketsKbEmpty);
        setCitations([]);
        return;
      }
      setError(null);
      const top = res.data.slice(0, 3);
      setCitations(
        top.map((hit) => ({
          source: `knowledge://${hit.id}`,
          title: hit.title,
          excerpt: hit.excerpt,
        })),
      );
      const block = top
        .map((hit, i) => `[${i + 1}] ${hit.title}\n${hit.excerpt}`)
        .join("\n\n");
      setReply((prev) => (prev.trim() ? `${prev.trim()}\n\n---\n${block}` : block));
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.ticketsKbFail);
    } finally {
      setKbPending(false);
    }
  }

  return (
    <section data-testid="tickets-panel" data-mode={mode}>
      <div className="nx-dash-head">
        <div className="nx-dash-head__copy">
          <p className="nx-dash-badge">{panelMeta.badge}</p>
          <h1>{panelMeta.title}</h1>
          <p className="nx-lede">{panelMeta.lede}</p>
          {mode === "list" ? (
            <p className="nx-lede nx-lede--soft">{t.ticketsScopeNote}</p>
          ) : null}
        </div>
        <div className="nx-dash-actions">
          {mode === "list" ? (
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              disabled={filtered.length === 0}
              data-testid="tickets-export"
              onClick={() => exportTicketsCsv(filtered)}
            >
              {t.ticketsExport}
            </button>
          ) : null}
          <button
            type="button"
            className="nx-btn nx-btn-primary"
            data-testid="tickets-new"
            onClick={() => setComposeOpen(true)}
          >
            {t.ticketsComposeTitle}
          </button>
        </div>
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}

      {dash ? (
        <div className="nx-tickets-dash" data-testid="tickets-dashboard">
          <div>
            <strong>{dash.open}</strong>
            <span>{t.ticketsDashOpen}</span>
          </div>
          <div>
            <strong>{dash.awaiting_first_response}</strong>
            <span>{t.ticketsDashAwaiting}</span>
          </div>
          <div>
            <strong>{dash.at_risk}</strong>
            <span>{t.ticketsDashAtRisk}</span>
          </div>
          <div>
            <strong>{dash.gmud}</strong>
            <span>{t.ticketsDashGmud}</span>
          </div>
          <div>
            <strong>{dash.breached}</strong>
            <span>{t.ticketsDashBreached}</span>
          </div>
        </div>
      ) : null}

      <div className="nx-panel-toolbar" data-testid="tickets-toolbar">
        <div className="nx-filters">
          {mode === "list" ? (
            <label>
              <span>{t.filterStatus}</span>
              <select
                className="nx-select"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as "all" | (typeof STATUSES)[number],
                  )
                }
                data-testid="tickets-filter-status"
              >
                <option value="all">{t.statusAll}</option>
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {statusLabel(value)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label>
            <span>{t.ticketsTheme}</span>
            <select
              className="nx-select"
              value={themeFilter}
              onChange={(e) =>
                setThemeFilter(e.target.value as "all" | TicketTheme)
              }
              data-testid="tickets-filter-theme"
            >
              <option value="all">{t.themeAll}</option>
              {THEMES.map((value) => (
                <option key={value} value={value}>
                  {themeLabel(value)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{t.ticketsTeam}</span>
            {opsTeams.length > 0 ? (
              <select
                className="nx-select"
                value={
                  opsTeams.find((tm) => tm.name === teamFilter)?.id ?? ""
                }
                onChange={(e) => {
                  const id = e.target.value;
                  const tm = opsTeams.find((row) => row.id === id);
                  setTeamFilter(tm?.name ?? "");
                }}
                data-testid="tickets-filter-team"
              >
                <option value="">{t.ticketsTeamPlaceholder}</option>
                {opsTeams.map((tm) => (
                  <option key={tm.id} value={tm.id}>
                    {tm.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="nx-input-plain"
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                placeholder={t.ticketsTeamPlaceholder}
                data-testid="tickets-filter-team"
              />
            )}
          </label>
          <label>
            <span>{t.ticketsArea}</span>
            {opsSectors.length > 0 ? (
              <select
                className="nx-select"
                value={
                  opsSectors.find((sec) => sec.name === areaFilter)?.id ?? ""
                }
                onChange={(e) => {
                  const id = e.target.value;
                  const sec = opsSectors.find((row) => row.id === id);
                  setAreaFilter(sec?.name ?? "");
                }}
                data-testid="tickets-filter-area"
              >
                <option value="">{t.ticketsAreaPlaceholder}</option>
                {opsSectors.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="nx-input-plain"
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                placeholder={t.ticketsAreaPlaceholder}
                data-testid="tickets-filter-area"
              />
            )}
          </label>
          <label className="nx-filters__search">
            <span>{t.ticketsSearchLabel}</span>
            <input
              className="nx-input-plain"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.ticketsSearchPlaceholder}
              data-testid="tickets-search"
            />
          </label>
        </div>
        <p className="nx-panel-meta" data-testid="tickets-count">
          {t.resultsCount.replace(
            "{n}",
            String(mode === "gmud" ? gmudQueue.length : filtered.length),
          )}
        </p>
      </div>

      <NxModal
        open={composeOpen}
        title={t.ticketsComposeTitle}
        onClose={resetCompose}
        size="md"
        testId="ticket-create-modal"
      >
        <form
          className="nx-modal-form"
          onSubmit={onCreate}
          data-testid="ticket-create-form"
        >
          <div className="nx-modal-grid">
            <label className="nx-modal-grid__full">
              <span>{t.ticketsSubject}</span>
              <input
                className="nx-input-plain"
                type="text"
                required
                maxLength={255}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={t.ticketsSubjectPlaceholder}
                data-testid="ticket-subject"
              />
            </label>
            <label>
              <span>{t.ticketsTheme}</span>
              <select
                className="nx-select"
                value={theme}
                onChange={(e) => setTheme(e.target.value as TicketTheme)}
                data-testid="ticket-theme"
              >
                {THEMES.map((value) => (
                  <option key={value} value={value}>
                    {themeLabel(value)}
                  </option>
                ))}
              </select>
            </label>
            {opsTeams.length > 0 ? (
              <label>
                <span>{t.opsTeamsTitle}</span>
                <select
                  className="nx-select"
                  value={composeTeamId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setComposeTeamId(id);
                    const tm = opsTeams.find((row) => row.id === id);
                    if (tm) setTeam(tm.name);
                  }}
                  data-testid="ticket-team-pick"
                >
                  <option value="">{t.ticketsTeamPlaceholder}</option>
                  {opsTeams.map((tm) => (
                    <option key={tm.id} value={tm.id}>
                      {tm.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label>
              <span>{t.ticketsTeam}</span>
              <input
                className="nx-input-plain"
                value={team}
                maxLength={64}
                onChange={(e) => {
                  setTeam(e.target.value);
                  const match = opsTeams.find(
                    (row) => row.name === e.target.value,
                  );
                  setComposeTeamId(match?.id ?? "");
                }}
                placeholder={t.ticketsTeamPlaceholder}
                data-testid="ticket-team"
              />
            </label>
            {opsSectors.length > 0 ? (
              <label>
                <span>{t.gmudRequestingSector}</span>
                <select
                  className="nx-select"
                  value={composeSectorId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setComposeSectorId(id);
                    const sec = opsSectors.find((row) => row.id === id);
                    if (sec) setArea(sec.name);
                  }}
                  data-testid="ticket-sector-pick"
                >
                  <option value="">{t.gmudSectorPlaceholder}</option>
                  {opsSectors.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label>
              <span>{t.ticketsArea}</span>
              <input
                className="nx-input-plain"
                value={area}
                maxLength={64}
                onChange={(e) => {
                  setArea(e.target.value);
                  const match = opsSectors.find(
                    (row) => row.name === e.target.value,
                  );
                  setComposeSectorId(match?.id ?? "");
                }}
                placeholder={t.ticketsAreaPlaceholder}
                data-testid="ticket-area"
              />
            </label>
            <label className="nx-modal-grid__full">
              <span>{t.ticketsDescription}</span>
              <textarea
                className="nx-input-plain nx-textarea"
                rows={4}
                maxLength={4000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.ticketsDescriptionPlaceholder}
                data-testid="ticket-description"
              />
            </label>
          </div>
          <div className="nx-modal__footer">
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              onClick={resetCompose}
              data-testid="ticket-create-cancel"
            >
              {t.accountsCancel}
            </button>
            <button
              type="submit"
              className="nx-btn nx-btn-primary"
              disabled={pending}
              data-testid="ticket-create"
            >
              {pending ? t.ticketsCreating : t.ticketsCreate}
            </button>
          </div>
        </form>
      </NxModal>

      <div className="nx-ticket-desk nx-ticket-desk--list-only">
        <div className="nx-ticket-desk__list">
          {mode === "list" && !selectedId && !loading && filtered.length > 0 ? (
            <p
              className="nx-lede nx-lede--soft nx-ticket-desk__hint"
              data-testid="tickets-detail-hint"
            >
              {t.ticketsDetailHint}
            </p>
          ) : null}
          {loading ? <p className="nx-loading">{t.loadingContext}</p> : null}
          {!loading && mode === "list" && filtered.length === 0 ? (
            <p className="nx-lede" data-testid="tickets-empty">
              {t.ticketsEmpty}
            </p>
          ) : null}
          {mode === "gmud" && !loading ? (
            <section
              className="nx-gmud-queue"
              data-testid="gmud-queue"
              aria-label={t.gmudQueueTitle}
            >
              <header className="nx-gmud-queue__head">
                <h2>{t.gmudQueueTitle}</h2>
                <span className="nx-mute">{gmudQueue.length}</span>
              </header>
              {gmudQueue.length === 0 ? (
                <p className="nx-lede" data-testid="gmud-queue-empty">
                  {t.gmudQueueEmpty}
                </p>
              ) : (
                <ul className="nx-gmud-queue__list">
                  {gmudQueue.map((row) => (
                    <li key={row.id}>
                      <button
                        type="button"
                        className="nx-gmud-queue__item"
                        data-testid={`gmud-queue-${row.id}`}
                        data-selected={selectedId === row.id ? "true" : "false"}
                        onClick={() => void openDetail(row.id)}
                      >
                        <strong>{ticketNumber(row)}</strong>
                        <span>{row.subject ?? row.title ?? "—"}</span>
                        <em>
                          {themeLabel(String(row.theme ?? "general"))}
                          {row.team ? ` · ${row.team}` : ""}
                        </em>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
          {mode === "list" && filtered.length > 0 ? (
            <ul className="nx-ticket-inbox" data-testid="tickets-table">
              {filtered.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className={ticketCardClassName("nx-ticket-inbox__item")}
                    data-testid={`ticket-row-${row.id}`}
                    data-selected={selectedId === row.id ? "true" : "false"}
                    data-status={row.status}
                    onClick={() => void openDetail(row.id)}
                  >
                    <span className="nx-ticket-inbox__top">
                      <span
                        className="nx-ticket-inbox__id"
                        data-testid={`ticket-open-${row.id}`}
                      >
                        {ticketNumber(row)}
                      </span>
                      <span
                        className="nx-status-pill"
                        data-status={row.status}
                        data-testid={`ticket-status-${row.status}`}
                      >
                        {statusLabel(row.status)}
                      </span>
                    </span>
                    <span
                      className="nx-ticket-inbox__subject"
                      data-testid="ticket-subject-cell"
                    >
                      {row.subject ?? row.title ?? "—"}
                    </span>
                    <span className="nx-ticket-inbox__meta">
                      {themeLabel(String(row.theme ?? "general"))}
                      {row.team ? ` · ${row.team}` : ""}
                      {row.area ? ` / ${row.area}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {(mode === "kanban" || mode === "gmud") && !loading ? (
            <>
              {mode === "gmud" ? (
                <h2 className="nx-gmud-board-title">{t.gmudBoardTitle}</h2>
              ) : null}
              {filtered.length === 0 ? (
                <p className="nx-lede" data-testid="tickets-empty">
                  {t.ticketsEmpty}
                </p>
              ) : (
                <div
                  className="nx-ticket-kanban"
                  data-testid={mode === "gmud" ? "gmud-kanban" : "tickets-kanban"}
                  data-gmud-focus={mode === "gmud" ? "true" : "false"}
                >
                  {KANBAN_COLUMNS.map((col) => {
                    const cards = filtered.filter((row) => row.status === col);
                    return (
                      <section
                        key={col}
                        className="nx-ticket-kanban__col"
                        data-testid={`kanban-col-${col}`}
                        data-status={col}
                        data-emphasis={
                          mode === "gmud" && col === "gmud" ? "true" : "false"
                        }
                        data-drag-over={dragOverCol === col ? "true" : "false"}
                        onDragOver={(e) => onColumnDragOver(e, col)}
                        onDragLeave={() => onColumnDragLeave(col)}
                        onDrop={(e) => onColumnDrop(e, col)}
                      >
                        <header>
                          <h3>{statusLabel(col)}</h3>
                          <span className="nx-mute">{cards.length}</span>
                        </header>
                        <ul>
                          {cards.map((row) => (
                            <li key={row.id}>
                              <article
                                className={ticketCardClassName(
                                  "nx-ticket-kanban__card",
                                )}
                                data-testid={`kanban-card-${row.id}`}
                                data-selected={
                                  selectedId === row.id ? "true" : "false"
                                }
                                data-dragging={
                                  draggedTicketId === row.id ? "true" : "false"
                                }
                                draggable={!statusPending}
                                onDragStart={(e) => onCardDragStart(e, row.id)}
                                onDragEnd={onCardDragEnd}
                              >
                                <button
                                  type="button"
                                  className="nx-ticket-kanban__open"
                                  onClick={() => void openDetail(row.id)}
                                >
                                  <strong>{ticketNumber(row)}</strong>
                                  <span>{row.subject ?? row.title ?? "—"}</span>
                                </button>
                                <label className="nx-ticket-kanban__move">
                                  <span className="nx-visually-hidden">
                                    {t.filterStatus}
                                  </span>
                                  <select
                                    className="nx-select"
                                    value={row.status}
                                    disabled={statusPending}
                                    data-testid={`kanban-move-${row.id}`}
                                    onChange={(e) => {
                                      void onKanbanMove(
                                        row.id,
                                        e.target.value as (typeof STATUSES)[number],
                                      );
                                    }}
                                  >
                                    {(row.status === "gmud"
                                      ? ([...MUTABLE_STATUSES, "gmud"] as const)
                                      : MUTABLE_STATUSES
                                    ).map((value) => (
                                      <option key={value} value={value}>
                                        {statusLabel(value)}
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
              )}
            </>
          ) : null}
        </div>
      </div>

      <NxModal
        open={selectedId != null}
        title={
          detail
            ? ticketNumber(detail)
            : detailLoading
              ? t.loadingContext
              : t.navTickets
        }
        description={detail?.subject ?? undefined}
        onClose={closeDetail}
        size="xl"
        variant="drawer"
        testId="ticket-detail"
      >
        {detailLoading ? <p className="nx-loading">{t.loadingContext}</p> : null}
        {detail && !detailLoading ? (
          <div className="nx-ticket-workspace nx-ticket-workspace--drawer">
            <div className="nx-ticket-workspace__main">
              <header className="nx-ticket-detail__head">
                <p
                  className="nx-lede nx-lede--soft"
                  data-testid="ticket-opened-by"
                >
                  {(() => {
                    const opener = resolvePerson(detail.created_by);
                    const openerLabel =
                      opener?.name ||
                      opener?.email ||
                      (detail.created_by != null ? `#${detail.created_by}` : "—");
                    const when = detail.created_at
                      ? new Date(detail.created_at).toLocaleString()
                      : "—";
                    return t.ticketsOpenedBy
                      .replace("{who}", openerLabel)
                      .replace("{when}", when);
                  })()}
                </p>
              </header>

              <section className="nx-ticket-conversation">
                <h3>{t.ticketsConversation}</h3>
                <div
                  className="nx-ticket-conversation__scroll"
                  data-testid="ticket-thread"
                >
                  <article className="nx-ticket-msg nx-ticket-msg--request">
                    <header>
                      <strong>{t.ticketsDescription}</strong>
                    </header>
                    <p data-testid="ticket-detail-description">
                      {detail.description?.trim()
                        ? detail.description
                        : t.ticketsNoDescription}
                    </p>
                  </article>
                  {messages.length === 0 ? (
                    <p className="nx-lede">{t.ticketsThreadEmpty}</p>
                  ) : (
                    messages.map((msg) => (
                      <article
                        key={msg.id}
                        className="nx-ticket-msg"
                        data-testid={`ticket-msg-${msg.id}`}
                      >
                        <header>
                          <strong>#{msg.author_id}</strong>
                          <time dateTime={msg.created_at}>
                            {new Date(msg.created_at).toLocaleString()}
                          </time>
                        </header>
                        <p>{msg.body}</p>
                      </article>
                    ))
                  )}
                </div>

                <form className="nx-ticket-reply" onSubmit={onReply}>
                  <label>
                    <span>{t.ticketsReply}</span>
                    <textarea
                      className="nx-input-plain nx-textarea"
                      rows={3}
                      required
                      maxLength={4000}
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      placeholder={t.ticketsReplyPlaceholder}
                      data-testid="ticket-reply"
                    />
                  </label>
                  <div className="nx-modal__footer">
                    <button
                      type="button"
                      className="nx-btn nx-btn-ghost"
                      disabled={kbPending}
                      data-testid="ticket-kb-search"
                      onClick={() => void onKbSearch()}
                    >
                      {kbPending ? t.ticketsKbSearching : t.ticketsKbSearch}
                    </button>
                    {showAi ? (
                      <button
                        type="button"
                        className="nx-btn nx-btn-ghost"
                        disabled={aiPending}
                        data-testid="ticket-ai-suggest"
                        onClick={() => void onAiSuggest()}
                      >
                        {aiPending
                          ? t.ticketsAiSuggesting
                          : t.ticketsAiSuggest}
                      </button>
                    ) : null}
                    <button
                      type="submit"
                      className="nx-btn nx-btn-primary"
                      disabled={replyPending}
                      data-testid="ticket-reply-send"
                    >
                      {replyPending ? t.ticketsReplying : t.ticketsReplySend}
                    </button>
                  </div>
                  {citations.length > 0 ? (
                    <div data-testid="ticket-citations">
                      <p className="nx-lede nx-lede--soft">{t.ticketsCitations}</p>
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
                    </div>
                  ) : null}
                  {showAi ? (
                    <p className="nx-lede nx-lede--soft">
                      {t.ticketsAiStubNote}
                    </p>
                  ) : null}
                </form>
              </section>
            </div>

            <aside className="nx-ticket-props" data-testid="ticket-props">
              <h3>{t.ticketsProperties}</h3>
              <label className="nx-ticket-status-field">
                <span>{t.ticketsColStatus}</span>
                <select
                  className="nx-select"
                  value={detail.status}
                  disabled={statusPending}
                  data-testid="ticket-status-select"
                  onChange={(e) =>
                    void onStatusChange(
                      e.target.value as (typeof STATUSES)[number],
                    )
                  }
                >
                  {(detail.status === "gmud"
                    ? ([...MUTABLE_STATUSES, "gmud"] as const)
                    : MUTABLE_STATUSES
                  ).map((value) => (
                    <option key={value} value={value}>
                      {statusLabel(value)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="nx-ticket-status-field">
                <span>{t.ticketsPriority}</span>
                <select
                  className="nx-select"
                  value={detail.priority ?? "normal"}
                  disabled={statusPending}
                  data-testid="ticket-priority-select"
                  onChange={(e) =>
                    void onPriorityChange(
                      e.target.value as (typeof PRIORITIES)[number],
                    )
                  }
                >
                  {PRIORITIES.map((value) => (
                    <option key={value} value={value}>
                      {
                        {
                          low: t.priorityLow,
                          normal: t.priorityNormal,
                          high: t.priorityHigh,
                          urgent: t.priorityUrgent,
                        }[value]
                      }
                    </option>
                  ))}
                </select>
              </label>
              <label className="nx-ticket-status-field">
                <span>{t.ticketsAssignee}</span>
                <input
                  className="nx-input"
                  type="number"
                  min={1}
                  placeholder={t.ticketsAssigneePlaceholder}
                  defaultValue={detail.assignee_user_id ?? ""}
                  key={`assignee-${detail.id}-${detail.assignee_user_id ?? "none"}`}
                  disabled={statusPending}
                  data-testid="ticket-assignee-input"
                  onBlur={(e) => void onAssigneeChange(e.target.value)}
                />
              </label>
              {opsTeams.length > 0 ? (
                <label className="nx-ticket-status-field">
                  <span>{t.opsTeamsTitle}</span>
                  <select
                    className="nx-select"
                    key={`team-pick-${detail.id}-${detail.team ?? "none"}`}
                    defaultValue={
                      opsTeams.find((tm) => tm.name === detail.team)?.id ?? ""
                    }
                    disabled={statusPending}
                    data-testid="ticket-team-pick-detail"
                    onChange={(e) => {
                      const tm = opsTeams.find((row) => row.id === e.target.value);
                      void onTeamAreaChange("team", tm?.name ?? "");
                    }}
                  >
                    <option value="">{t.ticketsTeamPlaceholder}</option>
                    {opsTeams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="nx-ticket-status-field">
                <span>{t.ticketsTeam}</span>
                <input
                  className="nx-input"
                  maxLength={64}
                  placeholder={t.ticketsTeamPlaceholder}
                  defaultValue={detail.team ?? ""}
                  key={`team-${detail.id}-${detail.team ?? "none"}`}
                  disabled={statusPending}
                  data-testid="ticket-team-input"
                  onBlur={(e) => void onTeamAreaChange("team", e.target.value)}
                />
              </label>
              {opsSectors.length > 0 ? (
                <label className="nx-ticket-status-field">
                  <span>{t.gmudRequestingSector}</span>
                  <select
                    className="nx-select"
                    key={`sector-pick-${detail.id}-${detail.area ?? "none"}`}
                    defaultValue={
                      opsSectors.find((sec) => sec.name === detail.area)?.id ??
                      ""
                    }
                    disabled={statusPending}
                    data-testid="ticket-sector-pick-detail"
                    onChange={(e) => {
                      const sec = opsSectors.find(
                        (row) => row.id === e.target.value,
                      );
                      void onTeamAreaChange("area", sec?.name ?? "");
                    }}
                  >
                    <option value="">{t.gmudSectorPlaceholder}</option>
                    {opsSectors.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="nx-ticket-status-field">
                <span>{t.ticketsArea}</span>
                <input
                  className="nx-input"
                  maxLength={64}
                  placeholder={t.ticketsAreaPlaceholder}
                  defaultValue={detail.area ?? ""}
                  key={`area-${detail.id}-${detail.area ?? "none"}`}
                  disabled={statusPending}
                  data-testid="ticket-area-input"
                  onBlur={(e) => void onTeamAreaChange("area", e.target.value)}
                />
              </label>
              <section data-testid="ticket-linked-gmuds">
                <h4>{t.navGmud}</h4>
                {linkedGmuds.length === 0 ? (
                  <p className="nx-mute">—</p>
                ) : (
                  <ul>
                    {linkedGmuds.map((g) => (
                      <li key={g.id}>
                        <code>{g.number}</code> · {g.stage}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <div className="nx-ticket-props__row">
                <span>{t.ticketsTheme}</span>
                <strong>{themeLabel(String(detail.theme ?? "general"))}</strong>
              </div>
              {detail.sla_due_at ? (
                <div className="nx-ticket-props__row">
                  <span>{t.ticketsColSla}</span>
                  <strong>
                    {new Date(detail.sla_due_at).toLocaleString()}
                  </strong>
                </div>
              ) : null}
              {detail.status === "open" ? (
                <button
                  type="button"
                  className="nx-btn nx-btn-ghost"
                  disabled={slaPending === detail.id}
                  data-testid={`ticket-sla-${detail.id}`}
                  onClick={() => void onSlaBreach(detail.id)}
                >
                  {t.ticketsSlaBreach}
                </button>
              ) : null}
              <div
                className="nx-ticket-props__row"
                data-testid="ticket-presence"
                data-count={presenceCount ?? ""}
              >
                <span>{t.ticketsPresence}</span>
                <strong>{presenceLabel || t.ticketsPresenceOffline}</strong>
              </div>
              <p className="nx-lede nx-lede--soft">{t.ticketsRealtimeNote}</p>
            </aside>
          </div>
        ) : null}
      </NxModal>
    </section>
  );
}
