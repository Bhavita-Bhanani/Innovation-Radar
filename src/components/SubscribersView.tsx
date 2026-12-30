import { useMemo, useState } from "react";
import { Download, RefreshCw, Search, Trash2, Upload } from "lucide-react";
import { EMAIL_REGEX, formatShortDate, parseEmailBatch } from "../lib/storage";
import type { SendRecord, Subscriber } from "../types";

interface SubscribersViewProps {
  subscribers: Subscriber[];
  history: SendRecord[];
  appsScriptConnected: boolean;
  lastSyncedAt: string | null;
  remainingQuota: number | null;
  isSyncing: boolean;
  onAddSubscriber: (email: string, name?: string) => Promise<void>;
  onBulkAddSubscribers: (emails: string[]) => Promise<void>;
  onRemoveSubscriber: (email: string) => Promise<void>;
  onSyncFromAppsScript: () => Promise<void>;
  onPushLocalToAppsScript: () => Promise<void>;
  onOpenSetup: () => void;
}

export function SubscribersView({
  subscribers,
  history,
  appsScriptConnected,
  lastSyncedAt,
  remainingQuota,
  isSyncing,
  onAddSubscriber,
  onBulkAddSubscribers,
  onRemoveSubscriber,
  onSyncFromAppsScript,
  onPushLocalToAppsScript,
  onOpenSetup,
}: SubscribersViewProps) {
  const [singleEmail, setSingleEmail] = useState("");
  const [singleName, setSingleName] = useState("");
  const [bulkInput, setBulkInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const bulkPreview = useMemo(() => parseEmailBatch(bulkInput), [bulkInput]);

  const filteredSubscribers = useMemo(() => {
    if (!searchQuery.trim()) return subscribers;
    const q = searchQuery.toLowerCase();
    return subscribers.filter(
      (s) =>
        s.email.toLowerCase().includes(q) ||
        (s.name && s.name.toLowerCase().includes(q))
    );
  }, [subscribers, searchQuery]);

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    const cleaned = singleEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleaned)) {
      setFormError("Please enter a valid email address.");
      return;
    }
    await onAddSubscriber(cleaned, singleName.trim());
    setSingleEmail("");
    setSingleName("");
    setFormSuccess(
      appsScriptConnected
        ? `Saved ${cleaned} to Google Apps Script Properties.`
        : `Added ${cleaned} locally. Connect Gmail Setup to persist in Apps Script Properties.`
    );
  };

  const handleBulkSubmit = async () => {
    setFormError(null);
    setFormSuccess(null);
    if (bulkPreview.valid.length === 0) {
      setFormError("Paste at least one valid email address.");
      return;
    }
    await onBulkAddSubscribers(bulkPreview.valid);
    setBulkInput("");
    setFormSuccess(
      appsScriptConnected
        ? `Synced ${bulkPreview.valid.length} email address${bulkPreview.valid.length === 1 ? "" : "es"} to Google Apps Script Properties.`
        : `Added ${bulkPreview.valid.length} email address${bulkPreview.valid.length === 1 ? "" : "es"} to local cache.`
    );
  };

  const handleExportCsv = () => {
    const header = "email,name,added_at\n";
    const rows = subscribers
      .map(
        (s) =>
          `"${s.email.replace(/"/g, '""')}","${(s.name || "").replace(/"/g, '""')}","${s.addedAt}"`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "innovation-radar-subscribers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-12">
      {/* Header & Storage Status */}
      <section className="flex flex-col justify-between gap-6 border-b border-[#e4e4e0] pb-8 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-[#71716a]">
            {appsScriptConnected
              ? "Persistent Storage · Google Apps Script Properties"
              : "Temporary Browser Cache · Connect Apps Script to Persist"}
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#141413] lg:text-4xl">
            Subscriber List
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#52524e]">
            {appsScriptConnected
              ? `Subscribers are stored directly in PropertiesService inside your Google Apps Script project — no external database required.${remainingQuota !== null ? ` Daily Gmail quota remaining: ${remainingQuota}.` : ""}`
              : "An in-memory list disappears when the server restarts. Connect your deployed Google Apps Script web app to store subscribers permanently in Apps Script Properties."}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {appsScriptConnected ? (
            <>
              <button
                type="button"
                onClick={onPushLocalToAppsScript}
                disabled={isSyncing || subscribers.length === 0}
                className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[#c8c8c2] bg-white px-3.5 py-2 text-xs font-medium text-[#141413] transition-colors hover:bg-[#f6f6f4] disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                Push List
              </button>
              <button
                type="button"
                onClick={onSyncFromAppsScript}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 whitespace-nowrap bg-[#1e3a8a] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`}
                />
                Sync Properties
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenSetup}
              className="whitespace-nowrap bg-[#1e3a8a] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#172554]"
            >
              Connect Gmail &amp; Apps Script
            </button>
          )}
        </div>
      </section>

      {/* Quiet Summary Metrics Row */}
      <section className="grid grid-cols-2 gap-6 border-b border-[#e4e4e0] pb-8 md:grid-cols-4">
        <div>
          <p className="text-xs text-[#71716a]">Total Subscribers</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#141413]">
            {subscribers.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#71716a]">Storage Backend</p>
          <p className="mt-1 text-sm font-semibold text-[#141413]">
            {appsScriptConnected ? "Apps Script Properties" : "Local browser only"}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#71716a]">Gmail Daily Quota Left</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[#141413]">
            {remainingQuota !== null ? remainingQuota : "—"}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#71716a]">Last Sync</p>
          <p className="mt-1 text-sm font-medium text-[#141413]">
            {lastSyncedAt ? formatShortDate(lastSyncedAt) : "Not synced yet"}
          </p>
        </div>
      </section>

      {/* Add Subscribers Forms */}
      <section className="grid grid-cols-1 gap-10 border-b border-[#e4e4e0] pb-12 lg:grid-cols-12">
        <form onSubmit={handleSingleSubmit} className="space-y-4 lg:col-span-5">
          <h2 className="font-serif text-xl font-semibold text-[#141413]">
            Add Single Subscriber
          </h2>
          <div>
            <label
              htmlFor="sub-email"
              className="mb-1 block text-xs font-medium text-[#52524e]"
            >
              Email address
            </label>
            <input
              id="sub-email"
              type="email"
              required
              value={singleEmail}
              onChange={(e) => setSingleEmail(e.target.value)}
              placeholder="reader@company.com"
              className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="sub-name"
              className="mb-1 block text-xs font-medium text-[#52524e]"
            >
              Name (optional)
            </label>
            <input
              id="sub-name"
              type="text"
              value={singleName}
              onChange={(e) => setSingleName(e.target.value)}
              placeholder="Maya Lin"
              className="w-full border border-[#c8c8c2] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isSyncing}
            className="whitespace-nowrap bg-[#141413] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2a2a28] disabled:opacity-50"
          >
            Add Subscriber
          </button>
        </form>

        <div className="space-y-4 lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-[#141413]">
            Bulk Import Emails
          </h2>
          <p className="text-xs text-[#71716a]">
            Paste addresses separated by commas, spaces, or new lines.
            Duplicates are automatically removed.
          </p>
          <textarea
            rows={4}
            value={bulkInput}
            onChange={(e) => setBulkInput(e.target.value)}
            placeholder={"alex@example.com\npriya@example.com, david@example.com"}
            className="w-full border border-[#c8c8c2] bg-white p-3 font-mono text-xs leading-relaxed text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#52524e]">
              {bulkPreview.valid.length > 0 && (
                <span className="font-medium text-[#166534]">
                  {bulkPreview.valid.length} valid
                </span>
              )}
              {bulkPreview.valid.length > 0 && bulkPreview.invalid.length > 0 && " · "}
              {bulkPreview.invalid.length > 0 && (
                <span className="font-medium text-[#991b1b]">
                  {bulkPreview.invalid.length} unrecognized skipped
                </span>
              )}
            </p>
            <button
              type="button"
              onClick={handleBulkSubmit}
              disabled={isSyncing || bulkPreview.valid.length === 0}
              className="whitespace-nowrap border border-[#141413] bg-white px-4 py-2 text-sm font-medium text-[#141413] transition-colors hover:bg-[#f6f6f4] disabled:opacity-50"
            >
              Import {bulkPreview.valid.length > 0 ? bulkPreview.valid.length : ""}{" "}
              Address{bulkPreview.valid.length === 1 ? "" : "es"}
            </button>
          </div>
        </div>
      </section>

      {(formError || formSuccess) && (
        <p
          role="status"
          className={`text-sm font-medium ${
            formError ? "text-[#991b1b]" : "text-[#166534]"
          }`}
        >
          {formError || formSuccess}
        </p>
      )}

      {/* Subscriber Directory Table */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-semibold text-[#141413]">
            Directory
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#71716a]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search email or name..."
                className="w-56 border border-[#c8c8c2] bg-white py-1.5 pl-8 pr-3 text-xs text-[#141413] focus:border-[#1e3a8a] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={subscribers.length === 0}
              className="inline-flex items-center gap-1.5 whitespace-nowrap border border-[#c8c8c2] bg-white px-3 py-1.5 text-xs font-medium text-[#141413] transition-colors hover:bg-[#f6f6f4] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {filteredSubscribers.length === 0 ? (
          <div className="border border-[#e4e4e0] bg-[#f6f6f4] p-10 text-center text-sm text-[#52524e]">
            {subscribers.length === 0
              ? "Your subscriber list is empty. Add your own email above to test automated delivery."
              : "No subscribers match your search."}
          </div>
        ) : (
          <div className="overflow-x-auto border-y border-[#e4e4e0]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e4e4e0] text-xs text-[#71716a]">
                  <th className="py-3 pr-4 font-medium">Email</th>
                  <th className="py-3 pr-4 font-medium">Name</th>
                  <th className="py-3 pr-4 font-medium">Added</th>
                  <th className="py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4e4e0]">
                {filteredSubscribers.map((sub) => (
                  <tr key={sub.email} className="hover:bg-[#f6f6f4]/60">
                    <td className="py-3 pr-4 font-mono text-xs text-[#141413]">
                      {sub.email}
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#52524e]">
                      {sub.name || "—"}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs tabular-nums text-[#71716a]">
                      {formatShortDate(sub.addedAt)}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveSubscriber(sub.email)}
                        disabled={isSyncing}
                        aria-label={`Remove ${sub.email}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#71716a] transition-colors hover:text-[#991b1b] disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Send History Ledger */}
      <section className="space-y-4 pt-4">
        <h2 className="font-serif text-xl font-semibold text-[#141413]">
          Delivery History
        </h2>
        {history.length === 0 ? (
          <div className="border border-[#e4e4e0] bg-[#f6f6f4] p-8 text-sm text-[#52524e]">
            No newsletters sent yet. Once dispatched via Gmail, delivery records
            are saved permanently in Apps Script Properties.
          </div>
        ) : (
          <div className="overflow-x-auto border-y border-[#e4e4e0]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e4e4e0] text-xs text-[#71716a]">
                  <th className="py-3 pr-4 font-medium">Date</th>
                  <th className="py-3 pr-4 font-medium">Edition</th>
                  <th className="py-3 pr-4 font-medium">Subject</th>
                  <th className="py-3 pr-4 font-medium">Mode</th>
                  <th className="py-3 pr-4 font-medium text-right">Recipients</th>
                  <th className="py-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e4e4e0]">
                {history.map((record) => (
                  <tr key={record.id}>
                    <td className="whitespace-nowrap py-3 pr-4 font-mono text-xs tabular-nums text-[#71716a]">
                      {formatShortDate(record.sentAt)}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-xs text-[#52524e]">
                      {record.editionLabel}
                    </td>
                    <td className="max-w-xs truncate py-3 pr-4 text-xs font-medium text-[#141413]">
                      {record.subject}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-xs text-[#52524e]">
                      {record.mode === "test"
                        ? "Test"
                        : record.mode === "auto"
                          ? "Automated"
                          : "Broadcast"}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-[#141413]">
                      {record.recipientCount}
                    </td>
                    <td
                      className={`whitespace-nowrap py-3 text-right text-xs font-medium ${
                        record.status === "sent"
                          ? "text-[#166534]"
                          : "text-[#991b1b]"
                      }`}
                    >
                      {record.status === "sent" ? "Sent" : "Failed"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
