"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AIConversationDTO,
  aiTutorApi,
  CourseDTO,
  coursesApi,
  FlashcardDTO,
  flashcardsApi,
  getAuthToken,
  QuizAttemptDTO,
  quizzesApi,
} from "@/lib/api";

export default function DashboardPage() {
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [dueCards, setDueCards] = useState<FlashcardDTO[]>([]);
  const [attempts, setAttempts] = useState<QuizAttemptDTO[]>([]);
  const [sessions, setSessions] = useState<AIConversationDTO[]>([]);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [courseList, dueList, attemptList, sessionList] =
              await Promise.all([
                coursesApi.list(),
                flashcardsApi.list(true),
                quizzesApi.listAttempts(),
                aiTutorApi.listConversations(),
              ]);
      setCourses(courseList);
      setDueCards(dueList);
      setAttempts(attemptList);
      setSessions(sessionList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard data"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (getAuthToken()) {
      setHasToken(true);
      void loadDashboard();
    }
  }, [loadDashboard]);

  const averageQuizScore =
    attempts.length > 0
      ? Math.round(
          (attempts.reduce((sum, a) => sum + Number(a.score || 0), 0) /
            attempts.length) *
            10
        ) / 10
      : null;

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Study Intellectual — Overview
          </h1>
          <p className="text-sm text-stone-600">
            Track courses, due SM-2 flashcards, quiz retention, and study
            sessions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/flashcards"
            className="rounded-lg bg-[#2F4F3E] px-3.5 py-2 text-xs font-medium text-white hover:opacity-90"
          >
            Review Due Cards ({dueCards.length})
          </Link>
          <Link
            href="/ai-tutor"
            className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
          >
            Open Study Tutor
          </Link>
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
            Sign in on the Courses page to load your study workspace.
          </p>
          <Link
            href="/courses"
            className="inline-block rounded-lg bg-[#2F4F3E] px-4 py-2 text-white"
          >
            Go to Sign In
          </Link>
        </div>
      ) : loading ? (
        <p className="text-sm text-stone-600">Loading study overview...</p>
      ) : (
        <>
          {/* KPI Summary Strip */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/courses"
              className="rounded-xl border border-stone-200 bg-white p-4 transition hover:border-[#2F4F3E]"
            >
              <div className="text-xs font-medium uppercase tracking-wide text-stone-500">
                Active Courses
              </div>
              <div className="mt-1 text-2xl font-bold text-stone-900">
                {courses.length}
              </div>
            </Link>

            <Link
              href="/flashcards"
              className="rounded-xl border border-stone-200 bg-white p-4 transition hover:border-[#2F4F3E]"
            >
              <div className="text-xs font-medium uppercase tracking-wide text-stone-500">
                Due Flashcards
              </div>
              <div className="mt-1 text-2xl font-bold text-[#2F4F3E]">
                {dueCards.length}
              </div>
            </Link>

            <Link
              href="/quizzes"
              className="rounded-xl border border-stone-200 bg-white p-4 transition hover:border-[#2F4F3E]"
            >
              <div className="text-xs font-medium uppercase tracking-wide text-stone-500">
                Avg Quiz Score
              </div>
              <div className="mt-1 text-2xl font-bold text-stone-900">
                {averageQuizScore !== null ? `${averageQuizScore}%` : "—"}
              </div>
            </Link>

            <Link
              href="/ai-tutor"
              className="rounded-xl border border-stone-200 bg-white p-4 transition hover:border-[#2F4F3E]"
            >
              <div className="text-xs font-medium uppercase tracking-wide text-stone-500">
                Tutor Sessions
              </div>
              <div className="mt-1 text-2xl font-bold text-stone-900">
                {sessions.length}
              </div>
            </Link>
          </section>

          {/* Activity Panels */}
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-stone-900">
                  Recent Quiz Attempts
                </h2>
                <Link
                  href="/quizzes"
                  className="text-xs font-medium text-[#2F4F3E] hover:underline"
                >
                  Practice Quizzes
                </Link>
              </div>
              {attempts.length === 0 ? (
                <p className="text-xs text-stone-500">
                  No quiz attempts recorded yet.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {attempts.slice(0, 5).map((attempt) => (
                    <li
                      key={attempt.id}
                      className="flex items-center justify-between rounded-lg border border-stone-200 bg-[#FAF7F2] px-3 py-2"
                    >
                      <span className="font-medium text-stone-800">
                        {attempt.quiz_title || `Quiz #${attempt.quiz}`}
                      </span>
                      <span className="rounded-full bg-[#2F4F3E]/10 px-2.5 py-0.5 font-semibold text-[#2F4F3E]">
                        {attempt.score}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-stone-900">
                  Recent Study Tutor Sessions
                </h2>
                <Link
                  href="/ai-tutor"
                  className="text-xs font-medium text-[#2F4F3E] hover:underline"
                >
                  Open Tutor
                </Link>
              </div>
              {sessions.length === 0 ? (
                <p className="text-xs text-stone-500">
                  No tutoring sessions started yet.
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {sessions.slice(0, 5).map((session) => (
                    <li
                      key={session.id}
                      className="flex items-center justify-between rounded-lg border border-stone-200 bg-[#FAF7F2] px-3 py-2"
                    >
                      <div>
                        <div className="font-medium text-stone-800">
                          {session.title}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          Mode: {session.mode}
                        </div>
                      </div>
                      <span className="text-[11px] text-stone-500">
                        {session.messages.length} msgs
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}