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
  QuizAttemptDTO,
  quizzesApi,
} from "@/lib/api";

export default function DashboardPage() {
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

  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (token) {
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

  const tools = [
    ["/courses", "Courses", "Organize topics and concepts", courses.length + (courses.length === 1 ? " course" : " courses"), "M3 4q5-1 9 2 4-3 9-2v15q-5-1-9 2-4-3-9-2ZM12 6v15"],
    ["/flashcards", "Flashcards", "Review what you’ve learned", dueCards.length + " due now", "M3 8h16v13H3zM6 4h16v13M7 13h8M7 16h5"],
    ["/quizzes", "Quizzes", "Test your understanding", averageQuizScore === null ? "No attempts yet" : averageQuizScore + "% average", "M5 3h14v18H5zM8 11l3 3 5-6M9 17h6"],
    ["/ai-tutor", "Study tutor", "Talk through a concept", sessions.length + (sessions.length === 1 ? " session" : " sessions"), "M3 4h18v13H9l-6 4ZM7 9h10M7 12h6"],
  ];

  return (
    <main className="mx-auto max-w-6xl space-y-7 p-6">
      <section className="study-hero">
        <p>Study Intellectual</p>
        <h1>{hasToken ? "Welcome back" : "Your study space"}</h1>
        <div>{hasToken && dueCards.length > 0
          ? `You have ${dueCards.length} ${dueCards.length === 1 ? "card" : "cards"} ready for review.`
          : "Pick a topic, set a timer, and settle in."}</div>
        <div className="hero-links">
          <Link href="/focus">Open Focus <span aria-hidden="true">→</span></Link>
          <Link href={!hasToken ? "/courses" : dueCards.length ? "/flashcards" : "/courses"}>
            {!hasToken ? "Sign in" : dueCards.length ? "Review cards" : "My courses"}
          </Link>
        </div>
      </section>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="study-title">Study tools</h2>
          <Link href="/knowledge-graph" className="text-sm font-medium text-[#285643] hover:underline">Knowledge graph →</Link>
        </div>
        <div className="study-tools">
          {tools.map(([href, name, description, stat, icon]) => (
            <Link key={href} href={href}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d={icon}/></svg>
              <h3>{name}</h3>
              <p>{hasToken && !error && !loading ? stat : description}</p>
            </Link>
          ))}
        </div>
      </section>
      {hasToken && !error && (loading ? <p role="status">Loading your workspace…</p> : (
        <>
          {/* Activity Panels */}
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-stone-900">
                  Recent quiz attempts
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
                  Recent tutor sessions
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
      ))}
    </main>
  );
}