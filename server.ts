import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { GoogleGenAI } from "@google/genai";

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

app.use(express.json({ limit: "2mb" }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const ALLOWED_INDUSTRIES = [
  "AI & Computing",
  "Clean Energy",
  "Biotech & Health",
  "Robotics & Manufacturing",
  "Space & Materials",
  "FinTech & Commerce",
] as const;

const ALLOWED_TIMEFRAMES = ["past 7 days", "past 30 days", "past 90 days"] as const;

const ALLOWED_TONES = [
  "Executive Briefing",
  "Analytical & Editorial",
  "Concise Digest",
] as const;

const ALLOWED_APPS_SCRIPT_ACTIONS = [
  "ping",
  "getState",
  "addSubscriber",
  "removeSubscriber",
  "bulkAddSubscribers",
  "sendNewsletter",
  "saveConfig",
] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return "";
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

function validateAppsScriptUrl(raw: unknown): URL | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== "443") return null;

  const host = parsed.hostname.toLowerCase();
  if (host === "script.google.com") {
    if (!/^\/macros\/s\/[A-Za-z0-9_-]+\/(exec|dev)$/.test(parsed.pathname)) {
      return null;
    }
    return parsed;
  }
  return null;
}

function isAllowedRedirectHost(rawLocation: string, baseUrl: URL): URL | null {
  let target: URL;
  try {
    target = new URL(rawLocation, baseUrl);
  } catch {
    return null;
  }
  if (target.protocol !== "https:") return null;
  const host = target.hostname.toLowerCase();
  if (host === "script.google.com" || host === "script.googleusercontent.com") {
    return target;
  }
  return null;
}

function parseJsonSafely<T>(rawText: string | undefined): T | null {
  if (!rawText) return null;
  const trimmed = rawText.trim();
  const tryParse = (candidate: string): T | null => {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      return null;
    }
  };
  const direct = tryParse(trimmed);
  if (direct !== null) return direct;

  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch?.[1]) {
    const fenced = tryParse(fencedMatch[1].trim());
    if (fenced !== null) return fenced;
  }

  const startObj = trimmed.indexOf("{");
  const endObj = trimmed.lastIndexOf("}");
  if (startObj !== -1 && endObj > startObj) {
    return tryParse(trimmed.slice(startObj, endObj + 1));
  }
  return null;
}

function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.length < 5 || cleaned.length > 254) return null;
  if (!EMAIL_RE.test(cleaned)) return null;
  return cleaned;
}

function extractGroundedCitations(
  steps: unknown
): Array<{ url: string; title: string }> {
  const results: Array<{ url: string; title: string }> = [];
  const seen = new Set<string>();
  if (!Array.isArray(steps)) return results;

  for (const step of steps) {
    if (!step || typeof step !== "object") continue;
    const s = step as {
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    };
    if (s.type !== "model_output" || !Array.isArray(s.content)) continue;
    for (const block of s.content) {
      if (block.type !== "text" || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations) {
        if (ann.type === "url_citation" && ann.url) {
          const safe = sanitizeHttpUrl(ann.url);
          if (safe && !seen.has(safe)) {
            seen.add(safe);
            results.push({
              url: safe,
              title: typeof ann.title === "string" ? ann.title : new URL(safe).hostname,
            });
          }
        }
      }
    }
  }
  return results;
}

function ensureGeminiKey(res: Response): boolean {
  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error:
        "Gemini API key is not configured on the server. Please verify it in Settings > Secrets.",
    });
    return false;
  }
  return true;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/innovations/fetch", async (req: Request, res: Response) => {
  if (!ensureGeminiKey(res)) return;

  const body = (req.body ?? {}) as {
    industries?: unknown;
    focusTopic?: unknown;
    timeframe?: unknown;
    count?: unknown;
  };

  const requestedIndustries = Array.isArray(body.industries)
    ? body.industries
        .filter((item): item is string => typeof item === "string")
        .filter((item) =>
          (ALLOWED_INDUSTRIES as readonly string[]).includes(item)
        )
    : [];

  const industries =
    requestedIndustries.length > 0
      ? requestedIndustries
      : [...ALLOWED_INDUSTRIES];

  const timeframe =
    typeof body.timeframe === "string" &&
    (ALLOWED_TIMEFRAMES as readonly string[]).includes(body.timeframe)
      ? body.timeframe
      : "past 30 days";

  const focusTopic =
    typeof body.focusTopic === "string" ? body.focusTopic.trim().slice(0, 140) : "";

  const targetCount = Math.min(
    12,
    Math.max(4, typeof body.count === "number" && Number.isFinite(body.count) ? Math.round(body.count) : 8)
  );

  const today = new Date().toISOString().slice(0, 10);

  const prompt = [
    `Today's date is ${today}.`,
    `Search the web for ${targetCount} real, notable, trending innovations and technological breakthroughs from the ${timeframe} distributed across these industries: ${industries.join(", ")}.`,
    focusTopic ? `Prioritize developments related to: "${focusTopic}".` : "",
    "Requirements:",
    "- Use real, verifiable news, product launches, research announcements, or commercial milestones found via Google Search.",
    "- Spread items across the requested industries so readers get a balanced cross-industry briefing.",
    "- Keep headlines crisp, specific, and editorial (no clickbait).",
    "- Include a concrete, accurate key fact or metric when reported in the source.",
    "- Provide the real source publication name and direct article URL from your search results.",
    "- Return JSON matching the requested schema.",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction:
        "You are a senior science, technology, and industry research editor preparing verified source briefs for an executive innovation newsletter. Never invent facts, dates, or URLs. Only report innovations substantiated by live Google Search results.",
      tools: [{ type: "google_search" }],
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            editionNote: {
              type: "string",
              description: "One-sentence overview of the major thread connecting these breakthroughs.",
            },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  industry: {
                    type: "string",
                    enum: [...ALLOWED_INDUSTRIES],
                  },
                  summary: {
                    type: "string",
                    description: "2 crisp sentences explaining what happened and how it works.",
                  },
                  whyItMatters: {
                    type: "string",
                    description: "1 sentence on strategic or commercial implication.",
                  },
                  keyFact: {
                    type: "string",
                    description: "Short concrete metric, figure, or milestone from the source.",
                  },
                  sourceName: { type: "string" },
                  sourceUrl: { type: "string" },
                  publishedDate: {
                    type: "string",
                    description: "Approximate date (e.g., Dec 2026 or 2026-12-18).",
                  },
                  region: {
                    type: "string",
                    description: "Primary region or country (e.g., Global, Europe, US, Japan).",
                  },
                },
                required: [
                  "title",
                  "industry",
                  "summary",
                  "whyItMatters",
                  "keyFact",
                  "sourceName",
                  "sourceUrl",
                  "publishedDate",
                ],
              },
            },
          },
          required: ["editionNote", "items"],
        },
      },
    });

    const parsed = parseJsonSafely<{
      editionNote?: string;
      items?: Array<Record<string, unknown>>;
    }>(interaction.output_text);

    const groundedCitations = extractGroundedCitations(interaction.steps);

    if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) {
      res.status(502).json({
        error:
          "Could not parse structured innovation results from search. Please try fetching again.",
      });
      return;
    }

    const items = parsed.items
      .filter((item) => item && typeof item.title === "string" && item.title.trim())
      .map((item, idx) => {
        const rawIndustry =
          typeof item.industry === "string" ? item.industry : industries[idx % industries.length];
        const safeIndustry = (ALLOWED_INDUSTRIES as readonly string[]).includes(rawIndustry)
          ? rawIndustry
          : industries[0];
        const safeUrl = sanitizeHttpUrl(item.sourceUrl);

        return {
          id: `inv-${crypto.randomBytes(5).toString("hex")}`,
          title: String(item.title).trim().slice(0, 180),
          industry: safeIndustry,
          summary: String(item.summary ?? "").trim().slice(0, 600),
          whyItMatters: String(item.whyItMatters ?? "").trim().slice(0, 320),
          keyFact: String(item.keyFact ?? "").trim().slice(0, 140),
          sourceName: String(item.sourceName ?? "Web Source").trim().slice(0, 80),
          sourceUrl: safeUrl || (groundedCitations[idx]?.url ?? ""),
          publishedDate: String(item.publishedDate ?? today).trim().slice(0, 40),
          region: String(item.region ?? "Global").trim().slice(0, 40),
          included: true,
        };
      });

    res.json({
      fetchedAt: new Date().toISOString(),
      timeframe,
      editionNote:
        typeof parsed.editionNote === "string" && parsed.editionNote.trim()
          ? parsed.editionNote.trim()
          : "Cross-industry innovation briefing grounded in recent live reporting.",
      items,
      citations: groundedCitations.slice(0, 12),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch trending innovations.";
    console.error("Fetch innovations error:", message);
    res.status(502).json({
      error: `Unable to fetch innovations right now: ${message}`,
    });
  }
});

app.post("/api/newsletter/compose", async (req: Request, res: Response) => {
  if (!ensureGeminiKey(res)) return;

  const body = (req.body ?? {}) as {
    stories?: unknown;
    publicationName?: unknown;
    tone?: unknown;
    customIntro?: unknown;
  };

  if (!Array.isArray(body.stories) || body.stories.length === 0) {
    res.status(400).json({ error: "Select at least one innovation discovery to compose a newsletter." });
    return;
  }

  const stories = body.stories.slice(0, 16).map((s) => {
    const item = (s ?? {}) as Record<string, unknown>;
    return {
      title: String(item.title ?? "").trim().slice(0, 180),
      industry: String(item.industry ?? "").trim().slice(0, 60),
      summary: String(item.summary ?? "").trim().slice(0, 500),
      whyItMatters: String(item.whyItMatters ?? "").trim().slice(0, 300),
      keyFact: String(item.keyFact ?? "").trim().slice(0, 140),
      sourceName: String(item.sourceName ?? "").trim().slice(0, 80),
    };
  });

  const publicationName =
    typeof body.publicationName === "string" && body.publicationName.trim()
      ? body.publicationName.trim().slice(0, 80)
      : "Innovation Radar";

  const tone =
    typeof body.tone === "string" &&
    (ALLOWED_TONES as readonly string[]).includes(body.tone)
      ? body.tone
      : "Executive Briefing";

  const customIntro =
    typeof body.customIntro === "string" ? body.customIntro.trim().slice(0, 400) : "";

  const prompt = [
    `Compose the editorial framing for an issue of "${publicationName}" in a ${tone} voice.`,
    customIntro ? `Editor direction to weave into the opening note: "${customIntro}"` : "",
    "Selected discoveries:",
    JSON.stringify(stories, null, 2),
    "Return JSON containing a compelling, non-clickbait email subject line, concise inbox preheader, a crisp 2-3 sentence opening editor's note synthesizing the overarching shift, 3 short key theme labels (max 4 words each), and a warm 1-2 sentence closing sign-off.",
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction:
        "You are the managing editor of a respected cross-industry innovation broadsheet. Write with clarity, restraint, and precision. Avoid hype words, exclamation marks, and emojis.",
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            subjectLine: { type: "string" },
            preheader: { type: "string" },
            openingNote: { type: "string" },
            closingNote: { type: "string" },
            keyThemes: {
              type: "array",
              items: { type: "string" },
            },
          },
          required: [
            "subjectLine",
            "preheader",
            "openingNote",
            "closingNote",
            "keyThemes",
          ],
        },
      },
    });

    const parsed = parseJsonSafely<{
      subjectLine?: string;
      preheader?: string;
      openingNote?: string;
      closingNote?: string;
      keyThemes?: string[];
    }>(interaction.output_text);

    if (!parsed || !parsed.subjectLine || !parsed.openingNote) {
      res.status(502).json({
        error: "Could not compose editorial copy. Please try again.",
      });
      return;
    }

    res.json({
      subjectLine: String(parsed.subjectLine).trim().slice(0, 140),
      preheader: String(parsed.preheader ?? "").trim().slice(0, 180),
      openingNote: String(parsed.openingNote).trim().slice(0, 800),
      closingNote: String(parsed.closingNote ?? "").trim().slice(0, 400),
      keyThemes: Array.isArray(parsed.keyThemes)
        ? parsed.keyThemes
            .filter((t): t is string => typeof t === "string")
            .map((t) => t.trim().slice(0, 48))
            .slice(0, 4)
        : [],
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to compose newsletter copy.";
    console.error("Compose newsletter error:", message);
    res.status(502).json({
      error: `Unable to compose newsletter: ${message}`,
    });
  }
});

async function postToAppsScript(
  initialUrl: URL,
  payload: Record<string, unknown>
): Promise<{ status: number; text: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const bodyStr = JSON.stringify(payload);
    let response = await fetch(initialUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body: bodyStr,
      redirect: "manual",
      signal: controller.signal,
    });

    // Google Apps Script Web Apps respond with 302 redirect to script.googleusercontent.com for POST output
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location) {
        throw new Error("Apps Script returned a redirect without a target URL.");
      }
      const nextUrl = isAllowedRedirectHost(location, initialUrl);
      if (!nextUrl) {
        throw new Error("Apps Script redirect pointed to an unexpected host.");
      }
      response = await fetch(nextUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
      });
    }

    const text = await response.text();
    return { status: response.status, text };
  } finally {
    clearTimeout(timeout);
  }
}

app.post("/api/apps-script/proxy", async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as {
    scriptUrl?: unknown;
    passphrase?: unknown;
    action?: unknown;
    payload?: Record<string, unknown>;
  };

  const validatedUrl = validateAppsScriptUrl(body.scriptUrl);
  if (!validatedUrl) {
    res.status(400).json({
      error:
        "Please enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).",
    });
    return;
  }

  const action = typeof body.action === "string" ? body.action : "";
  if (!(ALLOWED_APPS_SCRIPT_ACTIONS as readonly string[]).includes(action)) {
    res.status(400).json({ error: "Unsupported Apps Script action." });
    return;
  }

  const rawPayload =
    body.payload && typeof body.payload === "object" ? body.payload : {};

  const forwardPayload: Record<string, unknown> = {
    action,
    token: typeof body.passphrase === "string" ? body.passphrase.trim() : "",
  };

  if (action === "addSubscriber" || action === "removeSubscriber") {
    const email = normalizeEmail(rawPayload.email);
    if (!email) {
      res.status(400).json({ error: "Please provide a valid email address." });
      return;
    }
    forwardPayload.email = email;
    if (action === "addSubscriber" && typeof rawPayload.name === "string") {
      forwardPayload.name = rawPayload.name.trim().slice(0, 80);
    }
  } else if (action === "bulkAddSubscribers") {
    const rawEmails = Array.isArray(rawPayload.emails) ? rawPayload.emails : [];
    const normalized = Array.from(
      new Set(
        rawEmails
          .map((e) => normalizeEmail(e))
          .filter((e): e is string => Boolean(e))
      )
    ).slice(0, 500);
    if (normalized.length === 0) {
      res.status(400).json({ error: "No valid email addresses were provided." });
      return;
    }
    forwardPayload.emails = normalized;
  } else if (action === "sendNewsletter") {
    const subject =
      typeof rawPayload.subject === "string" ? rawPayload.subject.trim().slice(0, 200) : "";
    const htmlBody =
      typeof rawPayload.htmlBody === "string" ? rawPayload.htmlBody.slice(0, 250_000) : "";
    const plainBody =
      typeof rawPayload.plainBody === "string" ? rawPayload.plainBody.slice(0, 100_000) : "";
    const editionLabel =
      typeof rawPayload.editionLabel === "string"
        ? rawPayload.editionLabel.trim().slice(0, 100)
        : "Innovation Dispatch";
    const senderName =
      typeof rawPayload.senderName === "string"
        ? rawPayload.senderName.trim().slice(0, 80)
        : "Innovation Radar";
    const testRecipient = rawPayload.testRecipient
      ? normalizeEmail(rawPayload.testRecipient)
      : null;

    if (!subject || (!htmlBody && !plainBody)) {
      res.status(400).json({
        error: "Newsletter subject and content are required before sending.",
      });
      return;
    }

    forwardPayload.subject = subject;
    forwardPayload.htmlBody = htmlBody;
    forwardPayload.plainBody = plainBody;
    forwardPayload.editionLabel = editionLabel;
    forwardPayload.senderName = senderName;
    if (testRecipient) {
      forwardPayload.testRecipient = testRecipient;
    }
  } else if (action === "saveConfig") {
    forwardPayload.config = {
      publicationName:
        typeof rawPayload.publicationName === "string"
          ? rawPayload.publicationName.trim().slice(0, 80)
          : "Innovation Radar",
      autoSendEnabled: Boolean(rawPayload.autoSendEnabled),
    };
  }

  try {
    const result = await postToAppsScript(validatedUrl, forwardPayload);
    const parsed = parseJsonSafely<Record<string, unknown>>(result.text);

    if (!parsed) {
      res.status(502).json({
        error:
          "The Apps Script endpoint returned an unexpected response. Confirm it is deployed as a Web App with access set to 'Anyone'.",
      });
      return;
    }

    if (parsed.ok === false) {
      res.status(400).json({
        error:
          typeof parsed.error === "string"
            ? parsed.error
            : "Apps Script rejected the request.",
      });
      return;
    }

    res.json(parsed);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Request to Google Apps Script timed out."
          : err.message
        : "Failed to reach Google Apps Script.";
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Innovation Radar listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
