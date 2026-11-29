import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps same-origin paths with query and hash", () => {
    expect(safeNext("/dashboard/cse327?tab=files#top")).toBe("/dashboard/cse327?tab=files#top");
  });

  it("falls back when missing", () => {
    expect(safeNext(null)).toBe("/dashboard");
    expect(safeNext("")).toBe("/dashboard");
    expect(safeNext(undefined, "/onboarding")).toBe("/onboarding");
  });

  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "evil.com", "javascript:alert(1)"])(
    "rejects %s",
    (input) => {
      expect(safeNext(input)).toBe("/dashboard");
    },
  );
});
