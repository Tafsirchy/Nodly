const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export const DEFAULT_BRAND_COLOR = "#0F766E";

/**
 * Strictly validates a CSS hex color before injecting into :root style tokens.
 */
export function sanitizeBrandColor(color: string | null | undefined): string {
  if (!color) return DEFAULT_BRAND_COLOR;
  const trimmed = color.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : DEFAULT_BRAND_COLOR;
}

/**
 * Computes a darkened hover shade and soft tint from a validated #RRGGBB hex color.
 */
export function deriveBrandPalette(hex: string): {
  accent: string;
  accentHover: string;
  accentSoft: string;
} {
  const safe = sanitizeBrandColor(hex);
  const r = parseInt(safe.slice(1, 3), 16);
  const g = parseInt(safe.slice(3, 5), 16);
  const b = parseInt(safe.slice(5, 7), 16);

  const darken = (c: number) => Math.max(0, Math.round(c * 0.82));
  const lighten = (c: number) => Math.min(255, Math.round(c + (255 - c) * 0.92));

  const toHex = (c: number) => c.toString(16).padStart(2, "0");

  return {
    accent: safe,
    accentHover: `#${toHex(darken(r))}${toHex(darken(g))}${toHex(darken(b))}`,
    accentSoft: `#${toHex(lighten(r))}${toHex(lighten(g))}${toHex(lighten(b))}`,
  };
}

/**
 * Allowed external hosts for EMBED_LINK deliverables (prevents javascript: or phishing embeds).
 */
const ALLOWED_EMBED_HOSTS = [
  "figma.com",
  "www.figma.com",
  "loom.com",
  "www.loom.com",
  "drive.google.com",
  "docs.google.com",
  "framer.com",
  "www.framer.com",
  "framer.website",
  "vercel.app",
  "netlify.app",
  "miro.com",
  "notion.so",
  "youtube.com",
  "www.youtube.com",
  "youtu.be",
  "vimeo.com",
  "player.vimeo.com",
  "behance.net",
  "dribbble.com",
];

export function validateEmbedUrl(rawUrl: string): { valid: boolean; normalizedUrl?: string; error?: string } {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") {
      return { valid: false, error: "Embed links must use HTTPS." };
    }
    const host = parsed.hostname.toLowerCase();
    const allowed = ALLOWED_EMBED_HOSTS.some(
      (domain) => host === domain || host.endsWith(`.${domain}`)
    );
    if (!allowed) {
      return {
        valid: false,
        error: "Host is not in the approved embed allowlist (Figma, Loom, Google Drive, Vercel, Framer, Miro, Notion, YouTube, Vimeo).",
      };
    }
    return { valid: true, normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, error: "Please enter a valid HTTPS URL." };
  }
}

export function toEmbedIframeSrc(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes("figma.com") && !parsed.pathname.startsWith("/embed")) {
      return `https://www.figma.com/embed?embed_host=nodly&url=${encodeURIComponent(url)}`;
    }
    if (host.includes("loom.com") && parsed.pathname.includes("/share/")) {
      return url.replace("/share/", "/embed/");
    }
    if (host.includes("youtube.com") && parsed.searchParams.get("v")) {
      return `https://www.youtube.com/embed/${parsed.searchParams.get("v")}`;
    }
    if (host === "youtu.be") {
      return `https://www.youtube.com/embed${parsed.pathname}`;
    }
    return url;
  } catch {
    return url;
  }
}

export function sanitizeStorageKeySegment(input: string): string {
  return input
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}
