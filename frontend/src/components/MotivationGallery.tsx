"use client";
import { useLanguage } from "@/context/Language";

import Image from "next/image";

import React, { useRef, useState } from "react";
import {
  MOTIVATION_CATEGORIES,
  MotivationCategory,
} from "@/data/motivationGallery";
import { useFocusSanctuary } from "@/context/FocusSanctuaryContext";

export function MotivationGallery() {
  const ui = useLanguage();
  const {
    allItems,
    selectedImage,
    imageDisplayMode,
    sanctuaryTheme,
    uploadError,
    selectImage,
    setImageDisplayMode,
    addCustomImage,
    replaceCustomImage,
    removeCustomImage,
    clearUploadError,
  } = useFocusSanctuary();

  const [activeCategory, setActiveCategory] = useState<
    "All" | MotivationCategory
  >("All");
  const [uploadCategory, setUploadCategory] =
    useState<MotivationCategory>("Study Motivation");
  const [customTitle, setCustomTitle] = useState("");
  const [replacingId, setReplacingId] = useState<string | null>(null);

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const isDark = sanctuaryTheme === "dark";

  const visibleItems =
    activeCategory === "All"
      ? allItems
      : allItems.filter((item) => item.category === activeCategory);

  const handleUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      addCustomImage(file, uploadCategory, customTitle);
      setCustomTitle("");
    }
    e.target.value = "";
  };

  const handleReplaceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && replacingId) {
      replaceCustomImage(replacingId, file);
    }
    setReplacingId(null);
    e.target.value = "";
  };

  return (
    <section
      className={`rounded-3xl border p-6 sm:p-8 shadow-sm transition-colors ${
        isDark
          ? "border-stone-800 bg-stone-900/90 text-stone-100"
          : "border-[#e3dccb] bg-[#fffdf8] text-stone-900"
      }`}
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-serif text-2xl font-semibold">
            {ui.tr("Motivation Gallery")}{" "}
          </h2>
          <p className="mt-1 text-xs sm:text-sm opacity-75">
            {ui.tr(
              "Personalize your study mood—pick a built-in visual or upload your own inspiration.",
            )}{" "}
          </p>
        </div>

        {/* Card vs Backdrop Display Mode */}
        <div
          className={`inline-flex self-start rounded-xl p-1 ${
            isDark ? "bg-stone-950" : "bg-[#f3ede0]"
          }`}
        >
          <button
            type="button"
            onClick={() => setImageDisplayMode("card")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              imageDisplayMode === "card"
                ? "bg-emerald-700 text-white"
                : "opacity-75 hover:opacity-100"
            }`}
          >
            {ui.tr("Card Frame")}{" "}
          </button>
          <button
            type="button"
            onClick={() => setImageDisplayMode("backdrop")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              imageDisplayMode === "backdrop"
                ? "bg-emerald-700 text-white"
                : "opacity-75 hover:opacity-100"
            }`}
          >
            {ui.tr("Soft Backdrop")}{" "}
          </button>
        </div>
      </div>

      {/* Upload Custom Image Box */}
      <div
        className={`mt-6 flex flex-col gap-3 rounded-2xl border p-4 md:flex-row md:items-center ${
          isDark
            ? "border-stone-800 bg-stone-950/60"
            : "border-[#e6decb] bg-[#f8f4ea]"
        }`}
      >
        <input
          type="text"
          value={customTitle}
          onChange={(e) => setCustomTitle(e.target.value)}
          placeholder={ui.tr("Optional title for your image...")}
          className={`rounded-xl border px-3 py-2 text-xs outline-none md:w-56 ${
            isDark
              ? "border-stone-700 bg-stone-900 text-stone-100"
              : "border-[#d8ceba] bg-white text-stone-900"
          }`}
        />

        <select
          value={uploadCategory}
          onChange={(e) =>
            setUploadCategory(e.target.value as MotivationCategory)
          }
          className={`rounded-xl border px-3 py-2 text-xs outline-none ${
            isDark
              ? "border-stone-700 bg-stone-900 text-stone-100"
              : "border-[#d8ceba] bg-white text-stone-900"
          }`}
        >
          {MOTIVATION_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {ui.tr(cat)}
            </option>
          ))}
        </select>

        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadChange}
          className="hidden"
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/*"
          onChange={handleReplaceChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => uploadInputRef.current?.click()}
          className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-800 md:ml-auto"
        >
          {ui.tr("+ Upload From Device")}{" "}
        </button>
      </div>

      {uploadError && (
        <div className="mt-3 flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={clearUploadError}
            className="font-semibold underline"
          >
            {ui.tr("Dismiss")}{" "}
          </button>
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        {(["All", ...MOTIVATION_CATEGORIES] as const).map((cat) => {
          const isActive = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                isActive
                  ? "border-emerald-700 bg-emerald-700 text-white"
                  : isDark
                    ? "border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-500"
                    : "border-[#dfd6c3] bg-[#faf6ed] text-stone-700 hover:border-[#c8b99d]"
              }`}
            >
              {ui.tr(cat)}
            </button>
          );
        })}
      </div>

      {/* Gallery Grid */}
      <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visibleItems.map((item) => {
          const isSelected = selectedImage.id === item.id;
          return (
            <article
              key={item.id}
              className={`group overflow-hidden rounded-2xl border transition ${
                isSelected
                  ? "border-amber-600 ring-2 ring-amber-500/40"
                  : isDark
                    ? "border-stone-800 bg-stone-950/60 hover:border-stone-700"
                    : "border-[#e6decb] bg-[#faf6ed] hover:border-[#d2c5ab]"
              }`}
            >
              <div
                onClick={() => selectImage(item.id)}
                className="relative cursor-pointer overflow-hidden"
              >
                <Image
                  unoptimized
                  width={800}
                  height={500}
                  src={item.imageUrl}
                  alt={item.isCustom ? item.title : ui.tr(item.title)}
                  className="aspect-[16/10] w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                />
                {isSelected && (
                  <span className="absolute top-2.5 right-2.5 rounded-full bg-amber-600 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow">
                    {ui.tr("Selected")}{" "}
                  </span>
                )}
              </div>

              <div className="p-4">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    {ui.tr(item.category)}
                  </span>
                  {item.isCustom && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                      {ui.tr("Custom")}{" "}
                    </span>
                  )}
                </div>

                <h3 className="mt-1 font-serif text-sm font-semibold">
                  {item.isCustom ? item.title : ui.tr(item.title)}
                </h3>
                <p className="mt-0.5 line-clamp-2 text-xs opacity-75">
                  {item.isCustom ? item.caption : ui.tr(item.caption)}
                </p>

                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => selectImage(item.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      isSelected
                        ? "bg-amber-600 text-white"
                        : isDark
                          ? "bg-stone-800 text-stone-200 hover:bg-stone-700"
                          : "bg-white text-stone-800 border border-[#dfd6c3] hover:bg-[#f2ece0]"
                    }`}
                  >
                    {isSelected ? ui.tr("Active") : ui.tr("Select")}
                  </button>

                  {item.isCustom && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setReplacingId(item.id);
                          replaceInputRef.current?.click();
                        }}
                        className="rounded-lg border border-stone-500/30 px-2.5 py-1.5 text-xs font-medium opacity-80 transition hover:opacity-100"
                      >
                        {ui.tr("Replace")}{" "}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCustomImage(item.id)}
                        className="rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                      >
                        {ui.tr("Remove")}{" "}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
