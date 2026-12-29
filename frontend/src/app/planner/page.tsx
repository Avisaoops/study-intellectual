"use client";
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
import { toggleSession, dateLabel } from "@/lib/paths";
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
  if (loading || !today) return <main>Preparing your week…</main>;
  if (!profile || !plan)
    return (
      <main className="p-8">
        <Link className="account-action" href="/login">
          Sign in to plan your week
        </Link>
      </main>
    );
  const { blocks, used, capacity } = plan;
  const date = selected || today;
  const monday = shift(date, -weekday(date));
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
        alert("Choose at least one study day.");
        return;
      }
      if (await save({ availability, preferred_time: get("time") }))
        modal.current?.close();
      return;
    }
    const earliest = get("earliest");
    const deadline = get("deadline") || undefined;
    if (deadline && deadline < earliest) {
      alert("Choose a deadline on or after the earliest start.");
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
        <small>LEARNING PLANNER</small>
        <h1>Your week</h1>
        <p>
          {minutes} minutes planned · {weekItems.filter((b) => b.done).length}{" "}
          of {weekItems.length} sessions complete
        </p>
        <div className={css.row}>
          <button className={css.primary} onClick={() => open("new")}>
            ＋ Add task
          </button>
          <button onClick={() => open("hours")}>Availability</button>
        </div>
      </header>
      <section className={css.panel}>
        <div className={css.row}>
          <h2>
            {dateLabel(monday)} – {dateLabel(week[6])}
          </h2>
          <div className={css.row}>
            <button
              aria-label="Previous week"
              onClick={() => select(shift(date, -7))}
            >
              ‹
            </button>
            <button onClick={() => select(today)}>Today</button>
            <button
              aria-label="Next week"
              onClick={() => select(shift(date, 7))}
            >
              ›
            </button>
            <input
              aria-label="Jump to date"
              type="date"
              min="1900-01-01"
              max="9998-12-31"
              value={date}
              onChange={(e) => {
                if (e.target.value && e.target.validity.valid)
                  select(e.target.value);
              }}
            />
          </div>
        </div>
        <div className={css.week}>
          {week.map((d, i) => (
            <button
              key={d}
              aria-label={dateLabel(d) + ", " + used(d) + " minutes"}
              aria-pressed={!all && date === d}
              aria-current={d === today ? "date" : undefined}
              onClick={() => select(d)}
            >
              {days[i]}
              <strong>{Number(d.slice(-2))}</strong>
              <progress max={capacity(d) || 1} value={used(d)} />
              <span>
                {used(d) || (!capacity(d) && "Off") || "–"}
                {used(d) > capacity(d) ? "!" : ""}
              </span>
              <small>{markers.some((m) => m.date === d) ? "◆" : " "}</small>
            </button>
          ))}
        </div>
        <div className={css.row}>
          <small>Minutes per day · ◆ Deadline · ! Over capacity</small>
          <button onClick={() => showAll(!all)}>
            {all ? "Day view" : "All open tasks"}
          </button>
        </div>
      </section>
      {warnings.length > 0 && (
        <details className={css.notice}>
          <summary>{warnings.length} sessions need attention</summary>
          {warnings.map((b) => (
            <p key={b.id}>
              <button onClick={() => select(b.date)}>
                {b.title} · {dateLabel(b.date)}
              </button>{" "}
              {b.due && b.due < b.date
                ? "After deadline · " + dateLabel(b.due)
                : "Over daily limit"}
            </p>
          ))}
          <p>Adjust availability, shorten the task or move its deadline.</p>
        </details>
      )}
      <div className={css.columns}>
        <section className={css.panel}>
          <div className={css.row}>
            <h2>
              {all
                ? "All open tasks"
                : date === today
                  ? "Today"
                  : dateLabel(date)}
            </h2>
            {!all && (
              <span>
                {used(date)} / {capacity(date)} min
              </span>
            )}
          </div>
          {!all &&
            markers
              .filter((m) => m.date === date)
              .map((m, i) => (
                <p key={i} className={css.deadline}>
                  ◆ Due · {m.title}
                </p>
              ))}
          {status !== "idle" && (
            <Link href="/focus">Return to your {status} timer →</Link>
          )}
          {!shown.length && (
            <p className={css.empty}>
              {!all && !capacity(date)
                ? "Rest day. Enjoy the break."
                : "No sessions here yet. Add a task or schedule practice in a learning path."}
            </p>
          )}
          {shown.map((b, i) => {
            const doc = docs.find((d) => d.id === b.task?.document);
            return (
              <article key={b.id}>
                <small>
                  {all && dateLabel(b.date) + " · "}
                  {times[i]} · {b.minutes} min · {b.reason}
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
                    Due {dateLabel(b.due)}
                    {b.date > b.due ? " · Late" : ""}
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
                  {b.task?.practice && <a href={"/practice?topic="+encodeURIComponent(b.task.practice)}>Open practice ↗</a>}
                  {b.task?.document && !doc && (
                    <span>Document unavailable</span>
                  )}
                </div>
                <div className={css.row}>
                  {!b.done && (
                    <button
                      className={css.primary}
                      disabled={status !== "idle"}
                      onClick={() => focus(b)}
                    >
                      ▶ Focus · {b.minutes} min
                    </button>
                  )}
                  {b.task && (
                    <button onClick={() => open(b.task!)}>Edit</button>
                  )}
                  {b.task && (
                    <button
                      onClick={() => {
                        if (confirm("Delete this task?")) deleteTodo(b.id);
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
        <aside className={css.panel}>
          <h2>How your plan adapts</h2>
          <p>
            Start around {start}. Session times are suggestions. Check off work
            when you finish it.
          </p>
          <p>
            Dated practice reserves time first. Tasks with earlier deadlines
            take priority, then higher priority tasks. Flexible work spreads
            across nearby days.
          </p>
          <p>
            Missed work moves to the next available day. A linked path’s
            deadline also applies to the task.
          </p>
          <Link href="/paths">Plan practice →</Link>
          <Link href="/courses">Open library →</Link>
        </aside>
      </div>
      <dialog
        ref={modal}
        className={css.modal}
        aria-label={editor === "hours" ? "Weekly availability" : "Planner task"}
      >
        <form key={revision} onSubmit={submit}>
          <div className={css.row}>
            <h2>
              {editor === "hours"
                ? "Weekly availability"
                : task
                  ? "Edit task"
                  : "Add task"}
            </h2>
            <button type="button" onClick={() => modal.current?.close()}>
              Close
            </button>
          </div>
          {editor === "hours" ? (
            <>
              <label>
                Preferred start
                <input required type="time" name="time" defaultValue={start} />
              </label>
              <p>Minutes available each day. Enter 0 for a rest day.</p>
              <div className={css.fields}>
                {days.map((d, i) => (
                  <label key={d}>
                    {d}
                    <input
                      type="number"
                      required
                      min={0}
                      max={1440}
                      name={d}
                      defaultValue={profile.availability?.[i] ?? profile.goal}
                    />
                  </label>
                ))}
              </div>
              <label>
                <input type="checkbox" name="follow" /> Use my daily goal
                instead ({profile.goal} min every day)
              </label>
            </>
          ) : (
            <>
              <label>
                Task
                <input
                  required
                  name="title"
                  defaultValue={task?.text}
                  maxLength={500}
                  pattern={String.raw`.*\S.*`}
                  placeholder="Practice a guitar progression"
                />
              </label>
              <div className={css.fields}>
                <label>
                  Minutes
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
                  Priority
                  <select
                    name="priority"
                    defaultValue={task?.priority ?? "Normal"}
                  >
                    {["High", "Normal", "Low"].map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Earliest start
                  <input
                    type="date"
                    required
                    name="earliest"
                    defaultValue={
                      task?.earliest ?? (date < today ? today : date)
                    }
                  />
                </label>
                <label>
                  Deadline
                  <input
                    name="deadline"
                    type="date"
                    defaultValue={task?.deadline}
                  />
                </label>
              </div>
              <label>
                Learning path
                <select name="path" defaultValue={task?.path}>
                  <option value="">Independent task</option>
                  {profile.paths.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Library document
                <select name="document" defaultValue={task?.document}>
                  <option value="">None</option>
                  {task?.document &&
                    !docs.some((d) => d.id === task.document) && (
                      <option value={task.document}>
                        Unavailable document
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
              {error && <p>{error}</p>}
            </>
          )}
          <button disabled={pending} className={css.primary}>
            {editor === "hours" ? "Save availability" : "Save task"}
          </button>
        </form>
      </dialog>
    </main>
  );
}
