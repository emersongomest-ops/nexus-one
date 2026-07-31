"use client";

import { useCallback, useEffect, useState } from "react";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  enqueueNotification,
  fetchWorkflowExecutions,
  fetchWorkflowRules,
  runWorkflowExecution,
  type WorkflowExecution,
  type WorkflowRule,
} from "@/lib/api";

function notifyTemplateForRule(rule: WorkflowRule): string | null {
  const then = rule.then.toLowerCase();
  if (then.includes("enqueue_notification") || then.includes("notify")) {
    return `workflow_${rule.id}`;
  }
  return null;
}

export function WorkflowsPanel() {
  const { t } = usePrefs();
  const [rules, setRules] = useState<WorkflowRule[]>([]);
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [ruleList, execList] = await Promise.all([
        fetchWorkflowRules(),
        fetchWorkflowExecutions(),
      ]);
      setRules(ruleList);
      setExecutions(execList);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workflowsLoadFail);
    }
  }, [t]);

  useEffect(() => {
    void reload();
  }, [reload]);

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

      <h2 className="nx-account-form__title">{t.workflowsRules}</h2>
      <ul className="nx-list" data-testid="workflows-rules">
        {rules.map((rule) => (
          <li key={rule.id} className="nx-list__item">
            <div className="nx-list__row">
              <strong data-testid={`workflow-rule-${rule.id}`}>{rule.id}</strong>
              <button
                type="button"
                className="nx-btn nx-btn-primary"
                disabled={pending === rule.id}
                data-testid={`workflow-run-${rule.id}`}
                onClick={() => void onRun(rule)}
              >
                {pending === rule.id ? t.workflowsRunning : t.workflowsRun}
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
