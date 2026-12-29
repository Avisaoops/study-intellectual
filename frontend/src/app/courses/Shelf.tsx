"use client";
import { useLanguage } from "@/context/Language";
import { useState, useCallback, useEffect, useRef } from "react";
import {
  apiFetch,
  API_BASE_URL,
  getAuthToken,
  type CourseDTO,
} from "@/lib/api";
import { useStudyData } from "@/lib/useStudyData";
import styles from "./shelf.module.css";

type Doc = {
  id: number;
  title: string;
  notes: string;
  course: number;
  folder: string;
  progress: number;
  color: string;
  bookmarked: boolean;
  extension: string;
  updated_at: string;
};
const base = "/documents/";
const colors = ["theme", "sage", "clay", "blue", "plum"];
const message = (e: unknown) =>
  e instanceof Error ? e.message : "Please try again.";

function Editor({
  doc,
  courses,
  close,
  save,
  card,
}: {
  doc: Doc;
  courses: CourseDTO[];
  close: () => void;
  save: (item?: Doc) => void;
  card: boolean;
}) {
  const ui = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(doc.progress);
  const [color, setColor] = useState(doc.color);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [content, setContent] = useState("");
  const detail = base + doc.id + "/";
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  useEffect(() => {
    if (card || !doc.extension) return;
    let url = "";
    const controller = new AbortController();
    async function read() {
      const response = await fetch(API_BASE_URL + detail + "download/", {
        headers: { Authorization: "Token " + getAuthToken() },
        signal: controller.signal,
      });
      if (!response.ok) throw Error("Could not retrieve this file.");
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setPreview(url);
      if (["txt", "md"].includes(doc.extension)) setContent(await blob.text());
    }
    read().catch((e) => {
      if (!controller.signal.aborted) setError(message(e));
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [card, detail, doc.extension]);
  async function send(form: HTMLFormElement, remove = false) {
    setBusy(true);
    setError("");
    try {
      const data = new FormData(form);
      if (remove) {
        await apiFetch(detail, { method: "DELETE" });
        save();
        return;
      }
      if (card) {
        await apiFetch(detail + "card/", { method: "POST", body: data });
        save();
        return;
      }
      if (!file) data.delete("attachment");
      if (file && file.size > 20 * 1024 * 1024)
        throw Error("Choose a file up to 20 MB.");
      if (!String(data.get("title")).trim() && file)
        data.set("title", file.name.slice(0, 180));
      data.set("bookmarked", String(data.has("bookmarked")));
      save(
        await apiFetch<Doc>(doc.id ? detail : base, {
          method: doc.id ? "PATCH" : "POST",
          body: data,
        }),
      );
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }
  return (
    <dialog
      className={styles.modal}
      ref={ref}
      aria-label={card ? ui.tr("Create flashcard") : ui.tr("Document editor")}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(e.currentTarget);
        }}
      >
        <div className={styles.row}>
          <h2>
            {card
              ? ui.tr("Create flashcard")
              : doc.id
                ? ui.tr("Reading desk")
                : ui.tr("Add to library")}
          </h2>
          <button disabled={busy} type="button" onClick={close}>
            {ui.tr("Close")}{" "}
          </button>
        </div>
        {card ? (
          <>
            <label>
              {ui.tr("Question")}{" "}
              <input
                required
                name="front"
                maxLength={200}
                defaultValue={doc.title}
              />
            </label>
            <label>
              {ui.tr("Answer")}{" "}
              <textarea
                required
                name="back"
                rows={8}
                maxLength={50000}
                defaultValue={doc.notes}
              />
            </label>
            <p>
              {ui.tr(
                "This creates a concept in Library notes and a card in Flashcards.",
              )}{" "}
            </p>
          </>
        ) : (
          <>
            {!doc.id && (
              <label>
                {ui.tr("Optional file · up to 20 MB")}{" "}
                <input
                  type="file"
                  name="attachment"
                  accept=".pdf,.pptx,.docx,.txt,.md"
                  onChange={(e) => setFile(e.target.files?.[0])}
                />
                {ui.tr("PDF, DOCX, PPTX, TXT or Markdown")}{" "}
              </label>
            )}
            {preview && (
              <>
                <a download={doc.title + "." + doc.extension} href={preview}>
                  {ui.tr("Download")} {doc.extension.toUpperCase()} ↓
                </a>
                {doc.extension === "pdf" && (
                  <iframe title={ui.tr("PDF preview")} src={preview} />
                )}{" "}
                {content && <pre dir="auto">{content}</pre>}
              </>
            )}
            <label>
              {ui.tr("Title")}{" "}
              <input
                name="title"
                required={!file}
                maxLength={180}
                defaultValue={doc.title}
                placeholder={file?.name || ui.tr("What are you learning?")}
              />
            </label>
            <div className={styles.row}>
              <label>
                {ui.tr("Learning space")}{" "}
                <select name="course" defaultValue={doc.course}>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {ui.tr("Folder")}{" "}
                <input
                  name="folder"
                  maxLength={80}
                  list="folders"
                  placeholder={ui.tr("Type or choose")}
                  defaultValue={doc.folder}
                />
              </label>
            </div>
            <label>
              {ui.tr("Notes")}{" "}
              <textarea
                dir="auto"
                name="notes"
                maxLength={50000}
                rows={5}
                defaultValue={doc.notes}
                placeholder={ui.tr("Summarize an idea or save a question…")}
              />
            </label>
            <label>
              {ui.tr("Reading progress ·")} {progress}%
              <input
                type="range"
                min="0"
                max="100"
                name="progress"
                value={progress}
                onChange={(e) => setProgress(+e.target.value)}
              />
            </label>
            <div className={styles.row}>
              <div>
                {ui.tr("Cover")}{" "}
                <div className={styles.swatches}>
                  {colors.map((c) => (
                    <button
                      type="button"
                      key={c}
                      aria-label={c + " cover"}
                      aria-pressed={color === c}
                      data-cover={c}
                      onClick={() => setColor(c)}
                    />
                  ))}
                </div>
              </div>
              <input type="hidden" name="color" value={color} />
              <label>
                <input
                  type="checkbox"
                  name="bookmarked"
                  defaultChecked={doc.bookmarked}
                />{" "}
                {ui.tr("Bookmark")}{" "}
              </label>
            </div>
          </>
        )}
        {error && <p role="alert">{ui.tr(error)}</p>}
        <div className={styles.row}>
          {doc.id !== 0 && !card && (
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                if (
                  confirm(
                    ui.tr(
                      "Permanently delete this document and its notes? Existing flashcards will remain.",
                    ),
                  )
                )
                  void send(e.currentTarget.form!, true);
              }}
            >
              {ui.tr("Delete")}{" "}
            </button>
          )}
          <button className={styles.primary} disabled={busy}>
            {busy
              ? ui.tr("Saving…")
              : card
                ? ui.tr("Create card")
                : ui.tr("Save document")}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default function Shelf({
  courses,
  initial,
}: {
  courses: CourseDTO[];
  initial: number;
}) {
  const ui = useLanguage();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [status, setStatus] = useState("Loading documents…");
  const [query, search] = useState("");
  const [space, select] = useState(0);
  const [folder, choose] = useState("");
  const [filter, setFilter] = useState("All");
  const [editor, edit] = useState<{ doc: Doc; card: boolean }>();
  const load = useCallback(async () => {
    const token = getAuthToken();
    try {
      const list = await apiFetch<Doc[]>(base);
      if (token === getAuthToken()) {
        setDocs(list);
        const requested = Number(
          new URLSearchParams(location.search).get("document"),
        );
        const doc = list.find((item) => item.id === requested);
        if (doc) edit({ doc, card: false });
        setStatus("");
      }
    } catch (e) {
      setStatus(message(e));
    }
  }, []);
  useStudyData(load);
  const folders = [
    ...new Set(docs.map((d) => d.folder).filter(Boolean)),
  ].sort();
  const name = (d: Doc) => courses.find((c) => c.id === d.course)?.title;
  const shown = docs.filter(
    (d) =>
      (!space || d.course === space) &&
      (!folder || folder === d.folder) &&
      (filter === "All" ||
        (filter === "Bookmarks"
          ? d.bookmarked
          : filter === "Finished"
            ? d.progress === 100
            : filter === "Reading"
              ? d.progress > 0 && d.progress < 100
              : !d.extension)) &&
      [d.title, d.notes, d.folder, name(d), d.extension]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  async function toggle(doc: Doc) {
    try {
      const updated = await apiFetch<Doc>(base + doc.id + "/", {
        method: "PATCH",
        body: JSON.stringify({ bookmarked: !doc.bookmarked }),
      });
      setDocs((items) => items.map((d) => (d.id === doc.id ? updated : d)));
    } catch (e) {
      setStatus(message(e));
    }
  }
  return (
    <section className={styles.shelf} aria-label={ui.tr("Documents")}>
      <div className={styles.banner}>
        <div>
          <small>{ui.tr("PERSONAL COLLECTION")}</small>
          <h2>{ui.tr("My bookshelf")}</h2>
          <a href="/practice" className="underline">
            {ui.tr("Practice your cards →")}
          </a>
          <p>
            {ui.num(docs.length)} {ui.tr("saved ·")}{" "}
            {docs.filter((d) => d.progress === 100).length}{" "}
            {ui.tr("finished")}{" "}
          </p>
        </div>
        <button
          className={styles.primary}
          onClick={() =>
            edit({
              card: false,
              doc: {
                id: 0,
                title: "",
                folder,
                course: space || initial,
                notes: "",
                color: "theme",
                progress: 0,
                bookmarked: false,
                extension: "",
                updated_at: "",
              },
            })
          }
        >
          {ui.tr("＋ Add document or note")}{" "}
        </button>
      </div>
      <div className={styles.row}>
        <input
          type="search"
          aria-label={ui.tr("Search library")}
          placeholder={ui.tr("Search titles, notes or folders…")}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label={ui.tr("Learning space")}
          value={space}
          onChange={(e) => select(+e.target.value)}
        >
          <option value="0">{ui.tr("All spaces")}</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <select
          aria-label={ui.tr("Filter by folder")}
          value={folder}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">{ui.tr("All folders")}</option>
          {folders.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      <div className={styles.filters}>
        {["All", "Bookmarks", "Reading", "Finished", "Notes"].map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {ui.tr(f)}
          </button>
        ))}
      </div>
      {status && <p role="status">{ui.tr(status)}</p>}
      {!shown.length && !status && (
        <p className={styles.empty}>
          {docs.length
            ? ui.tr("No matches. Try another folder or search.")
            : ui.tr("Start your shelf with a file or a quick note.")}
        </p>
      )}
      <div className={styles.grid}>
        {shown.map((d) => (
          <article key={d.id}>
            <div className={styles.cover} data-cover={d.color}>
              <small>{d.extension.toUpperCase() || ui.tr("NOTE")}</small>
              <button
                aria-pressed={d.bookmarked}
                aria-label={ui.tr("Bookmark ") + d.title}
                onClick={() => toggle(d)}
              >
                {d.bookmarked ? "★" : "☆"}
              </button>
              <button
                className={styles.title}
                dir="auto"
                onClick={() => edit({ doc: d, card: false })}
              >
                {d.title}
              </button>
            </div>
            <div className={styles.info}>
              <small>
                {name(d)}
                {d.folder && " / " + d.folder}
              </small>
              <p dir="auto">{d.notes || ui.tr("Add a reading note…")}</p>
              <div className={styles.row}>
                <progress
                  value={d.progress}
                  max={100}
                  aria-label={ui.tr("Reading progress")}
                />
                {d.progress}%
              </div>
              <div className={styles.row}>
                <button onClick={() => edit({ doc: d, card: false })}>
                  {ui.tr("Open")}{" "}
                </button>
                <button onClick={() => edit({ doc: d, card: true })}>
                  {ui.tr("＋ Flashcard")}{" "}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {editor && (
        <Editor
          {...editor}
          courses={courses}
          close={() => edit(undefined)}
          save={(item) => {
            if (editor.card) setStatus("Card created. Ready for practice.");
            else {
              setStatus("");
              setDocs((items) => [
                ...(item ? [item] : []),
                ...items.filter((d) => d.id !== editor.doc.id),
              ]);
              choose("");
              select(0);
              search("");
              setFilter("All");
            }
            edit(undefined);
          }}
        />
      )}
      <datalist id="folders">
        {folders.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
    </section>
  );
}
