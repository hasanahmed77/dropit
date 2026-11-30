import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// A tiny stand-in for the service-role client: returns whatever row the test sets.
let row: unknown = null;
const signed = vi.fn(async () => ({
  data: { signedUrl: "https://signed.example/x" },
  error: null,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: row, error: null }),
      };
      return q;
    },
    storage: { from: () => ({ createSignedUrl: signed }) },
  }),
}));

const { getPublicFolder, kindOf, signPublicFile } = await import("./viewer");

const future = new Date(Date.now() + 86_400_000).toISOString();
const past = new Date(Date.now() - 1000).toISOString();
const file = (id: string, position: number, status = "ready", name = `${id}.pdf`) => ({
  id,
  name,
  mime: "application/pdf",
  size_bytes: 10,
  status,
  position,
  storage_path: `o/f/${id}`,
});

beforeEach(() => {
  row = null;
  signed.mockClear();
});

describe("kindOf", () => {
  it.each([
    ["application/pdf", "pdf"],
    ["image/png", "image"],
    ["video/mp4", "video"],
    ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "other"],
  ])("%s → %s", (mime, kind) => {
    expect(kindOf(mime)).toBe(kind);
  });
});

describe("getPublicFolder", () => {
  it("is missing for names that can't exist, without a lookup", async () => {
    expect(await getPublicFolder("Bad Name", "x")).toEqual({ state: "missing" });
    expect(await getPublicFolder("good", "no spaces allowed")).toEqual({ state: "missing" });
  });

  it("is missing when there's no such folder", async () => {
    expect(await getPublicFolder("someone", "nothing")).toEqual({ state: "missing" });
  });

  it("lists only ready files, in position order", async () => {
    row = {
      id: "f1", slug: "cse327", expires_at: future, pin_hmac: null,
      profiles: { username: "mustakim" },
      files: [file("b", 2), file("a", 1), file("c", 3, "uploading")],
    }; // prettier-ignore
    const result = await getPublicFolder("mustakim", "cse327");
    expect(result.state).toBe("ok");
    if (result.state === "ok") expect(result.files.map((f) => f.id)).toEqual(["a", "b"]);
  });

  it("hides files of expired folders", async () => {
    row = { id: "f1", slug: "old", expires_at: past, pin_hmac: null, profiles: { username: "m" }, files: [file("a", 1)] }; // prettier-ignore
    expect(await getPublicFolder("mmm", "old")).toEqual({
      state: "expired",
      username: "m",
      slug: "old",
    });
  });

  it("hides files of PIN-locked folders", async () => {
    row = { id: "f1", slug: "s", expires_at: future, pin_hmac: "x", profiles: { username: "m" }, files: [file("a", 1)] }; // prettier-ignore
    expect((await getPublicFolder("mmm", "s")).state).toBe("locked");
  });
});

describe("signPublicFile", () => {
  it("signs a ready file in a viewable folder, with its name when downloading", async () => {
    row = { id: "f1", slug: "s", expires_at: future, pin_hmac: null, profiles: { username: "m" }, files: [file("a", 1, "ready", "Slides.pdf")] }; // prettier-ignore
    expect(await signPublicFile("mmm", "s", "a", { download: true })).toBe(
      "https://signed.example/x",
    );
    expect(signed).toHaveBeenCalledWith("o/f/a", 300, { download: "Slides.pdf" });
  });

  it.each([
    ["a file from another folder", { expires_at: future, pin_hmac: null }, "zzz"],
    ["an expired folder", { expires_at: past, pin_hmac: null }, "a"],
    ["a locked folder", { expires_at: future, pin_hmac: "x" }, "a"],
  ])("refuses %s", async (_, overrides, fileId) => {
    row = { id: "f1", slug: "s", profiles: { username: "m" }, files: [file("a", 1)], ...overrides };
    expect(await signPublicFile("mmm", "s", fileId)).toBeNull();
    expect(signed).not.toHaveBeenCalled();
  });
});
