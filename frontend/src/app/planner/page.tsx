"use client";
import { useLanguage, DateField } from "@/context/Language";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useState,
  useRef,
  useMemo,
  type FormEvent,
} from "react";
import { useAccount } from "@/context/Account";
import { useFocusTimer } from "@/context/FocusTimerContext";
import {
  useFocusSanctuary,
  type FocusTodo,
} from "@/context/FocusSanctuaryContext";
import { apiFetch } from "@/lib/api";
import { useStudyData } from "@/lib/useStudyData";
import { toggleSession } from "@/lib/paths";
import { localDay, shift, weekday, schedule, type Block } from "@/lib/planner";
import css from "./plan.module.css";

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
type DocumentRef = { id: number; title: string; folder: string };
type Edit = "hours" | "new" | FocusTodo;
function clock(start: string, offset: number) {
  const [h, m] = start.split(":").map(Number);
  const time = h * 60 + m + offset;
  return (
    [Math.floor(time / 60) % 24, time % 60]
      .map((n) => String(n).padStart(2, "0"))
      .join(":") + (time >= 1440 ? " +1d" : "")
  );
}

export default function Planner() {
  const ui = useLanguage();
  const { profile, save, pending, loading } = useAccount();
  const { deleteTodo, toggleTodo } = useFocusSanctuary();
  const { status, startPlanned } = useFocusTimer();
  const router = useRouter();
  const [today, setToday] = useState("");
  const [selected, pick] = useState("");
  const [all, showAll] = useState(false);
  const [docs, setDocs] = useState<DocumentRef[]>([]);
  const [error, setError] = useState("");
  const [revision, renew] = useState(0);
  const [editor, edit] = useState<Edit>("new");
  const modal = useRef<HTMLDialogElement>(null);
  const load = useCallback(async () => {
    try {
      setDocs(await apiFetch<DocumentRef[]>("/documents/"));
      setError("");
    } catch {
      setError("Library unavailable. You can still plan tasks.");
    }
  }, []);
  useStudyData(load);
  useEffect(() => {
    const refresh = () => setToday(localDay());
    const frame = requestAnimationFrame(refresh);
    const tick = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(tick);
      cancelAnimationFrame(frame);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const plan = useMemo(
    () => (profile && today ? schedule(profile, today) : null),
    [profile, today],
  );
  if (loading || !today) return <main>{ui.tr("Preparing your week…")}</main>;
  if (!profile || !plan)
    return (
      <main className="p-8">
        <Link className="account-action" href="/login">
          {ui.tr("Sign in to plan your week")}{" "}
        </Link>
      </main>
    );
  const { blocks, used, capacity } = plan;
  const date = selected || today;
  const monday = shift(date, -((weekday(date) + 7 - ui.p.firstDay) % 7));
  const week = days.map((_, i) => shift(monday, i));
  const minutes = week.reduce((n, d) => n + used(d), 0);
  const weekItems = blocks.filter((b) => week.includes(b.date));
  const shown = blocks.filter((b) => (all ? !b.done : b.date === date));
  const warnings = blocks.filter(
    (b) =>
      !b.done && ((b.due && b.date > b.due) || used(b.date) > capacity(b.date)),
  );
  const markers = [
    ...profile.exams
      .filter((e) => !e.completed)
      .map((e) => ({ date: e.date, title: e.name })),
    ...profile.paths.flatMap((p) => [
      ...p.milestones
        .filter((m) => !m.completed)
        .map((m) => ({ date: m.date, title: m.title })),
      { date: p.deadline, title: p.title },
    ]),
    ...blocks
      .filter((b) => !b.done && b.task?.deadline)
      .map((b) => ({ date: b.task?.deadline, title: b.title })),
  ];
  const task = typeof editor === "object" ? editor : undefined;
  const start = profile.preferred_time?.slice(0, 5) || "09:00";
  const offsets = new Map<string, number>();
  const times = shown.map((b) => {
    const offset = offsets.get(b.date) ?? 0;
    offsets.set(b.date, offset + b.minutes);
    return clock(start, offset);
  });
  function select(d: string) {
    pick(d === today ? "" : d);
    showAll(false);
  }
  function open(kind: Edit) {
    renew((n) => n + 1);
    edit(kind);
    modal.current?.showModal();
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!profile) return;
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) || "");
    if (editor === "hours") {
      const availability = get("follow") ? [] : days.map((d) => Number(get(d)));
      if (availability.length && !availability.some(Boolean)) {
        alert(ui.tr("Choose at least one study day."));
        return;
      }
      if (await save({ availability, preferred_time: get("time") }))
        modal.current?.close();
      return;
    }
    const earliest = get("earliest");
    const deadline = get("deadline") || undefined;
    if (deadline && deadline < earliest) {
      alert(ui.tr("Choose a deadline on or after the earliest start."));
      return;
    }
    const item: FocusTodo = {
      ...task,
      id: task?.id ?? crypto.randomUUID(),
      text: get("title").trim(),
      minutes: Number(get("minutes")),
      completed: task?.completed ?? false,
      priority: get("priority") as FocusTodo["priority"],
      earliest,
      deadline,
      path: get("path") || undefined,
      document: Number(get("document")) || undefined,
    };
    const tasks = task
      ? profile.tasks.map((t) => (t.id === item.id ? item : t))
      : [...profile.tasks, item];
    const next = schedule({ ...profile, tasks }, today).blocks.find(
      (b) => b.task === item,
    );
    if (await save({ tasks })) {
      modal.current?.close();
      if (next) select(next.date);
    }
  }
  function focus(b: Block) {
    if (status !== "idle") return;
    startPlanned({ title: b.title, minutes: b.minutes });
    router.push("/focus");
  }
  return (
    <main className={css.planner}>
      <header className={css.hero}>
        <small>{ui.tr("LEARNING PLANNER")}</small>
        <h1>{ui.tr("Your week")}</h1>
        <p>
          {ui.num(minutes)} {ui.tr("minutes planned ·")}{" "}
          {weekItems.filter((b) => b.done).length} {ui.tr("of")}{" "}
          {ui.num(weekItems.length)} {ui.tr("sessions complete")}{" "}
        </p>
        <div className={css.row}>
          <button className={css.primary} onClick={() => open("new")}>
            {ui.tr("＋ Add task")}{" "}
          </button>
          <button onClick={() => open("hours")}>{ui.tr("Availability")}</button>
        </div>
      </header>
      <section className={css.panel}>
        <div className={css.row}>
          <h2>
            {ui.day(monday)} – {ui.day(week[6])}
          </h2>
          <div className={css.row}>
            <button
              aria-label={ui.tr("Previous week")}
              onClick={() => select(shift(date, -7))}
            >
              ‹
            </button>
            <button onClick={() => select(today)}>{ui.tr("Today")}</button>
            <button
              aria-label={ui.tr("Next week")}
              onClick={() => select(shift(date, 7))}
            >
              ›
            </button>
            <DateField
              aria-label={ui.tr("Jump to date")}
              type="date"
              min="1900-01-01"
              max="9998-12-31"
              value={date}
              onPick={select}
            />
          </div>
        </div>
        <div className={css.week}>
          {week.map((d) => (
            <button
              key={d}
              aria-label={
                ui.day(d) + ", " + ui.num(used(d)) + ui.tr(" minutes")
              }
              aria-pressed={!all && date === d}
              aria-current={d === today ? "date" : undefined}
              onClick={() => select(d)}
            >
              {ui.day(d, { weekday: ui.rtl ? "narrow" : "short" })}
              <strong>{ui.day(d, { day: "numeric" })}</strong>
              <progress
                aria-label={ui.day(d)}
                max={capacity(d) || 1}
                value={used(d)}
              />
              <span>
                {used(d) ? ui.num(used(d)) : capacity(d) ? "–" : ui.tr("Off")}
                {used(d) > capacity(d) ? "!" : ""}
              </span>
              <small>{markers.some((m) => m.date === d) ? "◆" : " "}</small>
            </button>
          ))}
        </div>
        <div className={css.row}>
          <small>
            {ui.tr("Minutes per day · ◆ Deadline · ! Over capacity")}
          </small>
          <button onClick={() => showAll(!all)}>
            {all ? ui.tr("Day view") : ui.tr("All open tasks")}
          </button>
        </div>
      </section>
      {warnings.length > 0 && (
        <details className={css.notice}>
          <summary>
            {ui.num(warnings.length)} {ui.tr("sessions need attention")}
          </summary>
          {warnings.map((b) => (
            <p key={b.id}>
              <button onClick={() => select(b.date)}>
                {b.title} · {ui.day(b.date)}
              </button>{" "}
              {b.due && b.due < b.date
                ? ui.tr("After deadline · ") + ui.day(b.due)
                : ui.tr("Over daily limit")}
            </p>
          ))}
          <p>
            {ui.tr(
              "Adjust availability, shorten the task or move its deadline.",
            )}
          </p>
        </details>
      )}
      <div className={css.columns}>
        <section className={css.panel}>
          <div className={css.row}>
            <h2>
              {all
                ? ui.tr("All open tasks")
                : date === today
                  ? ui.tr("Today")
                  : ui.day(date)}
            </h2>
            {!all && (
              <span>
                {ui.num(used(date))} / {ui.num(capacity(date))}{" "}
                {ui.tr("min")}{" "}
              </span>
            )}
          </div>
          {!all &&
            markers
              .filter((m) => m.date === date)
              .map((m, i) => (
                <p key={i} className={css.deadline}>
                  {ui.tr("◆ Due ·")} {m.title}
                </p>
              ))}
          {status !== "idle" && (
            <Link href="/focus">
              {ui.tr("Return to your")} {ui.tr(status)} {ui.tr("timer →")}
            </Link>
          )}
          {!shown.length && (
            <p className={css.empty}>
              {!all && !capacity(date)
                ? ui.tr("Rest day. Enjoy the break.")
                : ui.tr(
                    "No sessions here yet. Add a task or schedule practice in a learning path.",
                  )}
            </p>
          )}
          {shown.map((b, i) => {
            const doc = docs.find((d) => d.id === b.task?.document);
            return (
              <article key={b.id}>
                <small>
                  {all && ui.day(b.date) + " · "}
                  {ui.time(times[i])} · {ui.num(b.minutes)} {ui.tr("min ·")}{" "}
                  {ui.tr(b.reason)}
                </small>
                <label className={css.task}>
                  <input
                    type="checkbox"
                    checked={b.done}
                    onChange={() => {
                      if (b.task) toggleTodo(b.id);
                      else if (b.path && b.session)
                        void save({
                          paths: toggleSession(
                            profile.paths,
                            b.path.id,
                            b.session.id,
                          ),
                        });
                    }}
                  />
                  <span>{b.title}</span>
                </label>
                {b.due && (
                  <p>
                    {ui.tr("Due")} {ui.day(b.due)}
                    {b.date > b.due ? ui.tr(" · Late") : ""}
                  </p>
                )}
                <div className={css.row}>
                  {b.path && (
                    <Link href={"/paths#path-" + b.path.id}>
                      {b.path.title} ↗
                    </Link>
                  )}
                  {doc && (
                    <a href={"/courses?document=" + doc.id}>{doc.title} ↗</a>
                  )}
                  {b.task?.practice && (
                    <a
                      href={
                        "/practice?topic=" + encodeURIComponent(b.task.practice)
                      }
                    >
                      {ui.tr("Open practice ↗")}
                    </a>
                  )}
                  {b.task?.document && !doc && (
                    <span>{ui.tr("Document unavailable")}</span>
                  )}
                </div>
                <div className={css.row}>
                  {!b.done && (
                    <button
                      className={css.primary}
                      disabled={status !== "idle"}
                      onClick={() => focus(b)}
                    >
                      {ui.tr("▶ Focus ·")} {ui.num(b.minutes)}{" "}
                      {ui.tr("min")}{" "}
                    </button>
                  )}
                  {b.task && (
                    <button onClick={() => open(b.task!)}>
                      {ui.tr("Edit")}
                    </button>
                  )}
                  {b.task && (
                    <button
                      onClick={() => {
                        if (confirm(ui.tr("Delete this task?")))
                          deleteTodo(b.id);
                      }}
                    >
                      {ui.tr("Delete")}{" "}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
        <aside className={css.panel}>
          <h2>{ui.tr("How your plan adapts")}</h2>
          <p>
            {ui.tr("Start around")} {ui.time(start)}
            {ui.tr(
              ". Session times are suggestions. Check off work when you finish it.",
            )}{" "}
          </p>
          <p>
            {ui.tr(
              "Dated practice reserves time first. Tasks with earlier deadlines take priority, then higher priority tasks. Flexible work spreads across nearby days.",
            )}{" "}
          </p>
          <p>
            {ui.tr(
              "Missed work moves to the next available day. A linked path’s deadline also applies to the task.",
            )}{" "}
          </p>
          <Link href="/paths">{ui.tr("Plan practice →")}</Link>
          <Link href="/courses">{ui.tr("Open library →")}</Link>
        </aside>
      </div>
      <dialog
        ref={modal}
        className={css.modal}
        aria-label={
          editor === "hours"
            ? ui.tr("Weekly availability")
            : ui.tr("Planner task")
        }
      >
        <form key={revision} onSubmit={submit}>
          <div className={css.row}>
            <h2>
              {editor === "hours"
                ? ui.tr("Weekly availability")
                : task
                  ? ui.tr("Edit task")
                  : ui.tr("Add task")}
            </h2>
            <button type="button" onClick={() => modal.current?.close()}>
              {ui.tr("Close")}{" "}
            </button>
          </div>
          {editor === "hours" ? (
            <>
              <label>
                {ui.tr("Preferred start")}{" "}
                <input required type="time" name="time" defaultValue={start} />
              </label>
              <p>
                {ui.tr("Minutes available each day. Enter 0 for a rest day.")}
              </p>
              <div className={css.fields}>
                {days
                  .map((_, i) => days[(i + ui.p.firstDay) % 7])
                  .map((d) => (
                    <label key={d}>
                      {ui.tr(d)}
                      <input
                        type="number"
                        required
                        min={0}
                        max={1440}
                        name={d}
                        defaultValue={
                          profile.availability?.[days.indexOf(d)] ??
                          profile.goal
                        }
                      />
                    </label>
                  ))}
              </div>
              <label>
                <input type="checkbox" name="follow" />{" "}
                {ui.tr("Use my daily goal instead (")}
                {ui.num(profile.goal)} {ui.tr("min every day)")}{" "}
              </label>
            </>
          ) : (
            <>
              <label>
                {ui.tr("Task")}{" "}
                <input
                  required
                  name="title"
                  defaultValue={task?.text}
                  maxLength={500}
                  pattern={String.raw`.*\S.*`}
                  placeholder={ui.tr("Practice a guitar progression")}
                />
              </label>
              <div className={css.fields}>
                <label>
                  {ui.tr("Minutes")}{" "}
                  <input
                    type="number"
                    name="minutes"
                    required
                    min={1}
                    max={1440}
                    defaultValue={task?.minutes ?? 25}
                  />
                </label>
                <label>
                  {ui.tr("Priority")}{" "}
                  <select
                    name="priority"
                    defaultValue={task?.priority ?? "Normal"}
                  >
                    {["High", "Normal", "Low"].map((p) => (
                      <option key={p} value={p}>
                        {ui.tr(p)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {ui.tr("Earliest start")}{" "}
                  <DateField
                    type="date"
                    required
                    name="earliest"
                    defaultValue={
                      task?.earliest ?? (date < today ? today : date)
                    }
                  />
                </label>
                <label>
                  {ui.tr("Deadline")}{" "}
                  <DateField
                    name="deadline"
                    type="date"
                    defaultValue={task?.deadline}
                  />
                </label>
              </div>
              <label>
                {ui.tr("Learning path")}{" "}
                <select name="path" defaultValue={task?.path}>
                  <option value="">{ui.tr("Independent task")}</option>
                  {profile.paths.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.tr("Library document")}{" "}
                <select name="document" defaultValue={task?.document}>
                  <option value="">{ui.tr("None")}</option>
                  {task?.document &&
                    !docs.some((d) => d.id === task.document) && (
                      <option value={task.document}>
                        {ui.tr("Unavailable document")}{" "}
                      </option>
                    )}
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.folder && d.folder + " / "}
                      {d.title}
                    </option>
                  ))}
                </select>
              </label>
              {error && <p>{ui.tr(error)}</p>}
            </>
          )}
          <button disabled={pending} className={css.primary}>
            {editor === "hours"
              ? ui.tr("Save availability")
              : ui.tr("Save task")}
          </button>
        </form>
      </dialog>
    </main>
  );
}
