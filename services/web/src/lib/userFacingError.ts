import type { Messages } from "@/lib/i18n";

/** Minimal shape — avoids importing the huge `api.ts` client in unit tests. */
export type ApiErrorLike = {
  status: number;
  message: string;
  code?: string;
};

/**
 * R6-02 — map ApiError to a user-facing string without status codes or `(ERROR_CODE)` suffixes.
 * Raw `err.message` stays available for console/logging.
 */
export function userFacingApiMessage(err: ApiErrorLike, t: Messages): string {
  if (err.status === 429) {
    return t.rateLimited;
  }
  if (err.status === 401) {
    return t.invalidCredentials;
  }
  if (err.status === 403) {
    return t.forbiddenGeneric;
  }
  if (err.status >= 500) {
    return t.serverErrorGeneric;
  }

  const raw = (err.message ?? "").trim();
  if (/invalid credentials/i.test(raw)) {
    return t.invalidCredentials;
  }
  if (!raw || /^Request failed(\s*\(\d+\))?$/i.test(raw)) {
    return t.requestFailedGeneric;
  }

  // Strip trailing " (SOME_CODE)" if a caller already concatenated it.
  return raw.replace(/\s*\([A-Z][A-Z0-9_]{2,}\)\s*$/u, "").trim() || t.requestFailedGeneric;
}
