import { useMemo, useState } from "react";
import { Check, Copy, Download, ExternalLink, RefreshCw } from "lucide-react";
import { generateAppsScriptCode } from "../lib/appsScriptTemplate";
import type { AppsScriptConnection } from "../types";

interface GmailSetupViewProps {
  connection: AppsScriptConnection;
  publicationName: string;
  passphrase: string;
  isConnecting: boolean;
  onScriptUrlChange: (url: string) => void;
  onPassphraseChange: (val: string) => void;
  onSenderNameChange: (val: string) => void;
  onAutoSendToggle: (enabled: boolean) => void;
  onConnectAndTest: () => Promise<void>;
  onDisconnect: () => void;
}

export function GmailSetupView({
  connection,
  publicationName,
  passphrase,
  isConnecting,
  onScriptUrlChange,
  onPassphraseChange,
  onSenderNameChange,
  onAutoSendToggle,
  onConnectAndTest,
  onDisconnect,
}: GmailSetupViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  const scriptCode = useMemo(
    () => generateAppsScriptCode(publicationName),
    [publicationName]
  );

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(scriptCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([scriptCode], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Code.gs";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-12">
      {/* Intro */}
      <section className="border-b border-[#e4e4e0] pb-8">
        <p className="text-xs font-medium text-[#71716a]">
          Gmail Authorization &amp; Zero-Database Storage
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-[#141413] lg:text-4xl">
          Google Apps Script Setup
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-[#52524e]">
          To send emails directly from your Gmail account and keep your
          subscriber list persistent without an external database or paid
          service, deploy the generated <span className="font-mono text-sm">Code.gs</span>{" "}
          web app in your Google account. It uses{" "}
          <span className="font-mono text-sm">PropertiesService</span> for
          permanent storage and <span className="font-mono text-sm">GmailApp</span>{" "}
          for private BCC delivery.
        </p>
      </section>

      {/* Connection Form & Automation Settings */}
      <section className="grid grid-cols-1 gap-10 border-b border-[#e4e4e0] pb-12 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-[#141413]">
              Web App Connection
            </h2>
            <span
              className={`text-xs font-medium ${
                connection.connected ? "text-[#166534]" : "text-[#92400e]"
              }`}
            >
              {connection.connected ? "Connected" : "Not connected"}
            </span>
          </div>

          <div>
            <label
              htmlFor="gas-url"
              className="mb-1.5 block text-xs font-medium text-[#52524e]"
            >
              Deployed Google Apps Script Web App URL
            </label>
            <input
              id="gas-url"
              type="url"
              value={connection.scriptUrl}
              onChange={(e) => onScriptUrlChange(e.target.value)}
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              className="w-full border border-[#c8c8c2] bg-white px-3 py-2.5 font-mono text-xs text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="gas-sender"
                className="mb-1.5 block text-xs font-medium text-[#52524e]"
              >
                Sender display name
              </label>
              <input
                id="gas-sender"
                type="text"
                value={connection.senderName}
                onChange={(e) => onSenderNameChange(e.target.value)}
                placeholder="Innovation Radar"
                className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="gas-token"
                className="mb-1.5 block text-xs font-medium text-[#52524e]"
              >
                Optional ACCESS_TOKEN passphrase (session only)
              </label>
              <input
                id="gas-token"
                type="password"
                autoComplete="off"
                value={passphrase}
                onChange={(e) => onPassphraseChange(e.target.value)}
                placeholder="Leave blank if unset in Script Properties"
                className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onConnectAndTest}
              disabled={isConnecting || !connection.scriptUrl.trim()}
              className="inline-flex items-center gap-2 whitespace-nowrap bg-[#1e3a8a] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${isConnecting ? "animate-spin" : ""}`}
              />
              {isConnecting ? "Testing..." : "Connect & Test"}
            </button>
            {connection.connected && (
              <button
                type="button"
                onClick={onDisconnect}
                className="whitespace-nowrap border border-[#c8c8c2] bg-white px-4 py-2.5 text-sm font-medium text-[#52524e] transition-colors hover:border-[#141413] hover:text-[#141413]"
              >
                Disconnect
              </button>
            )}
          </div>
        </div>

        {/* Automation Control Column */}
        <div className="space-y-5 border-t border-[#e4e4e0] pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
          <h2 className="font-serif text-xl font-semibold text-[#141413]">
            Automatic Dispatch
          </h2>
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={connection.autoSendEnabled}
              onChange={(e) => onAutoSendToggle(e.target.checked)}
              className="mt-1 h-4 w-4 accent-[#1e3a8a]"
            />
            <span className="space-y-1">
              <span className="block text-sm font-medium text-[#141413]">
                Automatically send after fetching is complete
              </span>
              <span className="block text-xs leading-relaxed text-[#52524e]">
                When enabled and connected to Apps Script with subscribers,
                clicking Fetch will fetch innovations, compose the edition, and
                immediately dispatch to all subscribers via Gmail.
              </span>
            </span>
          </label>

          <dl className="divide-y divide-[#e4e4e0] border-t border-[#e4e4e0] pt-2 text-xs">
            <div className="flex justify-between py-2.5">
              <dt className="text-[#71716a]">Remaining Gmail quota</dt>
              <dd className="font-mono font-medium tabular-nums text-[#141413]">
                {connection.remainingQuota !== null
                  ? `${connection.remainingQuota} emails today`
                  : "Unknown until connected"}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#71716a]">Script Properties keys</dt>
              <dd className="font-mono font-medium tabular-nums text-[#141413]">
                {connection.storageKeyCount !== null
                  ? connection.storageKeyCount
                  : "—"}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-[#71716a]">Delivery privacy</dt>
              <dd className="font-medium text-[#141413]">
                BCC batches of 45
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* 4-Step Deployment Guide */}
      <section className="grid grid-cols-1 gap-8 border-b border-[#e4e4e0] pb-12 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            num: "01",
            title: "Open Apps Script",
            desc: "Visit script.google.com while signed into your Gmail account and create a new project.",
            link: "https://script.google.com",
            linkLabel: "Open script.google.com",
          },
          {
            num: "02",
            title: "Paste Code.gs",
            desc: "Copy the script below and replace everything inside Code.gs, then click Save.",
          },
          {
            num: "03",
            title: "Deploy as Web App",
            desc: "Choose Deploy -> New deployment -> Web app. Set Execute as: Me and Who has access: Anyone. Approve Gmail access.",
          },
          {
            num: "04",
            title: "Optional Daily Trigger",
            desc: "For background runs while this app is closed, add a Time-driven trigger pointing to runDailyDigest.",
          },
        ].map((step) => (
          <div key={step.num} className="space-y-2">
            <p className="font-mono text-xs tabular-nums text-[#71716a]">
              {step.num}
            </p>
            <h3 className="font-serif text-lg font-semibold text-[#141413]">
              {step.title}
            </h3>
            <p className="text-xs leading-relaxed text-[#52524e]">
              {step.desc}
            </p>
            {step.link && (
              <a
                href={step.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-[#1e3a8a] hover:underline"
              >
                {step.linkLabel}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        ))}
      </section>

      {/* Code.gs Copyable Block */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#141413]">
              Generated Code.gs
            </h2>
            <p className="mt-1 text-xs text-[#71716a]">
              Includes PropertiesService persistence, LockService safety,
              GmailApp BCC batching, and standalone runDailyDigest() trigger.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 whitespace-nowrap bg-[#141413] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2a2a28]"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Copied Code.gs
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Code.gs
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadCode}
              className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[#c8c8c2] bg-white px-4 py-2 text-xs font-medium text-[#141413] transition-colors hover:bg-[#f6f6f4]"
            >
              <Download className="h-3.5 w-3.5" />
              Download Code.gs
            </button>
          </div>
        </div>

        <pre className="max-h-[560px] overflow-auto border border-[#e4e4e0] bg-[#141413] p-6 font-mono text-xs leading-relaxed text-[#f6f6f4]">
          {scriptCode}
        </pre>
      </section>
    </div>
  );
}
