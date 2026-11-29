/** The host people type, e.g. "ezdeck.vercel.app". Derived from NEXT_PUBLIC_SITE_URL. */
export const SITE_HOST = hostOf(process.env.NEXT_PUBLIC_SITE_URL) ?? "ezdeck.vercel.app";

/** Origin for full links people copy, e.g. "https://ezdeck.vercel.app". */
export const SITE_ORIGIN =
  originOf(process.env.NEXT_PUBLIC_SITE_URL) ?? "https://ezdeck.vercel.app";

/** The shareable link for a folder. */
export function folderUrl(username: string, slug: string): string {
  return `${SITE_ORIGIN}/${username}/${slug}`;
}

export function hostOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).host;
  } catch {
    return undefined;
  }
}

export function originOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
}
