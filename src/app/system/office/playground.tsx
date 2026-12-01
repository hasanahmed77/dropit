"use client";

import { useSearchParams } from "next/navigation";
import { PresentView } from "../../[username]/[slug]/[n]/present-view";

/** The sample deck in this repo (e2e/fixtures/sample-deck.pptx), as Microsoft can fetch it. */
export const SAMPLE_DECK =
  "https://raw.githubusercontent.com/hasanahmed77/ezdeck/main/e2e/fixtures/sample-deck.pptx";

export function OfficePlayground() {
  const src = useSearchParams().get("src") ?? SAMPLE_DECK;
  const name = decodeURIComponent(new URL(src).pathname.split("/").pop() || "deck.pptx");
  return (
    <PresentView
      base="/system/office"
      slug="office test"
      n={1}
      total={1}
      file={{ name, kind: "office", label: "PPTX" }}
      url={src}
      downloadHref={src}
    />
  );
}
