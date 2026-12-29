"use client";
import { useLanguage, DateField } from "@/context/Language";
import { schedule as buildSchedule } from "@/lib/planner";
import { useAccount } from "@/context/Account";
import { completion, toggleSession } from "@/lib/paths";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useFocusSanctuary } from "@/context/FocusSanctuaryContext";
import { useFocusTimer } from "@/context/FocusTimerContext";

type Goal = { name: string; date: string | null; completed?: boolean };
const dateKey = (date: Date) => date.toLocaleDateString("sv-SE");

export function Today({ name }: { name: string }) {
  const ui = useLanguage();
  const {
    todos: allTasks,
    addTodo,
    toggleTodo,
    deleteTodo,
  } = useFocusSanctuary();
  const { todayStats, durations, status, mode, start } = useFocusTimer();
  const [now, setNow] = useState<Date>();
  const [edit, setEdit] = useState("task");
  const modal = useRef<HTMLDialogElement>(null);
  const { profile, save: update } = useAccount();
  const [guest, setPlan] = useState<{ exams: Goal[]; goal: number }>({
    exams: [],
    goal: 60,
  });
  const plan = profile ? { goal: profile.goal, exams: profile.exams } : guest;
  const key = "grove-plan:guest";
  const [issue, setIssue] = useState("");
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setNow(new Date());
      try {
        setPlan(
          JSON.parse(localStorage.getItem(key) || "null") || {
            exams: [],
            goal: 60,
          },
        );
      } catch {
        setIssue("Could not load your local plan.");
      }
    });
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
    };
  }, [key]);
  function save(next: typeof plan) {
    if (profile) {
      void update(next);
      return;
    }
    setPlan(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      setIssue("Storage is full. Changes will last for this visit only.");
    }
  }
  function show(kind: string) {
    setEdit(kind);
    modal.current?.showModal();
  }

  const minutes = todayStats.focusMinutes;
  const percent = Math.min(100, Math.round((minutes * 100) / plan.goal));
  const hour = now?.getHours() ?? 9;
  const current = now ? dateKey(now) : "";
  const upcoming = [...plan.exams].sort(
    (a, b) =>
      Number(!!a.completed) - Number(!!b.completed) ||
      (a.date || "9999").localeCompare(b.date || "9999"),
  );
  const paths = profile?.paths ?? [];
  const active = paths.find(
    (p) => !p.milestones.length || p.milestones.some((m) => !m.completed),
  );
  const blocks =
    profile && current ? buildSchedule(profile, current).blocks : [];
  const todays = blocks.filter((b) => b.date === current);
  const todos = profile
    ? todays.flatMap((b) => (b.task ? [b.task] : []))
    : allTasks;
  const due = todays.flatMap((b) =>
    b.path && b.session ? [{ path: b.path, session: b.session }] : [],
  );
  const next = blocks.find((b) => !b.done && b.date > current);
  const total = todos.length + due.length;
  const done =
    todos.filter((t) => t.completed).length +
    due.filter((t) => t.session.completed).length;
  const action =
    status === "running"
      ? ui.tr("Return to timer")
      : status === "paused"
        ? ui.tr("Resume timer")
        : mode === "focus"
          ? ui.tr("Start focus")
          : ui.tr("Start break");
  return (
    <>
      <section className="grove-hero">
        {ui.p.quote && <blockquote dir="auto">{ui.p.quote}</blockquote>}
        <h1>
          {ui.tr(
            hour < 12
              ? "Good morning"
              : hour < 18
                ? "Good afternoon"
                : "Good evening",
          )}{" "}
          {name && <bdi>{name}</bdi>}
        </h1>
        <p>
          {status === "running"
            ? ui.tr("Your timer is running.")
            : status === "paused"
              ? ui.tr("Ready to pick up where you left off?")
              : mode === "focus" && ui.rtl
                ? "برای " + ui.num(durations.focus) + " دقیقه تمرکز آماده‌اید؟"
                : mode === "focus"
                  ? `Ready for a ${durations.focus}-minute focus session?`
                  : ui.tr("Time for a little break?")}
        </p>
        <Link
          href="/focus"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey) start();
          }}
        >
          <svg width="16" height="18" viewBox="0 0 16 18" fill="currentColor">
            <path d="M1 1L15 9 1 17Z" />
          </svg>
          {ui.tr(action)}
        </Link>
      </section>
      {ui.visible("path") && (
        <Link href="/paths" className="path-banner">
          <div>
            <small>
              {active
                ? ui.tr("Continue learning")
                : paths.length
                  ? ui.tr("Milestones complete")
                  : ui.tr("Learning paths")}
            </small>
            <h2>
              {active?.title ||
                (paths.length
                  ? ui.tr("Choose your next goal")
                  : profile?.learning_goal || ui.tr("Start a learning path"))}
            </h2>
            <p>
              {active?.milestones.find((m) => !m.completed)?.title ||
                (profile?.interests.length
                  ? profile.interests.map(ui.tr).join(" · ")
                  : ui.tr(
                      "Plan milestones, save links and schedule practice.",
                    ))}
            </p>
          </div>
          {active && (
            <div>
              {completion(active).percent}%
              <progress
                aria-label={ui.tr("Path progress")}
                max={100}
                value={completion(active).percent}
              />
            </div>
          )}
          <span>{ui.tr("View paths →")}</span>
        </Link>
      )}
      <div className="grove-grid" id="planner">
        {ui.visible("tasks") && (
          <section className="grove-box tasks">
            <header>
              <h2>{ui.tr("Today’s learning plan")}</h2>
              <span>
                {ui.num(done)} {ui.tr("of")} {ui.num(total)}
              </span>
            </header>
            <progress
              aria-label={ui.tr("Tasks completed")}
              value={done}
              max={total || 1}
            />
            {!total && (
              <div className="empty-plan">
                <p>{ui.tr("What would you like to learn?")}</p>
                <small>
                  {ui.tr("Add your first task here or in Focus Space.")}
                </small>
              </div>
            )}
            {due.map(({ path, session: s }) => (
              <div key={path.id + s.id} className="plan-row">
                <label>
                  <input
                    type="checkbox"
                    checked={s.completed}
                    onChange={() =>
                      void update({
                        paths: toggleSession(paths, path.id, s.id),
                      })
                    }
                  />
                  <bdi>
                    {s.title}
                    <small className="block">
                      {path.title}
                      {s.date < current ? ui.tr(" · Overdue") : ""}
                    </small>
                  </bdi>
                </label>
                <small>
                  {ui.num(s.minutes)} {ui.tr("min")}
                </small>
              </div>
            ))}
            {todos.map((t) => (
              <div className="plan-row" key={t.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={t.completed}
                    onChange={() => toggleTodo(t.id)}
                  />
                  <bdi>{t.text}</bdi>
                </label>
                {t.minutes && (
                  <small>
                    {ui.num(t.minutes)} {ui.tr("min")}
                  </small>
                )}
                <button
                  aria-label={ui.tr("Remove ") + t.text}
                  onClick={() => deleteTodo(t.id)}
                >
                  ×
                </button>
              </div>
            ))}
            <button className="add-task" onClick={() => show("task")}>
              {ui.tr("＋ Add task")}
            </button>
            {profile && (
              <Link className="next-up" href="/planner">
                {next
                  ? ui.tr("Next · ") + ui.day(next.date) + " · " + next.title
                  : ui.tr("Open weekly planner →")}
              </Link>
            )}
          </section>
        )}
        {ui.visible("goals") && (
          <section className="grove-box">
            <header>
              <h2>{ui.tr("Goals & deadlines")}</h2>
              <button
                aria-label={ui.tr("Add goal")}
                onClick={() => show("target")}
              >
                ＋
              </button>
            </header>
            {paths
              .filter((p) => p.deadline && completion(p).percent < 100)
              .map((p) => (
                <Link
                  className="plan-row"
                  key={p.id}
                  href={"/paths#path-" + p.id}
                >
                  {p.title} · {ui.day(p.deadline)}
                </Link>
              ))}
            {!upcoming.length && (
              <button className="add-task" onClick={() => show("target")}>
                {ui.tr("＋ Add a goal")}
              </button>
            )}
            {upcoming.map((e, i) => (
              <div className="plan-row" key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!e.completed}
                    onChange={() =>
                      save({
                        ...plan,
                        exams: plan.exams.map((x) =>
                          x === e ? { ...x, completed: !x.completed } : x,
                        ),
                      })
                    }
                  />
                  <bdi>
                    {e.name}
                    <small className="block">
                      {!e.completed && e.date && e.date < current
                        ? ui.tr("Overdue · ")
                        : ""}
                      {ui.day(e.date)}
                    </small>
                  </bdi>
                </label>
                <button
                  aria-label={ui.tr("Remove ") + e.name}
                  onClick={() =>
                    save({ ...plan, exams: plan.exams.filter((x) => x !== e) })
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </section>
        )}
        {ui.visible("focus") && (
          <section className="grove-box" id="insights">
            <header>
              <h2>{ui.tr("Daily focus")}</h2>
              <button onClick={() => show("goal")}>{ui.tr("Edit")}</button>
            </header>
            <div className="goal-line">
              <div
                className="grove-ring"
                style={{
                  background: `conic-gradient(var(--accent) ${percent}%,var(--line) 0)`,
                }}
              >
                <span>{ui.num(percent)}%</span>
              </div>
              <div>
                {ui.num(minutes)} / {ui.num(plan.goal)} {ui.tr("min")}
                <small>
                  {profile?.preferred_time
                    ? ui.tr("Preferred start · ") +
                      ui.time(profile.preferred_time)
                    : ui.tr("Completed focus time")}
                </small>
              </div>
            </div>
          </section>
        )}
      </div>
      {issue && <p role="alert">{ui.tr(issue)}</p>}
      <dialog
        ref={modal}
        aria-labelledby="modal-heading"
        className="grove-modal"
      >
        <form
          key={edit}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const title = String(data.get("title") || "").trim();
            const duration = Number(data.get("minutes"));
            if (edit !== "goal" && !title) return;
            if (edit === "task") addTodo(title, duration);
            if (edit === "goal") save({ ...plan, goal: duration });
            if (edit === "target")
              save({
                ...plan,
                exams: [
                  ...plan.exams,
                  { name: title, date: String(data.get("date")) || null },
                ],
              });
            modal.current?.close();
            e.currentTarget.reset();
          }}
        >
          <h2 id="modal-heading">
            {edit === "goal"
              ? ui.tr("Daily focus goal")
              : edit === "target"
                ? ui.tr("Add goal")
                : ui.tr("Add task")}
          </h2>
          {edit !== "goal" && (
            <label>
              {edit === "target" ? ui.tr("Goal name") : ui.tr("Task")}
              <input
                name="title"
                required
                pattern={String.raw`.*\S.*`}
                maxLength={140}
              />
            </label>
          )}
          {edit === "target" ? (
            <label>
              {ui.tr("Deadline (optional)")}
              <DateField type="date" name="date" min={current} />
            </label>
          ) : (
            <label>
              {ui.tr("Minutes")}
              <input
                type="number"
                name="minutes"
                min={1}
                max={1440}
                required
                defaultValue={edit === "goal" ? plan.goal : durations.focus}
              />
            </label>
          )}
          <small>
            {profile
              ? ui.tr("Saved to your account.")
              : ui.tr("Saved in this browser.")}
          </small>
          <footer>
            <button type="button" onClick={() => modal.current?.close()}>
              {ui.tr("Cancel")}
            </button>
            <button type="submit">{ui.tr("Save")}</button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
