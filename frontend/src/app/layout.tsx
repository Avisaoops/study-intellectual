import { FloatingFocusTimer } from "@/components/FloatingFocusTimer";

import type { Metadata } from "next";
import "./globals.css";

import { Navbar } from "@/components/Navbar";
import { FocusTimerProvider } from "@/context/FocusTimerContext";
import { FocusSanctuaryProvider } from "@/context/FocusSanctuaryContext";

export const metadata: Metadata = {
  title: "Study Intellectual",
  description: "Focused study workspace, courses, and knowledge graph",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAF7F2] text-stone-900 antialiased">
        <FocusTimerProvider>
          <FocusSanctuaryProvider>
            <Navbar />
            {children}
            <FloatingFocusTimer />
          </FocusSanctuaryProvider>
        </FocusTimerProvider>
      </body>
    </html>
  );
}
