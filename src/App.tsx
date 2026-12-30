import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { ConfirmSendModal } from "./components/ConfirmSendModal";
import { DiscoveriesView } from "./components/DiscoveriesView";
import { GmailSetupView } from "./components/GmailSetupView";
import { SignedOutLanding } from "./components/GoogleSignInButton";
import { NewsletterView } from "./components/NewsletterView";
import { SubscribersView } from "./components/SubscribersView";
import {
  clearCachedToken,
  googleSignIn,
  initAuth,
  logout,
} from "./lib/gmailAuth";
import { GmailAuthError, sendNewsletterViaGmailApi } from "./lib/gmailSender";
import {
  renderNewsletterHtml,
  renderNewsletterPlainText,
} from "./lib/newsletterRenderer";
import { readStorage, writeStorage } from "./lib/storage";
import {
  INDUSTRIES,
  type AppsScriptConnection,
  type GroundedCitation,
  type Industry,
  type InnovationItem,
  type NewsletterDraft,
  type PipelineStage,
  type SendRecord,
  type Subscriber,
  type TabKey,
} from "./types";

function createInitialDraft(): NewsletterDraft {
  return {
    publicationName: "Innovation Radar",
    editionLabel: "Cross-Industry Briefing",
    issueNumber: 1,
    subjectLine: "Innovation Radar — Trending Innovations Briefing",
    preheader: "Curated breakthroughs across technology, energy, biotech, and industry.",
    openingNote:
      "Fetch live trending innovations from the Discoveries tab to generate an editorial briefing ready for your subscriber list.",
    closingNote:
      "Thank you for reading. Forward this issue to a colleague tracking shifts across industries.",
    keyThemes: [],
    tone: "Executive Briefing",
    updatedAt: new Date().toISOString(),
  };
}

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [gmailUser, setGmailUser] = useState<User | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabKey>("discoveries");

  const [stories, setStories] = useState<InnovationItem[]>(() =>
    readStorage<InnovationItem[]>("stories", [])
  );
  const [citations, setCitations] = useState<GroundedCitation[]>([]);
  const [editionNote, setEditionNote] = useState<string>("");
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);

  const [selectedIndustries, setSelectedIndustries] = useState<Industry[]>([
    ...INDUSTRIES,
  ]);
  const [timeframe, setTimeframe] = useState<string>("past 30 days");
  const [focusTopic, setFocusTopic] = useState<string>("");
  const [targetCount, setTargetCount] = useState<number>(8);

  const [draft, setDraft] = useState<NewsletterDraft>(() => {
    const saved = readStorage<NewsletterDraft>("draft", createInitialDraft());
    return {
      ...saved,
      publicationName:
        saved.publicationName === "Meridian Dispatch"
          ? "Innovation Radar"
          : saved.publicationName,
      subjectLine: saved.subjectLine.replace(
        /^Meridian Dispatch\b/,
        "Innovation Radar"
      ),
    };
  });

  const [subscribers, setSubscribers] = useState<Subscriber[]>(() =>
    readStorage<Subscriber[]>("subscribers", [])
  );
  const [history, setHistory] = useState<SendRecord[]>(() =>
    readStorage<SendRecord[]>("history", [])
  );

  const [connection, setConnection] = useState<AppsScriptConnection>(() => {
    const savedSender = readStorage<string>("senderName", "Innovation Radar");
    return {
      scriptUrl: readStorage<string>("scriptUrl", ""),
      connected: false,
      lastSyncedAt: null,
      remainingQuota: null,
      storageKeyCount: null,
      autoSendEnabled: readStorage<boolean>("autoSend", false),
      senderName:
        savedSender === "Meridian Dispatch" ? "Innovation Radar" : savedSender,
    };
  });

  // Optional Apps Script passphrase stays strictly in memory (never written to localStorage)
  const [passphrase, setPassphrase] = useState<string>("");

  const [pipelineStage, setPipelineStage] = useState<PipelineStage>("idle");
  const [isComposing, setIsComposing] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "info" | "success" | "error";
    text: string;
  } | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    mode: "broadcast" | "test";
    testEmail?: string;
  }>({ open: false, mode: "broadcast" });

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setGmailUser(signedInUser);
        setGmailToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setGmailUser(null);
        setGmailToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    writeStorage("stories", stories);
  }, [stories]);

  useEffect(() => {
    writeStorage("draft", draft);
  }, [draft]);

  useEffect(() => {
    writeStorage("subscribers", subscribers);
  }, [subscribers]);

  useEffect(() => {
    writeStorage("history", history);
  }, [history]);

  useEffect(() => {
    writeStorage("scriptUrl", connection.scriptUrl);
    writeStorage("autoSend", connection.autoSendEnabled);
    writeStorage("senderName", connection.senderName);
  }, [connection.scriptUrl, connection.autoSendEnabled, connection.senderName]);

  const callAppsScript = async (
    action: string,
    payload?: Record<string, unknown>
  ): Promise<Record<string, unknown>> => {
    const res = await fetch("/api/apps-script/proxy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scriptUrl: connection.scriptUrl,
        passphrase,
        action,
        payload,
      }),
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(
        typeof data.error === "string"
          ? data.error
          : "Apps Script request failed."
      );
    }
    return data;
  };

  const applyAppsScriptState = (data: Record<string, unknown>) => {
    if (Array.isArray(data.subscribers)) {
      setSubscribers(data.subscribers as Subscriber[]);
    }
    if (Array.isArray(data.history)) {
      setHistory(data.history as SendRecord[]);
    }
    setConnection((prev) => ({
      ...prev,
      connected: true,
      lastSyncedAt: new Date().toISOString(),
      remainingQuota:
        typeof data.remainingQuota === "number"
          ? data.remainingQuota
          : prev.remainingQuota,
      storageKeyCount:
        typeof data.storageKeyCount === "number"
          ? data.storageKeyCount
          : prev.storageKeyCount,
    }));
  };

  const handleConnectAndTest = async () => {
    setIsConnecting(true);
    setNotice(null);
    try {
      const data = await callAppsScript("ping");
      applyAppsScriptState(data);
      const count = Array.isArray(data.subscribers) ? data.subscribers.length : 0;
      setNotice({
        tone: "success",
        text: `Connected to Google Apps Script Properties (${count} subscriber${count === 1 ? "" : "s"} stored).`,
      });
    } catch (err) {
      setConnection((prev) => ({ ...prev, connected: false }));
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Could not connect.",
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = () => {
    setConnection((prev) => ({
      ...prev,
      connected: false,
      lastSyncedAt: null,
      remainingQuota: null,
      storageKeyCount: null,
    }));
    setNotice({
      tone: "info",
      text: "Disconnected from Apps Script. Local cache remains intact.",
    });
  };

  const handleSyncSubscribers = async () => {
    setIsSyncing(true);
    setNotice(null);
    try {
      const data = await callAppsScript("getState");
      applyAppsScriptState(data);
      setNotice({
        tone: "success",
        text: "Synced subscribers and delivery history from Apps Script Properties.",
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Sync failed.",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePushLocalToAppsScript = async () => {
    if (!connection.connected || subscribers.length === 0) return;
    setIsSyncing(true);
    setNotice(null);
    try {
      const data = await callAppsScript("bulkAddSubscribers", {
        emails: subscribers.map((s) => s.email),
      });
      applyAppsScriptState(data);
      setNotice({
        tone: "success",
        text: "Pushed local subscriber list to Google Apps Script Properties.",
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Push failed.",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAddSubscriber = async (email: string, name?: string) => {
    if (connection.connected) {
      setIsSyncing(true);
      try {
        const data = await callAppsScript("addSubscriber", { email, name });
        applyAppsScriptState(data);
      } catch (err) {
        setNotice({
          tone: "error",
          text: err instanceof Error ? err.message : "Could not save subscriber.",
        });
      } finally {
        setIsSyncing(false);
      }
      return;
    }

    setSubscribers((prev) => {
      if (prev.some((s) => s.email === email)) return prev;
      return [...prev, { email, name: name || "", addedAt: new Date().toISOString() }];
    });
  };

  const handleBulkAddSubscribers = async (emails: string[]) => {
    if (connection.connected) {
      setIsSyncing(true);
      try {
        const data = await callAppsScript("bulkAddSubscribers", { emails });
        applyAppsScriptState(data);
      } catch (err) {
        setNotice({
          tone: "error",
          text: err instanceof Error ? err.message : "Bulk import failed.",
        });
      } finally {
        setIsSyncing(false);
      }
      return;
    }

    setSubscribers((prev) => {
      const seen = new Set(prev.map((s) => s.email));
      const now = new Date().toISOString();
      const additions = emails
        .filter((e) => !seen.has(e))
        .map((email) => ({ email, name: "", addedAt: now }));
      return [...prev, ...additions];
    });
  };

  const handleRemoveSubscriber = async (email: string) => {
    if (connection.connected) {
      setIsSyncing(true);
      try {
        const data = await callAppsScript("removeSubscriber", { email });
        applyAppsScriptState(data);
      } catch (err) {
        setNotice({
          tone: "error",
          text: err instanceof Error ? err.message : "Remove failed.",
        });
      } finally {
        setIsSyncing(false);
      }
      return;
    }
    setSubscribers((prev) => prev.filter((s) => s.email !== email));
  };

  const composeDraftRequest = async (
    targetStories: InnovationItem[],
    customIntro?: string
  ): Promise<NewsletterDraft> => {
    const selected = targetStories.filter((s) => s.included);
    const res = await fetch("/api/newsletter/compose", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stories: selected,
        publicationName: draft.publicationName,
        tone: draft.tone,
        customIntro: customIntro || "",
      }),
    });
    const data = (await res.json()) as Partial<NewsletterDraft> & {
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || "Failed to compose newsletter.");
    }

    const updated: NewsletterDraft = {
      ...draft,
      subjectLine: data.subjectLine || draft.subjectLine,
      preheader: data.preheader || draft.preheader,
      openingNote: data.openingNote || draft.openingNote,
      closingNote: data.closingNote || draft.closingNote,
      keyThemes: Array.isArray(data.keyThemes) ? data.keyThemes : [],
      updatedAt: new Date().toISOString(),
    };
    setDraft(updated);
    return updated;
  };

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setGmailUser(result.user);
      setGmailToken(result.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? err.message
          : "Sign-in was cancelled or blocked. Please allow pop-ups and try again."
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setGmailUser(null);
    setGmailToken(null);
    setNeedsAuth(true);
    setNotice(null);
  };

  const dispatchNewsletter = async (
    activeDraft: NewsletterDraft,
    activeStories: InnovationItem[],
    mode: "broadcast" | "test",
    testRecipient?: string
  ) => {
    const htmlBody = renderNewsletterHtml(activeDraft, activeStories, {
      grouped: true,
    });
    const plainBody = renderNewsletterPlainText(activeDraft, activeStories, {
      grouped: true,
    });

    if (connection.connected) {
      const data = await callAppsScript("sendNewsletter", {
        subject: activeDraft.subjectLine,
        htmlBody,
        plainBody,
        editionLabel: activeDraft.editionLabel,
        senderName: connection.senderName || activeDraft.publicationName,
        testRecipient: mode === "test" ? testRecipient : undefined,
      });
      applyAppsScriptState(data);
      return;
    }

    if (!gmailToken || !gmailUser?.email) {
      throw new GmailAuthError("Please sign in with Google to send via Gmail.");
    }

    const recipients =
      mode === "test" && testRecipient
        ? [testRecipient]
        : subscribers.map((s) => s.email);

    const result = await sendNewsletterViaGmailApi({
      accessToken: gmailToken,
      fromEmail: gmailUser.email,
      senderName: connection.senderName || activeDraft.publicationName,
      subject: activeDraft.subjectLine,
      plainBody,
      htmlBody,
      recipients,
      mode,
    });

    const record: SendRecord = {
      id: `gmail-${Date.now()}`,
      sentAt: new Date().toISOString(),
      editionLabel: activeDraft.editionLabel,
      subject: activeDraft.subjectLine,
      recipientCount: result.recipientCount,
      mode,
      status: "sent",
      details: `Sent directly via Gmail API in ${result.batchCount} batch(es).`,
    };
    setHistory((prev) => [record, ...prev].slice(0, 50));
  };

  const handleRunPipeline = async () => {
    setNotice(null);
    setPipelineStage("fetching");

    try {
      const res = await fetch("/api/innovations/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          industries: selectedIndustries,
          timeframe,
          focusTopic,
          count: targetCount,
        }),
      });

      const data = (await res.json()) as {
        items?: InnovationItem[];
        citations?: GroundedCitation[];
        editionNote?: string;
        fetchedAt?: string;
        error?: string;
      };

      if (!res.ok || !Array.isArray(data.items) || data.items.length === 0) {
        throw new Error(data.error || "No trending innovations were returned.");
      }

      setPipelineStage("organizing");
      setStories(data.items);
      setCitations(Array.isArray(data.citations) ? data.citations : []);
      setEditionNote(data.editionNote || "");
      setFetchedAt(data.fetchedAt || new Date().toISOString());

      setPipelineStage("composing");
      const nextDraft = await composeDraftRequest(data.items);

      const canAutoSend =
        connection.autoSendEnabled &&
        subscribers.length > 0 &&
        (Boolean(gmailToken) || connection.connected);

      if (canAutoSend) {
        setPipelineStage("sending");
        await dispatchNewsletter(nextDraft, data.items, "broadcast");
        setDraft((prev) => ({ ...prev, issueNumber: prev.issueNumber + 1 }));
        setPipelineStage("done");
        setNotice({
          tone: "success",
          text: `Fetched ${data.items.length} innovations, composed the edition, and automatically sent via Gmail to ${subscribers.length} subscriber${subscribers.length === 1 ? "" : "s"}.`,
        });
      } else {
        setPipelineStage("done");
        setNotice({
          tone: "success",
          text: `Fetched ${data.items.length} live innovations and composed your newsletter draft.`,
        });
      }
      setActiveTab("discoveries");
    } catch (err) {
      if (err instanceof GmailAuthError) {
        clearCachedToken();
        setGmailToken(null);
        setNeedsAuth(true);
        setAuthNotice(err.message);
        setPipelineStage("error");
        return;
      }
      setPipelineStage("error");
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Pipeline failed.",
      });
    }
  };

  const handleComposeWithAI = async (customIntro: string) => {
    setIsComposing(true);
    setNotice(null);
    try {
      await composeDraftRequest(stories, customIntro);
      setNotice({
        tone: "success",
        text: "Updated editorial subject line and framing.",
      });
    } catch (err) {
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Compose failed.",
      });
    } finally {
      setIsComposing(false);
    }
  };

  const handleConfirmSend = async () => {
    setIsSending(true);
    setNotice(null);
    try {
      await dispatchNewsletter(
        draft,
        stories,
        confirmState.mode,
        confirmState.testEmail
      );
      if (confirmState.mode === "broadcast") {
        setDraft((prev) => ({ ...prev, issueNumber: prev.issueNumber + 1 }));
      }
      setConfirmState({ open: false, mode: "broadcast" });
      setNotice({
        tone: "success",
        text:
          confirmState.mode === "test"
            ? `Test email sent via Gmail to ${confirmState.testEmail}.`
            : `Newsletter sent via Gmail to ${subscribers.length} subscriber${subscribers.length === 1 ? "" : "s"}.`,
      });
    } catch (err) {
      if (err instanceof GmailAuthError) {
        clearCachedToken();
        setGmailToken(null);
        setConfirmState({ open: false, mode: "broadcast" });
        setNeedsAuth(true);
        setAuthNotice(err.message);
        return;
      }
      setNotice({
        tone: "error",
        text: err instanceof Error ? err.message : "Send failed.",
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleToggleIndustrySelect = (industry: Industry) => {
    setSelectedIndustries((prev) => {
      if (prev.includes(industry)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== industry);
      }
      return [...prev, industry];
    });
  };

  const handleToggleInclude = (id: string) => {
    setStories((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, included: !item.included } : item
      )
    );
  };

  const handleSetAllIncluded = (included: boolean) => {
    setStories((prev) => prev.map((item) => ({ ...item, included })));
  };

  const handleMoveStory = (id: string, direction: "up" | "down") => {
    setStories((prev) => {
      const idx = prev.findIndex((item) => item.id === id);
      if (idx === -1) return prev;
      const target = direction === "up" ? idx - 1 : idx + 1;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx];
      next[idx] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const isBusy =
    pipelineStage === "fetching" ||
    pipelineStage === "organizing" ||
    pipelineStage === "composing" ||
    pipelineStage === "sending";

  const includedCount = stories.filter((s) => s.included).length;

  const gmailConnected = Boolean(gmailToken && gmailUser?.email);

  const primaryCtaText = isBusy
    ? pipelineStage === "fetching"
      ? "Fetching..."
      : pipelineStage === "composing"
        ? "Composing..."
        : "Sending..."
    : connection.autoSendEnabled &&
        (gmailConnected || connection.connected) &&
        subscribers.length > 0
      ? "Fetch & Send"
      : "Fetch Trends";

  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-[#52524e]">
        <p className="font-serif text-lg">Loading Innovation Radar...</p>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <SignedOutLanding
        onSignIn={handleGoogleLogin}
        isSigningIn={isSigningIn}
        notice={authNotice}
      />
    );
  }

  return (
    <div className="min-h-screen bg-white text-[#141413]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#e4e4e0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => setActiveTab("discoveries")}
            className="whitespace-nowrap shrink-0 font-serif text-xl font-bold tracking-tight text-[#141413]"
          >
            Innovation Radar
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {(
              [
                { key: "discoveries", label: "Discoveries" },
                { key: "newsletter", label: "Newsletter" },
                { key: "subscribers", label: "Subscribers" },
                { key: "setup", label: "Gmail Setup" },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`whitespace-nowrap shrink-0 border-b pb-0.5 text-sm font-medium transition-colors ${
                    active
                      ? "border-[#1e3a8a] text-[#141413]"
                      : "border-transparent text-[#52524e] hover:border-[#c8c8c2] hover:text-[#141413]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleRunPipeline}
            disabled={isBusy}
            className="whitespace-nowrap shrink-0 bg-[#1e3a8a] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#172554] disabled:opacity-60"
          >
            {primaryCtaText}
          </button>
        </div>

        {/* Compact Mobile Navigation Row */}
        <nav
          aria-label="Mobile navigation"
          className="flex items-center justify-around border-t border-[#e4e4e0] px-2 py-2 md:hidden"
        >
          {(
            [
              { key: "discoveries", label: "Discoveries" },
              { key: "newsletter", label: "Newsletter" },
              { key: "subscribers", label: "Subscribers" },
              { key: "setup", label: "Gmail" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`whitespace-nowrap px-2.5 py-1.5 text-xs font-medium ${
                activeTab === tab.key
                  ? "text-[#1e3a8a] underline underline-offset-4"
                  : "text-[#52524e]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Quiet Editorial Edition Strip */}
      <div className="border-b border-[#e4e4e0] bg-[#f6f6f4]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-6 gap-y-1.5 px-6 py-2.5 text-xs text-[#52524e]">
          <p className="flex flex-wrap items-center gap-x-2">
            <span>{todayLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              Issue {draft.issueNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {includedCount} stories selected
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {subscribers.length} subscriber{subscribers.length === 1 ? "" : "s"}
            </span>
          </p>
          <p className="flex flex-wrap items-center gap-x-2">
            <span className="font-medium text-[#166534]">
              Gmail: {gmailUser?.email}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {connection.connected
                ? "Apps Script Synced"
                : "Local Storage"}
            </span>
            <span aria-hidden="true">·</span>
            <span>Auto-send {connection.autoSendEnabled ? "On" : "Off"}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={handleSignOut}
              className="whitespace-nowrap font-medium text-[#52524e] underline underline-offset-4 hover:text-[#141413]"
            >
              Sign out
            </button>
          </p>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto max-w-[1240px] px-6 py-10">
        {notice && (
          <div
            role="status"
            className={`mb-8 flex items-center justify-between gap-4 border px-4 py-3 text-sm ${
              notice.tone === "error"
                ? "border-[#991b1b]/30 bg-[#fef2f2] text-[#991b1b]"
                : notice.tone === "success"
                  ? "border-[#166534]/30 bg-[#f0fdf4] text-[#166534]"
                  : "border-[#e4e4e0] bg-[#f6f6f4] text-[#141413]"
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="whitespace-nowrap text-xs font-medium underline underline-offset-4"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === "discoveries" && (
          <DiscoveriesView
            stories={stories}
            citations={citations}
            editionNote={editionNote}
            fetchedAt={fetchedAt}
            selectedIndustries={selectedIndustries}
            timeframe={timeframe}
            focusTopic={focusTopic}
            targetCount={targetCount}
            pipelineStage={pipelineStage}
            isBusy={isBusy}
            autoSendEnabled={connection.autoSendEnabled}
            appsScriptConnected={connection.connected}
            gmailConnected={gmailConnected}
            subscriberCount={subscribers.length}
            onToggleIndustrySelect={handleToggleIndustrySelect}
            onTimeframeChange={setTimeframe}
            onFocusTopicChange={setFocusTopic}
            onTargetCountChange={setTargetCount}
            onRunPipeline={handleRunPipeline}
            onToggleInclude={handleToggleInclude}
            onSetAllIncluded={handleSetAllIncluded}
            onMoveStory={handleMoveStory}
            onOpenNewsletter={() => setActiveTab("newsletter")}
            onOpenSetup={() => setActiveTab("setup")}
          />
        )}

        {activeTab === "newsletter" && (
          <NewsletterView
            draft={draft}
            stories={stories}
            isComposing={isComposing}
            isSending={isSending}
            appsScriptConnected={connection.connected}
            gmailConnected={gmailConnected}
            subscriberCount={subscribers.length}
            onDraftChange={(patch) =>
              setDraft((prev) => ({
                ...prev,
                ...patch,
                updatedAt: new Date().toISOString(),
              }))
            }
            onComposeWithAI={handleComposeWithAI}
            onRequestSend={(mode, testEmail) =>
              setConfirmState({ open: true, mode, testEmail })
            }
            onOpenSetup={() => setActiveTab("setup")}
            onOpenDiscoveries={() => setActiveTab("discoveries")}
          />
        )}

        {activeTab === "subscribers" && (
          <SubscribersView
            subscribers={subscribers}
            history={history}
            appsScriptConnected={connection.connected}
            lastSyncedAt={connection.lastSyncedAt}
            remainingQuota={connection.remainingQuota}
            isSyncing={isSyncing}
            onAddSubscriber={handleAddSubscriber}
            onBulkAddSubscribers={handleBulkAddSubscribers}
            onRemoveSubscriber={handleRemoveSubscriber}
            onSyncFromAppsScript={handleSyncSubscribers}
            onPushLocalToAppsScript={handlePushLocalToAppsScript}
            onOpenSetup={() => setActiveTab("setup")}
          />
        )}

        {activeTab === "setup" && (
          <GmailSetupView
            connection={connection}
            publicationName={draft.publicationName}
            passphrase={passphrase}
            isConnecting={isConnecting}
            onScriptUrlChange={(url) =>
              setConnection((prev) => ({ ...prev, scriptUrl: url }))
            }
            onPassphraseChange={setPassphrase}
            onSenderNameChange={(senderName) =>
              setConnection((prev) => ({ ...prev, senderName }))
            }
            onAutoSendToggle={(autoSendEnabled) =>
              setConnection((prev) => ({ ...prev, autoSendEnabled }))
            }
            onConnectAndTest={handleConnectAndTest}
            onDisconnect={handleDisconnect}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="mt-16 border-t border-[#e4e4e0] bg-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-[#71716a]">
          <p>Innovation Radar · Cross-Industry Innovation Newsletter Studio</p>
          <p>Storage: Google Apps Script Properties · Delivery: Gmail BCC</p>
        </div>
      </footer>

      <ConfirmSendModal
        open={confirmState.open}
        mode={confirmState.mode}
        subject={draft.subjectLine}
        editionLabel={draft.editionLabel}
        storyCount={includedCount}
        recipientCount={subscribers.length}
        testEmail={confirmState.testEmail}
        deliveryLabel={
          connection.connected
            ? "Google Apps Script Web App"
            : `Gmail API (${gmailUser?.email || "connected account"})`
        }
        isSending={isSending}
        onCancel={() => setConfirmState({ open: false, mode: "broadcast" })}
        onConfirm={handleConfirmSend}
      />
    </div>
  );
}
