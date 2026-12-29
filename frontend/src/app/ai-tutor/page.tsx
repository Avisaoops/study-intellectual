"use client";
import { useLanguage } from "@/context/Language";

import { useStudyData } from "@/lib/useStudyData";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AIConversationDTO,
  AITutorMode,
  aiTutorApi,
  conceptsApi,
  ConceptDTO,
  QuizDTO,
  quizzesApi,
} from "@/lib/api";

const MODE_LABELS: Record<AITutorMode, string> = {
  socratic: "Socratic (Guiding Questions)",
  direct: "Direct Breakdown",
  practice: "Practice Challenge",
};

export default function AITutorPage() {
  const ui = useLanguage();
  const [conversations, setConversations] = useState<AIConversationDTO[]>([]);
  const [concepts, setConcepts] = useState<ConceptDTO[]>([]);
  const [quizzes, setQuizzes] = useState<QuizDTO[]>([]);
  const [selectedConvId, setSelectedConvId] = useState<number | null>(null);

  const [mode, setMode] = useState<AITutorMode>("socratic");
  const [conceptId, setConceptId] = useState<string>("");
  const [targetQuizId, setTargetQuizId] = useState<string>("");
  const [creatingConv, setCreatingConv] = useState<boolean>(false);

  const [prompt, setPrompt] = useState<string>("");
  const [sending, setSending] = useState<boolean>(false);
  const [generatingCard, setGeneratingCard] = useState<boolean>(false);
  const [generatingQuestion, setGeneratingQuestion] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadTutorData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [convList, conceptList, quizList] = await Promise.all([
        aiTutorApi.listConversations(),
        conceptsApi.list(),
        quizzesApi.list(),
      ]);
      setConversations(convList);
      setConcepts(conceptList);
      setQuizzes(quizList);
      setConceptId(
        (prev) => prev || (conceptList[0] ? String(conceptList[0].id) : ""),
      );
      setTargetQuizId(
        (prev) => prev || (quizList[0] ? String(quizList[0].id) : ""),
      );
      if (convList.length > 0) {
        setSelectedConvId((prev) => prev ?? convList[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load Study Tutor data",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const hasToken = useStudyData(loadTutorData);

  const activeConv = conversations.find((c) => c.id === selectedConvId) ?? null;

  const thread = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = thread.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [activeConv?.id, activeConv?.messages.length]);

  async function handleStartConversation(e: React.FormEvent) {
    e.preventDefault();
    setCreatingConv(true);
    setError(null);
    setStatusNotice(null);
    try {
      const created = await aiTutorApi.createConversation({
        mode,
        concept: conceptId ? Number(conceptId) : null,
      });
      setConversations((prev) => [created, ...prev]);
      setSelectedConvId(created.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to start tutoring session",
      );
    } finally {
      setCreatingConv(false);
    }
  }

  async function handleSendPrompt(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConv || !prompt.trim()) return;

    setSending(true);
    setError(null);
    setStatusNotice(null);
    try {
      const { user_message, ai_message } = await aiTutorApi.sendMessage(
        activeConv.id,
        prompt.trim(),
      );
      setPrompt("");
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConv.id
            ? {
                ...c,
                messages: [...c.messages, user_message, ai_message],
                updated_at: ai_message.created_at,
              }
            : c,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSending(false);
    }
  }

  async function handleGenerateFlashcard() {
    if (!activeConv) return;
    setGeneratingCard(true);
    setError(null);
    setStatusNotice(null);
    try {
      const card = await aiTutorApi.generateFlashcard(activeConv.id, {
        concept_id:
          activeConv.concept ?? (conceptId ? Number(conceptId) : undefined),
        prompt: prompt.trim() || undefined,
      });
      setStatusNotice(
        `Created flashcard #${card.id} ("${card.front}") in your SM-2 queue.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate flashcard",
      );
    } finally {
      setGeneratingCard(false);
    }
  }

  async function handleGenerateQuestion() {
    if (!activeConv || !targetQuizId) return;
    setGeneratingQuestion(true);
    setError(null);
    setStatusNotice(null);
    try {
      const created = await aiTutorApi.generateQuestion(activeConv.id, {
        quiz_id: Number(targetQuizId),
        concept_id:
          activeConv.concept ?? (conceptId ? Number(conceptId) : undefined),
        prompt: prompt.trim() || undefined,
      });
      setStatusNotice(
        `Added question #${created.id} ("${created.text}") to quiz #${created.quiz}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate quiz question",
      );
    } finally {
      setGeneratingQuestion(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-stone-900">
              {ui.tr("Study Tutor")}
            </h1>
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
              {ui.tr("Local Tutor Mode (Rule-Based)")}{" "}
            </span>
          </div>
          <p className="mt-1 text-sm text-stone-600">
            {ui.tr(
              "Structure study prompts in Socratic, Direct, or Practice mode and convert concepts into flashcards or quiz questions.",
            )}{" "}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/quizzes"
            className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
          >
            {ui.tr("Open Quizzes")}{" "}
          </Link>
          <Link
            href="/flashcards"
            className="rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
          >
            {ui.tr("Open Flashcards")}{" "}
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

      {statusNotice && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
          {statusNotice}
        </div>
      )}

      {!hasToken ? (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-sm">
          <p className="mb-3 text-stone-700">
            {ui.tr("Sign in to use the Study Tutor.")}{" "}
          </p>
          <Link
            href="/login"
            className="inline-block rounded-lg bg-[#2F4F3E] px-4 py-2 text-white"
          >
            {ui.tr("Go to Sign In")}{" "}
          </Link>
        </div>
      ) : loading ? (
        <p className="text-sm text-stone-600">
          {ui.tr("Loading tutoring sessions...")}
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <aside className="space-y-6">
            <form
              onSubmit={handleStartConversation}
              className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 text-xs"
            >
              <h2 className="text-sm font-semibold text-stone-900">
                {ui.tr("New Tutoring Session")}{" "}
              </h2>

              <div>
                <label className="mb-1 block font-medium text-stone-700">
                  {ui.tr("Mode")}{" "}
                </label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as AITutorMode)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2"
                >
                  <option value="socratic">
                    {ui.tr(MODE_LABELS.socratic)}
                  </option>
                  <option value="direct">{ui.tr(MODE_LABELS.direct)}</option>
                  <option value="practice">
                    {ui.tr(MODE_LABELS.practice)}
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-medium text-stone-700">
                  {ui.tr("Concept (Optional)")}{" "}
                </label>
                <select
                  value={conceptId}
                  onChange={(e) => setConceptId(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2"
                >
                  <option value="">{ui.tr("General Study Topic")}</option>
                  {concepts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={creatingConv}
                className="w-full rounded-lg bg-[#2F4F3E] px-3 py-2 font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                {creatingConv ? ui.tr("Starting...") : ui.tr("Start Session")}
              </button>
            </form>

            <section className="space-y-2.5 rounded-xl border border-stone-200 bg-white p-4">
              <h2 className="font-semibold text-stone-900">
                {ui.tr("Sessions (")}
                {ui.num(conversations.length)})
              </h2>
              {conversations.length === 0 ? (
                <p className="text-xs text-stone-500">
                  {ui.tr("No tutoring sessions yet.")}{" "}
                </p>
              ) : (
                <ul className="space-y-2">
                  {conversations.map((conv) => {
                    const isSelected = conv.id === selectedConvId;
                    return (
                      <li key={conv.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedConvId(conv.id);
                            setStatusNotice(null);
                          }}
                          className={`w-full rounded-lg border p-3 text-left text-xs transition ${
                            isSelected
                              ? "border-[#2F4F3E] bg-[#2F4F3E]/10 font-medium"
                              : "border-stone-200 hover:bg-stone-50"
                          }`}
                        >
                          <div className="text-sm">{conv.title}</div>
                          <div className="mt-0.5 text-stone-500">
                            {ui.tr(MODE_LABELS[conv.mode])} ·{" "}
                            {ui.num(conv.messages.length)} msgs
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </aside>

          <section className="chat-panel flex flex-col rounded-xl border border-stone-200 bg-white p-6 lg:col-span-2">
            {!activeConv ? (
              <p className="text-sm text-stone-500">
                {ui.tr(
                  "Choose a study mode and start a conversation, or reopen a previous session.",
                )}{" "}
              </p>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
                  <div>
                    <h2 className="text-xl font-semibold text-stone-900">
                      {activeConv.title}
                    </h2>
                    <p className="text-xs text-stone-500">
                      {ui.tr(MODE_LABELS[activeConv.mode])}
                      {activeConv.concept_title
                        ? ` · Concept: ${activeConv.concept_title}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={generatingCard}
                      onClick={() => void handleGenerateFlashcard()}
                      className="rounded-lg border border-[#2F4F3E] bg-[#2F4F3E]/10 px-3 py-1.5 text-xs font-medium text-[#2F4F3E] hover:bg-[#2F4F3E]/20 disabled:opacity-50"
                    >
                      {generatingCard
                        ? ui.tr("Creating Card...")
                        : ui.tr("Generate Flashcard")}
                    </button>

                    {quizzes.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={ui.tr("Target Quiz")}
                          value={targetQuizId}
                          onChange={(e) => setTargetQuizId(e.target.value)}
                          className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs"
                        >
                          {quizzes.map((q) => (
                            <option key={q.id} value={q.id}>
                              {q.title}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={generatingQuestion || !targetQuizId}
                          onClick={() => void handleGenerateQuestion()}
                          className="rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-100 disabled:opacity-50"
                        >
                          {generatingQuestion
                            ? ui.tr("Adding...")
                            : ui.tr("Generate Quiz Question")}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  ref={thread}
                  role="log"
                  aria-label={ui.tr("Conversation")}
                  className="thread"
                >
                  {activeConv.messages.map((msg) => {
                    const isTutor = msg.sender === "ai";
                    return (
                      <div
                        key={msg.id}
                        className={isTutor ? "bubble" : "bubble mine"}
                      >
                        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                          {isTutor ? ui.tr("Study tutor") : ui.tr("You")}
                        </div>
                        <p className="whitespace-pre-line">
                          {msg.content
                            .split(/(\*\*.+?\*\*)/g)
                            .map((part, i) =>
                              i % 2 ? (
                                <strong key={i}>{part.slice(2, -2)}</strong>
                              ) : (
                                part
                              ),
                            )}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="starters">
                  {["Explain this simply", "Give me an example", "Quiz me"].map(
                    (text) => (
                      <button key={text} onClick={() => setPrompt(ui.tr(text))}>
                        {ui.tr(text)}
                      </button>
                    ),
                  )}
                </div>
                <form
                  onSubmit={handleSendPrompt}
                  className="composer flex gap-2"
                >
                  <input
                    type="text"
                    required
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    aria-label={ui.tr("Message tutor")}
                    placeholder={ui.tr("Ask a question…")}
                    className="flex-1 rounded-lg border border-stone-300 px-3.5 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="rounded-lg bg-[#2F4F3E] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {sending ? ui.tr("Sending...") : ui.tr("Send")}
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
