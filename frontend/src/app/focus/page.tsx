"use client";

import React from "react";
import { useFocusSanctuary } from "@/context/FocusSanctuaryContext";
import { SanctuaryHeader } from "@/components/SanctuaryHeader";
import { PomodoroStage } from "@/components/PomodoroStage";
import { FocusSidebar } from "@/components/FocusSidebar";
import { MotivationGallery } from "@/components/MotivationGallery";

export default function FocusSpacePage() {
  const { selectedImage, imageDisplayMode, sanctuaryTheme } =
    useFocusSanctuary();

  const isDark = sanctuaryTheme === "dark";

  return (
    <main
      className={`relative min-h-screen transition-colors ${
        isDark
          ? "bg-[#12110f] text-stone-100"
          : "bg-[#f6f1e7] text-stone-900"
      }`}
    >
      {/* Optional Soft Backdrop Display Mode */}
      {imageDisplayMode === "backdrop" && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center opacity-15 blur-sm transition-opacity"
          style={{ backgroundImage: `url("${selectedImage.imageUrl}")` }}
        />
      )}

      <div className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-10">
        <SanctuaryHeader />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <PomodoroStage />
          </div>
          <div className="lg:col-span-4">
            <FocusSidebar />
          </div>
        </div>

        <MotivationGallery />
      </div>
    </main>
  );
}