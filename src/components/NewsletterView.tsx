import { useMemo, useState } from "react";
import { Check, Copy, Download, Mail, RefreshCw, Send } from "lucide-react";
import {
  renderNewsletterHtml,
  renderNewsletterPlainText,
} from "../lib/newsletterRenderer";
import {
  EDITORIAL_TONES,
  type EditorialTone,
  type InnovationItem,
  type NewsletterDraft,
} from "../types";

interface NewsletterViewProps {
  draft: NewsletterDraft;
  stories: InnovationItem[];
  isComposing: boolean;
  isSending: boolean;
  appsScriptConnected: boolean;
  gmailConnected: boolean;
  subscriberCount: number;
  onDraftChange: (patch: Partial<NewsletterDraft>) => void;
  onComposeWithAI: (customIntro: string) => void;
  onRequestSend: (mode: "broadcast" | "test", testEmail?: string) => void;
  onOpenSetup: () => void;
  onOpenDiscoveries: () => void;
}

export function NewsletterView({
  draft,
  stories,
  isComposing,
  isSending,
  appsScriptConnected,
  gmailConnected,
  subscriberCount,
  onDraftChange,
  onComposeWithAI,
  onRequestSend,
  onOpenSetup,
  onOpenDiscoveries,
}: NewsletterViewProps) {
  const [previewMode, setPreviewMode] = useState<"preview" | "html" | "text">(
    "preview"
  );
  const [groupedByIndustry, setGroupedByIndustry] = useState(true);
  const [customIntro, setCustomIntro] = useState("");
  const [testEmail, setTestEmail] = useState("");
  const [copiedType, setCopiedType] = useState<"html" | "text" | null>(null);

  const includedStories = useMemo(
    () => stories.filter((s) => s.included),
    [stories]
  );

  const htmlOutput = useMemo(
    () =>
      renderNewsletterHtml(draft, stories, { grouped: groupedByIndustry }),
    [draft, stories, groupedByIndustry]
  );

  const plainOutput = useMemo(
    () =>
      renderNewsletterPlainText(draft, stories, { grouped: groupedByIndustry }),
    [draft, stories, groupedByIndustry]
  );

  const handleCopy = async (kind: "html" | "text") => {
    try {
      await navigator.clipboard.writeText(
        kind === "html" ? htmlOutput : plainOutput
      );
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownloadHtml = () => {
    const blob = new Blob([htmlOutput], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `innovation-radar-issue-${draft.issueNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
      {/* Editor Column */}
      <aside className="space-y-6 lg:col-span-4">
        <div className="border-b border-[#e4e4e0] pb-4">
          <p className="text-xs font-medium text-[#71716a]">
            Issue Composer · {includedStories.length} selected stories
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold text-[#141413]">
            Edit Newsletter
          </h1>
        </div>

        {includedStories.length === 0 ? (
          <div className="border border-[#e4e4e0] bg-[#f6f6f4] p-6 text-sm text-[#52524e]">
            <p className="font-medium text-[#141413]">
              No discoveries selected yet.
            </p>
            <p className="mt-1 leading-relaxed">
              Fetch live trending innovations first or mark stories as included
              to populate this issue.
            </p>
            <button
              type="button"
              onClick={onOpenDiscoveries}
              className="mt-4 text-sm font-medium text-[#1e3a8a] underline underline-offset-4"
            >
              Go to Discoveries
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#52524e]">
                  Publication name
                </label>
                <input
                  type="text"
                  value={draft.publicationName}
                  onChange={(e) =>
                    onDraftChange({ publicationName: e.target.value })
                  }
                  className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52524e]">
                  Issue #
                </label>
                <input
                  type="number"
                  min={1}
                  value={draft.issueNumber}
                  onChange={(e) =>
                    onDraftChange({
                      issueNumber: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full border border-[#c8c8c2] bg-white px-3 py-2 font-mono text-sm tabular-nums text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#52524e]">
                Subject line
              </label>
              <input
                type="text"
                value={draft.subjectLine}
                onChange={(e) => onDraftChange({ subjectLine: e.target.value })}
                className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm font-medium text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#52524e]">
                Inbox preheader
              </label>
              <input
                type="text"
                value={draft.preheader}
                onChange={(e) => onDraftChange({ preheader: e.target.value })}
                className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52524e]">
                  Edition label
                </label>
                <input
                  type="text"
                  value={draft.editionLabel}
                  onChange={(e) =>
                    onDraftChange({ editionLabel: e.target.value })
                  }
                  className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-xs text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#52524e]">
                  Editorial tone
                </label>
                <select
                  value={draft.tone}
                  onChange={(e) =>
                    onDraftChange({ tone: e.target.value as EditorialTone })
                  }
                  className="w-full border border-[#c8c8c2] bg-white px-2.5 py-2 text-xs text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
                >
                  {EDITORIAL_TONES.map((tone) => (
                    <option key={tone} value={tone}>
                      {tone}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#52524e]">
                Opening editor&apos;s note
              </label>
              <textarea
                rows={4}
                value={draft.openingNote}
                onChange={(e) => onDraftChange({ openingNote: e.target.value })}
                className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm leading-relaxed text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[#52524e]">
                Closing sign-off
              </label>
              <textarea
                rows={2}
                value={draft.closingNote}
                onChange={(e) => onDraftChange({ closingNote: e.target.value })}
                className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm leading-relaxed text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
              />
            </div>

            <div className="space-y-3 border-t border-[#e4e4e0] pt-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#141413]">
                <input
                  type="checkbox"
                  checked={groupedByIndustry}
                  onChange={(e) => setGroupedByIndustry(e.target.checked)}
                  className="h-4 w-4 accent-[#1e3a8a]"
                />
                Organize stories by industry section
              </label>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#52524e]">
                  Optional angle for rewriting intro
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customIntro}
                    onChange={(e) => setCustomIntro(e.target.value)}
                    placeholder="e.g., highlight hardware shifts"
                    className="min-w-0 flex-1 border border-[#c8c8c2] bg-white px-3 py-1.5 text-xs text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => onComposeWithAI(customIntro)}
                    disabled={isComposing}
                    className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-[#141413] bg-white px-3 py-1.5 text-xs font-medium text-[#141413] transition-colors hover:bg-[#f6f6f4] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isComposing ? "animate-spin" : ""}`}
                    />
                    {isComposing ? "Writing..." : "Rewrite"}
                  </button>
                </div>
              </div>
            </div>

            {/* Dispatch Panel */}
            <div className="space-y-4 border-t border-[#141413] pt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#141413]">
                  Gmail Delivery
                </span>
                <span
                  className={
                    gmailConnected || appsScriptConnected
                      ? "font-medium text-[#166534]"
                      : "font-medium text-[#92400e]"
                  }
                >
                  {gmailConnected
                    ? "Gmail Ready"
                    : appsScriptConnected
                      ? "Apps Script Ready"
                      : "Not Connected"}
                </span>
              </div>

              {!gmailConnected && !appsScriptConnected ? (
                <div className="border border-[#e4e4e0] bg-[#f6f6f4] p-4 text-xs leading-relaxed text-[#52524e]">
                  Sign in with Google or connect your deployed Google Apps
                  Script web app to send directly through Gmail.
                  <button
                    type="button"
                    onClick={onOpenSetup}
                    className="mt-2 block font-medium text-[#1e3a8a] underline underline-offset-4"
                  >
                    Open Gmail Setup
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="Send test copy to email..."
                      className="min-w-0 flex-1 border border-[#c8c8c2] bg-white px-3 py-2 text-xs text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isSending || !testEmail.trim()}
                      onClick={() => onRequestSend("test", testEmail.trim())}
                      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border border-[#c8c8c2] bg-white px-3 py-2 text-xs font-medium text-[#141413] transition-colors hover:bg-[#f6f6f4] disabled:opacity-50"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Test
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isSending || subscriberCount === 0}
                    onClick={() => onRequestSend("broadcast")}
                    className="flex w-full items-center justify-center gap-2 whitespace-nowrap bg-[#1e3a8a] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {isSending
                      ? "Sending via Gmail..."
                      : `Send to ${subscriberCount} Subscriber${subscriberCount === 1 ? "" : "s"}`}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </aside>

      {/* Preview Column */}
      <section className="flex flex-col lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e4e4e0] pb-4">
          <div className="flex items-center gap-1 bg-[#f6f6f4] p-1">
            {(
              [
                { key: "preview", label: "Email Preview" },
                { key: "html", label: "HTML Source" },
                { key: "text", label: "Plain Text" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPreviewMode(tab.key)}
                className={`whitespace-nowrap px-3 py-1.5 text-xs font-medium transition-colors ${
                  previewMode === tab.key
                    ? "bg-white text-[#141413] shadow-sm"
                    : "text-[#52524e] hover:text-[#141413]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                handleCopy(previewMode === "text" ? "text" : "html")
              }
              className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[#c8c8c2] bg-white px-3 py-1.5 text-xs font-medium text-[#141413] transition-colors hover:bg-[#f6f6f4]"
            >
              {copiedType ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#166534]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy {previewMode === "text" ? "Text" : "HTML"}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[#c8c8c2] bg-white px-3 py-1.5 text-xs font-medium text-[#141413] transition-colors hover:bg-[#f6f6f4]"
            >
              <Download className="h-3.5 w-3.5" />
              Download .html
            </button>
          </div>
        </div>

        {/* Sandboxed Email Output */}
        <div className="mt-5 flex-1 border border-[#e4e4e0] bg-[#f6f6f4]">
          {previewMode === "preview" ? (
            <iframe
              title="Newsletter email preview"
              sandbox=""
              srcDoc={htmlOutput}
              className="h-[780px] w-full border-0 bg-[#f6f6f4]"
            />
          ) : (
            <pre className="h-[780px] overflow-auto bg-[#141413] p-6 font-mono text-xs leading-relaxed text-[#f6f6f4]">
              {previewMode === "html" ? htmlOutput : plainOutput}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
