import type { Metadata } from "next";

/** Shared folders are for the people given the link, not for search engines. */
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export default function PublicLayout({ children }: LayoutProps<"/[username]">) {
  return children;
}
