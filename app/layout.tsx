import type { Metadata } from "next";
import localFont from "next/font/local";
import { AssistantPanel } from "@/components/intelligence/assistant-panel";
import "./globals.css";
import "@/components/command/operations.css";
import "./coastal.css";

const inter = localFont({
  src: "./fonts/Inter.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "PlacePulse — Destination Intelligence & Management",
    template: "%s | PlacePulse",
  },
  description:
    "Experience the place. Understand the place. Improve the place. A shared platform connecting tourists, authorities, and field teams.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen font-sans antialiased">
        {children}
        <AssistantPanel
          usesAi={Boolean(
            process.env.GEMINI_API_KEY?.trim() ||
              process.env.AI_PROVIDER_API_KEY?.trim() ||
              process.env.GROQ_API_KEY?.trim()
          )}
        />
      </body>
    </html>
  );
}
