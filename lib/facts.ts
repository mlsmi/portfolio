import { SITE } from "@/lib/site-config";

/** What a recruiter filters by; on the front page and in the brief. */
export const OPEN_TO = [
  { label: "Open to", value: "Full-time roles and project contracts" },
  { label: "Based in", value: SITE.location, clock: true },
  { label: "Working", value: "Remote, EU hours" },
] as const satisfies ReadonlyArray<{ label: string; value: string; clock?: true }>;
