import { describe, expect, it } from "vitest";
import { dictionaries } from "./i18n";
import { activityTypeLabel } from "./activityLabels";

describe("activityLabels (T7)", () => {
  it("maps known types and falls back to raw type", () => {
    const t = dictionaries["pt-BR"];
    expect(activityTypeLabel(t, "auth.login")).toBe(t.activityTypeAuthLogin);
    expect(activityTypeLabel(t, "membership.revoked")).toBe(
      t.activityTypeMembershipRevoked,
    );
    expect(activityTypeLabel(t, "custom.event")).toBe("custom.event");
  });
});
