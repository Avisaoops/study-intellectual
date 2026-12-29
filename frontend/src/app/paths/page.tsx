"use client";
import { useLanguage, DateField } from "@/context/Language";
import { FormEvent, useRef, useState } from "react";
import Link from "next/link";
import { useAccount } from "@/context/Account";
import { completion, newPath, Path, toggleSession } from "@/lib/paths";

const fields = {
  path: "learning path",
  milestones: "milestone",
  sessions: "practice session",
  resources: "resource",
};
type Kind = keyof typeof fields;
type Editor = { kind: Kind; path?: Path; id?: string };

export default function LearningPaths() {
  const ui = useLanguage();
  const { profile, save, pending, loading } = useAccount();
  const [editor, setEditor] = useState<Editor>({ kind: "path" });
  const modal = useRef<HTMLDialogElement>(null);
  const { kind, path, id } = editor;
  const paths = profile?.paths ?? [];
  const item =
    kind !== "path" ? path?.[kind].find((x) => x.id === id) : undefined;
  const open = (kind: Kind, path?: Path, id?: string) => {
    setEditor({ kind, path, id });
    modal.current?.showModal();
  };
  const replace = (next: Path) =>
    save({ paths: paths.map((p) => (p.id === next.id ? next : p)) });
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) || "").trim();
    const title = value("title"),
      date = value("date") || null;
    if (!title) return;
    const base = { id: id || crypto.randomUUID(), title };
    const completed = item && "completed" in item ? item.completed : false;
    function put<T extends { id: string }>(list: T[], entry: T) {
      return id ? list.map((t) => (t.id === id ? entry : t)) : [...list, entry];
    }
    let ok = false;
    if (!path) ok = await save({ paths: [newPath(title, date), ...paths] });
    else if (kind === "path")
      ok = await replace({ ...path, title, deadline: date });
    else if (kind === "resources")
      ok = await replace({
        ...path,
        resources: put(path.resources, { ...base, url: value("url") }),
      });
    else if (kind === "milestones")
      ok = await replace({
        ...path,
        milestones: put(path.milestones, { ...base, date, completed }),
      });
    else if (date)
      ok = await replace({
        ...path,
        sessions: put(path.sessions, {
          ...base,
          date,
          minutes: Number(value("minutes")),
          completed,
          finished: path.sessions.find((s) => s.id === id)?.finished,
        }),
      });
    if (ok) modal.current?.close();
  }
  function remove(p: Path, group: Kind, key?: string) {
    if (
      !confirm(
        group === "path"
          ? ui.tr(
              "Delete this path and all its milestones, practice sessions and links?",
            )
          : ui.tr("Remove this ") + ui.tr(fields[group]) + "?",
      )
    )
      return;
    if (group === "path")
      void save({ paths: paths.filter((x) => x.id !== p.id) });
    else void replace({ ...p, [group]: p[group].filter((x) => x.id !== key) });
  }
  const action = (p: Path, k: Kind, key?: string) => (
    <div className="path-actions">
      <button disabled={pending} onClick={() => open(k, p, key)}>
        {ui.tr("Edit")}
      </button>
      <button disabled={pending} onClick={() => remove(p, k, key)}>
        {ui.tr("Delete")}
      </button>
    </div>
  );
  return (
    <main className="mx-auto paths space-y-6">
      <header className="flex flex-wrap gap-4 items-center justify-between">
        <div>
          <h1>{ui.tr("Learning paths")}</h1>
          <p>
            {ui.tr(
              "Choose an outcome, break it into milestones and plan your practice.",
            )}
          </p>
        </div>
        {profile && (
          <button
            className="account-action"
            disabled={pending}
            onClick={() => open("path")}
          >
            {ui.tr("＋ New path")}
          </button>
        )}
      </header>
      {!loading && !profile && (
        <Link className="account-action" href="/login">
          {ui.tr("Sign in to save a path")}
        </Link>
      )}
      {profile && !paths.length && (
        <section className="grove-box space-y-3">
          <h2>
            {profile.learning_goal || ui.tr("What would you love to do?")}
          </h2>
          <p>
            {ui.tr(
              "Try a specific goal like “Hold a five-minute conversation in Italian.” Your first milestone could be introducing yourself.",
            )}
          </p>
          <button className="add-task" onClick={() => open("path")}>
            {ui.tr("Create your first path")}
          </button>
        </section>
      )}
      {paths.map((p) => {
        const progress = completion(p);
        return (
          <article
            className="grove-box path-card"
            key={p.id}
            id={"path-" + p.id}
          >
            <header>
              <div>
                <h2>{p.title}</h2>
                {p.deadline && (
                  <small>
                    {ui.tr("Target ·")} {ui.day(p.deadline)}
                  </small>
                )}
              </div>
              {action(p, "path")}
            </header>
            <div className="path-stats">
              {ui.num(progress.count)} {ui.tr("of")} {ui.num(progress.total)}{" "}
              {ui.tr("milestones ·")} {ui.num(progress.percent)}%
              <progress
                aria-label={p.title}
                value={progress.percent}
                max={100}
              />
            </div>
            <div className="path-sections">
              {(["milestones", "sessions", "resources"] as const).map(
                (group) => {
                  const entries =
                    group === "sessions"
                      ? [...p.sessions].sort((a, b) =>
                          a.date.localeCompare(b.date),
                        )
                      : p[group];
                  return (
                    <section key={group}>
                      <h3>
                        {ui.tr(
                          {
                            milestones: "Milestones",
                            sessions: "Practice schedule",
                            resources: "Resources",
                          }[group],
                        )}
                      </h3>
                      {entries.map((x) => (
                        <div className="path-item" key={x.id}>
                          {"url" in x ? (
                            <a
                              href={x.url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {x.title} ↗
                            </a>
                          ) : (
                            <label>
                              <input
                                disabled={pending}
                                type="checkbox"
                                checked={x.completed}
                                onChange={() => {
                                  if (group === "sessions")
                                    void save({
                                      paths: toggleSession(paths, p.id, x.id),
                                    });
                                  else
                                    void replace({
                                      ...p,
                                      milestones: p.milestones.map((m) =>
                                        m.id === x.id
                                          ? { ...m, completed: !m.completed }
                                          : m,
                                      ),
                                    });
                                }}
                              />
                              <span>
                                {x.title}
                                <small>
                                  {ui.day(x.date)}
                                  {"minutes" in x && " · " + x.minutes + " min"}
                                </small>
                              </span>
                            </label>
                          )}
                          {action(p, group, x.id)}
                        </div>
                      ))}
                      <button
                        className="add-task"
                        disabled={pending}
                        onClick={() => open(group, p)}
                      >
                        {ui.tr("＋ Add")} {ui.tr(fields[group])}
                      </button>
                    </section>
                  );
                },
              )}
            </div>
          </article>
        );
      })}
      <dialog
        ref={modal}
        className="grove-modal"
        aria-labelledby="path-title"
        onClose={() => modal.current?.querySelector("form")?.reset()}
      >
        <form key={kind + (id || path?.id || "new")} onSubmit={submit}>
          <h2 id="path-title">
            {item || (kind === "path" && path) ? ui.tr("Edit") : ui.tr("Add")}{" "}
            {ui.tr(fields[kind])}
          </h2>
          <label>
            {ui.tr("Title")}
            <input
              required
              pattern={String.raw`.*\S.*`}
              name="title"
              maxLength={140}
              defaultValue={
                item?.title ??
                (kind === "path"
                  ? (path?.title ??
                    (!paths.length ? profile?.learning_goal : ""))
                  : "")
              }
            />
          </label>
          {kind === "resources" ? (
            <label>
              {ui.tr("Web address")}
              <input
                type="url"
                required
                pattern="https?://.+"
                maxLength={1000}
                name="url"
                placeholder="https://…"
                defaultValue={item && "url" in item ? item.url : ""}
              />
            </label>
          ) : (
            <label>
              {kind === "sessions"
                ? ui.tr("Practice date")
                : ui.tr("Target date (optional)")}
              <DateField
                name="date"
                type="date"
                required={kind === "sessions"}
                defaultValue={
                  item && "date" in item
                    ? (item.date ?? "")
                    : kind === "path"
                      ? (path?.deadline ?? "")
                      : ""
                }
              />
            </label>
          )}
          {kind === "sessions" && (
            <label>
              {ui.tr("Minutes")}
              <input
                name="minutes"
                type="number"
                min={1}
                max={1440}
                required
                defaultValue={
                  item && "minutes" in item ? Number(item.minutes) : 20
                }
              />
            </label>
          )}
          <footer>
            <button type="button" onClick={() => modal.current?.close()}>
              {ui.tr("Cancel")}
            </button>
            <button type="submit" disabled={pending}>
              {ui.tr("Save")}
            </button>
          </footer>
        </form>
      </dialog>
    </main>
  );
}
