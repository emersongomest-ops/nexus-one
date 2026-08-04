"use client";

import { DragEvent, FormEvent, useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  createWorkflowRule,
  deleteWorkflowRule,
  enqueueNotification,
  fetchWorkflowCatalog,
  fetchWorkflowExecutions,
  fetchWorkflowRules,
  runWorkflowExecution,
  updateWorkflowRule,
  type WorkflowAction,
  type WorkflowCatalog,
  type WorkflowCondition,
  type WorkflowExecution,
  type WorkflowRule,
} from "@/lib/api";
import { reorderByIndex } from "@/lib/workflowReorder";
import { wfActionLabel, wfOpLabel } from "@/lib/workflowLabels";

/**
 * RN request (revisão): o builder anterior era um formulário com um preview somente-leitura
 * ao lado — não um construtor visual de verdade. Este canvas é a própria superfície de edição:
 * os blocos de Condição/Ação nascem sendo ARRASTADOS de uma paleta para o canvas (não de um
 * <select> + botão "adicionar"), cada bloco é editável in-loco, tem um botão de remover, e pode
 * ser reordenado por drag dentro da própria lane. O nó de Evento no topo é fixo (âncora visual
 * de leitura "quando X e Y, então Z") — o motor por trás continua sendo o mesmo when_all AND-list
 * + then_actions do workflow-engine (ADR-NX-031/034), só a superfície de edição mudou.
 */

type Draft = {
  id: string | null;
  name: string;
  when_all: WorkflowCondition[];
  then_actions: WorkflowAction[];
  else_actions: WorkflowAction[];
};

const EMPTY_DRAFT: Draft = {
  id: null,
  name: "",
  when_all: [],
  then_actions: [],
  else_actions: [],
};

type ActionLane = "then" | "else";
type BuilderLane = "when" | ActionLane;

const NEW_NODE_MIME = "application/x-nx-wf-new";
const REORDER_MIME = "application/x-nx-wf";

function notifyTemplateForRule(rule: WorkflowRule): string | null {
  const then = (rule.then ?? "").toLowerCase();
  const actions = rule.then_actions ?? [];
  if (
    then.includes("enqueue_notification") ||
    then.includes("notify") ||
    actions.some(
      (a) => a.type === "enqueue_notification" || a.type === "notify_ops",
    )
  ) {
    return `workflow_${rule.id}`;
  }
  return null;
}

export function WorkflowsPanel() {
  const { t } = usePrefs();
  const [rules, setRules] = useState<WorkflowRule[]>([]);
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [catalog, setCatalog] = useState<WorkflowCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [dragOverLane, setDragOverLane] = useState<BuilderLane | null>(null);

  const reload = useCallback(async () => {
    try {
      const [ruleList, execList, cat] = await Promise.all([
        fetchWorkflowRules(),
        fetchWorkflowExecutions(),
        fetchWorkflowCatalog(),
      ]);
      setRules(ruleList);
      setExecutions(execList);
      setCatalog(cat);
      setError(null);
      // Auto-open richest seed so canvas never looks like "1 Evento nó" alone.
      setDraft((current) => {
        if (current.id || current.when_all.length > 0 || current.then_actions.length > 0) {
          return current;
        }
        const score = (r: (typeof ruleList)[number]) =>
          (r.when_all?.length ?? 0) +
          (r.then_actions?.length ?? 0) +
          (r.else_actions?.length ?? 0);
        const preferred = [...ruleList].sort((a, b) => score(b) - score(a))[0];
        if (!preferred || score(preferred) < 2) return current;
        return {
          id: preferred.id,
          name: preferred.name ?? "",
          when_all: preferred.when_all ?? [],
          then_actions: preferred.then_actions ?? [],
          else_actions: preferred.else_actions ?? [],
        };
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workflowsLoadFail);
    }
  }, [t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const fields = catalog?.fields ?? ["ticket.status"];
  const ops = catalog?.ops ?? ["eq"];
  const actionTypes = catalog?.actions ?? ["notify_ops"];
  const channels = catalog?.channels ?? ["email"];

  function loadRuleIntoCanvas(rule: WorkflowRule) {
    setDraft({
      id: rule.id,
      name: rule.name ?? "",
      when_all: rule.when_all ?? [],
      then_actions: rule.then_actions ?? [],
      else_actions: rule.else_actions ?? [],
    });
    setNotice(null);
    setError(null);
  }

  function startNewDraft() {
    setDraft({ ...EMPTY_DRAFT });
    setNotice(null);
    setError(null);
  }

  function addCondition() {
    setDraft((d) => ({
      ...d,
      when_all: [...d.when_all, { field: fields[0]!, op: ops[0]!, value: "" }],
    }));
  }

  function addAction(lane: ActionLane) {
    setDraft((d) => ({
      ...d,
      ...(lane === "then"
        ? { then_actions: [...d.then_actions, { type: actionTypes[0]! }] }
        : { else_actions: [...d.else_actions, { type: actionTypes[0]! }] }),
    }));
  }

  function onPaletteDragStart(ev: DragEvent<HTMLDivElement>, kind: "condition" | "action") {
    ev.dataTransfer.setData(NEW_NODE_MIME, kind);
    ev.dataTransfer.effectAllowed = "copy";
    document.body.classList.add("nx-dragging");
  }

  function onDragCursorEnd() {
    document.body.classList.remove("nx-dragging");
  }

  function onLaneDrop(lane: BuilderLane, ev: DragEvent<HTMLDivElement>) {
    ev.preventDefault();
    setDragOverLane(null);

    const newKind = ev.dataTransfer.getData(NEW_NODE_MIME);
    if (newKind === "condition" && lane === "when") {
      setDraft((d) => ({
        ...d,
        when_all: [...d.when_all, { field: fields[0]!, op: ops[0]!, value: "" }],
      }));
      return;
    }
    if (newKind === "action" && (lane === "then" || lane === "else")) {
      setDraft((d) => ({
        ...d,
        ...(lane === "then"
          ? { then_actions: [...d.then_actions, { type: actionTypes[0]! }] }
          : { else_actions: [...d.else_actions, { type: actionTypes[0]! }] }),
      }));
      return;
    }

    const reorderRaw = ev.dataTransfer.getData(REORDER_MIME);
    if (reorderRaw) {
      try {
        const payload = JSON.parse(reorderRaw) as { lane?: string; index?: number };
        if (payload.lane === lane && typeof payload.index === "number") {
          setDraft((d) => {
            if (lane === "when") {
              return {
                ...d,
                when_all: reorderByIndex(d.when_all, payload.index!, d.when_all.length - 1),
              };
            }
            if (lane === "then") {
              return {
                ...d,
                then_actions: reorderByIndex(
                  d.then_actions,
                  payload.index!,
                  d.then_actions.length - 1,
                ),
              };
            }
            return {
              ...d,
              else_actions: reorderByIndex(
                d.else_actions,
                payload.index!,
                d.else_actions.length - 1,
              ),
            };
          });
        }
      } catch {
        /* ignore bad DnD payload */
      }
    }
  }

  function onNodeDrop(lane: BuilderLane, targetIndex: number, ev: DragEvent<HTMLDivElement>) {
    ev.preventDefault();
    ev.stopPropagation();
    setDragOverLane(null);
    const reorderRaw = ev.dataTransfer.getData(REORDER_MIME);
    if (!reorderRaw) return;
    try {
      const payload = JSON.parse(reorderRaw) as { lane?: string; index?: number };
      if (payload.lane !== lane || typeof payload.index !== "number") return;
      setDraft((d) => {
        if (lane === "when") {
          return { ...d, when_all: reorderByIndex(d.when_all, payload.index!, targetIndex) };
        }
        if (lane === "then") {
          return {
            ...d,
            then_actions: reorderByIndex(d.then_actions, payload.index!, targetIndex),
          };
        }
        return {
          ...d,
          else_actions: reorderByIndex(d.else_actions, payload.index!, targetIndex),
        };
      });
    } catch {
      /* ignore bad DnD payload */
    }
  }

  function updateCondition(index: number, patch: Partial<WorkflowCondition>) {
    setDraft((d) => ({
      ...d,
      when_all: d.when_all.map((c, i) => (i === index ? { ...c, ...patch } : c)),
    }));
  }

  function updateAction(lane: ActionLane, index: number, patch: Partial<WorkflowAction>) {
    setDraft((d) => ({
      ...d,
      ...(lane === "then"
        ? {
            then_actions: d.then_actions.map((a, i) =>
              i === index ? { ...a, ...patch } : a,
            ),
          }
        : {
            else_actions: d.else_actions.map((a, i) =>
              i === index ? { ...a, ...patch } : a,
            ),
          }),
    }));
  }

  function removeAction(lane: ActionLane, index: number) {
    setDraft((d) => ({
      ...d,
      ...(lane === "then"
        ? { then_actions: d.then_actions.filter((_, i) => i !== index) }
        : { else_actions: d.else_actions.filter((_, i) => i !== index) }),
    }));
  }

  function removeCondition(index: number) {
    setDraft((d) => ({ ...d, when_all: d.when_all.filter((_, i) => i !== index) }));
  }

  async function onSaveDraft(e: FormEvent) {
    e.preventDefault();
    if (!draft.name.trim() || draft.when_all.length === 0 || draft.then_actions.length === 0) {
      return;
    }
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      if (draft.id) {
        const updated = await updateWorkflowRule(draft.id, {
          name: draft.name.trim(),
          when_all: draft.when_all,
          then_actions: draft.then_actions,
          else_actions: draft.else_actions,
        });
        setDraft({
          id: updated.id,
          name: updated.name ?? draft.name,
          when_all: updated.when_all ?? draft.when_all,
          then_actions: updated.then_actions ?? draft.then_actions,
          else_actions: updated.else_actions ?? draft.else_actions,
        });
      } else {
        const created = await createWorkflowRule({
          name: draft.name.trim(),
          when_all: draft.when_all,
          then_actions: draft.then_actions,
          else_actions: draft.else_actions,
        });
        setDraft({
          id: created.id,
          name: created.name ?? draft.name,
          when_all: created.when_all ?? draft.when_all,
          then_actions: created.then_actions ?? draft.then_actions,
          else_actions: created.else_actions ?? draft.else_actions,
        });
      }
      setNotice(t.workflowsSaveOk);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workflowsSaveFail);
    } finally {
      setSaving(false);
    }
  }

  async function onRun(rule: WorkflowRule) {
    setPending(rule.id);
    setNotice(null);
    try {
      const exec = await runWorkflowExecution(rule.id, {
        source: "workspace",
        at: new Date().toISOString(),
      });
      let msg = t.workflowsRunOk.replace("{id}", exec.id.slice(0, 8));
      const template = notifyTemplateForRule(rule);
      if (template) {
        const outbox = await enqueueNotification({
          channel: "email",
          template,
          idempotencyKey: `wf-${exec.id}`,
        });
        msg = `${msg} ${t.workflowsNotifyOk.replace("{template}", outbox.template)}`;
      }
      setNotice(msg);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workflowsRunFail);
    } finally {
      setPending(null);
    }
  }

  async function onDelete(id: string) {
    setPending(`del-${id}`);
    try {
      await deleteWorkflowRule(id);
      if (draft.id === id) startNewDraft();
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workflowsCreateFail);
    } finally {
      setPending(null);
    }
  }

  return (
    <section data-testid="workflows-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navWorkflows}</p>
          <h1>{t.workflowsTitle}</h1>
          <p className="nx-lede">{t.workflowsLede}</p>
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

      <div className="nx-wf-builder">
        <aside className="nx-wf-palette" data-testid="workflow-palette">
          <p className="nx-wf-canvas__lane">{t.workflowsPaletteTitle}</p>
          <p className="nx-lede nx-lede--soft">{t.workflowsPaletteLede}</p>
          <div className="nx-wf-palette-item" data-testid="workflow-palette-condition">
            <div
              className="nx-wf-chip nx-wf-chip--when"
              draggable
              onDragStart={(ev) => onPaletteDragStart(ev, "condition")}
              onDragEnd={onDragCursorEnd}
              aria-label={t.workflowsPaletteCondition}
              data-testid="workflow-palette-condition-drag"
            >
              <span className="nx-wf-chip__grip" aria-hidden="true">
                ⋮⋮
              </span>
              {t.workflowsPaletteCondition}
            </div>
            <button
              type="button"
              className="nx-btn nx-btn-ghost nx-btn-xs nx-wf-palette-add"
              onClick={addCondition}
              aria-label={t.workflowsAddCondition}
              data-testid="workflow-palette-condition-add"
            >
              +
            </button>
          </div>
          <div className="nx-wf-palette-item" data-testid="workflow-palette-action">
            <div
              className="nx-wf-chip nx-wf-chip--then"
              draggable
              onDragStart={(ev) => onPaletteDragStart(ev, "action")}
              onDragEnd={onDragCursorEnd}
              aria-label={t.workflowsPaletteAction}
              data-testid="workflow-palette-action-drag"
            >
              <span className="nx-wf-chip__grip" aria-hidden="true">
                ⋮⋮
              </span>
              {t.workflowsPaletteAction}
            </div>
            <button
              type="button"
              className="nx-btn nx-btn-ghost nx-btn-xs nx-wf-palette-add"
              onClick={() => addAction("then")}
              aria-label={t.workflowsAddAction}
              data-testid="workflow-palette-action-add"
            >
              +
            </button>
          </div>
        </aside>

        <form className="nx-wf-canvas-wrap" onSubmit={(ev) => void onSaveDraft(ev)}>
          <div className="nx-wf-canvas-head">
            <input
              className="nx-input-plain nx-wf-name-input"
              value={draft.name}
              onChange={(ev) => setDraft((d) => ({ ...d, name: ev.target.value }))}
              placeholder={t.workflowsNamePlaceholder}
              maxLength={120}
              required
              data-testid="workflow-rule-name"
            />
            <div style={{ display: "flex", gap: "0.5rem" }}>
              {draft.id ? (
                <span className="nx-status-pill" data-testid="workflow-editing-badge">
                  {t.workflowsEditing}: {draft.id.slice(0, 8)}
                </span>
              ) : null}
              <button
                type="button"
                className="nx-btn"
                onClick={startNewDraft}
                data-testid="workflow-new-draft"
              >
                {t.workflowsNewRule}
              </button>
              <button
                type="submit"
                className="nx-btn nx-btn-primary"
                disabled={
                  saving ||
                  !draft.name.trim() ||
                  draft.when_all.length === 0 ||
                  draft.then_actions.length === 0
                }
                data-testid="workflow-save"
              >
                {saving ? t.workflowsSaving : t.workflowsSave}
              </button>
            </div>
          </div>

          <div className="nx-wf-canvas" data-testid="workflow-canvas" data-interactive="1">
            <div className="nx-wf-canvas__trigger" data-testid="workflow-canvas-trigger">
              <strong>{t.workflowsTrigger}</strong>
              <span>{t.workflowsTriggerHint}</span>
            </div>
            <div className="nx-wf-canvas__arrow" aria-hidden="true">
              ↓
            </div>
            <div className="nx-wf-canvas__row">
              <div
                className="nx-wf-canvas__col"
                data-lane="when"
                data-drag-over={dragOverLane === "when" ? "1" : undefined}
                onDragOver={(ev) => {
                  ev.preventDefault();
                  setDragOverLane("when");
                }}
                onDragLeave={() => setDragOverLane((v) => (v === "when" ? null : v))}
                onDrop={(ev) => onLaneDrop("when", ev)}
                data-testid="workflow-canvas-when-lane"
              >
                <p className="nx-wf-canvas__lane">{t.workflowsSe}</p>
                {draft.when_all.length === 0 ? (
                  <p className="nx-wf-drop-hint">{t.workflowsDropHintWhen}</p>
                ) : null}
                <button
                  type="button"
                  className="nx-btn nx-btn-ghost nx-btn-xs nx-wf-lane-add"
                  onClick={addCondition}
                  data-testid="workflow-add-when"
                >
                  + {t.workflowsAddCondition}
                </button>
                {draft.when_all.map((c, i) => (
                  <div
                    key={`when-${i}`}
                    className="nx-wf-node"
                    draggable
                    onDragStart={(ev) => {
                      ev.dataTransfer.setData(REORDER_MIME, JSON.stringify({ lane: "when", index: i }));
                      ev.dataTransfer.effectAllowed = "move";
                      document.body.classList.add("nx-dragging");
                    }}
                    onDragEnd={onDragCursorEnd}
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={(ev) => onNodeDrop("when", i, ev)}
                    data-testid={`workflow-canvas-when-${i}`}
                  >
                    <span className="nx-wf-node__step" aria-hidden="true">
                      {i + 1}
                    </span>
                    <div className="nx-wf-node__row">
                      <select
                        value={c.field}
                        onChange={(ev) => updateCondition(i, { field: ev.target.value })}
                        data-testid={`workflow-cond-field-${i}`}
                      >
                        {fields.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="nx-wf-node__remove"
                        aria-label={t.workflowsRemoveNode}
                        onClick={() => removeCondition(i)}
                        data-testid={`workflow-cond-remove-${i}`}
                      >
                        ×
                      </button>
                    </div>
                    <div className="nx-wf-node__row">
                      <select
                        value={c.op}
                        onChange={(ev) => updateCondition(i, { op: ev.target.value })}
                        data-testid={`workflow-cond-op-${i}`}
                      >
                        {ops.map((o) => (
                          <option key={o} value={o}>
                            {wfOpLabel(o, t)}
                          </option>
                        ))}
                      </select>
                      <input
                        aria-label={t.workflowsValue}
                        value={c.value}
                        onChange={(ev) => updateCondition(i, { value: ev.target.value })}
                        data-testid={`workflow-cond-value-${i}`}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="nx-wf-canvas__arrow" aria-hidden="true">
                →
              </div>

              <div
                className="nx-wf-canvas__col"
                data-lane="then"
                data-drag-over={dragOverLane === "then" ? "1" : undefined}
                onDragOver={(ev) => {
                  ev.preventDefault();
                  setDragOverLane("then");
                }}
                onDragLeave={() => setDragOverLane((v) => (v === "then" ? null : v))}
                onDrop={(ev) => onLaneDrop("then", ev)}
                data-testid="workflow-canvas-then-lane"
              >
                <p className="nx-wf-canvas__lane">{t.workflowsEntao}</p>
                {draft.then_actions.length === 0 ? (
                  <p className="nx-wf-drop-hint">{t.workflowsDropHintThen}</p>
                ) : null}
                <button
                  type="button"
                  className="nx-btn nx-btn-ghost nx-btn-xs nx-wf-lane-add"
                  onClick={() => addAction("then")}
                  data-testid="workflow-add-then"
                >
                  + {t.workflowsAddAction}
                </button>
                {draft.then_actions.map((a, i) => (
                  <div
                    key={`then-${i}`}
                    className="nx-wf-node nx-wf-node--then"
                    draggable
                    onDragStart={(ev) => {
                      ev.dataTransfer.setData(REORDER_MIME, JSON.stringify({ lane: "then", index: i }));
                      ev.dataTransfer.effectAllowed = "move";
                      document.body.classList.add("nx-dragging");
                    }}
                    onDragEnd={onDragCursorEnd}
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={(ev) => onNodeDrop("then", i, ev)}
                    data-testid={`workflow-canvas-then-${i}`}
                  >
                    <span className="nx-wf-node__step" aria-hidden="true">
                      {i + 1}
                    </span>
                    <div className="nx-wf-node__row">
                      <select
                        value={a.type}
                        onChange={(ev) => updateAction("then", i, { type: ev.target.value })}
                        data-testid={`workflow-act-type-${i}`}
                      >
                        {actionTypes.map((x) => (
                          <option key={x} value={x}>
                            {wfActionLabel(x, t)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="nx-wf-node__remove"
                        aria-label={t.workflowsRemoveNode}
                        onClick={() => removeAction("then", i)}
                        data-testid={`workflow-act-remove-${i}`}
                      >
                        ×
                      </button>
                    </div>
                    {a.type === "enqueue_notification" ? (
                      <div className="nx-wf-node__row">
                        <select
                          aria-label={t.workflowsChannel}
                          value={a.channel ?? "email"}
                          onChange={(ev) => updateAction("then", i, { channel: ev.target.value })}
                          data-testid={`workflow-act-channel-${i}`}
                        >
                          {channels.map((ch) => (
                            <option key={ch} value={ch}>
                              {ch}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>

              <div className="nx-wf-canvas__arrow" aria-hidden="true">
                →
              </div>

              <div
                className="nx-wf-canvas__col"
                data-lane="else"
                data-drag-over={dragOverLane === "else" ? "1" : undefined}
                onDragOver={(ev) => {
                  ev.preventDefault();
                  setDragOverLane("else");
                }}
                onDragLeave={() => setDragOverLane((v) => (v === "else" ? null : v))}
                onDrop={(ev) => onLaneDrop("else", ev)}
                data-testid="workflow-canvas-else-lane"
              >
                <p className="nx-wf-canvas__lane">{t.workflowsSenao}</p>
                {draft.else_actions.length === 0 ? (
                  <p className="nx-wf-drop-hint">{t.workflowsDropHintElse}</p>
                ) : null}
                <button
                  type="button"
                  className="nx-btn nx-btn-ghost nx-btn-xs nx-wf-lane-add"
                  onClick={() => addAction("else")}
                  data-testid="workflow-add-else"
                >
                  + {t.workflowsAddAction}
                </button>
                {draft.else_actions.map((a, i) => (
                  <div
                    key={`else-${i}`}
                    className="nx-wf-node nx-wf-node--else"
                    draggable
                    onDragStart={(ev) => {
                      ev.dataTransfer.setData(
                        REORDER_MIME,
                        JSON.stringify({ lane: "else", index: i }),
                      );
                      ev.dataTransfer.effectAllowed = "move";
                      document.body.classList.add("nx-dragging");
                    }}
                    onDragEnd={onDragCursorEnd}
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={(ev) => onNodeDrop("else", i, ev)}
                    data-testid={`workflow-canvas-else-${i}`}
                  >
                    <span className="nx-wf-node__step" aria-hidden="true">
                      {i + 1}
                    </span>
                    <div className="nx-wf-node__row">
                      <select
                        value={a.type}
                        onChange={(ev) => updateAction("else", i, { type: ev.target.value })}
                        data-testid={`workflow-else-act-type-${i}`}
                      >
                        {actionTypes.map((x) => (
                          <option key={x} value={x}>
                            {wfActionLabel(x, t)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="nx-wf-node__remove"
                        aria-label={t.workflowsRemoveNode}
                        onClick={() => removeAction("else", i)}
                        data-testid={`workflow-else-act-remove-${i}`}
                      >
                        ×
                      </button>
                    </div>
                    {a.type === "enqueue_notification" ? (
                      <div className="nx-wf-node__row">
                        <select
                          aria-label={t.workflowsChannel}
                          value={a.channel ?? "email"}
                          onChange={(ev) =>
                            updateAction("else", i, { channel: ev.target.value })
                          }
                          data-testid={`workflow-else-act-channel-${i}`}
                        >
                          {channels.map((ch) => (
                            <option key={ch} value={ch}>
                              {ch}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </form>
      </div>

      <h2 className="nx-account-form__title">{t.workflowsRules}</h2>
      <ul className="nx-list" data-testid="workflows-rules">
        {rules.map((rule) => (
          <li key={rule.id} className="nx-list__item">
            <div className="nx-list__row">
              <strong data-testid={`workflow-rule-${rule.id}`}>
                {rule.name ? `${rule.name} · ${rule.id}` : rule.id}
              </strong>
              <button
                type="button"
                className="nx-btn"
                onClick={() => loadRuleIntoCanvas(rule)}
                data-testid={`workflow-edit-${rule.id}`}
              >
                {t.workflowsEdit}
              </button>
              <button
                type="button"
                className="nx-btn nx-btn-primary"
                disabled={pending === rule.id}
                data-testid={`workflow-run-${rule.id}`}
                onClick={() => void onRun(rule)}
              >
                {pending === rule.id ? t.workflowsRunning : t.workflowsRun}
              </button>
              <button
                type="button"
                className="nx-btn"
                disabled={pending === `del-${rule.id}`}
                data-testid={`workflow-delete-${rule.id}`}
                onClick={() => void onDelete(rule.id)}
              >
                {t.workflowsDelete}
              </button>
            </div>
            <p className="nx-lede nx-lede--soft">
              {t.workflowsWhen}: {rule.when}
            </p>
            <p className="nx-lede nx-lede--soft">
              {t.workflowsThen}: {rule.then}
            </p>
            {rule.else && rule.else !== "(noop)" ? (
              <p className="nx-lede nx-lede--soft">
                {t.workflowsElse}: {rule.else}
              </p>
            ) : null}
          </li>
        ))}
      </ul>

      <h2 className="nx-account-form__title">{t.workflowsExecutions}</h2>
      <ul className="nx-list" data-testid="workflows-executions">
        {executions.length === 0 ? (
          <li className="nx-lede nx-lede--soft">{t.workflowsEmpty}</li>
        ) : (
          executions.map((exec) => (
            <li key={exec.id} className="nx-list__item">
              <strong>{exec.rule_id}</strong>
              <span className="nx-status-pill">{exec.status}</span>
              <p className="nx-lede nx-lede--soft">
                {new Date(exec.created_at).toLocaleString()} · {exec.id.slice(0, 8)}
              </p>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
