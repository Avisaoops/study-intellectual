"use client";
import { useLanguage } from "@/context/Language";

import { useStudyData } from "@/lib/useStudyData";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import {
  QuestionDTO,
  QuestionOptionKey,
  QuizAttemptDTO,
  QuizDTO,
  quizzesApi,
  TopicDTO,
  topicsApi,
} from "@/lib/api";

function getQuestionOptions(
  question: QuestionDTO,
): { key: QuestionOptionKey; label: string }[] {
  const candidates: { key: QuestionOptionKey; label: string }[] = [
    { key: "A", label: question.option_a },
    { key: "B", label: question.option_b },
    { key: "C", label: question.option_c },
    { key: "D", label: question.option_d },
  ];
  return candidates.filter((opt) => opt.label && opt.label.trim().length > 0);
}

export default function QuizzesPage() {
  const ui = useLanguage();
  const [quizzes, setQuizzes] = useState<QuizDTO[]>([]);
  const [attempts, setAttempts] = useState<QuizAttemptDTO[]>([]);
  const [topics, setTopics] = useState<TopicDTO[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState<number | null>(null);

  // Quiz taking state
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<number, QuestionOptionKey>>({});
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [lastResult, setLastResult] = useState<{
    correctCount: number;
    total: number;
    percentage: number;
  } | null>(null);

  // Quiz creation state
  const [newQuizTitle, setNewQuizTitle] = useState<string>("");
  const [newQuizTopicId, setNewQuizTopicId] = useState<string>("");
  const [creatingQuiz, setCreatingQuiz] = useState<boolean>(false);

  // Question creation state
  const [qText, setQText] = useState<string>("");
  const [qType, setQType] = useState<"single" | "true_false">("single");
  const [optA, setOptA] = useState<string>("");
  const [optB, setOptB] = useState<string>("");
  const [optC, setOptC] = useState<string>("");
  const [optD, setOptD] = useState<string>("");
  const [correctOpt, setCorrectOpt] = useState<QuestionOptionKey>("A");
  const [qExplanation, setQExplanation] = useState<string>("");
  const [addingQuestion, setAddingQuestion] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadQuizData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [quizList, attemptList, topicList] = await Promise.all([
        quizzesApi.list(),
        quizzesApi.listAttempts(),
        topicsApi.list(),
      ]);
      setQuizzes(quizList);
      setAttempts(attemptList);
      setTopics(topicList);
      setNewQuizTopicId(
        (prev) => prev || (topicList[0] ? String(topicList[0].id) : ""),
      );

      if (quizList.length > 0) {
        setSelectedQuizId((prev) => prev ?? quizList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load quiz data");
    } finally {
      setLoading(false);
    }
  }, []);

  const hasToken = useStudyData(loadQuizData);

  const activeQuiz = quizzes.find((q) => q.id === selectedQuizId) ?? null;

  function handleSelectQuiz(quizId: number) {
    setSelectedQuizId(quizId);
    setStep(0);
    setAnswers({});
    setSubmitted(false);
    setLastResult(null);
    setError(null);
  }

  function handleChooseOption(
    questionId: number,
    optionKey: QuestionOptionKey,
  ) {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionKey }));
  }

  async function handleCreateQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!newQuizTitle.trim()) return;

    setCreatingQuiz(true);
    setError(null);
    try {
      const created = await quizzesApi.createQuiz({
        title: newQuizTitle.trim(),
        topic: newQuizTopicId ? Number(newQuizTopicId) : null,
      });
      setNewQuizTitle("");
      await loadQuizData();
      setSelectedQuizId(created.id);
      setStep(0);
      setAnswers({});
      setSubmitted(false);
      setLastResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create quiz");
    } finally {
      setCreatingQuiz(false);
    }
  }

  async function handleAddQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuiz || !qText.trim() || !optA.trim() || !optB.trim()) return;

    setAddingQuestion(true);
    setError(null);
    try {
      await quizzesApi.createQuestion({
        quiz: activeQuiz.id,
        text: qText.trim(),
        question_type: qType,
        option_a: optA.trim(),
        option_b: optB.trim(),
        option_c: qType === "single" ? optC.trim() : "",
        option_d: qType === "single" ? optD.trim() : "",
        correct_option:
          qType === "true_false" && !["A", "B"].includes(correctOpt)
            ? "A"
            : correctOpt,
        explanation: qExplanation.trim(),
      });
      setQText("");
      setOptA("");
      setOptB("");
      setOptC("");
      setOptD("");
      setCorrectOpt("A");
      setQExplanation("");
      await loadQuizData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add question");
    } finally {
      setAddingQuestion(false);
    }
  }

  async function handleSubmitQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuiz || activeQuiz.questions.length === 0) return;

    if (
      submitted ||
      submitting ||
      step !== activeQuiz.questions.length - 1 ||
      activeQuiz.questions.some((q) => !answers[q.id])
    )
      return;
    const total = activeQuiz.questions.length;
    let correctCount = 0;

    for (const question of activeQuiz.questions) {
      const chosen = answers[question.id];
      if (chosen && chosen === question.correct_option) {
        correctCount += 1;
      }
    }

    const percentage = Math.round((correctCount / total) * 1000) / 10;

    setSubmitting(true);
    setError(null);
    try {
      const savedAttempt = await quizzesApi.submitAttempt({
        quiz: activeQuiz.id,
        score: percentage,
        answers,
        completed: true,
      });
      setLastResult({ correctCount, total, percentage });
      setStep(0);
      setSubmitted(true);
      setAttempts((prev) => [savedAttempt, ...prev]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit quiz attempt",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleRetake() {
    setStep(0);
    setAnswers({});
    setSubmitted(false);
    setLastResult(null);
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            {ui.tr("Active Recall & Quizzes")}{" "}
          </h1>
          <p className="text-sm text-stone-600">
            {ui.tr(
              "Create quizzes, practice A/B/C/D or True/False questions, and track scores.",
            )}{" "}
          </p>
        </div>
        <Link className="account-action" href="/practice">
          {ui.tr("Open practice →")}
        </Link>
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
            {ui.tr("Sign in to access your study materials.")}{" "}
          </p>
          <Link
            href="/login"
            className="inline-block rounded-lg bg-[#2F4F3E] px-4 py-2 text-white"
          >
            {ui.tr("Go to Sign In")}{" "}
          </Link>
        </div>
      ) : loading ? (
        <p className="text-sm text-stone-600">{ui.tr("Loading quizzes...")}</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <aside className="space-y-6">
            {/* Create Quiz */}
            <form
              onSubmit={handleCreateQuiz}
              className="space-y-2.5 rounded-xl border border-stone-200 bg-white p-4 text-xs"
            >
              <h2 className="text-sm font-semibold text-stone-900">
                {ui.tr("New Quiz")}
              </h2>
              <select
                value={newQuizTopicId}
                onChange={(e) => setNewQuizTopicId(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-2"
              >
                <option value="">{ui.tr("No linked topic")}</option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder={ui.tr("Quiz title (e.g., Deadlocks Check)")}
                value={newQuizTitle}
                onChange={(e) => setNewQuizTitle(e.target.value)}
                className="w-full rounded-lg border border-stone-300 px-2.5 py-2"
              />
              <button
                type="submit"
                disabled={creatingQuiz}
                className="w-full rounded-lg bg-[#2F4F3E] px-3 py-2 font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                {creatingQuiz ? ui.tr("Creating...") : ui.tr("Create Quiz")}
              </button>
            </form>

            {/* Quiz Selector */}
            <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
              <h2 className="font-semibold text-stone-900">
                {ui.tr("Your Quizzes (")}
                {ui.num(quizzes.length)})
              </h2>

              {quizzes.length === 0 ? (
                <p className="text-xs text-stone-500">
                  {ui.tr("No quizzes yet. Create your first quiz above.")}{" "}
                </p>
              ) : (
                <ul className="space-y-2">
                  {quizzes.map((quiz) => {
                    const active = quiz.id === selectedQuizId;
                    return (
                      <li key={quiz.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectQuiz(quiz.id)}
                          className={`w-full rounded-lg border p-3 text-left text-sm transition ${
                            active
                              ? "border-[#2F4F3E] bg-[#2F4F3E]/10 font-medium"
                              : "border-stone-200 hover:bg-stone-50"
                          }`}
                        >
                          <div>{quiz.title}</div>
                          <div className="mt-0.5 text-xs text-stone-500">
                            {quiz.topic_title ? `${quiz.topic_title} · ` : ""}
                            {ui.num(quiz.questions.length)} {ui.tr("questions")}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Recent Attempts */}
            <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
              <h2 className="font-semibold text-stone-900">
                {ui.tr("Recent Attempts")}
              </h2>

              {attempts.length === 0 ? (
                <p className="text-xs text-stone-500">
                  {ui.tr("No quiz attempts recorded yet.")}{" "}
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {attempts.slice(0, 6).map((attempt) => (
                    <li
                      key={attempt.id}
                      className="flex items-center justify-between rounded-lg border border-stone-200 bg-[#FAF7F2] px-3 py-2"
                    >
                      <div>
                        <div className="font-medium text-stone-800">
                          {attempt.quiz_title || `Quiz #${attempt.quiz}`}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          {ui.stamp(new Date(attempt.started_at), false)}
                        </div>
                      </div>
                      <span className="rounded-full bg-[#2F4F3E]/10 px-2.5 py-0.5 font-semibold text-[#2F4F3E]">
                        {attempt.score}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>

          {/* Main Quiz Runner + Add Question */}
          <section className="space-y-6 rounded-xl border border-stone-200 bg-white p-6 lg:col-span-2">
            {!activeQuiz ? (
              <p className="text-sm text-stone-500">
                {ui.tr(
                  "Create or select a quiz from the left to begin practicing.",
                )}{" "}
              </p>
            ) : (
              <>
                <form onSubmit={handleSubmitQuiz} className="space-y-6">
                  <div className="border-b border-stone-200 pb-4">
                    <h2 className="text-xl font-semibold text-stone-900">
                      {activeQuiz.title}
                    </h2>
                    <p className="mt-1 text-xs text-stone-500">
                      {[activeQuiz.course_title, activeQuiz.topic_title]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>

                  {submitted && lastResult && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2F4F3E]/30 bg-[#2F4F3E]/10 p-4 text-sm">
                      <div>
                        <span className="font-semibold text-[#2F4F3E]">
                          {ui.tr("Score:")} {ui.num(lastResult.percentage)}% (
                          {ui.num(lastResult.correctCount)}/
                          {ui.num(lastResult.total)})
                        </span>{" "}
                        <span className="text-stone-700">
                          {ui.tr("— recorded to your attempt history.")}{" "}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRetake}
                        className="rounded-lg bg-[#2F4F3E] px-3 py-1.5 text-xs font-medium text-white"
                      >
                        {ui.tr("Retake Quiz")}{" "}
                      </button>
                    </div>
                  )}

                  {activeQuiz.questions.length === 0 ? (
                    <p className="text-sm text-stone-500">
                      {ui.tr(
                        "This quiz has no questions yet. Add one below.",
                      )}{" "}
                    </p>
                  ) : (
                    <div className="space-y-5">
                      <div className="quiz-progress">
                        <span>
                          {submitted ? ui.tr("Review") : ui.tr("Question")}{" "}
                          {ui.num(step + 1)} {ui.tr("of")}{" "}
                          {ui.num(activeQuiz.questions.length)}
                        </span>
                        <progress
                          aria-label={ui.tr("Question position")}
                          value={step + 1}
                          max={activeQuiz.questions.length}
                        />
                      </div>
                      {activeQuiz.questions.map((question, index) => {
                        if (step !== index) return null;
                        const chosenKey = answers[question.id];
                        const options = getQuestionOptions(question);

                        return (
                          <div key={question.id} className="question-sheet">
                            <div className="font-medium text-stone-900">
                              {question.text}
                            </div>

                            {!submitted && question.hint && (
                              <p className="text-xs italic text-stone-500">
                                {ui.tr("Hint:")} {question.hint}
                              </p>
                            )}

                            <div className="space-y-2">
                              {options.map((opt) => {
                                const isChosen = chosenKey === opt.key;
                                const isCorrectOption =
                                  opt.key === question.correct_option;

                                let borderClass =
                                  "border-stone-300 bg-white hover:bg-stone-50";

                                if (submitted) {
                                  if (isCorrectOption) {
                                    borderClass =
                                      "border-emerald-600 bg-emerald-50 text-emerald-950";
                                  } else if (isChosen && !isCorrectOption) {
                                    borderClass =
                                      "border-red-500 bg-red-50 text-red-950";
                                  }
                                } else if (isChosen) {
                                  borderClass =
                                    "border-[#2F4F3E] bg-[#2F4F3E]/10 font-medium";
                                }

                                return (
                                  <label
                                    key={opt.key}
                                    className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm transition ${borderClass}`}
                                  >
                                    <input
                                      type="radio"
                                      name={`question-${question.id}`}
                                      checked={isChosen}
                                      disabled={submitted}
                                      onChange={() =>
                                        handleChooseOption(question.id, opt.key)
                                      }
                                      className="accent-[#2F4F3E]"
                                    />
                                    <span className="font-semibold text-stone-700">
                                      {opt.key}.
                                    </span>
                                    <span>
                                      {opt.label}
                                      {submitted &&
                                        isCorrectOption &&
                                        ui.tr(" ✓ Correct")}
                                      {submitted &&
                                        isChosen &&
                                        !isCorrectOption &&
                                        ui.tr(" · Your answer")}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>

                            {submitted && question.explanation && (
                              <div className="rounded-lg border border-stone-200 bg-white p-3 text-xs text-stone-700">
                                <strong className="text-stone-900">
                                  {ui.tr("Explanation:")}{" "}
                                </strong>{" "}
                                {question.explanation}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {activeQuiz.questions.length > 0 && (
                    <div className="quiz-actions">
                      <button
                        type="button"
                        disabled={!step || submitting}
                        onClick={() => setStep(step - 1)}
                      >
                        {ui.tr("Previous")}
                      </button>
                      {step < activeQuiz.questions.length - 1 ? (
                        <button
                          key="next"
                          type="button"
                          disabled={
                            !submitted &&
                            !answers[activeQuiz.questions[step].id]
                          }
                          onClick={() => setStep(step + 1)}
                        >
                          {ui.tr("Next question →")}
                        </button>
                      ) : (
                        !submitted && (
                          <button
                            key="submit"
                            type="submit"
                            disabled={
                              submitting ||
                              activeQuiz.questions.some((q) => !answers[q.id])
                            }
                          >
                            {submitting
                              ? ui.tr("Saving…")
                              : ui.tr("Submit quiz")}
                          </button>
                        )
                      )}
                    </div>
                  )}
                </form>

                <details
                  open={!activeQuiz.questions.length}
                  className="question-editor"
                >
                  <summary>{ui.tr("+ Add a question")}</summary>
                  <form
                    onSubmit={handleAddQuestion}
                    className="space-y-3 border-t border-stone-200 pt-5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-stone-900">
                        {ui.tr("Add Question to “")}
                        {activeQuiz.title}
                        {ui.tr("”")}{" "}
                      </h3>
                      <select
                        value={qType}
                        onChange={(e) => {
                          const nextType = e.target.value as
                            "single" | "true_false";
                          setQType(nextType);
                          if (nextType === "true_false") {
                            setOptA("True");
                            setOptB("False");
                            setOptC("");
                            setOptD("");
                            setCorrectOpt("A");
                          }
                        }}
                        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5"
                      >
                        <option value="single">
                          {ui.tr("Single Choice (A–D)")}
                        </option>
                        <option value="true_false">
                          {ui.tr("True / False")}
                        </option>
                      </select>
                    </div>

                    <input
                      type="text"
                      required
                      placeholder={ui.tr("Question text")}
                      value={qText}
                      onChange={(e) => setQText(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2"
                    />

                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        placeholder={ui.tr("Option A (required)")}
                        value={optA}
                        onChange={(e) => setOptA(e.target.value)}
                        className="rounded-lg border border-stone-300 px-3 py-2"
                      />
                      <input
                        type="text"
                        required
                        placeholder={ui.tr("Option B (required)")}
                        value={optB}
                        onChange={(e) => setOptB(e.target.value)}
                        className="rounded-lg border border-stone-300 px-3 py-2"
                      />
                      {qType === "single" && (
                        <>
                          <input
                            type="text"
                            placeholder={ui.tr("Option C (optional)")}
                            value={optC}
                            onChange={(e) => setOptC(e.target.value)}
                            className="rounded-lg border border-stone-300 px-3 py-2"
                          />
                          <input
                            type="text"
                            placeholder={ui.tr("Option D (optional)")}
                            value={optD}
                            onChange={(e) => setOptD(e.target.value)}
                            className="rounded-lg border border-stone-300 px-3 py-2"
                          />
                        </>
                      )}
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <select
                        value={correctOpt}
                        onChange={(e) =>
                          setCorrectOpt(e.target.value as QuestionOptionKey)
                        }
                        className="rounded-lg border border-stone-300 bg-white px-2.5 py-2"
                      >
                        <option value="A">{ui.tr("Correct: A")}</option>
                        <option value="B">{ui.tr("Correct: B")}</option>
                        {qType === "single" && (
                          <option value="C">{ui.tr("Correct: C")}</option>
                        )}
                        {qType === "single" && (
                          <option value="D">{ui.tr("Correct: D")}</option>
                        )}
                      </select>
                      <input
                        type="text"
                        placeholder={ui.tr(
                          "Explanation shown after submit (optional)",
                        )}
                        value={qExplanation}
                        onChange={(e) => setQExplanation(e.target.value)}
                        className="rounded-lg border border-stone-300 px-3 py-2 sm:col-span-2"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={addingQuestion}
                      className="rounded-lg bg-[#2F4F3E] px-4 py-2 font-medium text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {addingQuestion
                        ? ui.tr("Adding...")
                        : ui.tr("Add Question")}
                    </button>
                  </form>
                </details>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
