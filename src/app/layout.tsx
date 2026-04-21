import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: {
    default: "FlashCard Engine — AI-Powered Spaced Repetition",
    template: "%s | FlashCard Engine",
  },
  description:
    "Turn any PDF into a smart study deck. AI-generated flashcards with spaced repetition scheduling — study smarter, not harder.",
  keywords: ["flashcards", "spaced repetition", "AI study", "PDF to flashcards", "sm2"],
  openGraph: {
    title: "FlashCard Engine",
    description: "AI-Powered Spaced Repetition Flashcards",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground min-h-screen`}
      >
        {children}
      </body>
    </html>
  );
}
