import { afterEach, describe, expect, it, vi } from "vitest";
import { formatLine, log, redact, safePath, serializeError } from "./log";

describe("structured logs", () => {
  afterEach(() => vi.restoreAllMocks());

  it("writes one JSON object per line with level, event and time", () => {
    const line = formatLine(
      "info",
      "cleanup_done",
      { folders: 3 },
      new Date("2026-12-01T00:00:00Z"),
    );
    expect(JSON.parse(line)).toEqual({
      level: "info",
      event: "cleanup_done",
      time: "2026-12-01T00:00:00.000Z",
      folders: 3,
    });
  });

  it("never writes PINs, passwords, tokens, keys or signatures", () => {
    const out = redact({
      pin: "4821",
      pinHmac: "abc",
      password: "hunter2",
      nested: { access_token: "t", apiKey: "k", sig: "s", cookie: "c", ok: "fine" },
      list: [{ secret: "x" }],
    });
    expect(JSON.stringify(out)).not.toMatch(/4821|abc|hunter2|"t"|"k"|"s"|"c"|"x"/);
    expect(out).toMatchObject({ pin: "[redacted]", nested: { ok: "fine" } });
  });

  it("keeps harmless fields that merely mention a pin", () => {
    expect(redact({ pinAttempts: 12, username: "maya" })).toEqual({
      pinAttempts: 12,
      username: "maya",
    });
  });

  it("drops query strings from paths, where signed links keep their signatures", () => {
    expect(safePath("/u/f/files/1/a.pptx?exp=1&sig=abc")).toBe("/u/f/files/1/a.pptx");
    expect(safePath("/u/f")).toBe("/u/f");
  });

  it("serializes errors, keeping Next's digest", () => {
    const err = Object.assign(new Error("boom"), { digest: "123" });
    expect(serializeError(err)).toMatchObject({ name: "Error", message: "boom", digest: "123" });
    expect(serializeError("plain")).toEqual({ message: "plain" });
  });

  it("sends errors to stderr and the rest to stdout", () => {
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    log.info("hello");
    log.error("failed", new Error("nope"), { folderId: "f1" });
    expect(JSON.parse(out.mock.calls[0][0])).toMatchObject({ level: "info", event: "hello" });
    expect(JSON.parse(err.mock.calls[0][0])).toMatchObject({
      level: "error",
      event: "failed",
      folderId: "f1",
      error: { message: "nope" },
    });
  });
});
