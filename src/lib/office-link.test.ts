import { describe, expect, it } from "vitest";
import { OFFICE_LINK_TTL_MS, signOfficeLink, verifyOfficeLink } from "./office-link";

const secret = "k".repeat(32);
const now = 1_800_000_000_000;
const file = "11111111-1111-4111-8111-111111111111";
const pin = "p".repeat(43);

describe("office viewer links", () => {
  const { exp, sig } = signOfficeLink(secret, file, pin, now + 60_000);

  it("verify for the same file, PIN and time", () => {
    expect(verifyOfficeLink(secret, file, pin, exp, sig, now)).toBe(true);
  });

  it("never use a parameter named token (Microsoft's viewer rejects it)", () => {
    const query = new URLSearchParams(signOfficeLink(secret, file, null, now + 1000)).toString();
    expect(query).not.toMatch(/(^|&)token=/);
  });

  it.each([
    ["expired", file, pin, exp, sig, now + 60_000],
    ["another file", "22222222-2222-4222-8222-222222222222", pin, exp, sig, now],
    ["a changed PIN", file, "q".repeat(43), exp, sig, now],
    ["a removed PIN", file, null, exp, sig, now],
    ["a missing signature", file, pin, exp, null, now],
    ["a garbage expiry", file, pin, "soon", sig, now],
    ["a tampered expiry", file, pin, String(now + 50_000), sig, now],
  ])("reject %s", (_, f, p, e, s, at) => {
    expect(verifyOfficeLink(secret, f, p as string | null, e, s, at)).toBe(false);
  });

  it("reject links valid for longer than the TTL", () => {
    const far = signOfficeLink(secret, file, pin, now + OFFICE_LINK_TTL_MS + 60_000);
    expect(verifyOfficeLink(secret, file, pin, far.exp, far.sig, now)).toBe(false);
  });

  it("reject links signed with another secret", () => {
    expect(verifyOfficeLink("z".repeat(32), file, pin, exp, sig, now)).toBe(false);
  });
});
