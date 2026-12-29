import type { Profile } from "@/context/Account";
import type { FocusTodo } from "@/context/FocusSanctuaryContext";
import type { Path, Session } from "./paths";

export const localDay = () => new Date().toLocaleDateString("sv-SE");
export const asDate = (date: string) => new Date(date + "T12:00:00Z");
export function shift(date: string, n: number) {
  const d = asDate(date);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekday = (date: string) => (asDate(date).getUTCDay() + 6) % 7;
export type Block = {
  id: string;
  title: string;
  minutes: number;
  date: string;
  due?: string;
  done: boolean;
  task?: FocusTodo;
  path?: Path;
  session?: Session;
  reason: string;
};
export function schedule(profile: Profile, today: string) {
  const limits =
    profile.availability?.length === 7
      ? profile.availability
      : (Array(7).fill(profile.goal) as number[]);
  const peak = Math.max(...limits);
  const capacity = (date: string) => limits[weekday(date)];
  const load = new Map<string, number>();
  const used = (date: string) => load.get(date) ?? 0;
  const blocks: Block[] = [];
  function place(block: Block) {
    load.set(block.date, used(block.date) + block.minutes);
    blocks.push(block);
  }
  const waiting: Block[] = [];
  const paths = new Map(profile.paths.map((p) => [p.id, p]));
  for (const path of profile.paths) {
    for (const session of path.sessions) {
      const missed = !session.completed && session.date < today;
      const block = {
        path,
        session,
        id: path.id + session.id,
        title: session.title,
        minutes: session.minutes,
        done: session.completed,
        date: session.completed ? session.finished ?? session.date : session.date,
        due: session.date,
        reason: missed ? "Missed practice" : "Scheduled practice",
      };
      if (missed) waiting.push(block);
      else place(block);
    }
  }
  for (const task of profile.tasks) {
    // Legacy completed tasks have no reliable calendar date.
    if (task.completed && !task.finished) continue;
    const path = task.path ? paths.get(task.path) : undefined;
    const due = [task.deadline, path?.deadline]
      .filter((x): x is string => !!x)
      .sort()[0];
    const block = {
      task,
      path,
      id: task.id,
      title: task.text,
      minutes: task.minutes ?? 25,
      done: task.completed,
      date: task.finished || task.earliest || today,
      due,
      reason: (task.priority ?? "Normal") + " priority",
    };
    if (task.completed) place(block);
    else waiting.push(block);
  }
  // Earliest deadline first. Break ties by priority, then fit larger tasks first.
  const rank = (b: Block) =>
    b.task?.priority === "Low" ? 2 : b.task?.priority === "High" ? 0 : 1;
  waiting.sort(
    (a, b) =>
      (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
      rank(a) - rank(b) ||
      b.minutes - a.minutes,
  );
  const next = new Map<number, string>();
  for (const b of waiting) {
    const start = b.date > today ? b.date : today;
    const size = Math.min(peak, b.minutes);
    let date = start;
    const cursor = next.get(size);
    if (cursor && cursor > date) date = cursor;
    // A full week always has at least one usable day. Oversized blocks
    // stay intact on a peak day and are explicitly marked over capacity.
    while (capacity(date) - used(date) < size) date = shift(date, 1);
    if (start === today) next.set(size, date);
    let best = date;
    // Balance the first three days, preserving the earliest fit on ties.
    for (let i = 1; i <= 2; i++) {
      const option = shift(date, i);
      if (b.due && option > b.due) break;
      if (
        capacity(option) - used(option) >= size &&
        used(option) / capacity(option) < used(best) / capacity(best)
      )
        best = option;
    }
    place({ ...b, date: best });
  }
  return {
    blocks: blocks.sort((a, b) => a.date.localeCompare(b.date)),
    capacity,
    used,
  };
}
