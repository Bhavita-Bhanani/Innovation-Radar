import type { Industry, InnovationItem, NewsletterDraft } from "../types";

export const EDITORIAL_IMAGES = {
  hero: "/src/assets/images/editorial_hero_innovation_1798644277602.jpg",
  energy: "/src/assets/images/industry_energy_grid_1798644277658.jpg",
  biotech: "/src/assets/images/industry_biotech_lab_1798644278494.jpg",
  robotics: "/src/assets/images/industry_robotics_studio_1798644278217.jpg",
} as const;

export function getIndustryImage(industry: Industry): string | null {
  if (industry === "Clean Energy" || industry === "Space & Materials") {
    return EDITORIAL_IMAGES.energy;
  }
  if (industry === "Biotech & Health") {
    return EDITORIAL_IMAGES.biotech;
  }
  if (industry === "Robotics & Manufacturing" || industry === "AI & Computing") {
    return EDITORIAL_IMAGES.robotics;
  }
  return null;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeExternalUrl(raw: string): string {
  if (!raw || typeof raw !== "string") return "";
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

export function groupByIndustry(
  items: InnovationItem[]
): Array<{ industry: Industry; items: InnovationItem[] }> {
  const map = new Map<Industry, InnovationItem[]>();
  for (const item of items) {
    const list = map.get(item.industry) ?? [];
    list.push(item);
    map.set(item.industry, list);
  }
  return Array.from(map.entries()).map(([industry, groupItems]) => ({
    industry,
    items: groupItems,
  }));
}

export function renderNewsletterHtml(
  draft: NewsletterDraft,
  stories: InnovationItem[],
  options?: { grouped?: boolean }
): string {
  const included = stories.filter((s) => s.included);
  const pubName = escapeHtml(draft.publicationName || "Innovation Radar");
  const edition = escapeHtml(draft.editionLabel || "Weekly Edition");
  const preheader = escapeHtml(draft.preheader || "");
  const opening = escapeHtml(draft.openingNote || "");
  const closing = escapeHtml(draft.closingNote || "");
  const themes = draft.keyThemes.map((t) => escapeHtml(t)).join(" &nbsp;&middot;&nbsp; ");
  const dateLabel = escapeHtml(
    new Date().toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  );

  const renderStoryBlock = (item: InnovationItem, index: number) => {
    const title = escapeHtml(item.title);
    const industry = escapeHtml(item.industry);
    const summary = escapeHtml(item.summary);
    const why = escapeHtml(item.whyItMatters);
    const keyFact = escapeHtml(item.keyFact);
    const sourceName = escapeHtml(item.sourceName);
    const date = escapeHtml(item.publishedDate);
    const region = escapeHtml(item.region || "Global");
    const safeUrl = safeExternalUrl(item.sourceUrl);
    const idxStr = String(index + 1).padStart(2, "0");

    const sourceLink = safeUrl
      ? `<a href="${escapeHtml(safeUrl)}" style="color:#1e3a8a;text-decoration:underline;font-weight:600;">Read via ${sourceName}</a>`
      : `<span style="color:#52524e;font-weight:600;">Source: ${sourceName}</span>`;

    return `
      <tr>
        <td style="padding:24px 0;border-bottom:1px solid #e4e4e0;">
          <p style="margin:0 0 8px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#71716a;">
            ${idxStr} &nbsp;&middot;&nbsp; ${industry} &nbsp;&middot;&nbsp; ${region} &nbsp;&middot;&nbsp; ${date}
          </p>
          <h3 style="margin:0 0 10px 0;font-family:Georgia,'Times New Roman',serif;font-size:21px;line-height:1.28;font-weight:600;color:#141413;">
            ${safeUrl ? `<a href="${escapeHtml(safeUrl)}" style="color:#141413;text-decoration:none;">${title}</a>` : title}
          </h3>
          <p style="margin:0 0 10px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.62;color:#272724;">
            ${summary}
          </p>
          ${
            why
              ? `<p style="margin:0 0 10px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.58;color:#52524e;"><strong style="color:#141413;">Why it matters:</strong> ${why}</p>`
              : ""
          }
          <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#71716a;">
            ${keyFact ? `<span style="color:#141413;font-weight:600;">Key figure:</span> ${keyFact} &nbsp;&middot;&nbsp; ` : ""}${sourceLink}
          </p>
        </td>
      </tr>
    `;
  };

  let bodyRows = "";
  if (options?.grouped) {
    const groups = groupByIndustry(included);
    let runningIndex = 0;
    bodyRows = groups
      .map((group) => {
        const header = `
          <tr>
            <td style="padding:28px 0 6px 0;border-bottom:2px solid #141413;">
              <h2 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:18px;font-weight:600;color:#141413;">
                ${escapeHtml(group.industry)}
              </h2>
            </td>
          </tr>
        `;
        const rows = group.items
          .map((story) => renderStoryBlock(story, runningIndex++))
          .join("");
        return header + rows;
      })
      .join("");
  } else {
    bodyRows = included.map((story, idx) => renderStoryBlock(story, idx)).join("");
  }

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(draft.subjectLine || pubName)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f6f6f4;color:#141413;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;">
      ${preheader}
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f6f6f4;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;background-color:#ffffff;border:1px solid #e4e4e0;padding:40px 36px;">
            <tr>
              <td style="padding-bottom:20px;border-bottom:2px solid #141413;">
                <p style="margin:0 0 8px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:0.09em;text-transform:uppercase;color:#71716a;">
                  ${edition} &nbsp;&middot;&nbsp; Issue ${draft.issueNumber} &nbsp;&middot;&nbsp; ${dateLabel}
                </p>
                <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1.12;font-weight:700;color:#141413;">
                  ${pubName}
                </h1>
              </td>
            </tr>
            ${
              themes
                ? `<tr>
                    <td style="padding:12px 0;border-bottom:1px solid #e4e4e0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;color:#1e3a8a;font-weight:600;">
                      In this briefing: ${themes}
                    </td>
                  </tr>`
                : ""
            }
            <tr>
              <td style="padding:24px 0 8px 0;">
                <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:17px;line-height:1.65;color:#141413;">
                  ${opening}
                </p>
              </td>
            </tr>
            ${bodyRows || `<tr><td style="padding:24px 0;font-size:14px;color:#71716a;">No discoveries selected for this edition.</td></tr>`}
            <tr>
              <td style="padding:28px 0 8px 0;">
                <p style="margin:0 0 18px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#52524e;">
                  ${closing}
                </p>
                <p style="margin:0;padding-top:16px;border-top:1px solid #e4e4e0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#71716a;">
                  Sent by ${pubName} via Gmail &amp; Google Apps Script. To update or remove your address from this list, simply reply to this email with &ldquo;Unsubscribe&rdquo;.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function renderNewsletterPlainText(
  draft: NewsletterDraft,
  stories: InnovationItem[],
  options?: { grouped?: boolean }
): string {
  const included = stories.filter((s) => s.included);
  const lines: string[] = [
    draft.publicationName.toUpperCase(),
    `${draft.editionLabel} — Issue ${draft.issueNumber}`,
    "================================================================",
    "",
  ];

  if (draft.keyThemes.length > 0) {
    lines.push(`In this briefing: ${draft.keyThemes.join(" · ")}`);
    lines.push("");
  }

  if (draft.openingNote) {
    lines.push(draft.openingNote);
    lines.push("");
  }

  lines.push("----------------------------------------------------------------");
  lines.push("");

  const pushStory = (item: InnovationItem, idx: number) => {
    lines.push(
      `${String(idx + 1).padStart(2, "0")}. ${item.title} [${item.industry} · ${item.region} · ${item.publishedDate}]`
    );
    lines.push(item.summary);
    if (item.whyItMatters) {
      lines.push(`Why it matters: ${item.whyItMatters}`);
    }
    if (item.keyFact) {
      lines.push(`Key figure: ${item.keyFact}`);
    }
    lines.push(
      item.sourceUrl
        ? `Source (${item.sourceName}): ${item.sourceUrl}`
        : `Source: ${item.sourceName}`
    );
    lines.push("");
  };

  if (options?.grouped) {
    let idx = 0;
    for (const group of groupByIndustry(included)) {
      lines.push(`### ${group.industry.toUpperCase()}`);
      lines.push("");
      for (const item of group.items) {
        pushStory(item, idx++);
      }
    }
  } else {
    included.forEach((item, idx) => pushStory(item, idx));
  }

  if (draft.closingNote) {
    lines.push("----------------------------------------------------------------");
    lines.push(draft.closingNote);
    lines.push("");
  }

  lines.push(
    `Sent by ${draft.publicationName} via Gmail. Reply "Unsubscribe" to opt out.`
  );

  return lines.join("\n");
}
