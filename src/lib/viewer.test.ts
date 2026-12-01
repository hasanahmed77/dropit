import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Fake cookie jar and PIN secret: what a visitor's browser would send.
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
  }),
}));
const SECRET = "s".repeat(32);
vi.stubEnv("PIN_SECRET", SECRET);
const rpc = vi.fn(async () => ({ data: "ok", error: null }));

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
    rpc,
  }),
}));

const {
  getPublicFolder,
  kindOf,
  officeViewerSource,
  resolveOfficeLink,
  signPublicFile,
  unlockPublicFolder,
} = await import("./viewer");
const { accessCookieName, hashPin, signAccess } = await import("./pin");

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
  jar.clear();
  signed.mockClear();
  rpc.mockClear();
});

describe("kindOf", () => {
  it.each([
    ["application/pdf", "pdf"],
    ["image/png", "image"],
    ["video/mp4", "video"],
    ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "office"],
    ["application/vnd.apple.keynote", "other"],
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

describe("taken-down folders", () => {
  it("show as removed and never sign files", async () => {
    row = {
      id: "f1", slug: "s", expires_at: future, pin_hmac: null, disabled_at: past,
      profiles: { username: "m" }, files: [file("a", 1)],
    }; // prettier-ignore
    expect((await getPublicFolder("mmm", "s")).state).toBe("removed");
    expect(await signPublicFile("mmm", "s", "a")).toBeNull();
    expect(signed).not.toHaveBeenCalled();
  });
});

describe("PIN-protected folders", () => {
  const pin = hashPin(SECRET, "f1", "4821");
  const locked = () => ({
    id: "f1", slug: "s", expires_at: future, pin_hmac: pin,
    profiles: { username: "m" }, files: [file("a", 1)],
  }); // prettier-ignore

  it("open with a valid access cookie for that folder", async () => {
    row = locked();
    jar.set(accessCookieName("f1"), signAccess(SECRET, "f1", pin, Date.now() + 60_000));
    const result = await getPublicFolder("mmm", "s");
    expect(result.state).toBe("ok");
    if (result.state === "ok") expect(result.pinProtected).toBe(true);
  });

  it.each([
    ["no cookie", undefined],
    ["an expired cookie", signAccess(SECRET, "f1", pin, Date.now() - 1)],
    [
      "a cookie for the old PIN",
      signAccess(SECRET, "f1", hashPin(SECRET, "f1", "0000"), Date.now() + 60_000),
    ],
    ["a cookie for another folder", signAccess(SECRET, "f2", pin, Date.now() + 60_000)],
  ])("stay locked with %s", async (_, token) => {
    row = locked();
    if (token) jar.set(accessCookieName("f1"), token);
    expect((await getPublicFolder("mmm", "s")).state).toBe("locked");
  });

  it("unlock sends the hashed PIN and IP to the database, never the raw values", async () => {
    row = locked();
    const result = await unlockPublicFolder("mmm", "s", "4821", "203.0.113.7");
    expect(result.status).toBe("ok");
    const args = rpc.mock.calls[0] as unknown as [string, Record<string, string>];
    expect(args[0]).toBe("try_folder_pin");
    expect(args[1].p_candidate).toBe(pin);
    expect(JSON.stringify(args[1])).not.toContain("203.0.113.7");
    expect(JSON.stringify(args[1])).not.toContain("4821");
    if (result.status === "ok") {
      expect(result.cookie.path).toBe("/m/s");
      expect(result.cookie.name).toBe(accessCookieName("f1"));
    }
  });

  it.each([
    ["wrong", "wrong"],
    ["limited", "limited"],
  ])("unlock reports %s", async (db, status) => {
    row = locked();
    rpc.mockResolvedValueOnce({ data: db, error: null });
    expect((await unlockPublicFolder("mmm", "s", "1111", "ip")).status).toBe(status);
  });

  it("unlock refuses bad input and missing or expired folders without a database check", async () => {
    row = locked();
    expect((await unlockPublicFolder("mmm", "s", "12", "ip")).status).toBe("invalid");
    row = { ...locked(), expires_at: past };
    expect((await unlockPublicFolder("mmm", "s", "4821", "ip")).status).toBe("missing");
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("Office viewer links", () => {
  const docx = () => ({
    ...file("w", 1, "ready", "Notes.docx"),
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
  const open = () => ({
    id: "f1", slug: "s", expires_at: future, pin_hmac: null,
    profiles: { username: "m" }, files: [docx()],
  }); // prettier-ignore

  it("mints a link on our domain, with the file name in the path and no token parameter", async () => {
    row = open();
    const link = new URL((await officeViewerSource("mmm", "s", "w", "https://ezdeck.test"))!);
    expect(link.origin).toBe("https://ezdeck.test");
    expect(link.pathname).toBe("/m/s/files/w/Notes.docx");
    expect([...link.searchParams.keys()].sort()).toEqual(["exp", "sig"]);
  });

  it("resolves a fresh link to a signed Storage URL", async () => {
    row = open();
    const link = new URL((await officeViewerSource("mmm", "s", "w", "https://ezdeck.test"))!);
    const url = await resolveOfficeLink(
      "mmm",
      "s",
      "w",
      link.searchParams.get("exp"),
      link.searchParams.get("sig"),
    );
    expect(url).toBe("https://signed.example/x");
    expect(signed).toHaveBeenCalledWith("o/f/w", 300);
  });

  it("refuses a link after the PIN changes, or once the folder expires", async () => {
    row = open();
    const link = new URL((await officeViewerSource("mmm", "s", "w", "https://ezdeck.test"))!);
    const [exp, sig] = [link.searchParams.get("exp"), link.searchParams.get("sig")];
    row = { ...open(), pin_hmac: "x".repeat(43) };
    expect(await resolveOfficeLink("mmm", "s", "w", exp, sig)).toBeNull();
    row = { ...open(), expires_at: past };
    expect(await resolveOfficeLink("mmm", "s", "w", exp, sig)).toBeNull();
    expect(signed).not.toHaveBeenCalled();
  });
});
