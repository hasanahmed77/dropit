import { describe, expect, it } from "vitest";
import { expiresSoon, timeLeft } from "./expiry";

const now = new Date("2026-12-01T12:00:00Z");
const inHours = (h: number) => new Date(now.getTime() + h * 3600_000);

describe("timeLeft", () => {
  it.each([
    [-1, "expired"],
    [0, "expired"],
    [5, "expires today"],
    [23.9, "expires today"],
    [24, "expires tomorrow"],
    [47, "expires tomorrow"],
    [48, "2 days left"],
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
