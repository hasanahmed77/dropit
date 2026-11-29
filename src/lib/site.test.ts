import { describe, expect, it } from "vitest";
import { hostOf } from "./site";

describe("hostOf", () => {
  it("returns the host people type", () => {
    expect(hostOf("https://ezdeck.vercel.app")).toBe("ezdeck.vercel.app");
    expect(hostOf("http://localhost:3000")).toBe("localhost:3000");
  });

  it("returns undefined for missing or invalid URLs", () => {
    expect(hostOf(undefined)).toBeUndefined();
    expect(hostOf("not a url")).toBeUndefined();
  });
});
