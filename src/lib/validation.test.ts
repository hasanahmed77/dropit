import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  firstError,
  folderSlugSchema,
  RESERVED_USERNAMES,
  slugifyWhileTyping,
  toSlug,
  usernameSchema,
} from "./validation";

describe("usernameSchema", () => {
  it.each(["mustakim", "cse-327", "a1b", "x".repeat(20)])("accepts %s", (name) => {
    expect(usernameSchema.safeParse(name).success).toBe(true);
  });

  it("lowercases and trims", () => {
    expect(usernameSchema.parse("  Mustakim ")).toBe("mustakim");
  });

  it.each([
    ["ab", "At least 3 characters."],
    ["x".repeat(21), "20 characters at most."],
    ["-abc", "Use a–z"],
    ["abc-", "Use a–z"],
    ["a--b", "Use a–z"],
    ["a_b", "Use a–z"],
    ["admin", "reserved"],
    ["Dashboard", "reserved"],
  ])("rejects %s", (name, message) => {
    expect(firstError(usernameSchema, name)).toContain(message);
  });
});

describe("folderSlugSchema", () => {
  it.each(["cse327", "os-final", "a"])("accepts %s", (slug) => {
    expect(firstError(folderSlugSchema, slug)).toBeNull();
  });

  it.each(["", "x".repeat(41), "os final", "os_final", "-x"])("rejects %j", (slug) => {
    expect(firstError(folderSlugSchema, slug)).not.toBeNull();
  });
});

describe("toSlug", () => {
  it.each([
    ["OS_Final Presentation.pptx", "os-final-presentation-pptx"],
    ["  CSE 327  ", "cse-327"],
    ["Café — déjà vu", "cafe-deja-vu"],
    ["---", ""],
  ])("%j → %j", (input, expected) => {
    expect(toSlug(input)).toBe(expected);
  });

  it("never ends in a hyphen after cutting", () => {
    expect(toSlug("abcd efgh", 5)).toBe("abcd");
  });

  it("always produces something folderSlugSchema accepts (or empty)", () => {
    for (const input of ["Hello World!!", "Ünïcödé", "a  b", "12 34", "x".repeat(60)]) {
      const slug = toSlug(input);
      if (slug) expect(firstError(folderSlugSchema, slug)).toBeNull();
    }
  });
});

describe("slugifyWhileTyping", () => {
  it.each([
    ["CSE", "cse"],
    ["cse ", "cse-"],
    ["cse -", "cse-"],
    ["cse 3", "cse-3"],
    ["CSE 327", "cse-327"],
    [" ", ""],
    ["-", ""],
  ])("%j → %j", (input, expected) => {
    expect(slugifyWhileTyping(input)).toBe(expected);
  });
});

describe("reserved usernames", () => {
  it("match the database migration exactly", () => {
    const sql = readFileSync(
      join(process.cwd(), "supabase/migrations/20261130000000_profiles_and_folders.sql"),
      "utf8",
    );
    const block = sql.match(/any \(array\[([\s\S]*?)\]\)/)?.[1] ?? "";
    const fromSql = [...block.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]).sort();
    expect(fromSql.length).toBeGreaterThan(0);
    expect(fromSql).toEqual([...RESERVED_USERNAMES].sort());
  });
});
