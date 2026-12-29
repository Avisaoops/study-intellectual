import { LanguageProvider } from "@/context/Language";
import "@fontsource-variable/vazirmatn";
import { FloatingFocusTimer } from "@/components/FloatingFocusTimer";

import type { Metadata } from "next";
import "./globals.css";

import { AccountProvider } from "@/context/Account";
import { Navbar } from "@/components/Navbar";
import { FocusTimerProvider } from "@/context/FocusTimerContext";
import { FocusSanctuaryProvider } from "@/context/FocusSanctuaryContext";

export const metadata: Metadata = {
  title: "Study Grove",
  description: "Personal learning paths, focus sessions and practice",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FAF7F2] text-stone-900 antialiased">
        <AccountProvider>
          <LanguageProvider>
            <FocusTimerProvider>
              <FocusSanctuaryProvider>
                <Navbar />
                {children}
                <FloatingFocusTimer />
              </FocusSanctuaryProvider>
            </FocusTimerProvider>
          </LanguageProvider>
        </AccountProvider>
      </body>
    </html>
  );
}
