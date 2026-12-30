const KEYS = {
  scriptUrl: "meridian_apps_script_url",
  autoSend: "meridian_auto_send",
  senderName: "meridian_sender_name",
  subscribers: "meridian_subscribers_cache",
  history: "meridian_send_history_cache",
  stories: "meridian_stories_cache",
  draft: "meridian_draft_cache",
} as const;

export function readStorage<T>(key: keyof typeof KEYS, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(KEYS[key]);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: keyof typeof KEYS, value: T): void {
  try {
    window.localStorage.setItem(KEYS[key], JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function parseEmailBatch(raw: string): { valid: string[]; invalid: string[] } {
  const tokens = raw
    .split(/[\n,;\s]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const validSet = new Set<string>();
  const invalid: string[] = [];

  for (const token of tokens) {
    if (EMAIL_REGEX.test(token)) {
      validSet.add(token);
    } else if (token.includes("@") || token.length > 2) {
      invalid.push(token);
    }
  }

  return { valid: Array.from(validSet), invalid };
}

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
