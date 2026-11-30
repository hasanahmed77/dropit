import { describe, expect, it } from "vitest";
import { closestKeepFor, expiresSoon, expiryFor, isKeepFor, timeLeft } from "./expiry";

const now = new Date("2026-12-01T12:00:00Z");
const inHours = (h: number) => new Date(now.getTime() + h * 3600_000);

describe("timeLeft", () => {
  it.each([
    [-1, "expired"],
    [0, "expired"],
    [5, "less than a day left"],
    [23.9, "less than a day left"],
    [24, "1 day left"],
    [35, "1 day left"],
    [37, "2 days left"],
    [7 * 24 - 0.01, "7 days left"], // just created with "7 days": not "6 days left"
    [30 * 24, "30 days left"],
  ])("%sh from now → %s", (hours, expected) => {
    expect(timeLeft(inHours(hours), now)).toBe(expected);
  });

  it("accepts ISO strings from the database", () => {
    expect(timeLeft(inHours(72).toISOString(), now)).toBe("3 days left");
  });
});

describe("expiresSoon", () => {
  it("flags the last two days", () => {
    expect(expiresSoon(inHours(47), now)).toBe(true);
    expect(expiresSoon(inHours(49), now)).toBe(false);
  });
});

describe("keep for", () => {
  it("knows its options", () => {
    expect(isKeepFor("7d")).toBe(true);
    expect(isKeepFor("semester")).toBe(true);
    expect(isKeepFor("forever")).toBe(false);
  });

  it("computes expiry from now", () => {
    expect(expiryFor("7d", now)).toEqual(inHours(7 * 24));
    expect(expiryFor("semester", now)).toEqual(inHours(120 * 24));
  });

  it.each([
    [6.5 * 24, "7d"],
    [20 * 24, "30d"],
    [29 * 24, "30d"],
    [100 * 24, "semester"],
  ])("%sh left shows as %s", (hours, option) => {
    expect(closestKeepFor(inHours(hours), now)).toBe(option);
  });
});
