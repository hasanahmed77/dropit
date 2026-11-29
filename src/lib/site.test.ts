import { describe, expect, it } from "vitest";
import { folderUrl, hostOf, originOf } from "./site";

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

describe("originOf and folderUrl", () => {
  it("keeps the scheme so copied links work", () => {
    expect(originOf("http://localhost:3000/")).toBe("http://localhost:3000");
    expect(originOf("nope")).toBeUndefined();
  });

  it("builds /<username>/<slug> on the site origin", () => {
    expect(folderUrl("mustakim", "cse327")).toMatch(/^https?:\/\/[^/]+\/mustakim\/cse327$/);
  });
});
