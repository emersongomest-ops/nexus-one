"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { NxModal } from "@/components/NxModal";
import { usePrefs } from "@/components/PrefsProvider";
import {
  ApiError,
  canManageTenant,
  createApproverGroup,
  createOpsSector,
  createOpsTeam,
  deleteApproverGroup,
  deleteOpsSector,
  deleteOpsTeam,
  fetchApproverGroups,
  fetchChatDirectory,
  fetchOpsSectors,
  fetchOpsTeams,
  updateApproverGroup,
  updateOpsSector,
  updateOpsTeam,
  type DirectoryPerson,
  type NamedOrgGroup,
} from "@/lib/api";

type Kind = "teams" | "groups" | "sectors";

/**
 * Shared CRUD for Ops Teams / Approver Groups (ADR-NX-043 Fatia 1).
 */
export function NamedOrgGroupPanel({ kind }: { kind: Kind }) {
  const { t } = usePrefs();
  const manage = canManageTenant();
  const [rows, setRows] = useState<NamedOrgGroup[]>([]);
  const [directory, setDirectory] = useState<DirectoryPerson[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<NamedOrgGroup | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [userIds, setUserIds] = useState<number[]>([]);
  const [pending, setPending] = useState(false);

  const labels = useMemo(() => {
    if (kind === "teams") {
      return {
        badge: t.navOpsTeams,
        title: t.opsTeamsTitle,
        lede: t.opsTeamsLede,
        empty: t.opsTeamsEmpty,
        create: t.opsTeamsCreate,
      };
    }
    if (kind === "sectors") {
      return {
        badge: t.navOpsSectors,
        title: t.opsSectorsTitle,
        lede: t.opsSectorsLede,
        empty: t.opsSectorsEmpty,
        create: t.opsSectorsCreate,
      };
    }
    return {
      badge: t.navApproverGroups,
      title: t.approverGroupsTitle,
      lede: t.approverGroupsLede,
      empty: t.approverGroupsEmpty,
      create: t.approverGroupsCreate,
    };
  }, [kind, t]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [list, dir] = await Promise.all([
        kind === "teams"
          ? fetchOpsTeams()
          : kind === "sectors"
            ? fetchOpsSectors()
            : fetchApproverGroups(),
        fetchChatDirectory().catch(() => [] as DirectoryPerson[]),
      ]);
      setRows(list);
      setDirectory(dir);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workspaceLoadFail);
    } finally {
      setLoading(false);
    }
  }, [kind, t.workspaceLoadFail]);

  useEffect(() => {
    void reload();
  }, [reload]);

  function openCreate() {
    setEditing(null);
    setName("");
    setDescription("");
    setUserIds([]);
    setModalOpen(true);
  }

  function openEdit(row: NamedOrgGroup) {
    setEditing(row);
    setName(row.name);
    setDescription(row.description ?? "");
    setUserIds(row.user_ids ?? []);
    setModalOpen(true);
  }

  function toggleUser(id: number) {
    setUserIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!manage || !name.trim()) return;
    setPending(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        user_ids: userIds,
      };
      if (editing) {
        if (kind === "teams") await updateOpsTeam(editing.id, payload);
        else if (kind === "sectors") await updateOpsSector(editing.id, payload);
        else await updateApproverGroup(editing.id, payload);
      } else if (kind === "teams") {
        await createOpsTeam(payload);
      } else if (kind === "sectors") {
        await createOpsSector(payload);
      } else {
        await createApproverGroup(payload);
      }
      setModalOpen(false);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workspaceLoadFail);
    } finally {
      setPending(false);
    }
  }

  async function onDelete(row: NamedOrgGroup) {
    if (!manage) return;
    if (!window.confirm(t.orgGroupDeleteConfirm)) return;
    try {
      if (kind === "teams") await deleteOpsTeam(row.id);
      else if (kind === "sectors") await deleteOpsSector(row.id);
      else await deleteApproverGroup(row.id);
      await reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t.workspaceLoadFail);
    }
  }

  return (
    <section data-testid={`org-${kind}-panel`}>
      <div className="nx-dash-head">
        <div>
          <p className="nx-dash-badge">{labels.badge}</p>
          <h1>{labels.title}</h1>
          <p className="nx-lede">{labels.lede}</p>
        </div>
        {manage ? (
          <div className="nx-dash-actions">
            <button
              type="button"
              className="nx-btn nx-btn-primary"
              data-testid={`org-${kind}-new`}
              onClick={openCreate}
            >
              {labels.create}
            </button>
          </div>
        ) : null}
      </div>
      {error ? (
        <p className="nx-error" role="alert">
          {error}
        </p>
      ) : null}
      {loading ? <p className="nx-loading">{t.loadingContext}</p> : null}
      {!loading && rows.length === 0 ? (
        <p className="nx-lede" data-testid={`org-${kind}-empty`}>
          {labels.empty}
        </p>
      ) : null}
      {rows.length > 0 ? (
        <ul className="nx-list" data-testid={`org-${kind}-list`}>
          {rows.map((row) => (
            <li key={row.id} className="nx-list__item">
              <strong>{row.name}</strong>
              {row.description ? (
                <p className="nx-lede nx-lede--soft">{row.description}</p>
              ) : null}
              <p className="nx-lede nx-lede--soft">
                {t.orgGroupMembersCount.replace(
                  "{n}",
                  String(row.user_ids?.length ?? 0),
                )}
              </p>
              {manage ? (
                <div className="nx-modal__footer">
                  <button
                    type="button"
                    className="nx-btn nx-btn-ghost"
                    onClick={() => openEdit(row)}
                  >
                    {t.accountsEdit}
                  </button>
                  <button
                    type="button"
                    className="nx-btn nx-btn-ghost"
                    onClick={() => void onDelete(row)}
                  >
                    {t.accountsDelete}
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <NxModal
        open={modalOpen}
        title={editing ? labels.title : labels.create}
        onClose={() => setModalOpen(false)}
        size="md"
        testId={`org-${kind}-modal`}
      >
        <form className="nx-modal-form" onSubmit={onSave}>
          <div className="nx-modal-grid">
            <label className="nx-modal-grid__full">
              <span>{t.orgGroupName}</span>
              <input
                className="nx-input-plain"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                data-testid={`org-${kind}-name`}
              />
            </label>
            <label className="nx-modal-grid__full">
              <span>{t.orgGroupDescription}</span>
              <textarea
                className="nx-input-plain nx-textarea"
                rows={2}
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <fieldset className="nx-modal-grid__full">
              <legend>{t.orgGroupMembers}</legend>
              <ul className="nx-list">
                {directory.map((p) => (
                    <li key={p.user_id}>
                      <label className="nx-field nx-field--check">
                        <input
                          type="checkbox"
                          checked={userIds.includes(p.user_id)}
                          onChange={() => toggleUser(p.user_id)}
                        />
                        <span>
                          {p.name || p.email || `#${p.user_id}`}
                        </span>
                      </label>
                    </li>
                  ))}
              </ul>
            </fieldset>
          </div>
          <div className="nx-modal__footer">
            <button
              type="button"
              className="nx-btn nx-btn-ghost"
              onClick={() => setModalOpen(false)}
            >
              {t.accountsCancel}
            </button>
            <button
              type="submit"
              className="nx-btn nx-btn-primary"
              disabled={pending}
              data-testid={`org-${kind}-save`}
            >
              {pending ? t.accountsSaving : t.accountsUpdate}
            </button>
          </div>
        </form>
      </NxModal>
    </section>
  );
}
