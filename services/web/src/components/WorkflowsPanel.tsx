"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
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
  type WorkflowAction,
  type WorkflowCatalog,
  type WorkflowCondition,
  type WorkflowExecution,
  type WorkflowRule,
} from "@/lib/api";

function notifyTemplateForRule(rule: WorkflowRule): string | null {
  const then = (rule.then ?? "").toLowerCase();
  const actions = rule.then_actions ?? [];
  if (
    then.includes("enqueue_notification") ||
    then.includes("notify") ||
    actions.some(
      (a) =>
        a.type === "enqueue_notification" || a.type === "notify_ops",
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
  const [name, setName] = useState("");
  const [conditions, setConditions] = useState<WorkflowCondition[]>([
    { field: "ticket.status", op: "eq", value: "open" },
  ]);
  const [actions, setActions] = useState<WorkflowAction[]>([
    { type: "notify_ops" },
  ]);
  const [canvasRuleId, setCanvasRuleId] = useState<string | null>(null);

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
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workflowsLoadFail);
    }
  }, [t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (!rules.length) {
      setCanvasRuleId(null);
      return;
    }
    if (!canvasRuleId || !rules.some((r) => r.id === canvasRuleId)) {
      setCanvasRuleId(rules[0]!.id);
    }
  }, [rules, canvasRuleId]);

  const canvasRule =
    rules.find((r) => r.id === canvasRuleId) ?? rules[0] ?? null;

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

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || conditions.length === 0 || actions.length === 0) return;
    setSaving(true);
    setNotice(null);
    try {
      const rule = await createWorkflowRule({
        name: name.trim(),
        when_all: conditions,
        then_actions: actions,
      });
      setNotice(t.workflowsCreateOk.replace("{id}", rule.id));
      setName("");
      setConditions([{ field: "ticket.status", op: "eq", value: "open" }]);
      setActions([{ type: "notify_ops" }]);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workflowsCreateFail);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(id: string) {
    setPending(`del-${id}`);
    try {
      await deleteWorkflowRule(id);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workflowsCreateFail);
    } finally {
      setPending(null);
    }
  }

  const fields = catalog?.fields ?? ["ticket.status"];
  const ops = catalog?.ops ?? ["eq"];
  const actionTypes = catalog?.actions ?? ["notify_ops"];
  const channels = catalog?.channels ?? ["email"];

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

      <h2 className="nx-account-form__title">{t.workflowsBuilder}</h2>
      <form
        className="nx-account-form"
        data-testid="workflows-builder"
        onSubmit={(ev) => void onCreate(ev)}
      >
        <label className="nx-field">
          <span>{t.workflowsName}</span>
          <input
            value={name}
            onChange={(ev) => setName(ev.target.value)}
            maxLength={120}
            required
            data-testid="workflow-rule-name"
          />
        </label>

        <p className="nx-lede nx-lede--soft">{t.workflowsWhen}</p>
        {conditions.map((c, idx) => (
          <div key={`c-${idx}`} className="nx-list__row" data-testid={`workflow-cond-${idx}`}>
            <select
              value={c.field}
              onChange={(ev) => {
                const next = [...conditions];
                next[idx] = { ...c, field: ev.target.value };
                setConditions(next);
              }}
            >
              {fields.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <select
              value={c.op}
              onChange={(ev) => {
                const next = [...conditions];
                next[idx] = { ...c, op: ev.target.value };
                setConditions(next);
              }}
            >
              {ops.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            <input
              aria-label={t.workflowsValue}
              value={c.value}
              onChange={(ev) => {
                const next = [...conditions];
                next[idx] = { ...c, value: ev.target.value };
                setConditions(next);
              }}
              required
            />
          </div>
        ))}
        <button
          type="button"
          className="nx-btn"
          onClick={() =>
            setConditions([
              ...conditions,
              { field: fields[0]!, op: ops[0]!, value: "" },
            ])
          }
        >
          + {t.workflowsAddCondition}
        </button>

        <p className="nx-lede nx-lede--soft">{t.workflowsThen}</p>
        {actions.map((a, idx) => (
          <div key={`a-${idx}`} className="nx-list__row" data-testid={`workflow-act-${idx}`}>
            <select
              value={a.type}
              onChange={(ev) => {
                const next = [...actions];
                next[idx] = { ...a, type: ev.target.value };
                setActions(next);
              }}
            >
              {actionTypes.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
            {a.type === "enqueue_notification" ? (
              <select
                aria-label={t.workflowsChannel}
                value={a.channel ?? "email"}
                onChange={(ev) => {
                  const next = [...actions];
                  next[idx] = { ...a, channel: ev.target.value };
                  setActions(next);
                }}
              >
                {channels.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        ))}
        <button
          type="button"
          className="nx-btn"
          onClick={() =>
            setActions([...actions, { type: actionTypes[0]! }])
          }
        >
          + {t.workflowsAddAction}
        </button>

        <button
          type="submit"
          className="nx-btn nx-btn-primary"
          disabled={saving}
          data-testid="workflow-create"
        >
          {saving ? t.workflowsCreating : t.workflowsCreate}
        </button>
      </form>

      <h2 className="nx-account-form__title">{t.workflowsCanvas}</h2>
      <p className="nx-lede nx-lede--soft">{t.workflowsCanvasLede}</p>
      {rules.length > 0 ? (
        <label className="nx-field">
          <span>{t.workflowsCanvasSelect}</span>
          <select
            value={canvasRule?.id ?? ""}
            onChange={(ev) => setCanvasRuleId(ev.target.value)}
            data-testid="workflow-canvas-select"
          >
            {rules.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name || r.id}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {canvasRule ? (
        <div
          className="nx-wf-canvas"
          data-testid="workflow-canvas"
          data-rule-id={canvasRule.id}
        >
          <div className="nx-wf-canvas__col" data-lane="when">
            <p className="nx-wf-canvas__lane">{t.workflowsWhen}</p>
            {(canvasRule.when_all ?? []).map((c, i) => (
              <div
                key={`when-${i}`}
                className="nx-wf-node"
                data-testid={`workflow-canvas-when-${i}`}
              >
                <strong>{c.field}</strong>
                <span>
                  {c.op} {c.value}
                </span>
              </div>
            ))}
          </div>
          <div className="nx-wf-canvas__arrow" aria-hidden="true">
            →
          </div>
          <div className="nx-wf-canvas__col" data-lane="then">
            <p className="nx-wf-canvas__lane">{t.workflowsThen}</p>
            {(canvasRule.then_actions ?? []).map((a, i) => (
              <div
                key={`then-${i}`}
                className="nx-wf-node nx-wf-node--then"
                data-testid={`workflow-canvas-then-${i}`}
              >
                <strong>{a.type}</strong>
                {a.channel ? <span>{a.channel}</span> : null}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="nx-lede nx-lede--soft">{t.workflowsEmpty}</p>
      )}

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
