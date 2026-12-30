export class GmailAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GmailAuthError";
  }
}

function stripCrlf(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function encodeBase64Utf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function toBase64Url(input: string): string {
  return encodeBase64Utf8(input)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function encodeMimeHeaderWord(value: string): string {
  const safe = stripCrlf(value);
  if (/^[\x20-\x7E]*$/.test(safe)) {
    return safe;
  }
  return `=?UTF-8?B?${encodeBase64Utf8(safe)}?=`;
}

function buildMimeMessage(params: {
  fromEmail: string;
  senderName: string;
  toEmail: string;
  bccEmails?: string[];
  subject: string;
  plainBody: string;
  htmlBody: string;
}): string {
  const boundary = `meridian_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const safeFromEmail = stripCrlf(params.fromEmail);
  const safeSenderName = stripCrlf(params.senderName).replace(/["\\]/g, "");
  const fromHeader = safeSenderName
    ? `"${encodeMimeHeaderWord(safeSenderName)}" <${safeFromEmail}>`
    : safeFromEmail;

  const headers: string[] = [
    `From: ${fromHeader}`,
    `To: ${stripCrlf(params.toEmail)}`,
  ];

  if (params.bccEmails && params.bccEmails.length > 0) {
    headers.push(`Bcc: ${params.bccEmails.map(stripCrlf).join(", ")}`);
  }

  headers.push(
    `Subject: ${encodeMimeHeaderWord(params.subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    encodeBase64Utf8(params.plainBody),
    "",
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    encodeBase64Utf8(params.htmlBody),
    "",
    `--${boundary}--`
  );

  return headers.join("\r\n");
}

async function sendRawGmailMessage(
  accessToken: string,
  rawMime: string
): Promise<{ id: string }> {
  const res = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        raw: toBase64Url(rawMime),
      }),
    }
  );

  if (res.status === 401 || res.status === 403) {
    throw new GmailAuthError(
      "Your Gmail session expired or lacks send permission. Please sign in with Google again."
    );
  }

  if (!res.ok) {
    let message = `Gmail send failed (HTTP ${res.status}).`;
    try {
      const errData = (await res.json()) as { error?: { message?: string } };
      if (errData.error?.message) {
        message = errData.error.message;
      }
    } catch {
      // Ignore parse error
    }
    throw new Error(message);
  }

  return (await res.json()) as { id: string };
}

export async function sendNewsletterViaGmailApi(params: {
  accessToken: string;
  fromEmail: string;
  senderName: string;
  subject: string;
  plainBody: string;
  htmlBody: string;
  recipients: string[];
  mode: "broadcast" | "test";
}): Promise<{ batchCount: number; recipientCount: number }> {
  const {
    accessToken,
    fromEmail,
    senderName,
    subject,
    plainBody,
    htmlBody,
    recipients,
    mode,
  } = params;

  if (!accessToken) {
    throw new GmailAuthError("Please sign in with Google to send via Gmail.");
  }

  if (recipients.length === 0) {
    throw new Error("Add at least one subscriber before sending.");
  }

  if (mode === "test") {
    const raw = buildMimeMessage({
      fromEmail,
      senderName,
      toEmail: recipients[0],
      subject: `[TEST] ${subject}`,
      plainBody,
      htmlBody,
    });
    await sendRawGmailMessage(accessToken, raw);
    return { batchCount: 1, recipientCount: 1 };
  }

  const batchSize = 45;
  let batchCount = 0;
  for (let i = 0; i < recipients.length; i += batchSize) {
    const batch = recipients.slice(i, i + batchSize);
    const raw = buildMimeMessage({
      fromEmail,
      senderName,
      toEmail: fromEmail,
      bccEmails: batch,
      subject,
      plainBody,
      htmlBody,
    });
    await sendRawGmailMessage(accessToken, raw);
    batchCount += 1;
  }

  return { batchCount, recipientCount: recipients.length };
}
