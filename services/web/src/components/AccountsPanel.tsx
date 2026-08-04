"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { NxModal } from "@/components/NxModal";
import { CurrencyConversionHint } from "@/components/CurrencyConversionHint";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  canMutateAccounts,
  createCxAccount,
  deleteCxAccount,
  ensureDemoCxAccountsForTenant,
  fetchCxAccounts,
  updateCxAccount,
  type CxAccount,
  type CxAccountInput,
} from "@/lib/api";
import { userFacingApiMessage } from "@/lib/userFacingError";
import { getTenantId, getTenants } from "@/lib/session";

function exportAccountsCsv(
  rows: CxAccount[],
  money: (n: number) => string,
): void {
  const header = [
    "id",
    "name",
    "segment",
    "channel",
    "mrr",
    "health",
    "owner",
    "contact",
  ];
  const lines = [
    header.join(","),
    ...rows.map((r) =>
      [
        r.id,
        JSON.stringify(r.name),
        r.segment,
        r.channel,
        JSON.stringify(money(r.mrr_minor)),
        r.health,
        JSON.stringify(r.owner),
        JSON.stringify(r.primary_contact_email ?? ""),
      ].join(","),
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `nexus-accounts-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const emptyForm: CxAccountInput = {
  name: "",
  segment: "smb",
  channel: "direct",
  mrr_minor: 0,
  owner: "",
  touches: 0,
  primary_contact_email: "",
};

export function AccountsPanel() {
  const { t, money } = usePrefs();
  const [rows, setRows] = useState<CxAccount[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [segment, setSegment] = useState<"all" | "enterprise" | "smb">("all");
  const [channel, setChannel] = useState<"all" | "direct" | "partner">("all");
  const [health, setHealth] = useState<"all" | "healthy" | "watch" | "risk">(
    "all",
  );
  const [query, setQuery] = useState("");
  const [form, setForm] = useState<CxAccountInput>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const canMutate = canMutateAccounts();

  const activeSlug = () => {
    const id = getTenantId();
    return getTenants().find((row) => row.id === id)?.slug;
  };

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const list = await ensureDemoCxAccountsForTenant(activeSlug());
      setRows(list);
      setError(null);
    } catch (err) {
      try {
        const list = await fetchCxAccounts();
        setRows(list);
        // List OK: never surface seed/create noise as blocking 500.
        setError(null);
      } catch (listErr) {
        setRows([]);
        const preferred =
          listErr instanceof ApiError
            ? listErr
            : err instanceof ApiError
              ? err
              : null;
        setError(
          preferred
            ? userFacingApiMessage(preferred, t)
            : t.accountsLoadFail,
        );
      }
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (segment !== "all" && row.segment !== segment) return false;
      if (channel !== "all" && row.channel !== channel) return false;
      if (health !== "all" && row.health !== health) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.owner.toLowerCase().includes(q) ||
        (row.primary_contact_email ?? "").toLowerCase().includes(q)
      );
    });
  }, [rows, segment, channel, health, query]);

  const healthLabel = {
    healthy: t.healthHealthy,
    watch: t.healthWatch,
    risk: t.healthRisk,
  } as const;

  function startCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setComposeOpen(true);
  }

  function startEdit(row: CxAccount) {
    setEditingId(row.id);
    setForm({
      name: row.name,
      segment: row.segment,
      channel: row.channel,
      mrr_minor: row.mrr_minor,
      owner: row.owner,
      touches: row.touches,
      primary_contact_email: row.primary_contact_email ?? "",
    });
    setComposeOpen(true);
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    setComposeOpen(false);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    try {
      const payload: CxAccountInput = {
        ...form,
        primary_contact_email: form.primary_contact_email?.trim() || null,
        mrr_minor: Number(form.mrr_minor) || 0,
        touches: Number(form.touches) || 0,
      };
      if (editingId) {
        await updateCxAccount(editingId, payload);
      } else {
        await createCxAccount(payload);
      }
      resetForm();
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.accountsSaveFail);
    } finally {
      setPending(false);
    }
  }

  async function onDelete(id: string) {
    if (!window.confirm(t.accountsDeleteConfirm)) return;
    try {
      await deleteCxAccount(id);
      if (editingId === id) resetForm();
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? userFacingApiMessage(err, t) : t.accountsSaveFail);
    }
  }

  return (
    <section data-testid="accounts-panel">
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{t.navAccounts}</p>
          <h1>{t.accountsTitle}</h1>
          <p className="nx-lede">{t.accountsLede}</p>
          <p className="nx-lede nx-lede--soft">{t.accountsScopeNote}</p>
        </div>
        <div className="nx-dash-actions">
          <button
            type="button"
            className="nx-btn nx-btn-ghost"
            disabled={filtered.length === 0}
            data-testid="accounts-export"
            onClick={() => exportAccountsCsv(filtered, money)}
          >
            {t.accountsExport}
          </button>
          {canMutate ? (
            <button
              type="button"
              className="nx-btn nx-btn-primary"
              data-testid="accounts-new"
              onClick={startCreate}
            >
              {t.accountsCreateTitle}
            </button>
          ) : null}
        </div>
      </div>
      {!canMutate ? (
        <p className="nx-lede nx-lede--soft" data-testid="accounts-readonly">
          {t.accountsReadOnlyNote}
        </p>
      ) : null}
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}

      <CurrencyConversionHint />

      <div className="nx-panel-toolbar" data-testid="accounts-toolbar">
        <div className="nx-filters">
          <label>
            <span>{t.filterSegment}</span>
            <select
              className="nx-select"
              value={segment}
              onChange={(e) =>
                setSegment(e.target.value as "all" | "enterprise" | "smb")
              }
              data-testid="accounts-filter-segment"
            >
              <option value="all">{t.segmentAll}</option>
              <option value="enterprise">{t.segmentEnterprise}</option>
              <option value="smb">{t.segmentSmb}</option>
            </select>
          </label>
          <label>
            <span>{t.filterChannel}</span>
            <select
              className="nx-select"
              value={channel}
              onChange={(e) =>
                setChannel(e.target.value as "all" | "direct" | "partner")
              }
              data-testid="accounts-filter-channel"
            >
              <option value="all">{t.channelAll}</option>
              <option value="direct">{t.channelDirect}</option>
              <option value="partner">{t.channelPartner}</option>
            </select>
          </label>
          <label>
            <span>{t.filterHealth}</span>
            <select
              className="nx-select"
              value={health}
              onChange={(e) =>
                setHealth(
                  e.target.value as "all" | "healthy" | "watch" | "risk",
                )
              }
              data-testid="accounts-filter-health"
            >
              <option value="all">{t.healthAll}</option>
              <option value="healthy">{t.healthHealthy}</option>
              <option value="watch">{t.healthWatch}</option>
              <option value="risk">{t.healthRisk}</option>
            </select>
          </label>
          <label className="nx-filters__search">
            <span>{t.accountsSearchLabel}</span>
            <input
              className="nx-input-plain"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              data-testid="accounts-search"
            />
          </label>
        </div>
        <p className="nx-panel-meta" data-testid="accounts-count">
          {t.resultsCount.replace("{n}", String(filtered.length))}
        </p>
      </div>

      {loading ? <p className="nx-loading">{t.loadingContext}</p> : null}
      {!loading && filtered.length === 0 ? (
        <p className="nx-lede" data-testid="accounts-empty">
          {t.accountsEmpty}
        </p>
      ) : null}
      {filtered.length > 0 ? (
        <div className="nx-table-wrap">
          <table className="nx-table" data-testid="accounts-table">
            <thead>
              <tr>
                <th>{t.colAccount}</th>
                <th>{t.colSegment}</th>
                <th>{t.colChannel}</th>
                <th>{t.colMrr}</th>
                <th>{t.colHealth}</th>
                <th>{t.colOwner}</th>
                <th>{t.accountsContactEmail}</th>
                <th>{canMutate ? t.ticketsColActions : null}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id} data-testid={`account-row-${row.id}`}>
                  <td>{row.name}</td>
                  <td>
                    {row.segment === "enterprise"
                      ? t.segmentEnterprise
                      : t.segmentSmb}
                  </td>
                  <td>
                    {row.channel === "direct"
                      ? t.channelDirect
                      : t.channelPartner}
                  </td>
                  <td>{money(row.mrr_minor)}</td>
                  <td data-health={row.health}>{healthLabel[row.health]}</td>
                  <td>{row.owner}</td>
                  <td>{row.primary_contact_email ?? "—"}</td>
                  <td>
                    {canMutate ? (
                      <>
                        <button
                          type="button"
                          className="nx-btn nx-btn-ghost"
                          data-testid={`account-edit-${row.id}`}
                          onClick={() => startEdit(row)}
                        >
                          {t.accountsEdit}
                        </button>{" "}
                        <button
                          type="button"
                          className="nx-btn nx-btn-ghost"
                          data-testid={`account-delete-${row.id}`}
                          onClick={() => void onDelete(row.id)}
                        >
                          {t.accountsDelete}
                        </button>
                      </>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <NxModal
        open={composeOpen && canMutate}
        title={editingId ? t.accountsEditTitle : t.accountsCreateTitle}
        onClose={resetForm}
        size="md"
        testId="account-form-modal"
      >
        <form
          className="nx-modal-form"
          onSubmit={onSubmit}
          data-testid="account-form"
        >
          <div className="nx-modal-grid">
            <label className="nx-modal-grid__full">
              <span>{t.colAccount}</span>
              <input
                className="nx-input-plain"
                required
                minLength={2}
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                data-testid="account-form-name"
              />
            </label>
            <label>
              <span>{t.filterSegment}</span>
              <select
                className="nx-select"
                value={form.segment}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    segment: e.target.value as "enterprise" | "smb",
                  }))
                }
                data-testid="account-form-segment"
              >
                <option value="enterprise">{t.segmentEnterprise}</option>
                <option value="smb">{t.segmentSmb}</option>
              </select>
            </label>
            <label>
              <span>{t.filterChannel}</span>
              <select
                className="nx-select"
                value={form.channel}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    channel: e.target.value as "direct" | "partner",
                  }))
                }
                data-testid="account-form-channel"
              >
                <option value="direct">{t.channelDirect}</option>
                <option value="partner">{t.channelPartner}</option>
              </select>
            </label>
            <label>
              <span>{t.colMrr}</span>
              <input
                className="nx-input-plain"
                type="number"
                min={0}
                step={100}
                value={form.mrr_minor}
                onChange={(e) =>
                  setForm((f) => ({ ...f, mrr_minor: Number(e.target.value) }))
                }
                data-testid="account-form-mrr"
              />
            </label>
            <label>
              <span>{t.colOwner}</span>
              <input
                className="nx-input-plain"
                required
                value={form.owner}
                onChange={(e) =>
                  setForm((f) => ({ ...f, owner: e.target.value }))
                }
                data-testid="account-form-owner"
              />
            </label>
            <label>
              <span>{t.accountsTouches}</span>
              <input
                className="nx-input-plain"
                type="number"
                min={0}
                value={form.touches ?? 0}
                onChange={(e) =>
                  setForm((f) => ({ ...f, touches: Number(e.target.value) }))
                }
                data-testid="account-form-touches"
              />
            </label>
            <label>
              <span>{t.accountsContactEmail}</span>
              <input
                className="nx-input-plain"
                type="email"
                value={form.primary_contact_email ?? ""}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    primary_contact_email: e.target.value,
                  }))
                }
                data-testid="account-form-email"
              />
            </label>
          </div>
          <div className="nx-modal__footer">
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              onClick={resetForm}
              data-testid="account-form-cancel"
            >
              {t.accountsCancel}
            </button>
            <button
              type="submit"
              className="nx-btn nx-btn-primary"
              disabled={pending}
              data-testid="account-form-save"
            >
              {pending
                ? t.accountsSaving
                : editingId
                  ? t.accountsUpdate
                  : t.accountsCreate}
            </button>
          </div>
        </form>
      </NxModal>
    </section>
  );
}
