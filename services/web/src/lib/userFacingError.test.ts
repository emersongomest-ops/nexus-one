import { describe, expect, it } from "vitest";
import { dictionaries } from "./i18n";
import { userFacingApiMessage } from "./userFacingError";

const t = dictionaries["pt-BR"];

describe("userFacingApiMessage (R6-02)", () => {
  it("hides status and code for 5xx", () => {
    const err = {
      status: 500,
      message: "Request failed (500)",
      code: "INTERNAL",
    };
    expect(userFacingApiMessage(err, t)).toBe(t.serverErrorGeneric);
    expect(userFacingApiMessage(err, t)).not.toMatch(/500|INTERNAL/);
  });

  it("maps 401 / invalid credentials without code", () => {
    const err = {
      status: 401,
      message: "Invalid credentials.",
      code: "INVALID_CREDENTIALS",
    };
    expect(userFacingApiMessage(err, t)).toBe(t.invalidCredentials);
    expect(userFacingApiMessage(err, t)).not.toMatch(/INVALID/);
  });

  it("maps 429 to rate limit copy", () => {
    const err = { status: 429, message: "Too many", code: "RATE_LIMITED" };
    expect(userFacingApiMessage(err, t)).toBe(t.rateLimited);
  });

  it("strips trailing (CODE) from concatenated messages", () => {
    const err = {
      status: 422,
      message: "Membership not found. (MEMBERSHIP_NOT_FOUND)",
    };
    expect(userFacingApiMessage(err, t)).toBe("Membership not found.");
  });
});
