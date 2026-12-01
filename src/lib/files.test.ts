import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACCEPT,
  checkUpload,
  cleanFileName,
  extensionOf,
  FILE_TYPES,
  fileTypeOf,
  formatBytes,
  isPresentable,
  kindOf,
  officeViewerUrl,
  MAX_FILE_BYTES,
  MAX_FILES_PER_FOLDER,
  QUOTA_BYTES,
} from "./files";

const MB = 1024 * 1024;

describe("extensionOf / fileTypeOf", () => {
  it.each([
    ["Slides.PPTX", "pptx"],
    ["report.final.pdf", "pdf"],
    [".hidden", ""],
    ["noext", ""],
  ])("%s → %j", (name, ext) => {
    expect(extensionOf(name)).toBe(ext);
  });

  it("decides type by extension", () => {
    expect(fileTypeOf("OS_Final.pptx")?.label).toBe("PPTX");
    expect(fileTypeOf("photo.JPEG")?.mime).toBe("image/jpeg");
    expect(fileTypeOf("virus.exe")).toBeNull();
  });

  it("ACCEPT lists every extension", () => {
    expect(ACCEPT.split(",")).toHaveLength(Object.keys(FILE_TYPES).length);
    expect(ACCEPT).toContain(".pptx");
  });
});

describe("cleanFileName", () => {
  it("drops paths and control characters", () => {
    expect(cleanFileName("C:\\Users\\me\\Slides.pptx")).toBe("Slides.pptx");
    expect(cleanFileName("../../etc/passwd.pdf")).toBe("passwd.pdf");
    expect(cleanFileName("bad\u0000name\u0007.pdf")).toBe("badname.pdf");
  });

  it("caps long names at 200 characters and keeps the extension", () => {
    const cleaned = cleanFileName(`${"a".repeat(300)}.pptx`);
    expect(cleaned).toHaveLength(200);
    expect(cleaned.endsWith(".pptx")).toBe(true);
  });
});

describe("checkUpload", () => {
  it("accepts a normal presentation", () => {
    expect(checkUpload({ name: "OS_Final.pptx", size: 14 * MB })).toMatchObject({
      ok: true,
      name: "OS_Final.pptx",
      label: "PPTX",
    });
  });

  it.each([
    [{ name: "setup.exe", size: 1 }, "isn't supported"],
    [{ name: "empty.pdf", size: 0 }, "is empty"],
    [{ name: "huge.mp4", size: MAX_FILE_BYTES + 1 }, "The limit is 50 MB per file"],
    [{ name: "", size: 10 }, "has no name"],
  ])("rejects %j", (file, message) => {
    const result = checkUpload(file);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(message);
  });

  it("enforces the per-user quota", () => {
    const result = checkUpload({ name: "a.pdf", size: 20 * MB }, QUOTA_BYTES - 10 * MB);
    expect(result).toEqual({ ok: false, error: "a.pdf won't fit: you have 10 MB of 500 MB left." });
    expect(checkUpload({ name: "a.pdf", size: 10 * MB }, QUOTA_BYTES - 10 * MB).ok).toBe(true);
  });

  it("enforces files per folder", () => {
    expect(checkUpload({ name: "a.pdf", size: 1 }, 0, MAX_FILES_PER_FOLDER).ok).toBe(false);
  });
});

describe("formatBytes", () => {
  it.each([
    [500, "500 B"],
    [1536, "1.5 KB"],
    [14 * MB, "14 MB"],
    [2.25 * MB, "2.3 MB"],
    [50 * MB, "50 MB"],
    [1024 * MB, "1 GB"],
  ])("%d → %s", (bytes, text) => {
    expect(formatBytes(bytes)).toBe(text);
  });
});

describe("limits match the database migration", () => {
  const sql = readFileSync(
    join(process.cwd(), "supabase/migrations/20261201000000_files_and_storage.sql"),
    "utf8",
  );

  it("per-file size cap", () => {
    expect(sql).toContain(`size_bytes between 1 and ${MAX_FILE_BYTES}`);
    expect(sql).toContain(`false, ${MAX_FILE_BYTES},`);
  });

  it("allowed MIME types", () => {
    const block = sql.match(/array\[([\s\S]*?)\]\s*\)/)?.[1] ?? "";
    const fromSql = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
    const fromTs = [...new Set(Object.values(FILE_TYPES).map((t) => t.mime))].sort();
    expect(fromSql).toEqual(fromTs);
  });
});

describe("isPresentable", () => {
  it.each([
    "Deck.pdf",
    "photo.JPG",
    "demo.mp4",
    "Slides.pptx",
    "old.ppt",
    "Notes.docx",
    "sheet.xlsx",
  ])("%s presents in the browser", (n) => expect(isPresentable(n)).toBe(true));
  it.each(["talk.key", "slides.odp", "notes.odt", "noext"])("%s has to be downloaded", (n) =>
    expect(isPresentable(n)).toBe(false),
  );
});

describe("kindOf and officeViewerUrl", () => {
  it("classifies Office files for Microsoft's viewer", () => {
    expect(kindOf(FILE_TYPES.pptx.mime)).toBe("office");
    expect(kindOf(FILE_TYPES.docx.mime)).toBe("office");
    expect(kindOf(FILE_TYPES.key.mime)).toBe("other");
    expect(kindOf(FILE_TYPES.odp.mime)).toBe("other");
  });

  it("encodes the signed file URL into Microsoft's embed URL", () => {
    const signed = "https://x.supabase.co/storage/v1/object/sign/files/a/b/c?token=abc&x=1";
    expect(officeViewerUrl(signed)).toBe(
      `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(signed)}`,
    );
    expect(officeViewerUrl(signed)).not.toContain("&x=1");
  });
});
