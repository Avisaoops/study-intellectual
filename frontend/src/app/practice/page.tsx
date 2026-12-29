"use client";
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
function mastery(items: Item[]) {
  const hits = items.flatMap((i) => i.hits);
  const percent = hits.length
    ? Math.round((hits.reduce((a, b) => a + b, 0) / hits.length) * 100)
    : 0;
  return {
    percent,
    count: hits.length,
    weak: hits.length > 0 && percent < 70,
    solid:
      percent >= 85 &&
      hits.length >= 3 &&
      items.every((i) => i.hits.length && !i.mistake),
  };
}
function priority(a: Item, b: Item) {
  return (
    Number(b.mistake) - Number(a.mistake) ||
    (a.last || "").localeCompare(b.last || "")
  );
}
export default function Practice() {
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
  if (loading) return <main>Preparing your practice…</main>;
  if (!profile)
    return (
      <main className="p-8">
        <Link className="account-action" href="/login">
          Sign in to practice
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
  const title = groups.find((g) => g.id === topic)?.title || "All topics";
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
        Start focus · {Math.min(25, limit * 2)} min
      </button>
    ) : (
      <Link href="/focus">
        Focus Space · {Math.ceil(remainingMs / 60000)} min ↗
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
        Reload practice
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
            ← Practice
          </button>
          {timer}
        </div>
        {errorBox}
        {current ? (
          <section className={s.panel}>
            <div className={s.row}>
              <small>
                {names[round.mode]} · {current.quiz || current.topic}
              </small>
              <span>
                {round.index + 1} / {round.items.length}
              </span>
            </div>
            <progress
              aria-label="Round progress"
              value={round.index + Number(!!feedback)}
              max={round.items.length}
            />
            {round.mode === "review" ? (
              <>
                <button
                  className={s.flip}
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
                        <small>{i ? "ANSWER" : "QUESTION"}</small>
                        <strong dir="auto">{text}</strong>
                        <small>{i ? "Show question" : "Reveal answer"}</small>
                      </span>
                    ))}
                  </span>
                </button>
                {flip && !feedback && (
                  <div className={s.ratings}>
                    {["Again", "Hard", "Good", "Easy"].map((v) => (
                      <button key={v} disabled={busy} onClick={() => submit(v)}>
                        {v}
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
                    <summary>Hint</summary>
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
                      aria-label="Your answer"
                      placeholder="Write what you remember…"
                      onChange={(e) => answer(e.target.value)}
                    />
                    {!feedback && (
                      <>
                        <small>
                          Match the saved answer. Case, extra spaces and final
                          sentence punctuation are ignored.
                        </small>
                        <button
                          className={s.primary}
                          disabled={busy || !response.trim()}
                        >
                          Check answer
                        </button>
                      </>
                    )}
                  </form>
                )}
              </>
            )}
            {feedback && (
              <div role="status" className={s.feedback}>
                <h3>{feedback.correct ? "Recalled" : "Keep practicing"}</h3>
                {round.mode !== "review" && <p dir="auto">{feedback.answer}</p>}
                {feedback.explanation && <p>{feedback.explanation}</p>}
                {feedback.next_review && (
                  <p>
                    Next review ·{" "}
                    {new Date(feedback.next_review).toLocaleString()}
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
                    ? "See results"
                    : "Next →"}
                </button>
              </div>
            )}
          </section>
        ) : (
          <section className={s.hero}>
            <small>ROUND COMPLETE</small>
            <h1>
              {round.score} / {round.items.length} recalled
            </h1>
            <div className={s.row}>
              {round.wrong.length > 0 && (
                <button
                  className={s.primary}
                  onClick={() => begin("written", round.wrong)}
                >
                  Retry {round.wrong.length} mistakes
                </button>
              )}
              <button onClick={() => setRound(undefined)}>
                Back to practice
              </button>
            </div>
          </section>
        )}
      </main>
    );
  return (
    <main className={s.root}>
      <header className={s.hero}>
        <small>DAILY PRACTICE</small>
        <h1>
          {!ready
            ? "Practice"
            : due.length
              ? due.length + " due now"
              : "All caught up"}
        </h1>
        <p>
          {!ready
            ? "Finding your cards…"
            : due.length
              ? "Start with missed cards, then the oldest reviews."
              : next
                ? "Next review · " + new Date(next).toLocaleString()
                : "Create a flashcard to start spaced reviews."}
        </p>
        <div className={s.row}>
          <button
            className={s.primary}
            disabled={!due.length}
            onClick={() => begin("review", due)}
          >
            Review cards · {Math.min(limit, due.length)}
          </button>
          {timer}
        </div>
      </header>
      {errorBox}
      <div className={s.row}>
        <select
          aria-label="Topic"
          value={topic}
          onChange={(e) => {
            filter(e.target.value);
            notify(false);
          }}
        >
          <option value="all">All topics</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
        <select
          aria-label="Round size"
          value={limit}
          onChange={(e) => setLimit(+e.target.value)}
        >
          {[5, 10, 20, 50].map((n) => (
            <option key={n} value={n}>
              Up to {n} items
            </option>
          ))}
        </select>
        <button onClick={() => modal.current?.showModal()}>
          ＋ Plan practice
        </button>
      </div>
      {planned && <Link href="/planner">Saved to your planner →</Link>}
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
            <small>{list.length} available</small>
            <strong>{name} →</strong>
            {description}
          </button>
        ))}
      </div>
      <div className={s.columns}>
        <section className={s.panel}>
          <h2>Topic mastery</h2>
          <p>
            Accuracy over the last five responses per item. Below 70% needs
            attention. Mastery takes 85%, three responses and a successful
            latest answer on every item.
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
                  ? "New"
                  : g.percent +
                    "% · " +
                    (g.weak
                      ? "Needs attention"
                      : g.solid
                        ? "Mastered"
                        : "Learning")}
              </small>
            </button>
          ))}
          {!groups.length && (
            <p>
              Start in Library. Open a document, choose ＋ Flashcard and save a
              prompt and answer.
            </p>
          )}
        </section>
        <aside className={s.panel}>
          <h2>Practice material</h2>
          <Link href="/courses">Library notes →</Link>
          <Link href="/flashcards">Create flashcards →</Link>
          <Link href="/quizzes">Build a quiz →</Link>
          <p>
            Multiple choice uses saved questions or two or more distinct short
            card answers from the same space.
          </p>
          <p>
            Only flashcard ratings change review dates. Extra quizzes and
            retries update mastery.
          </p>
        </aside>
      </div>
      {mistakes.length > 0 && (
        <section className={s.panel}>
          <h2>Mistake review</h2>
          {mistakes.map((i) => (
            <details key={key(i)}>
              <summary dir="auto">{i.prompt}</summary>
              <p>Last response · {i.previous || "Again"}</p>
              <p dir="auto">Answer · {i.back || i.correction}</p>
              <button onClick={() => begin("written", [i])}>
                Retry this item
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
          <h2>Plan practice</h2>
          <p>{title}</p>
          <label>
            Earliest start
            <input
              type="date"
              name="day"
              required
              min={localDay()}
              defaultValue={localDay()}
            />
          </label>
          <label>
            Minutes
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
              Cancel
            </button>
            <button className={s.primary} disabled={pending}>
              Add to planner
            </button>
          </div>
        </form>
      </dialog>
    </main>
  );
}
