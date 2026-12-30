export const INDUSTRIES = [
  "AI & Computing",
  "Clean Energy",
  "Biotech & Health",
  "Robotics & Manufacturing",
  "Space & Materials",
  "FinTech & Commerce",
] as const;

export type Industry = (typeof INDUSTRIES)[number];

export const TIMEFRAMES = [
  { value: "past 7 days", label: "Past 7 days" },
  { value: "past 30 days", label: "Past 30 days" },
  { value: "past 90 days", label: "Past 90 days" },
] as const;

export const EDITORIAL_TONES = [
  "Executive Briefing",
  "Analytical & Editorial",
  "Concise Digest",
] as const;

export type EditorialTone = (typeof EDITORIAL_TONES)[number];

export type TabKey = "discoveries" | "newsletter" | "subscribers" | "setup";

export interface InnovationItem {
  id: string;
  title: string;
  industry: Industry;
  summary: string;
  whyItMatters: string;
  keyFact: string;
  sourceName: string;
  sourceUrl: string;
  publishedDate: string;
  region: string;
  included: boolean;
}

export interface GroundedCitation {
  url: string;
  title: string;
}

export interface NewsletterDraft {
  publicationName: string;
  editionLabel: string;
  issueNumber: number;
  subjectLine: string;
  preheader: string;
  openingNote: string;
  closingNote: string;
  keyThemes: string[];
  tone: EditorialTone;
  updatedAt: string;
}

export interface Subscriber {
  email: string;
  name?: string;
  addedAt: string;
}

export interface SendRecord {
  id: string;
  sentAt: string;
  editionLabel: string;
  subject: string;
  recipientCount: number;
  mode: "broadcast" | "test" | "auto";
  status: "sent" | "failed";
  details?: string;
}

export interface AppsScriptConnection {
  scriptUrl: string;
  connected: boolean;
  lastSyncedAt: string | null;
  remainingQuota: number | null;
  storageKeyCount: number | null;
  autoSendEnabled: boolean;
  senderName: string;
}

export type PipelineStage =
  | "idle"
  | "fetching"
  | "organizing"
  | "composing"
  | "sending"
  | "done"
  | "error";
