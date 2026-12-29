"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAccount } from "@/context/Account";
import { apiFetch } from "@/lib/api";
import { completion } from "@/lib/paths";
import {
  dateOf,
  mastery,
  move,
  percent,
  range,
  streak,
  sum,
  type Data,
  type Material,
  type Period,
} from "@/lib/insights";
import s from "./insights.module.css";

const label = (key: string) =>
  dateOf(key).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const hours = (m: number) =>
  m < 60 ? m + " min" : Math.floor(m / 60) + "h " + (m % 60) + "m";
const metricNames = ["Focus", "Responses", "Recall"] as const;
const practice = (id: string) => "/practice?topic=" + encodeURIComponent(id);

export default function Insights() {
  const { profile, loading } = useAccount();
  const [snapshot, setSnapshot] = useState<{
    data: Data;
    items: Material[];
    now: number;
  }>();
  const [error, warn] = useState(false);
  const [period, choose] = useState<Period>("Week");
  const [anchor, go] = useState("");
  const [selected, inspect] = useState("");
  const [metric, change] = useState<(typeof metricNames)[number]>("Focus");
  const [archive, showArchive] = useState(false);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    try {
      const [data, items] = await Promise.all([
        apiFetch<Data>("/insights/?tz=" + encodeURIComponent(zone), { signal }),
        apiFetch<Material[]>("/practice/?summary=1", { signal }),
      ]);
      if (!signal?.aborted) {
        setSnapshot({ data, items, now: Date.now() });
        warn(false);
      }
    } catch {
      if (!signal?.aborted) warn(true);
    }
  }, []);
  const user = profile?.user_id;
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const reload = () => {
      if (!document.hidden) void refresh(controller.signal);
    };
    reload();
    const tick = setInterval(reload, 300000);
    window.addEventListener("focus", reload);
    return () => {
      clearInterval(tick);
      controller.abort();
      window.removeEventListener("focus", reload);
    };
  }, [user, refresh]);
  if (!loading && !profile)
    return (
      <main className="p-8">
        <Link className="account-action" href="/login">
          Sign in to see your insights
        </Link>
      </main>
    );
  if (error)
    return (
      <main className="p-8" role="alert">
        Couldn’t load your insights.{" "}
        <button onClick={() => refresh()}>Try again</button>
      </main>
    );
  if (!profile || !snapshot)
    return <main className="p-8">Preparing your insights…</main>;
  const {
    data: { today, days, labels },
    items,
    now,
  } = snapshot;
  const date = anchor || today;
  const dates = range(date, period);
  const elapsed = dates.filter((d) => d <= today);
  const current = sum(days, elapsed);
  const prior = range(date, period, -1);
  const previous = sum(
    days,
    elapsed.length === dates.length ? prior : prior.slice(0, elapsed.length),
  );
  const delta = current.minutes - previous.minutes;
  const focusDay =
    selected && elapsed.includes(selected)
      ? selected
      : (elapsed.at(-1) ?? today);
  const detail = days[focusDay];
  const history = Object.keys(days).filter((d) => d <= today);
  const lifetime = sum(days, history);
  const streaks = streak(history, today);
  const groups = new Map<string, Material[]>();
  for (const item of items) {
    if (!groups.has(item.group)) groups.set(item.group, []);
    groups.get(item.group)!.push(item);
  }
  const topics = Array.from(groups, ([id, rows]) => ({
    id,
    title: rows[0].course + " · " + rows[0].topic,
    ...mastery(rows),
  })).sort((a, b) => a.percent - b.percent);
  const due = items.filter((i) => i.due && Date.parse(i.due) <= now).length;
  const weak = topics.find((t) => t.weak);
  const ranked = Object.entries(current.topics)
    .map(([id, [correct, total]]) => ({
      id,
      title: labels[id],
      correct,
      total,
      rate: correct / total,
    }))
    .sort((a, b) => a.rate - b.rate || b.total - a.total);
  const peak = Math.max(...current.hours);
  const peakHour = current.hours.indexOf(peak);
  const weekStart = range(today, "Week")[0];
  const heat = Array.from({ length: 112 }, (_, i) => move(weekStart, i - 105));
  const comparable = ranked.filter(
    (t) => t.total >= 3 && !t.id.startsWith("archived:"),
  );
  const strongest = comparable.at(-1);
  const weakest = comparable[0];
  const remaining = profile.goal - (days[today]?.minutes ?? 0);
  const recs: { text: string; href: string }[] = [];
  if (due)
    recs.push({
      text:
        due === 1
          ? "One card is due. Review it before starting a new topic."
          : due + " cards are due. Review them before starting a new topic.",
      href: "/practice",
    });
  if (weak)
    recs.push({
      text:
        weak.title +
        " is at " +
        weak.percent +
        "%. Try a short written recall round.",
      href: practice(weak.id),
    });
  if (remaining > 0)
    recs.push({
      text:
        "Plan a " +
        Math.min(25, remaining) +
        "-minute session toward your daily focus goal.",
      href: "/planner",
    });
  if (!items.length)
    recs.push({
      text: "Create a flashcard from a Library note to start tracking recall.",
      href: "/courses",
    });
  const activePath = profile.paths.find((p) =>
    p.milestones.some((m) => !m.completed),
  );
  if (activePath)
    recs.push({
      text:
        "Next in " +
        activePath.title +
        " · " +
        activePath.milestones.find((m) => !m.completed)?.title,
      href: "/paths#path-" + activePath.id,
    });
  if (!recs.length)
    recs.push({
      text: "No cards due. Use the time to test a new topic.",
      href: "/practice",
    });
  const awards: [string, string, boolean][] = [
    ["First steps", "One active day", history.length > 0],
    ["In rhythm", "3 consecutive days", streaks.best >= 3],
    ["Deep roots", "5 focus hours", lifetime.minutes >= 300],
    ["Curious mind", "50 responses", lifetime.answers >= 50],
    ["Returning learner", "10 delayed recalls", lifetime.recalled >= 10],
  ];
  function jump(d: string, p: Period) {
    go(d);
    choose(p);
    inspect("");
  }
  const chart = dates.map((d) => {
    const row = days[d];
    return {
      date: d,
      value:
        metric === "Focus"
          ? (row?.minutes ?? 0)
          : metric === "Responses"
            ? (row?.answers ?? 0)
            : row?.delayed
              ? Math.round((row.recalled * 100) / row.delayed)
              : null,
    };
  });
  const max =
    metric === "Recall" ? 100 : Math.max(1, ...chart.map((p) => p.value ?? 0));
  const title =
    period === "Month"
      ? dateOf(date).toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        })
      : period === "Week"
        ? label(dates[0]) + " – " + label(dates[6])
        : label(date);
  return (
    <main className={s.root}>
      <header className={s.hero}>
        <small>LEARNING INSIGHTS</small>
        <h1>Your progress</h1>
        <p>
          {history.length
            ? history.length +
              " active days · Best streak " +
              streaks.best +
              " days"
            : "Your first focus session or practice round will appear here."}
        </p>
        <div className={s.streak}>
          <strong>{streaks.current}</strong> day streak
        </div>
      </header>
      <div className={s.row}>
        <div className={s.tabs}>
          {(["Day", "Week", "Month"] as const).map((p) => (
            <button
              key={p}
              aria-pressed={p === period}
              onClick={() => jump(date, p)}
            >
              {p}
            </button>
          ))}
        </div>
        <div className={s.tabs}>
          <button
            aria-label="Previous period"
            onClick={() => jump(prior[0], period)}
          >
            ‹
          </button>
          <b>{title}</b>
          <button
            aria-label="Next period"
            disabled={dates.includes(today)}
            onClick={() => jump(range(date, period, 1)[0], period)}
          >
            ›
          </button>
        </div>
        <button onClick={() => jump(today, period)}>Today</button>
      </div>
      <section className={s.stats} aria-label="Period totals">
        {[
          [
            "Focus time",
            hours(current.minutes),
            current.sessions +
              (current.sessions === 1 ? " session" : " sessions"),
          ],
          [
            "Practice accuracy",
            percent(current.correct, current.answers),
            current.correct + " of " + current.answers + " recalled",
          ],
          [
            "Delayed recall",
            percent(current.recalled, current.delayed),
            current.delayed +
              (current.delayed === 1 ? " spaced review" : " spaced reviews"),
          ],
          [
            "Quiz average",
            current.quizzes
              ? Math.round(current.scores / current.quizzes) + "%"
              : "—",
            current.quizzes +
              (current.quizzes === 1
                ? " completed quiz"
                : " completed quizzes"),
          ],
        ].map(([name, value, caption]) => (
          <article key={name}>
            <small>{name}</small>
            <strong>{value}</strong>
            <p>{caption}</p>
          </article>
        ))}
      </section>
      <div className={s.columns}>
        <section className={s.panel}>
          <div className={s.row}>
            <h2>Study trends</h2>
            <div className={s.tabs}>
              {metricNames.map((m) => (
                <button
                  key={m}
                  aria-pressed={metric === m}
                  onClick={() => change(m)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <p>
            {delta === 0
              ? "Same focus time as"
              : hours(Math.abs(delta)) +
                (delta > 0 ? " more" : " less") +
                " focus than"}{" "}
            the previous {period.toLowerCase()}
            {elapsed.length !== dates.length ? " to date" : ""}.
          </p>
          <div className={s.chart} aria-label={metric + " chart"}>
            {chart.map(({ date: d, value }, index) => {
              const info =
                label(d) +
                " · " +
                (value === null
                  ? "No delayed reviews"
                  : value +
                    (metric === "Focus"
                      ? " min"
                      : metric === "Recall"
                        ? "%"
                        : " responses"));
              return (
                <button
                  key={d}
                  disabled={d > today}
                  title={info}
                  aria-label={info}
                  aria-pressed={focusDay === d}
                  onClick={() => inspect(d)}
                >
                  <span style={{ height: ((value ?? 0) / max) * 100 + "%" }} />
                  <small>
                    {period === "Month"
                      ? index % 5 === 0
                        ? index + 1
                        : ""
                      : dateOf(d).toLocaleDateString("en-US", {
                          weekday: "short",
                          timeZone: "UTC",
                        })}
                  </small>
                </button>
              );
            })}
          </div>
          <div className={s.detail} aria-live="polite">
            <b>{label(focusDay)}</b>
            <p>
              {detail
                ? hours(detail.minutes) +
                  " focused · " +
                  detail.answers +
                  " responses · " +
                  percent(detail.recalled, detail.delayed) +
                  " delayed recall"
                : "No completed sessions or practice yet."}
            </p>
          </div>
          <p>
            {peak
              ? "Most focus minutes ended between " +
                String(peakHour).padStart(2, "0") +
                ":00 and " +
                String(peakHour).padStart(2, "0") +
                ":59. "
              : ""}
            {current.sessions
              ? "Average session · " +
                Math.round(current.minutes / current.sessions) +
                " min."
              : ""}
          </p>
          <details>
            <summary>How these numbers work</summary>
            <p>
              Focus counts completed timers synced to your account, grouped by
              local finish time. Accuracy includes ratings and retries. Delayed
              recall counts repeat card ratings at least 24 hours apart. Hard,
              Good and Easy count as recalled. A dash means no observations.
              Quiz scores come from completed quizzes.
            </p>
          </details>
        </section>
        <aside className={s.panel}>
          <h2>Next steps</h2>
          <small>Based on your current activity</small>
          {recs.slice(0, 3).map((r) => (
            <Link className={s.tip} key={r.href} href={r.href}>
              {r.text} →
            </Link>
          ))}
          <h3>Daily goal</h3>
          <progress max={profile.goal} value={days[today]?.minutes ?? 0} />
          <p>
            {days[today]?.minutes ?? 0} of {profile.goal} min today
          </p>
        </aside>
      </div>
      <section className={s.panel}>
        <div className={s.row}>
          <h2>Activity calendar</h2>
          <small>Last 16 weeks · Select a day to explore</small>
        </div>
        <div className={s.heat}>
          {["M", "T", "W", "T", "F", "S", "S"].map((x, i) => (
            <small key={i}>{x}</small>
          ))}
          {heat.map((d) => {
            const row = days[d];
            const weight = row
              ? row.minutes + row.answers * 3 + row.quizzes * 5
              : 0;
            const info =
              label(d) +
              " · " +
              (row
                ? row.minutes +
                  " minutes, " +
                  row.answers +
                  " responses, " +
                  row.quizzes +
                  " quizzes"
                : "No activity");
            return (
              <button
                key={d}
                title={info}
                aria-label={info}
                aria-current={d === today ? "date" : undefined}
                disabled={d > today}
                style={{
                  background:
                    "color-mix(in srgb,var(--accent) " +
                    (weight >= 60
                      ? 100
                      : weight >= 30
                        ? 74
                        : weight >= 10
                          ? 48
                          : weight
                            ? 26
                            : 0) +
                    "%,var(--soft))",
                }}
                onClick={() => {
                  jump(d, "Day");
                  window.scrollTo(0, 0);
                }}
              />
            );
          })}
        </div>
        <p>
          More color means more activity. Each focus minute adds 1 point, each
          response 3 and each completed quiz 5.
        </p>
      </section>
      <div className={s.pair}>
        <section className={s.panel}>
          <h2>Topic performance</h2>
          <p>{title} · Accuracy and response count</p>
          {strongest && weakest && strongest.rate > weakest.rate && (
            <div className={s.detail}>
              <p>
                Strongest · {strongest.title} (
                {percent(strongest.correct, strongest.total)})
              </p>
              <p>
                Lowest accuracy · {weakest.title} (
                {percent(weakest.correct, weakest.total)})
              </p>
              <small>Compared topics with at least three responses.</small>
            </div>
          )}
          {!ranked.length && (
            <Link href="/practice">Practice to compare topics →</Link>
          )}
          {ranked
            .filter((t) => archive || !t.id.startsWith("archived:"))
            .map((t) => (
              <div key={t.id}>
                <div className={s.row}>
                  <b>{t.title}</b>
                  <span>
                    {percent(t.correct, t.total)} · {t.total}{" "}
                    {t.total === 1 ? "answer" : "answers"}
                  </span>
                </div>
                <progress max={t.total} value={t.correct} />
                <small>
                  {t.id.startsWith("archived:") ? "Archived · " : ""}
                  {t.total < 3
                    ? "Early result"
                    : t.rate < 0.7
                      ? "Needs attention"
                      : t.rate >= 0.85
                        ? "Strong"
                        : "Developing"}
                </small>
              </div>
            ))}
          {ranked.some((t) => t.id.startsWith("archived:")) && (
            <button onClick={() => showArchive(!archive)}>
              {archive ? "Hide" : "Show"} archived topics
            </button>
          )}
        </section>
        <section className={s.panel}>
          <h2>Current mastery</h2>
          <p>
            Last five responses per item, across all dates. Select a topic to
            practice.
          </p>
          {topics.map((t) => (
            <Link key={t.id} href={practice(t.id)}>
              <div className={s.row}>
                <b>{t.title}</b>
                <span>{t.count ? t.percent + "%" : "New"}</span>
              </div>
              <progress value={t.percent} max={100} />
              <small>
                {t.solid
                  ? "Mastered"
                  : t.weak
                    ? "Needs attention"
                    : t.count
                      ? "Learning"
                      : "Unrated"}{" "}
                →
              </small>
            </Link>
          ))}
          {!topics.length && (
            <Link href="/courses">Add learning material →</Link>
          )}
        </section>
      </div>
      <section className={s.panel}>
        <h2>Learning paths</h2>
        {profile.paths.map((p) => {
          const c = completion(p);
          return (
            <Link key={p.id} href={"/paths#path-" + p.id}>
              <div className={s.row}>
                <b>{p.title}</b>
                <span>
                  {c.count} / {c.total} milestones ·{" "}
                  {p.sessions.filter((x) => x.completed).length} sessions done
                </span>
              </div>
              <progress value={c.percent} max={100} />
            </Link>
          );
        })}
        {!profile.paths.length && (
          <Link href="/paths">Create your first learning path →</Link>
        )}
      </section>
      <section className={s.panel}>
        <h2>Achievements</h2>
        <p>
          Streaks count consecutive local days with completed focus, practice or
          quizzes. Today stays open until midnight.
        </p>
        <div className={s.awards}>
          {awards.map(([name, rule, done]) => (
            <div key={name} data-earned={done}>
              <small>{done ? "✓ Earned" : "Locked"}</small>
              <h3>{name}</h3>
              <p>{rule}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
