import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import BackgroundPattern from "@/components/layout/BackgroundPattern";
import { OfflineBanner } from "@/components/layout/OfflineBanner";
import Toast from "@/components/ui/Toast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Talking File",
  description: "Read documents aloud privately in your browser",
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased relative min-h-screen overflow-x-hidden`}
      >
        <div className="fixed inset-0 -z-10">
          <BackgroundPattern />
        </div>
        <div className="relative z-10 min-h-screen flex flex-col">
          <OfflineBanner />
          <Toast />
          <div className="flex-1">{children}</div>
          <footer className="py-4 px-4 text-center text-xs text-white/65 tracking-wide">
            © 2026 Saurabh Goyal. All rights reserved.
          </footer>
        </div>
      </body>
    </html>
  );
}
