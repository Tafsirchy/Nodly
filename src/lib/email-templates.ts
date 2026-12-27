import { DEFAULT_BRAND_COLOR, deriveBrandPalette, sanitizeBrandColor } from "@/lib/security";

export interface EmailMetaRow {
  label: string;
  value: string;
  mono?: boolean;
}

export interface NodlyEmailTemplateOptions {
  workspaceName: string;
  brandColor?: string | null;
  preheader: string;
  statusBadge?: {
    label: string;
    tone: "approved" | "review" | "revision" | "urgent" | "neutral";
  };
  heading: string;
  intro: string;
  quote?: string | null;
  metaRows?: EmailMetaRow[];
  cta?: {
    label: string;
    url: string;
    style?: "accent" | "ink";
  };
  secondaryNote?: string;
}

const BADGE_TONES = {
  approved: { bg: "#ECFDF5", text: "#047857", border: "#A7F3D0" },
  review: { bg: "#F0F9FF", text: "#0369A1", border: "#BAE6FD" },
  revision: { bg: "#FFFBEB", text: "#B45309", border: "#FDE68A" },
  urgent: { bg: "#FFF1F2", text: "#BE123C", border: "#FECDD3" },
  neutral: { bg: "#F4F4F5", text: "#52525B", border: "#E4E4E7" },
};

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Publication-grade, Outlook/Gmail/Apple Mail safe HTML email template
 * strictly aligned with Nodly's "Calm Ink & Deep Emerald" Gallery Canvas system.
 * Supports dynamic per-workspace white-label accent color without breaking contrast.
 */
export function renderNodlyEmail(opts: NodlyEmailTemplateOptions): string {
  const safeColor = sanitizeBrandColor(opts.brandColor ?? DEFAULT_BRAND_COLOR);
  const palette = deriveBrandPalette(safeColor);
  const initials = opts.workspaceName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "N";

  const badgeHtml = opts.statusBadge
    ? (() => {
        const tone = BADGE_TONES[opts.statusBadge.tone];
        return `
          <tr>
            <td style="padding: 0 0 14px 0;">
              <span style="display:inline-block;padding:4px 10px;border-radius:9999px;font-size:11px;font-weight:600;letter-spacing:0.02em;background-color:${tone.bg};color:${tone.text};border:1px solid ${tone.border};">
                ${escapeHtml(opts.statusBadge.label)}
              </span>
            </td>
          </tr>
        `;
      })()
    : "";

  const metaHtml =
    opts.metaRows && opts.metaRows.length > 0
      ? `
        <tr>
          <td style="padding: 18px 0 0 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #E4E4E7;border-radius:10px;background-color:#FAFAFA;border-collapse:separate;">
              ${opts.metaRows
                .map(
                  (row, idx) => `
                <tr>
                  <td style="padding:10px 14px;font-size:12px;color:#71717A;${
                    idx > 0 ? "border-top:1px solid #F4F4F5;" : ""
                  }width:38%;">
                    ${escapeHtml(row.label)}
                  </td>
                  <td style="padding:10px 14px;font-size:13px;font-weight:600;color:#09090B;text-align:right;${
                    idx > 0 ? "border-top:1px solid #F4F4F5;" : ""
                  }${
                    row.mono
                      ? "font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;"
                      : ""
                  }">
                    ${escapeHtml(row.value)}
                  </td>
                </tr>`
                )
                .join("")}
            </table>
          </td>
        </tr>
      `
      : "";

  const quoteHtml = opts.quote
    ? `
        <tr>
          <td style="padding: 16px 0 0 0;">
            <div style="padding:12px 14px;border-radius:8px;border:1px solid #E4E4E7;background-color:#F4F4F5;font-size:13px;line-height:1.55;color:#27272A;">
              &ldquo;${escapeHtml(opts.quote)}&rdquo;
            </div>
          </td>
        </tr>
      `
    : "";

  const ctaBg = opts.cta?.style === "ink" ? "#18181B" : palette.accent;
  const ctaHtml = opts.cta
    ? `
        <tr>
          <td style="padding: 24px 0 0 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td align="center" style="border-radius:8px;background-color:${ctaBg};">
                  <a href="${escapeHtml(opts.cta.url)}" target="_blank" style="display:inline-block;padding:11px 22px;font-size:13px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:8px;">
                    ${escapeHtml(opts.cta.label)} &rarr;
                  </a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      `
    : "";

  const secondaryHtml = opts.secondaryNote
    ? `
        <tr>
          <td style="padding: 16px 0 0 0;font-size:12px;line-height:1.55;color:#71717A;">
            ${escapeHtml(opts.secondaryNote)}
          </td>
        </tr>
      `
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(opts.heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAFAFA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Arial,sans-serif;color:#09090B;-webkit-font-smoothing:antialiased;">
  <!-- Hidden preheader text -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    ${escapeHtml(opts.preheader)}
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAFAFA;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#FFFFFF;border:1px solid #E4E4E7;border-radius:14px;overflow:hidden;">
          <!-- White-label 3px accent hairline -->
          <tr>
            <td style="height:3px;background-color:${palette.accent};font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Header Brand Bar -->
          <tr>
            <td style="padding:22px 28px 18px 28px;border-bottom:1px solid #F4F4F5;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="width:28px;height:28px;border-radius:7px;background-color:${palette.accent};color:#FFFFFF;font-size:11px;font-weight:700;text-align:center;vertical-align:middle;">
                          ${escapeHtml(initials)}
                        </td>
                        <td style="padding-left:10px;font-size:14px;font-weight:600;color:#09090B;letter-spacing:-0.01em;">
                          ${escapeHtml(opts.workspaceName)}
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="font-size:11px;color:#A1A1AA;">
                    Client Portal
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${badgeHtml}
                <tr>
                  <td style="font-size:20px;font-weight:600;line-height:1.3;letter-spacing:-0.02em;color:#09090B;">
                    ${escapeHtml(opts.heading)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 0 0 0;font-size:14px;line-height:1.6;color:#52525B;">
                    ${escapeHtml(opts.intro)}
                  </td>
                </tr>
                ${quoteHtml}
                ${metaHtml}
                ${ctaHtml}
                ${secondaryHtml}
              </table>
            </td>
          </tr>

          <!-- Quiet Trust Footer -->
          <tr>
            <td style="padding:16px 28px;background-color:#FAFAFA;border-top:1px solid #F4F4F5;font-size:11px;line-height:1.5;color:#A1A1AA;">
              Sent securely by <strong style="color:#52525B;font-weight:600;">${escapeHtml(opts.workspaceName)}</strong> via Nodly · Multi-Tenant Client Portal.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderMagicLinkEmail(params: {
  workspaceName: string;
  brandColor?: string | null;
  url: string;
  expiryMin?: number;
}): string {
  return renderNodlyEmail({
    workspaceName: params.workspaceName,
    brandColor: params.brandColor,
    preheader: `Sign in to your ${params.workspaceName} client portal with one click.`,
    statusBadge: { label: "Passwordless Sign-In", tone: "review" },
    heading: `Sign in to ${params.workspaceName}`,
    intro:
      "Click the button below to open your client portal securely—no password required. You can review deliverables, drop pin-point feedback, and download receipts.",
    cta: {
      label: "Open Client Portal",
      url: params.url,
      style: "accent",
    },
    secondaryNote: `This single-use link expires in ${params.expiryMin ?? 30} minutes. If you didn't request this sign-in link, you can safely ignore this email.`,
  });
}

export function renderPasswordResetEmail(params: {
  workspaceName: string;
  brandColor?: string | null;
  userName: string;
  url: string;
}): string {
  return renderNodlyEmail({
    workspaceName: params.workspaceName,
    brandColor: params.brandColor,
    preheader: "Reset your Nodly account password securely.",
    statusBadge: { label: "Security Request", tone: "neutral" },
    heading: "Reset your password",
    intro: `Hi ${params.userName}, we received a request to reset the password for your ${params.workspaceName} account on Nodly.`,
    cta: {
      label: "Choose a New Password",
      url: params.url,
      style: "ink",
    },
    secondaryNote:
      "This reset link expires in 1 hour. If you didn't ask to reset your password, no action is needed and your account remains safe.",
  });
}
