import { X } from "lucide-react";

interface ConfirmSendModalProps {
  open: boolean;
  mode: "broadcast" | "test";
  subject: string;
  editionLabel: string;
  storyCount: number;
  recipientCount: number;
  testEmail?: string;
  deliveryLabel?: string;
  isSending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmSendModal({
  open,
  mode,
  subject,
  editionLabel,
  storyCount,
  recipientCount,
  testEmail,
  deliveryLabel,
  isSending,
  onCancel,
  onConfirm,
}: ConfirmSendModalProps) {
  if (!open) return null;

  const isTest = mode === "test";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-send-title"
    >
      <div className="w-full max-w-lg border border-[#e4e4e0] bg-white p-8 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#e4e4e0] pb-4">
          <div>
            <p className="text-xs font-medium text-[#71716a]">
              {isTest ? "Test Delivery" : "Confirm Dispatch"}
            </p>
            <h2
              id="confirm-send-title"
              className="mt-1 font-serif text-2xl font-semibold text-[#141413]"
            >
              {isTest ? "Send test issue to your inbox?" : `Send to ${recipientCount} subscriber${recipientCount === 1 ? "" : "s"}?`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSending}
            className="p-2 text-[#52524e] transition-colors hover:text-[#141413] disabled:opacity-50"
            aria-label="Close confirmation dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <dl className="mt-6 divide-y divide-[#e4e4e0] text-sm">
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-[#71716a]">Subject</dt>
            <dd className="max-w-[300px] text-right font-medium text-[#141413]">
              {subject}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-[#71716a]">Edition</dt>
            <dd className="font-medium text-[#141413]">{editionLabel}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-[#71716a]">Included Stories</dt>
            <dd className="font-mono font-medium tabular-nums text-[#141413]">
              {storyCount}
            </dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-[#71716a]">Recipients</dt>
            <dd className="text-right font-medium text-[#141413]">
              {isTest ? testEmail : `${recipientCount} via Gmail BCC`}
            </dd>
          </div>
          {deliveryLabel && (
            <div className="flex justify-between gap-4 py-3">
              <dt className="text-[#71716a]">Delivery Method</dt>
              <dd className="text-right font-medium text-[#141413]">
                {deliveryLabel}
              </dd>
            </div>
          )}
        </dl>

        <p className="mt-5 text-xs leading-relaxed text-[#52524e]">
          {isTest
            ? "A single preview copy prefixed with [TEST] will be delivered through your connected Google Apps Script web app."
            : "Emails are sent from your Gmail account in private BCC batches through Google Apps Script so subscriber addresses remain hidden from each other."}
        </p>

        <div className="mt-7 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSending}
            className="whitespace-nowrap border border-[#c8c8c2] bg-white px-4 py-2 text-sm font-medium text-[#141413] transition-colors hover:bg-[#f6f6f4] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSending}
            className="whitespace-nowrap bg-[#1e3a8a] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#172554] disabled:opacity-50"
          >
            {isSending
              ? "Sending..."
              : isTest
                ? "Send Test Email"
                : "Confirm & Send"}
          </button>
        </div>
      </div>
    </div>
  );
}
