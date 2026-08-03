import type { Messages } from "@/lib/i18n";

/** Shared labels for /me/activity and tenant audit (T7). */
export function activityTypeLabel(t: Messages, type: string): string {
  switch (type) {
    case "auth.login":
      return t.activityTypeAuthLogin;
    case "auth.logout":
      return t.activityTypeAuthLogout;
    case "membership.invited":
      return t.activityTypeMembershipInvited;
    case "membership.revoked":
      return t.activityTypeMembershipRevoked;
    default:
      return type;
  }
}
