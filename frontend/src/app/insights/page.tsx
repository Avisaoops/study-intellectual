"use client";
import { useLanguage } from "@/context/Language";
import { monthDays } from "@/lib/calendar";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAccount } from "@/context/Account";
import { apiFetch } from "@/lib/api";
import { completion } from "@/lib/paths";
import {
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

const metricNames = ["Focus", "Responses", "Recall"] as const;
const practice = (id: string) => "/practice?topic=" + encodeURIComponent(id);

export default function Insights() {
  const ui = useLanguage();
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
          {ui.tr("Sign in to see your insights")}{" "}
        </Link>
      </main>
    );
  if (error)
    return (
      <main className="p-8" role="alert">
        {ui.tr("Couldn’t load your insights.")}{" "}
        <button onClick={() => refresh()}>{ui.tr("Try again")}</button>
      </main>
    );
  if (!profile || !snapshot)
    return <main className="p-8">{ui.tr("Preparing your insights…")}</main>;
  const {
    data: { today, days, labels },
    items,
    now,
  } = snapshot;
  const date = anchor || today;
  const label = ui.day;
  const hours = (m: number) =>
    ui.rtl
      ? ui.num(m) + " دقیقه"
      : m < 60
        ? m + ui.tr(" min")
        : Math.floor(m / 60) + "h " + (m % 60) + "m";
  const windowDates = (offset: number) =>
    period === "Month" && ui.p.calendar === "persian"
      ? monthDays(date, offset)
      : range(date, period, offset, ui.p.firstDay);
  const dates = windowDates(0);
  const elapsed = dates.filter((d) => d <= today);
  const current = sum(days, elapsed);
  const prior = windowDates(-1);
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
  const weekStart = range(today, "Week", 0, ui.p.firstDay)[0];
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
          ? ui.tr("One card is due. Review it before starting a new topic.")
          : due +
            ui.tr(" cards are due. Review them before starting a new topic."),
      href: "/practice",
    });
  if (weak)
    recs.push({
      text:
        weak.title +
        ui.tr(" is at ") +
        weak.percent +
        ui.tr("%. Try a short written recall round."),
      href: practice(weak.id),
    });
  if (remaining > 0)
    recs.push({
      text:
        ui.tr("Plan a ") +
        Math.min(25, remaining) +
        ui.tr("-minute session toward your daily focus goal."),
      href: "/planner",
    });
  if (!items.length)
    recs.push({
      text: ui.tr(
        "Create a flashcard from a Library note to start tracking recall.",
      ),
      href: "/courses",
    });
  const activePath = profile.paths.find((p) =>
    p.milestones.some((m) => !m.completed),
  );
  if (activePath)
    recs.push({
      text:
        ui.tr("Next in ") +
        activePath.title +
        " · " +
        activePath.milestones.find((m) => !m.completed)?.title,
      href: "/paths#path-" + activePath.id,
    });
  if (!recs.length)
    recs.push({
      text: ui.tr("No cards due. Use the time to test a new topic."),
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
      ? ui.day(date, {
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
        <small>{ui.tr("LEARNING INSIGHTS")}</small>
        <h1>{ui.tr("Your progress")}</h1>
        <p>
          {history.length
            ? history.length +
              ui.tr(" active days · Best streak ") +
              streaks.best +
              ui.tr(" days")
            : ui.tr(
                "Your first focus session or practice round will appear here.",
              )}
        </p>
        <div className={s.streak}>
          <strong>{ui.num(streaks.current)}</strong> {ui.tr("day streak")}{" "}
        </div>
      </header>
      <div className={s.row}>
        <div className={s.tabs}>
          {(["Day", "Week", "Month"] as const).map((p) => (
            <button
              key={ui.tr(p)}
              aria-pressed={p === period}
              onClick={() => jump(date, p)}
            >
              {ui.tr(p)}
            </button>
          ))}
        </div>
        <div className={s.tabs}>
          <button
            aria-label={ui.tr("Previous period")}
            onClick={() => jump(prior[0], period)}
          >
            ‹
          </button>
          <b>{title}</b>
          <button
            aria-label={ui.tr("Next period")}
            disabled={dates.includes(today)}
            onClick={() => jump(windowDates(1)[0], period)}
          >
            ›
          </button>
        </div>
        <button onClick={() => jump(today, period)}>{ui.tr("Today")}</button>
      </div>
      <section className={s.stats} aria-label={ui.tr("Period totals")}>
        {[
          [
            "Focus time",
            hours(current.minutes),
            current.sessions +
              (current.sessions === 1 ? ui.tr(" session") : ui.tr(" sessions")),
          ],
          [
            "Practice accuracy",
            percent(current.correct, current.answers),
            current.correct +
              ui.tr(" of ") +
              current.answers +
              ui.tr(" recalled"),
          ],
          [
            "Delayed recall",
            percent(current.recalled, current.delayed),
            current.delayed +
              (current.delayed === 1
                ? ui.tr(" spaced review")
                : ui.tr(" spaced reviews")),
          ],
          [
            "Quiz average",
            current.quizzes
              ? Math.round(current.scores / current.quizzes) + "%"
              : "—",
            current.quizzes +
              (current.quizzes === 1
                ? ui.tr(" completed quiz")
                : ui.tr(" completed quizzes")),
          ],
        ].map(([name, value, caption]) => (
          <article key={name}>
            <small>{ui.tr(name)}</small>
            <strong>{ui.num(value)}</strong>
            <p>{ui.num(caption)}</p>
          </article>
        ))}
      </section>
      <div className={s.columns}>
        <section className={s.panel}>
          <div className={s.row}>
            <h2>{ui.tr("Study trends")}</h2>
            <div className={s.tabs}>
              {metricNames.map((m) => (
                <button
                  key={ui.tr(m)}
                  aria-pressed={metric === m}
                  onClick={() => change(m)}
                >
                  {ui.tr(m)}
                </button>
              ))}
            </div>
          </div>
          <p>
            {delta === 0
              ? ui.tr("Same focus time as")
              : hours(Math.abs(delta)) +
                (delta > 0 ? ui.tr(" more") : ui.tr(" less")) +
                ui.tr(" focus than")}{" "}
            {ui.tr("the previous")}{" "}
            {ui.rtl ? ui.tr(period) : period.toLowerCase()}
            {elapsed.length !== dates.length ? ui.tr(" to date") : ""}.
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
                  title={ui.num(info)}
                  aria-label={ui.num(info)}
                  aria-pressed={focusDay === d}
                  onClick={() => inspect(d)}
                >
                  <span style={{ height: ((value ?? 0) / max) * 100 + "%" }} />
                  <small>
                    {period === "Month"
                      ? index % 5 === 0
                        ? ui.num(index + 1)
                        : ""
                      : ui.day(d, {
                          weekday: ui.rtl ? "narrow" : "short",
                          timeZone: "UTC",
                        })}
                  </small>
                </button>
              );
            })}
          </div>
          <details>
            <summary>
              {ui.rtl ? "جدول داده‌های نمودار" : "Chart data table"}
            </summary>
            <table>
              <thead>
                <tr>
                  <th>{ui.rtl ? "تاریخ" : "Date"}</th>
                  <th>{ui.tr(metric)}</th>
                </tr>
              </thead>
              <tbody>
                {chart
                  .filter((x) => x.date <= today)
                  .map((x) => (
                    <tr key={x.date}>
                      <th scope="row">{label(x.date)}</th>
                      <td>{ui.num(x.value ?? "—")}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
          <div className={s.detail} aria-live="polite">
            <b>{label(focusDay)}</b>
            <p>
              {detail
                ? hours(detail.minutes) +
                  ui.tr(" focused · ") +
                  detail.answers +
                  ui.tr(" responses · ") +
                  percent(detail.recalled, detail.delayed) +
                  ui.tr(" delayed recall")
                : ui.tr("No completed sessions or practice yet.")}
            </p>
          </div>
          <p>
            {peak
              ? ui.tr("Most focus minutes ended between ") +
                String(peakHour).padStart(2, "0") +
                ui.tr(":00 and ") +
                String(peakHour).padStart(2, "0") +
                ":59. "
              : ""}
            {current.sessions
              ? ui.tr("Average session · ") +
                Math.round(current.minutes / current.sessions) +
                ui.tr(" min.")
              : ""}
          </p>
          <details>
            <summary>{ui.tr("How these numbers work")}</summary>
            <p>
              {ui.tr(
                "Focus counts completed timers synced to your account, grouped by local finish time. Accuracy includes ratings and retries. Delayed recall counts repeat card ratings at least 24 hours apart. Hard, Good and Easy count as recalled. A dash means no observations. Quiz scores come from completed quizzes.",
              )}{" "}
            </p>
          </details>
        </section>
        <aside className={s.panel}>
          <h2>{ui.tr("Next steps")}</h2>
          <small>{ui.tr("Based on your current activity")}</small>
          {recs.slice(0, 3).map((r) => (
            <Link className={s.tip} key={r.href} href={r.href}>
              {ui.num(r.text)} →
            </Link>
          ))}
          <h3>{ui.tr("Daily goal")}</h3>
          <progress max={profile.goal} value={days[today]?.minutes ?? 0} />
          <p>
            {ui.num(days[today]?.minutes ?? 0)} {ui.tr("of")}{" "}
            {ui.num(profile.goal)} {ui.tr("min today")}{" "}
          </p>
        </aside>
      </div>
      <section className={s.panel}>
        <div className={s.row}>
          <h2>{ui.tr("Activity calendar")}</h2>
          <small>{ui.tr("Last 16 weeks · Select a day to explore")}</small>
        </div>
        <div className={s.heat}>
          {["M", "T", "W", "T", "F", "S", "S"].map((x, i) => (
            <small key={i}>{ui.day(heat[i], { weekday: "narrow" })}</small>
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
                title={ui.num(info)}
                aria-label={ui.num(info)}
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
          {ui.tr(
            "More color means more activity. Each focus minute adds 1 point, each response 3 and each completed quiz 5.",
          )}{" "}
        </p>
      </section>
      <div className={s.pair}>
        <section className={s.panel}>
          <h2>{ui.tr("Topic performance")}</h2>
          <p>
            {title} {ui.tr("· Accuracy and response count")}
          </p>
          {strongest && weakest && strongest.rate > weakest.rate && (
            <div className={s.detail}>
              <p>
                {ui.tr("Strongest ·")} {strongest.title} (
                {ui.num(percent(strongest.correct, strongest.total))})
              </p>
              <p>
                {ui.tr("Lowest accuracy ·")} {weakest.title} (
                {ui.num(percent(weakest.correct, weakest.total))})
              </p>
              <small>
                {ui.tr("Compared topics with at least three responses.")}
              </small>
            </div>
          )}
          {!ranked.length && (
            <Link href="/practice">
              {ui.tr("Practice to compare topics →")}
            </Link>
          )}
          {ranked
            .filter((t) => archive || !t.id.startsWith("archived:"))
            .map((t) => (
              <div key={t.id}>
                <div className={s.row}>
                  <b>{t.title}</b>
                  <span>
                    {ui.num(percent(t.correct, t.total))} · {ui.num(t.total)}{" "}
                    {t.total === 1 ? ui.tr("answer") : ui.tr("answers")}
                  </span>
                </div>
                <progress max={t.total} value={t.correct} />
                <small>
                  {t.id.startsWith("archived:") ? ui.tr("Archived · ") : ""}
                  {t.total < 3
                    ? ui.tr("Early result")
                    : t.rate < 0.7
                      ? ui.tr("Needs attention")
                      : t.rate >= 0.85
                        ? ui.tr("Strong")
                        : ui.tr("Developing")}
                </small>
              </div>
            ))}
          {ranked.some((t) => t.id.startsWith("archived:")) && (
            <button onClick={() => showArchive(!archive)}>
              {archive ? ui.tr("Hide") : ui.tr("Show")}{" "}
              {ui.tr("archived topics")}{" "}
            </button>
          )}
        </section>
        <section className={s.panel}>
          <h2>{ui.tr("Current mastery")}</h2>
          <p>
            {ui.tr(
              "Last five responses per item, across all dates. Select a topic to practice.",
            )}{" "}
          </p>
          {topics.map((t) => (
            <Link key={t.id} href={practice(t.id)}>
              <div className={s.row}>
                <b>{t.title}</b>
                <span>{t.count ? t.percent + "%" : ui.tr("New")}</span>
              </div>
              <progress value={t.percent} max={100} />
              <small>
                {t.solid
                  ? ui.tr("Mastered")
                  : t.weak
                    ? ui.tr("Needs attention")
                    : t.count
                      ? ui.tr("Learning")
                      : ui.tr("Unrated")}{" "}
                →
              </small>
            </Link>
          ))}
          {!topics.length && (
            <Link href="/courses">{ui.tr("Add learning material →")}</Link>
          )}
        </section>
      </div>
      <section className={s.panel}>
        <h2>{ui.tr("Learning paths")}</h2>
        {profile.paths.map((p) => {
          const c = completion(p);
          return (
            <Link key={p.id} href={"/paths#path-" + p.id}>
              <div className={s.row}>
                <b>{p.title}</b>
                <span>
                  {ui.num(c.count)} / {ui.num(c.total)} {ui.tr("milestones ·")}{" "}
                  {p.sessions.filter((x) => x.completed).length}{" "}
                  {ui.tr("sessions done")}{" "}
                </span>
              </div>
              <progress value={c.percent} max={100} />
            </Link>
          );
        })}
        {!profile.paths.length && (
          <Link href="/paths">
            {ui.tr("Create your first learning path →")}
          </Link>
        )}
      </section>
      <section className={s.panel}>
        <h2>{ui.tr("Achievements")}</h2>
        <p>
          {ui.tr(
            "Streaks count consecutive local days with completed focus, practice or quizzes. Today stays open until midnight.",
          )}{" "}
        </p>
        <div className={s.awards}>
          {awards.map(([name, rule, done]) => (
            <div key={name} data-earned={done}>
              <small>{done ? ui.tr("✓ Earned") : ui.tr("Locked")}</small>
              <h3>{ui.tr(name)}</h3>
              <p>{ui.tr(rule)}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
