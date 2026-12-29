export function mastery(items: { hits: number[]; mistake: boolean }[]) {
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

export type Period = "Day" | "Week" | "Month";
export type Day = {
  minutes: number;
  sessions: number;
  answers: number;
  correct: number;
  delayed: number;
  recalled: number;
  quizzes: number;
  scores: number;
  topics: Record<string, [number, number]>;
  hours: number[];
};
export type Data = {
  today: string;
  days: Record<string, Day>;
  labels: Record<string, string>;
};
export type Material = {
  group: string;
  course: string;
  topic: string;
  hits: number[];
  mistake: boolean;
  due: string | null;
};
export const percent = (n: number, total: number) =>
  total ? Math.round((n * 100) / total) + "%" : "—";
export const dateOf = (key: string) => new Date(key + "T12:00:00Z");
const iso = (date: Date) => date.toISOString().slice(0, 10);
export function move(key: string, days: number) {
  const date = dateOf(key);
  date.setUTCDate(date.getUTCDate() + days);
  return iso(date);
}
export function range(
  anchor: string,
  period: Period,
  offset = 0,
  firstDay = 0,
) {
  const date = dateOf(anchor);
  if (period === "Week")
    date.setUTCDate(
      date.getUTCDate() - ((date.getUTCDay() + 6 - firstDay) % 7) + 7 * offset,
    );
  if (period === "Month") date.setUTCMonth(date.getUTCMonth() + offset, 1);
  if (period === "Day") date.setUTCDate(date.getUTCDate() + offset);
  const count =
    period === "Month"
      ? new Date(
          Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
        ).getUTCDate()
      : period === "Week"
        ? 7
        : 1;
  return Array.from({ length: count }, (_, i) => move(iso(date), i));
}
export function sum(days: Data["days"], dates: string[]) {
  const result: Day = {
    minutes: 0,
    sessions: 0,
    answers: 0,
    correct: 0,
    delayed: 0,
    recalled: 0,
    quizzes: 0,
    scores: 0,
    topics: {},
    hours: Array(24).fill(0),
  };
  for (const d of dates) {
    const row = days[d];
    if (!row) continue;
    for (const field of [
      "minutes",
      "sessions",
      "answers",
      "correct",
      "delayed",
      "recalled",
      "quizzes",
      "scores",
    ] as const)
      result[field] += row[field];
    for (const [key, [right, total]] of Object.entries(row.topics)) {
      const pair = (result.topics[key] ??= [0, 0]);
      pair[0] += right;
      pair[1] += total;
    }
    row.hours.forEach((v, i) => (result.hours[i] += v));
  }
  return result;
}
export function streak(keys: string[], today: string) {
  let best = 0,
    current = 0,
    last = "";
  for (const d of [...new Set(keys)].filter((d) => d <= today).sort()) {
    current = last && move(last, 1) === d ? current + 1 : 1;
    best = Math.max(best, current);
    last = d;
  }
  return { best, current: last >= move(today, -1) ? current : 0 };
}
