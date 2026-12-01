import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// Main font configuration: update the font family or subsets here to change the site's typography.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Monospace font configuration: used by code-like text and technical details when needed.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Browser metadata: edit the page title and description shown by browsers and search engines.
export const metadata: Metadata = {
  title: "FactRoot",
  description: "منصة للتحقق من الأخبار باستخدام الذكاء الاصطناعي والمصادر الرسمية",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Root layout: wraps every page and provides the shared document direction and font classes.
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* Global document element: the language and direction are updated by the page language controls. */}
      {/* Shared body container: flex layout keeps page content inside the full-height document. */}
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
