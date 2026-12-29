"use client";
import { useLanguage, DateField } from "@/context/Language";
import { mastery } from "@/lib/insights";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount } from "@/context/Account";
import { useFocusTimer } from "@/context/FocusTimerContext";
import { apiFetch } from "@/lib/api";
import { useStudyData } from "@/lib/useStudyData";
import { localDay } from "@/lib/planner";
import s from "./practice.module.css";

type Option = { label: string; value: string };
type Item = {
  id: number;
  source: "card" | "question";
  course: string;
  courseId: number;
  topic: string;
  group: string;
  prompt: string;
  back?: string;
  due?: string;
  revision?: number;
  hint: string;
  quiz?: string;
  options: Option[];
  hits: number[];
  mistake: boolean;
  previous: string;
  correction: string;
  last: string | null;
};
type Mode = "review" | "choice" | "written";
type Round = {
  mode: Mode;
  items: Item[];
  index: number;
  score: number;
  wrong: Item[];
};
type Feedback = {
  correct: boolean;
  answer: string;
  explanation: string;
  next_review: string | null;
};
const names = {
  review: "Flashcards",
  choice: "Multiple choice",
  written: "Written recall",
};
const key = (x: Item) => x.source + x.id;
function shuffle<T>(items: T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function choices(x: Item, items: Item[]) {
  if (!x.back) return x.options;
  const seen = new Set<string>();
  const options: Option[] = [];
  for (const other of [
    x,
    ...shuffle(items.filter((i) => i.courseId === x.courseId)),
  ]) {
    const label = other.back?.trim();
    if (!label || label.length > 500 || (!options.length && other !== x))
      continue;
    const id = label
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .replace(/[.!?؟。]+$/, "");
    if (seen.has(id)) continue;
    seen.add(id);
    options.push({ label, value: label });
    if (options.length === 4) break;
  }
  return shuffle(options);
}
function priority(a: Item, b: Item) {
  return (
    Number(b.mistake) - Number(a.mistake) ||
    (a.last || "").localeCompare(b.last || "")
  );
}
export default function Practice() {
  const ui = useLanguage();
  const { profile, loading, save, pending } = useAccount();
  const { status, startPlanned, remainingMs } = useFocusTimer();
  const [items, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);
  const [topic, filter] = useState("all");
  const [limit, setLimit] = useState(10);
  const [now, setNow] = useState(0);
  const [round, setRound] = useState<Round>();
  const [flip, turn] = useState(false);
  const [feedback, report] = useState<Feedback>();
  const [response, answer] = useState("");
  const [busy, lock] = useState(false);
  const [error, warn] = useState("");
  const [planned, notify] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const load = useCallback(async () => {
    try {
      const list = await apiFetch<Item[]>("/practice/");
      setItems(list);
      setReady(true);
      setNow(Date.now());
      warn("");
      const requested = new URLSearchParams(location.search).get("topic");
      if (requested && list.some((i) => i.group === requested))
        filter(requested);
    } catch {
      warn("Could not load practice. Check your connection and try again.");
    }
  }, []);
  useStudyData(load);
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(tick);
  }, []);
  if (loading) return <main>{ui.tr("Preparing your practice…")}</main>;
  if (!profile)
    return (
      <main className="p-8">
        <Link className="account-action" href="/login">
          {ui.tr("Sign in to practice")}{" "}
        </Link>
      </main>
    );
  const groups = Array.from(new Set(items.map((i) => i.group)))
    .map((id) => {
      const list = items.filter((i) => i.group === id);
      return {
        id,
        title: list[0].course + " · " + list[0].topic,
        ...mastery(list),
      };
    })
    .sort((a, b) => Number(b.weak) - Number(a.weak) || a.percent - b.percent);
  const title =
    groups.find((g) => g.id === topic)?.title || ui.tr("All topics");
  const pool = items.filter((i) => topic === "all" || i.group === topic);
  const due = pool
    .filter((x) => x.due && Date.parse(x.due) <= now)
    .sort(
      (a, b) =>
        Number(b.mistake) - Number(a.mistake) || a.due!.localeCompare(b.due!),
    );
  const next = pool
    .map((x) => x.due)
    .filter((d): d is string => !!d && Date.parse(d) > now)
    .sort()[0];
  const mistakes = pool.filter((i) => i.mistake);
  const current = round?.items[round.index];
  const choicePool = pool.filter(
    (i) =>
      i.options.length >= 2 ||
      (i.back &&
        i.back.length <= 500 &&
        items.some(
          (o) =>
            o.courseId === i.courseId &&
            o.back &&
            o.back.length <= 500 &&
            o.back !== i.back,
        )),
  );
  function reset() {
    turn(false);
    report(undefined);
    answer("");
    warn("");
  }
  function begin(mode: Mode, source: Item[]) {
    const queue = mode === "review" ? source : shuffle(source).sort(priority);
    const batch =
      mode === "choice"
        ? queue
            .map((i) => ({ ...i, options: choices(i, items) }))
            .filter((i) => i.options.length > 1)
        : queue;
    if (!batch.length) {
      warn(
        "Add another distinct short answer in this space or create a quiz first.",
      );
      return;
    }
    reset();
    setRound({
      mode,
      items: batch.slice(0, limit),
      index: 0,
      wrong: [],
      score: 0,
    });
    window.scrollTo(0, 0);
  }
  async function submit(value: string) {
    if (!current || !round || feedback || busy || !value.trim()) return;
    lock(true);
    warn("");
    answer(value);
    try {
      const result = await apiFetch<Feedback>("/practice/submit/", {
        method: "POST",
        body: JSON.stringify({
          id: current.id,
          source: current.source,
          mode: round.mode,
          revision: current.revision,
          response: value,
        }),
      });
      report(result);
      const updated = {
        ...current,
        hits: [Number(result.correct), ...current.hits].slice(0, 5),
        last: new Date().toISOString(),
        mistake: !result.correct,
        correction: result.correct ? "" : result.answer,
        previous:
          current.options.find((o) => o.value === value)?.label || value,
      };
      setItems((list) =>
        list.map((i) =>
          key(i) === key(current)
            ? {
                ...i,
                ...updated,
                options: i.options,
                due: result.next_review || i.due,
                revision: result.next_review
                  ? (i.revision ?? 0) + 1
                  : i.revision,
              }
            : i,
        ),
      );
      setRound({
        ...round,
        score: round.score + Number(result.correct),
        wrong: result.correct ? round.wrong : [...round.wrong, updated],
      });
    } catch {
      warn(
        "Could not save this response. Reload practice to check whether the item is still due.",
      );
    } finally {
      lock(false);
    }
  }
  const timer =
    status === "idle" ? (
      <button
        onClick={() =>
          startPlanned({
            title: ("Practice · " + title).slice(0, 140),
            minutes: Math.min(25, limit * 2),
          })
        }
      >
        {ui.tr("Start focus ·")} {Math.min(25, limit * 2)} {ui.tr("min")}{" "}
      </button>
    ) : (
      <Link href="/focus">
        {ui.tr("Focus Space ·")} {Math.ceil(remainingMs / 60000)}{" "}
        {ui.tr("min ↗")}{" "}
      </Link>
    );
  const errorBox = error && (
    <p role="alert">
      {error}{" "}
      <button
        onClick={() => {
          setRound(undefined);
          void load();
        }}
      >
        {ui.tr("Reload practice")}{" "}
      </button>
    </p>
  );
  if (round)
    return (
      <main className={s.root}>
        <div className={s.row}>
          <button
            disabled={busy}
            onClick={() => {
              reset();
              setRound(undefined);
            }}
          >
            {ui.tr("← Practice")}{" "}
          </button>
          {timer}
        </div>
        {errorBox}
        {current ? (
          <section className={s.panel}>
            <div className={s.row}>
              <small>
                {ui.tr(names[round.mode])} · {current.quiz || current.topic}
              </small>
              <span>
                {ui.num(round.index + 1)} / {ui.num(round.items.length)}
              </span>
            </div>
            <progress
              aria-label={ui.tr("Round progress")}
              value={round.index + Number(!!feedback)}
              max={round.items.length}
            />
            {round.mode === "review" ? (
              <>
                <button
                  className={s.flip}
                  aria-label={
                    (flip ? ui.tr("Show question") : ui.tr("Reveal answer")) +
                    " · " +
                    (flip ? current.back : current.prompt)
                  }
                  aria-pressed={flip}
                  onClick={() => turn(!flip)}
                >
                  <span className={s.inner}>
                    {[current.prompt, current.back].map((text, i) => (
                      <span
                        key={i}
                        aria-hidden={flip !== (i === 1)}
                        className={s.face}
                      >
                        <small>{i ? ui.tr("ANSWER") : ui.tr("QUESTION")}</small>
                        <strong dir="auto">{text}</strong>
                        <small>
                          {i ? ui.tr("Show question") : ui.tr("Reveal answer")}
                        </small>
                      </span>
                    ))}
                  </span>
                </button>
                {flip && !feedback && (
                  <div className={s.ratings}>
                    {["Again", "Hard", "Good", "Easy"].map((v) => (
                      <button key={v} disabled={busy} onClick={() => submit(v)}>
                        {ui.tr(v)}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 dir="auto">{current.prompt}</h2>
                {current.hint && (
                  <details>
                    <summary>{ui.tr("Hint")}</summary>
                    {current.hint}
                  </details>
                )}
                {round.mode === "choice" ? (
                  <div className={s.options}>
                    {current.options.map((o, i) => (
                      <button
                        disabled={busy || !!feedback}
                        aria-pressed={response === o.value}
                        key={i}
                        onClick={() => submit(o.value)}
                      >
                        <b>{String.fromCharCode(65 + i)}</b>{" "}
                        <bdi>{o.label}</bdi>
                      </button>
                    ))}
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submit(response);
                    }}
                  >
                    <textarea
                      dir="auto"
                      required
                      maxLength={50000}
                      rows={4}
                      value={response}
                      disabled={busy || !!feedback}
                      aria-label={ui.tr("Your answer")}
                      placeholder={ui.tr("Write what you remember…")}
                      onChange={(e) => answer(e.target.value)}
                    />
                    {!feedback && (
                      <>
                        <small>
                          {ui.tr(
                            "Match the saved answer. Case, extra spaces and final sentence punctuation are ignored.",
                          )}{" "}
                        </small>
                        <button
                          className={s.primary}
                          disabled={busy || !response.trim()}
                        >
                          {ui.tr("Check answer")}{" "}
                        </button>
                      </>
                    )}
                  </form>
                )}
              </>
            )}
            {feedback && (
              <div role="status" className={s.feedback}>
                <h3>
                  {feedback.correct
                    ? ui.tr("Recalled")
                    : ui.tr("Keep practicing")}
                </h3>
                {round.mode !== "review" && <p dir="auto">{feedback.answer}</p>}
                {feedback.explanation && <p>{feedback.explanation}</p>}
                {feedback.next_review && (
                  <p>
                    {ui.tr("Next review ·")}{" "}
                    {ui.stamp(new Date(feedback.next_review))}
                  </p>
                )}
                <button
                  className={s.primary}
                  onClick={() => {
                    reset();
                    setRound({ ...round, index: round.index + 1 });
                  }}
                >
                  {round.index + 1 === round.items.length
                    ? ui.tr("See results")
                    : ui.tr("Next →")}
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className={s.hero}>
            <small>{ui.tr("ROUND COMPLETE")}</small>
            <h1>
              {ui.num(round.score)} / {ui.num(round.items.length)}{" "}
              {ui.tr("recalled")}{" "}
            </h1>
            <div className={s.row}>
              {round.wrong.length > 0 && (
                <button
                  className={s.primary}
                  onClick={() => begin("written", round.wrong)}
                >
                  {ui.tr("Retry")} {ui.num(round.wrong.length)}{" "}
                  {ui.tr("mistakes")}{" "}
                </button>
              )}
              <button onClick={() => setRound(undefined)}>
                {ui.tr("Back to practice")}{" "}
              </button>
            </div>
          </section>
        )}
      </main>
    );
  return (
    <main className={s.root}>
      <header className={s.hero}>
        <small>{ui.tr("DAILY PRACTICE")}</small>
        <h1>
          {!ready
            ? ui.tr("Practice")
            : due.length
              ? due.length + ui.tr(" due now")
              : ui.tr("All caught up")}
        </h1>
        <p>
          {!ready
            ? ui.tr("Finding your cards…")
            : due.length
              ? ui.tr("Start with missed cards, then the oldest reviews.")
              : next
                ? ui.tr("Next review · ") + ui.stamp(new Date(next))
                : ui.tr("Create a flashcard to start spaced reviews.")}
        </p>
        <div className={s.row}>
          <button
            className={s.primary}
            disabled={!due.length}
            onClick={() => begin("review", due)}
          >
            {ui.tr("Review cards ·")} {Math.min(limit, due.length)}
          </button>
          {timer}
        </div>
      </header>
      {errorBox}
      <div className={s.row}>
        <select
          aria-label={ui.tr("Topic")}
          value={topic}
          onChange={(e) => {
            filter(e.target.value);
            notify(false);
          }}
        >
          <option value="all">{ui.tr("All topics")}</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
        <select
          aria-label={ui.tr("Round size")}
          value={limit}
          onChange={(e) => setLimit(+e.target.value)}
        >
          {[5, 10, 20, 50].map((n) => (
            <option key={n} value={n}>
              {ui.tr("Up to")} {ui.num(n)} {ui.tr("items")}{" "}
            </option>
          ))}
        </select>
        <button onClick={() => modal.current?.showModal()}>
          {ui.tr("＋ Plan practice")}{" "}
        </button>
      </div>
      {planned && (
        <Link href="/planner">{ui.tr("Saved to your planner →")}</Link>
      )}
      <div className={s.grid}>
        {(
          [
            ["Multiple choice", "Pick the best answer", choicePool, "choice"],
            ["Written recall", "Answer from memory", pool, "written"],
            ["Retry mistakes", "Revisit missed answers", mistakes, "written"],
          ] as const
        ).map(([name, description, list, mode]) => (
          <button
            className={s.tile}
            key={name}
            disabled={!list.length}
            onClick={() => begin(mode, list)}
          >
            <small>
              {ui.num(list.length)} {ui.tr("available")}
            </small>
            <strong>{ui.tr(name)} →</strong>
            {ui.tr(description)}
          </button>
        ))}
      </div>
      <div className={s.columns}>
        <section className={s.panel}>
          <h2>{ui.tr("Topic mastery")}</h2>
          <p>
            {ui.tr(
              "Accuracy over the last five responses per item. Below 70% needs attention. Mastery takes 85%, three responses and a successful latest answer on every item.",
            )}{" "}
          </p>
          {groups.map((g) => (
            <button
              key={g.id}
              className={s.topic}
              aria-pressed={topic === g.id}
              onClick={() => {
                filter(g.id);
                notify(false);
                window.scrollTo(0, 0);
              }}
            >
              <span>{g.title}</span>
              <progress max={100} value={g.percent} />
              <small>
                {!g.count
                  ? ui.tr("New")
                  : g.percent +
                    "% · " +
                    (g.weak
                      ? ui.tr("Needs attention")
                      : g.solid
                        ? ui.tr("Mastered")
                        : ui.tr("Learning"))}
              </small>
            </button>
          ))}
          {!groups.length && (
            <p>
              {ui.tr(
                "Start in Library. Open a document, choose ＋ Flashcard and save a prompt and answer.",
              )}{" "}
            </p>
          )}
        </section>
        <aside className={s.panel}>
          <h2>{ui.tr("Practice material")}</h2>
          <Link href="/courses">{ui.tr("Library notes →")}</Link>
          <Link href="/flashcards">{ui.tr("Create flashcards →")}</Link>
          <Link href="/quizzes">{ui.tr("Build a quiz →")}</Link>
          <p>
            {ui.tr(
              "Multiple choice uses saved questions or two or more distinct short card answers from the same space.",
            )}{" "}
          </p>
          <p>
            {ui.tr(
              "Only flashcard ratings change review dates. Extra quizzes and retries update mastery.",
            )}{" "}
          </p>
        </aside>
      </div>
      {mistakes.length > 0 && (
        <section className={s.panel}>
          <h2>{ui.tr("Mistake review")}</h2>
          {mistakes.map((i) => (
            <details key={key(i)}>
              <summary dir="auto">{i.prompt}</summary>
              <p>
                {ui.tr("Last response ·")} {i.previous || ui.tr("Again")}
              </p>
              <p dir="auto">
                {ui.tr("Answer ·")} {i.back || i.correction}
              </p>
              <button onClick={() => begin("written", [i])}>
                {ui.tr("Retry this item")}{" "}
              </button>
            </details>
          ))}
        </section>
      )}
      <dialog ref={modal} className={s.modal}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            if (
              await save({
                tasks: [
                  ...profile.tasks,
                  {
                    id: crypto.randomUUID(),
                    text: ("Practice · " + title).slice(0, 500),
                    minutes: Number(data.get("minutes")),
                    earliest: String(data.get("day")),
                    practice: topic,
                    completed: false,
                  },
                ],
              })
            ) {
              modal.current?.close();
              notify(true);
            }
          }}
        >
          <h2>{ui.tr("Plan practice")}</h2>
          <p>{title}</p>
          <label>
            {ui.tr("Earliest start")}{" "}
            <DateField
              type="date"
              name="day"
              required
              min={localDay()}
              defaultValue={localDay()}
            />
          </label>
          <label>
            {ui.tr("Minutes")}{" "}
            <input
              name="minutes"
              type="number"
              min={1}
              max={1440}
              required
              defaultValue={20}
            />
          </label>
          <div className={s.row}>
            <button type="button" onClick={() => modal.current?.close()}>
              {ui.tr("Cancel")}{" "}
            </button>
            <button className={s.primary} disabled={pending}>
              {ui.tr("Add to planner")}{" "}
            </button>
          </div>
        </form>
      </dialog>
    </main>
  );
}
