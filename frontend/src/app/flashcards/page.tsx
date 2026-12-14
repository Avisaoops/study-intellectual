"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  conceptsApi,
  ConceptDTO,
  FlashcardDTO,
  flashcardsApi,
  getAuthToken,
} from "@/lib/api";

export default function FlashcardsPage() {
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [dueCards, setDueCards] = useState<FlashcardDTO[]>([]);
  const [allCards, setAllCards] = useState<FlashcardDTO[]>([]);
  const [concepts, setConcepts] = useState<ConceptDTO[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [revealed, setRevealed] = useState<boolean>(false);

  const [front, setFront] = useState<string>("");
  const [back, setBack] = useState<string>("");
  const [conceptId, setConceptId] = useState<string>("");
  const [creating, setCreating] = useState<boolean>(false);

  const [reviewing, setReviewing] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadCards = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [due, all, conceptList] = await Promise.all([
        flashcardsApi.list(true),
        flashcardsApi.list(false),
        conceptsApi.list(),
      ]);
      setDueCards(due);
      setAllCards(all);
      setConcepts(conceptList);
      setConceptId((prev) =>
        prev || (conceptList[0] ? String(conceptList[0].id) : "")
      );
      setCurrentIndex(0);
      setRevealed(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load flashcards"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (getAuthToken()) {
      setHasToken(true);
      void loadCards();
    }
  }, [loadCards]);

  const activeCard: FlashcardDTO | undefined = dueCards[currentIndex];

  async function handleCreateCard(e: React.FormEvent) {
    e.preventDefault();
    const targetConceptId = Number(conceptId) || concepts[0]?.id;
    if (!targetConceptId || !front.trim() || !back.trim()) return;

    setCreating(true);
    setError(null);
    try {
      await flashcardsApi.create({
        concept: targetConceptId,
        front: front.trim(),
        back: back.trim(),
      });
      setFront("");
      setBack("");
      await loadCards();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create flashcard"
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleRate(quality: 1 | 3 | 4 | 5) {
    if (!activeCard) return;

    setReviewing(true);
    setError(null);
    try {
      await flashcardsApi.review(activeCard.id, quality);
      const remaining = dueCards.filter((c) => c.id !== activeCard.id);
      setDueCards(remaining);
      setCurrentIndex(0);
      setRevealed(false);
      const refreshedAll = await flashcardsApi.list(false);
      setAllCards(refreshedAll);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit review rating"
      );
    } finally {
      setReviewing(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            SM-2 Spaced Repetition Flashcards
          </h1>
          <p className="text-sm text-stone-600">
            {dueCards.length} due now · {allCards.length} total cards
          </p>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {!hasToken ? (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm">
          <p className="mb-3 text-stone-700">
            Sign in on the Courses page first to review and create flashcards.
          </p>
          <Link
            href="/courses"
            className="inline-block rounded-lg bg-[#2F4F3E] px-4 py-2 text-white"
          >
            Go to Sign In
          </Link>
        </div>
      ) : loading ? (
        <p className="text-sm text-stone-600">Loading flashcards...</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-6 lg:col-span-2">
            <h2 className="text-lg font-semibold text-stone-900">
              Due for Review ({dueCards.length})
            </h2>

            {!activeCard ? (
              <div className="rounded-xl border border-stone-200 bg-[#FAF7F2] p-8 text-center">
                <p className="font-medium text-stone-800">
                  All caught up for now.
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Create a new flashcard on the right or return when cards are
                  due.
                </p>
              </div>
            ) : (
              <div className="space-y-5 rounded-xl border border-stone-200 bg-[#FAF7F2] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                  <span>
                    {activeCard.concept_title
                      ? `Concept: ${activeCard.concept_title}`
                      : `Concept #${activeCard.concept}`}
                  </span>
                  <span>
                    Reviews: {activeCard.review_count} · Interval:{" "}
                    {activeCard.interval_days}d · EF:{" "}
                    {activeCard.ease_factor.toFixed(2)}
                  </span>
                </div>

                <div>
                  <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                    Prompt
                  </div>
                  <p className="mt-1.5 text-lg font-medium text-stone-900">
                    {activeCard.front}
                  </p>
                </div>

                {revealed ? (
                  <div className="border-t border-stone-200 pt-4">
                    <div className="text-xs font-semibold uppercase tracking-wide text-[#2F4F3E]">
                      Answer
                    </div>
                    <p className="mt-1.5 whitespace-pre-line text-sm text-stone-800">
                      {activeCard.back}
                    </p>

                    <div className="mt-5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={reviewing}
                        onClick={() => void handleRate(1)}
                        className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800 hover:bg-red-100 disabled:opacity-50"
                      >
                        Again (1d)
                      </button>
                      <button
                        type="button"
                        disabled={reviewing}
                        onClick={() => void handleRate(3)}
                        className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                      >
                        Hard
                      </button>
                      <button
                        type="button"
                        disabled={reviewing}
                        onClick={() => void handleRate(4)}
                        className="rounded-lg bg-[#2F4F3E] px-3.5 py-2 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                      >
                        Good
                      </button>
                      <button
                        type="button"
                        disabled={reviewing}
                        onClick={() => void handleRate(5)}
                        className="rounded-lg border border-emerald-600 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
                      >
                        Easy
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="rounded-lg bg-[#2F4F3E] px-4 py-2 text-sm font-medium text-white hover:opacity-90"
                  >
                    Show Answer
                  </button>
                )}
              </div>
            )}
          </section>

          <aside className="space-y-4 rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="text-base font-semibold text-stone-900">
              New Flashcard
            </h2>
            <form onSubmit={handleCreateCard} className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Concept
                </label>
                <select
                  required
                  value={conceptId}
                  onChange={(e) => setConceptId(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  {concepts.length === 0 ? (
                    <option value="">Create a concept first</option>
                  ) : (
                    concepts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Front (Question / Cue)
                </label>
                <textarea
                  required
                  rows={2}
                  value={front}
                  onChange={(e) => setFront(e.target.value)}
                  placeholder="e.g., What are the 4 Coffman deadlock conditions?"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Back (Answer / Definition)
                </label>
                <textarea
                  required
                  rows={3}
                  value={back}
                  onChange={(e) => setBack(e.target.value)}
                  placeholder="Mutual exclusion, hold and wait, no preemption, circular wait."
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={creating || concepts.length === 0}
                className="w-full rounded-lg bg-[#2F4F3E] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                {creating ? "Saving..." : "Add Flashcard"}
              </button>
            </form>
          </aside>
        </div>
      )}
    </main>
  );
}