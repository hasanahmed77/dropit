/**
 * Upload rules. The database and bucket config (supabase/migrations/20261201000000_files_and_storage.sql)
 * are the hard limits; these mirror them so people get a clear message before uploading.
 */

export const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB, the Supabase free-tier per-file cap
export const QUOTA_BYTES = 500 * 1024 * 1024; // 500 MB per user across all folders
export const MAX_FILES_PER_FOLDER = 20;
/** Rate limit on starting uploads, per user (P-04). */
export const UPLOADS_PER_HOUR = 60;
/** Supabase resumable uploads require exactly 6 MB chunks. */
export const UPLOAD_CHUNK_BYTES = 6 * 1024 * 1024;

/** Extension → MIME type and the short label shown on the file row. */
export const FILE_TYPES: Readonly<Record<string, { mime: string; label: string }>> = {
  pdf: { mime: "application/pdf", label: "PDF" },
  ppt: { mime: "application/vnd.ms-powerpoint", label: "PPT" },
  pptx: {
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    label: "PPTX",
  },
  doc: { mime: "application/msword", label: "DOC" },
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    label: "DOCX",
  },
  xls: { mime: "application/vnd.ms-excel", label: "XLS" },
  xlsx: {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    label: "XLSX",
  },
  odp: { mime: "application/vnd.oasis.opendocument.presentation", label: "ODP" },
  odt: { mime: "application/vnd.oasis.opendocument.text", label: "ODT" },
  key: { mime: "application/vnd.apple.keynote", label: "KEY" },
  png: { mime: "image/png", label: "PNG" },
  jpg: { mime: "image/jpeg", label: "JPG" },
  jpeg: { mime: "image/jpeg", label: "JPG" },
  gif: { mime: "image/gif", label: "GIF" },
  webp: { mime: "image/webp", label: "WEBP" },
  mp4: { mime: "video/mp4", label: "MP4" },
  webm: { mime: "video/webm", label: "WEBM" },
};

/** For the file picker's `accept` attribute. */
export const ACCEPT = Object.keys(FILE_TYPES)
  .map((ext) => `.${ext}`)
  .join(",");

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** The type we trust is decided by extension, not by what the browser reports (often empty). */
export function fileTypeOf(name: string) {
  return FILE_TYPES[extensionOf(name)] ?? null;
}

/** Strips path parts and control characters; keeps the name people recognise. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (cleaned.length <= 200) return cleaned;
  const ext = extensionOf(cleaned);
  return `${cleaned.slice(0, 200 - ext.length - 1)}.${ext}`;
}

export type UploadCheck =
  { ok: true; name: string; mime: string; label: string } | { ok: false; error: string };

/** Checks one file against type, size and remaining quota. */
export function checkUpload(
  file: { name: string; size: number },
  usedBytes = 0,
  filesInFolder = 0,
): UploadCheck {
  const name = cleanFileName(file.name);
  if (!name) return { ok: false, error: "That file has no name." };
  const type = fileTypeOf(name);
  if (!type) {
    return {
      ok: false,
      error: `${name}: this type isn't supported. Use PDF, slides, documents, images or video.`,
    };
  }
  if (file.size <= 0) return { ok: false, error: `${name} is empty.` };
  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      error: `${name} is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_FILE_BYTES)} per file.`,
    };
  }
  if (filesInFolder >= MAX_FILES_PER_FOLDER) {
    return {
      ok: false,
      error: `A folder can hold ${MAX_FILES_PER_FOLDER} files. Remove one first.`,
    };
  }
  if (usedBytes + file.size > QUOTA_BYTES) {
    const left = Math.max(0, QUOTA_BYTES - usedBytes);
    return {
      ok: false,
      error: `${name} won't fit: you have ${formatBytes(left)} of ${formatBytes(QUOTA_BYTES)} left.`,
    };
  }
  return { ok: true, name, mime: type.mime, label: type.label };
}

/** 1536 → "1.5 KB", 52428800 → "50 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const rounded = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${units[unit]}`;
}

export type FileKind = "pdf" | "image" | "video" | "office" | "other";

/** Word, PowerPoint and Excel: shown through Microsoft's free web viewer (see ADR 0004). */
export const OFFICE_MIMES: ReadonlySet<string> = new Set(
  ["ppt", "pptx", "doc", "docx", "xls", "xlsx"].map((ext) => FILE_TYPES[ext].mime),
);

/**
 * How a file can be shown in the browser. "other" (Keynote, OpenDocument) can only be
 * downloaded; Microsoft's viewer doesn't render those.
 */
export function kindOf(mime: string): FileKind {
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (OFFICE_MIMES.has(mime)) return "office";
  return "other";
}

/** Microsoft's embed URL for an Office file at a publicly fetchable (signed) URL. */
export function officeViewerUrl(fileUrl: string): string {
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fileUrl)}`;
}

/** True when a file can be presented in the browser (decided by its extension, like uploads). */
export function isPresentable(name: string): boolean {
  const type = fileTypeOf(name);
  return type !== null && kindOf(type.mime) !== "other";
}
