"use client";

import { useId, useMemo, useState } from "react";

export type NxMultiPickOption = {
  id: string;
  label: string;
  hint?: string;
  /** Group heading in the dropdown list */
  group?: string;
};

type NxMultiPickProps = {
  options: NxMultiPickOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  testId?: string;
  disabled?: boolean;
};

export function NxMultiPick({
  options,
  selected,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  testId,
  disabled = false,
}: NxMultiPickProps) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const optionMap = useMemo(() => {
    const map = new Map<string, NxMultiPickOption>();
    for (const opt of options) map.set(opt.id, opt);
    return map;
  }, [options]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.hint?.toLowerCase().includes(q) ?? false) ||
        (opt.group?.toLowerCase().includes(q) ?? false),
    );
  }, [options, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, NxMultiPickOption[]>();
    for (const opt of filtered) {
      const key = opt.group ?? "";
      const list = map.get(key) ?? [];
      list.push(opt);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [filtered]);

  function toggle(id: string) {
    onChange(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  }

  function removeChip(id: string) {
    onChange(selected.filter((x) => x !== id));
  }

  return (
    <div
      className="nx-multi-pick"
      data-testid={testId}
      data-open={open ? "true" : "false"}
    >
      <div className="nx-multi-pick__chips" aria-live="polite">
        {selected.length === 0 ? (
          <span className="nx-multi-pick__placeholder">{placeholder}</span>
        ) : (
          selected.map((id) => {
            const opt = optionMap.get(id);
            return (
              <span key={id} className="nx-multi-pick__chip">
                <span>{opt?.label ?? id}</span>
                {!disabled ? (
                  <button
                    type="button"
                    className="nx-multi-pick__chip-remove"
                    aria-label={`Remove ${opt?.label ?? id}`}
                    onClick={() => removeChip(id)}
                  >
                    ×
                  </button>
                ) : null}
              </span>
            );
          })
        )}
      </div>
      <div className="nx-multi-pick__combobox">
        <input
          type="search"
          className="nx-multi-pick__input"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          placeholder={searchPlaceholder}
          value={query}
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpen(false);
              setQuery("");
            }
          }}
        />
        {open && !disabled ? (
          <ul
            id={listId}
            className="nx-multi-pick__list"
            role="listbox"
            aria-multiselectable="true"
          >
            {grouped.length === 0 ? (
              <li className="nx-multi-pick__empty">{emptyLabel}</li>
            ) : (
              grouped.map(([group, items]) => (
                <li key={group || "__ungrouped"} className="nx-multi-pick__group">
                  {group ? (
                    <span className="nx-multi-pick__group-label">{group}</span>
                  ) : null}
                  <ul className="nx-multi-pick__group-list">
                    {items.map((opt) => {
                      const checked = selected.includes(opt.id);
                      return (
                        <li key={opt.id}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={checked}
                            className="nx-multi-pick__option"
                            data-selected={checked ? "true" : "false"}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => toggle(opt.id)}
                          >
                            <span>{opt.label}</span>
                            {opt.hint ? (
                              <em className="nx-mute">{opt.hint}</em>
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>
      {open && !disabled ? (
        <button
          type="button"
          className="nx-multi-pick__backdrop"
          aria-hidden
          tabIndex={-1}
          onClick={() => {
            setOpen(false);
            setQuery("");
          }}
        />
      ) : null}
    </div>
  );
}
