import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { Suspense, type CSSProperties } from "react";
import { TopProgressBar } from "@/components/layout/top-progress-bar";
import { getAuthContext } from "@/lib/rbac";
import { DEFAULT_BRAND_COLOR, deriveBrandPalette } from "@/lib/security";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Nodly — Agency & Client Workspace",
    template: "%s · Nodly",
  },
  description:
    "Calm, white-labeled client portal for freelancers and digital agencies — visual annotations, deliverable versioning, approvals, and hybrid global + Bangladesh billing.",
  icons: {
    icon: "/assets/favicon-web.png",
    apple: "/assets/favicon-web.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let brandColor = DEFAULT_BRAND_COLOR;
  try {
    const ctx = await getAuthContext();
    if (ctx?.workspace.brandColor) {
      brandColor = ctx.workspace.brandColor;
    }
  } catch {
    // Public or unauthenticated render — fallback to Calm Ink & Deep Emerald default
  }

  const palette = deriveBrandPalette(brandColor);
  const themeStyle = {
    "--brand-accent": palette.accent,
    "--brand-accent-hover": palette.accentHover,
    "--brand-accent-soft": palette.accentSoft,
  } as CSSProperties;

  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable}`}
      style={themeStyle}
    >
      <body className="min-h-screen bg-[var(--bg-canvas)] font-sans text-[var(--text-primary)] antialiased">
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
