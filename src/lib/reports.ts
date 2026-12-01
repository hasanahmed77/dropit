/** S-01: why someone reports a shared link. Mirrors the reports.reason check in the database. */
export const REPORT_REASONS = [
  { value: "copyright", label: "Someone else's work, shared without permission" },
  { value: "harmful", label: "Harmful, violent or hateful" },
  { value: "personal", label: "Shares someone's private information" },
  { value: "spam", label: "Spam, scam or malware" },
  { value: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["value"];

export function isReportReason(value: string): value is ReportReason {
  return REPORT_REASONS.some((r) => r.value === value);
}
