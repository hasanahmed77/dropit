/** The host people type, e.g. "ezdeck.vercel.app". Derived from NEXT_PUBLIC_SITE_URL. */
export const SITE_HOST = hostOf(process.env.NEXT_PUBLIC_SITE_URL) ?? "ezdeck.vercel.app";

export function hostOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).host;
  } catch {
    return undefined;
  }
}
