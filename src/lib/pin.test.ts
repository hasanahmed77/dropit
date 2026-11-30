import { afterEach, describe, expect, it, vi } from "vitest";
import {
  accessCookieName,
  hashIp,
  hashPin,
  isValidPin,
  pinSecret,
  signAccess,
  verifyAccess,
} from "./pin";

const secret = "a".repeat(32);
const other = "b".repeat(32);
const folder = "11111111-1111-4111-8111-111111111111";

afterEach(() => vi.unstubAllEnvs());

describe("isValidPin", () => {
  it.each(["0000", "4821", "9999"])("accepts %s", (pin) => expect(isValidPin(pin)).toBe(true));
  it.each(["", "123", "12345", "12a4", " 1234", "١٢٣٤"])("rejects %j", (pin) =>
    expect(isValidPin(pin)).toBe(false),
  );
});

describe("hashPin", () => {
  it("is stable and matches the database format", () => {
    const h = hashPin(secret, folder, "4821");
    expect(h).toBe(hashPin(secret, folder, "4821"));
    expect(h).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("differs by PIN, folder and secret", () => {
    const h = hashPin(secret, folder, "4821");
    expect(hashPin(secret, folder, "4822")).not.toBe(h);
    expect(hashPin(secret, "22222222-2222-4222-8222-222222222222", "4821")).not.toBe(h);
    expect(hashPin(other, folder, "4821")).not.toBe(h);
  });
});

describe("access tokens", () => {
  const pin = hashPin(secret, folder, "4821");
  const now = 1_800_000_000_000;
  const token = signAccess(secret, folder, pin, now + 60_000);

  it("verify for the right folder, PIN and time", () => {
    expect(verifyAccess(secret, token, folder, pin, now)).toBe(true);
  });

  it.each([
    ["missing", undefined, folder, pin, now],
    ["expired", token, folder, pin, now + 60_000],
    ["another folder", token, "22222222-2222-4222-8222-222222222222", pin, now],
    ["a changed PIN", token, folder, hashPin(secret, folder, "0000"), now],
    ["garbage", "nope", folder, pin, now],
    ["a tampered expiry", `${now + 999_999}.${token.split(".")[1]}`, folder, pin, now],
  ])("reject %s", (_, t, f, p, at) => {
    expect(verifyAccess(secret, t, f, p, at)).toBe(false);
  });

  it("reject tokens signed with another secret", () => {
    expect(verifyAccess(other, token, folder, pin, now)).toBe(false);
  });
});

describe("helpers", () => {
  it("hashIp is stable and not the IP", () => {
    expect(hashIp(secret, "203.0.113.7")).toBe(hashIp(secret, "203.0.113.7"));
    expect(hashIp(secret, "203.0.113.7")).not.toContain("203");
  });

  it("cookie names are per folder", () => {
    expect(accessCookieName(folder)).toBe(`ezdeck_pin_${folder}`);
  });

  it("pinSecret requires a long enough secret", () => {
    vi.stubEnv("PIN_SECRET", "short");
    expect(() => pinSecret()).toThrow("PIN_SECRET");
    vi.stubEnv("PIN_SECRET", secret);
    expect(pinSecret()).toBe(secret);
  });
});
