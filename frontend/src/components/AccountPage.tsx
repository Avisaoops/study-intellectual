"use client";
import {
  useLanguage,
  LanguageSwitch,
  DisplayOptions,
} from "@/context/Language";
import { FormEvent, useEffect, useState } from "react";
import { interests, newPath } from "@/lib/paths";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { themes, useAccount, Profile } from "@/context/Account";
import {
  API_BASE_URL,
  getAuthToken,
  setAuthToken,
  clearAuthToken,
} from "@/lib/api";

type Mode = "login" | "register" | "onboarding" | "settings";
async function post(path: string, body: object, authenticated = false) {
  const response = await fetch(API_BASE_URL + "/auth/" + path + "/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authenticated ? { Authorization: "Token " + getAuthToken() } : {}),
    },
    body: JSON.stringify(body),
  });
  if (response.status === 204) return {};
  if (response.status === 401 && authenticated) clearAuthToken();
  if (!response.headers.get("content-type")?.includes("json"))
    throw Error("Account service unavailable.");
  const data = await response.json();
  if (!response.ok)
    throw Error(
      path === "token"
        ? "Check your username and password."
        : Object.values(data).flat().join(" "),
    );
  return data;
}

export default function AccountPage({ mode }: { mode: Mode }) {
  const ui = useLanguage();
  const { profile, loading } = useAccount();
  const router = useRouter();
  const auth = mode === "login" || mode === "register";
  const redirect = profile
    ? auth || (mode === "onboarding" && profile.onboarded)
      ? profile.onboarded
        ? "/"
        : "/onboarding"
      : ""
    : auth
      ? ""
      : "/login";
  useEffect(() => {
    if (!loading && redirect) router.replace(redirect);
  }, [loading, redirect, router]);
  if (loading || redirect)
    return (
      <main className="mx-auto p-6">{ui.tr("Opening your workspace…")}</main>
    );
  return (
    <main className="mx-auto account-page">
      {profile ? (
        <Preferences profile={profile} onboarding={mode === "onboarding"} />
      ) : (
        <Access register={mode === "register"} />
      )}
    </main>
  );
}

function Access({ register }: { register: boolean }) {
  const ui = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setBusy(true);
    try {
      const result = await post(register ? "register" : "token", data);
      setAuthToken(result.token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to connect.");
      setBusy(false);
    }
  }
  return (
    <section className="access-box">
      <div className="account-scene">
        <span>{ui.tr("Study Grove")}</span>
      </div>
      <form onSubmit={submit}>
        <LanguageSwitch />
        <small>
          {register ? ui.tr("A fresh start") : ui.tr("Your workspace")}
        </small>
        <h1>{register ? ui.tr("Create an account") : ui.tr("Welcome back")}</h1>
        <label>
          {ui.tr("Username")}
          <input
            name="username"
            required
            maxLength={150}
            autoComplete="username"
          />
        </label>
        {register && (
          <label>
            {ui.tr("Email")}
            <input type="email" name="email" required autoComplete="email" />
          </label>
        )}
        <label>
          {ui.tr("Password")}
          <input
            type={show ? "text" : "password"}
            required
            name={register ? "password1" : "password"}
            autoComplete={register ? "new-password" : "current-password"}
          />
        </label>
        {register && (
          <label>
            {ui.tr("Confirm password")}
            <input
              type={show ? "text" : "password"}
              name="password2"
              required
              autoComplete="new-password"
            />
          </label>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={show}
            onChange={() => setShow(!show)}
          />
          {ui.tr("Show password")}
        </label>
        {error && <p role="alert">{ui.tr(error)}</p>}
        <button className="account-action" disabled={busy}>
          {busy
            ? ui.tr("Please wait…")
            : register
              ? ui.tr("Create account")
              : ui.tr("Sign in")}
        </button>
        <p>
          {register
            ? ui.tr("Already registered? ")
            : ui.tr("New to Study Grove? ")}
          <Link href={register ? "/login" : "/register"}>
            {register ? ui.tr("Sign in") : ui.tr("Create an account")}
          </Link>
        </p>
      </form>
    </section>
  );
}

function Preferences({
  profile: p,
  onboarding,
}: {
  profile: Profile;
  onboarding: boolean;
}) {
  const ui = useLanguage();
  const { save, pending } = useAccount();
  const [step, setStep] = useState(1);
  const [photo, setPhoto] = useState(p.avatar);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function upload(file?: File) {
    if (!file) return;
    setError("");
    setEditing(true);
    try {
      if (
        file.size > 5 * 1024 * 1024 ||
        !["image/png", "image/jpeg", "image/webp"].includes(file.type)
      )
        throw Error();
      const image = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 192;
      const side = Math.min(image.width, image.height);
      canvas
        .getContext("2d")!
        .drawImage(
          image,
          (image.width - side) / 2,
          (image.height - side) / 2,
          side,
          side,
          0,
          0,
          192,
          192,
        );
      image.close();
      setPhoto(canvas.toDataURL("image/jpeg", 0.88));
    } catch {
      setError("Choose a valid JPEG, PNG or WebP under 5 MB.");
    } finally {
      setEditing(false);
    }
  }
  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (onboarding && step === 1) {
      setStep(2);
      return;
    }
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) || "").trim();
    setNotice("");
    const target = field("learning_goal");
    const startPath =
      onboarding && target && data.has("start_path") && !p.paths.length;
    const ok = await save({
      learning_goal: target,
      interests: data.getAll("interest").map(String),
      ...(startPath ? { paths: [newPath(target)] } : {}),
      display_name: field("display_name"),
      major: field("major"),
      university: field("university"),
      avatar: photo,
      semester: Number(field("semester")) || null,
      preferred_time: field("preferred_time") || null,
      goal: Number(field("goal")),
      onboarded: true,
      preferences: ui.p,
    });
    if (ok) {
      if (onboarding) router.replace("/");
      else setNotice("Settings saved.");
    }
  }
  async function endSession(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (event)
        await post(
          "password",
          Object.fromEntries(new FormData(event.currentTarget)),
          true,
        );
      else await post("sign-out", {}, true);
      clearAuthToken();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
      setBusy(false);
    }
  }
  return (
    <div className="preferences">
      <header>
        <small>
          {onboarding && ui.rtl
            ? "به استادی گروو خوش آمدید · " + ui.num(step) + " از ۲"
            : onboarding
              ? `Welcome to Study Grove · ${step} of 2`
              : ui.tr("Study Grove · ") + p.username}
        </small>
        <h1>
          {onboarding
            ? step === 1
              ? ui.tr("What brings you here?")
              : ui.tr("Set your learning rhythm")
            : ui.tr("Settings")}
        </h1>
        {onboarding && <progress max={2} value={step} />}
      </header>
      <DisplayOptions />
      <form onSubmit={update} onChange={() => setNotice("")}>
        <fieldset hidden={onboarding && step !== 1}>
          <h2>{ui.tr("Your interests")}</h2>
          <p>{ui.tr("Choose as many as you like, or leave these blank.")}</p>
          <div className="interest-list">
            {interests.map((value) => (
              <label key={value}>
                <input
                  type="checkbox"
                  name="interest"
                  value={value}
                  defaultChecked={p.interests.includes(value)}
                />
                {ui.tr(value)}
              </label>
            ))}
          </div>
          <label>
            {ui.tr("What would you like to learn?")}
            <input
              name="learning_goal"
              maxLength={140}
              defaultValue={p.learning_goal}
              placeholder={ui.tr(
                "Speak Italian, build an app, learn to sketch…",
              )}
            />
          </label>
          {onboarding && !p.paths.length && (
            <label className="check">
              <input type="checkbox" name="start_path" defaultChecked />
              {ui.tr("Create a learning path from this goal")}
            </label>
          )}
          <h2>{ui.tr("Personal profile")}</h2>
          <div className="photo-row">
            <span
              className="portrait"
              style={photo ? { backgroundImage: `url(${photo})` } : {}}
            >
              {!photo &&
                (p.display_name || p.username).slice(0, 1).toUpperCase()}
            </span>
            <label>
              {ui.tr("Profile picture")}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void upload(e.target.files?.[0])}
              />
            </label>
            {photo && (
              <button type="button" onClick={() => setPhoto("")}>
                {ui.tr("Remove")}
              </button>
            )}
          </div>
          <div className="field-pair">
            <label>
              {ui.tr("Display name")}
              <input
                name="display_name"
                maxLength={80}
                defaultValue={p.display_name}
                placeholder={p.username}
              />
            </label>
          </div>
          <details>
            <summary>{ui.tr("Academic information (optional)")}</summary>
            <div className="field-pair mt-4">
              <label>
                {ui.tr("Institution")}
                <input
                  name="university"
                  maxLength={150}
                  defaultValue={p.university}
                />
              </label>
              <label>
                {ui.tr("Major")}
                <input name="major" maxLength={120} defaultValue={p.major} />
              </label>
              <label>
                {ui.tr("Semester")}
                <input
                  name="semester"
                  type="number"
                  min={1}
                  max={40}
                  defaultValue={p.semester ?? ""}
                />
              </label>
            </div>
          </details>
        </fieldset>
        <fieldset hidden={onboarding && step !== 2}>
          <h2>{ui.tr("Learning preferences")}</h2>
          <div className="field-pair">
            <label>
              {ui.tr("Daily focus goal (minutes)")}
              <input
                required
                type="number"
                name="goal"
                min={1}
                max={1440}
                defaultValue={p.goal}
              />
            </label>
            <label>
              {ui.tr("Preferred start time")}
              <input
                type="time"
                name="preferred_time"
                defaultValue={p.preferred_time?.slice(0, 5)}
              />
            </label>
          </div>
          <h2>{ui.tr("Appearance")}</h2>
          <div className="theme-choices">
            {themes.map((theme, i) => (
              <button
                type="button"
                key={theme}
                aria-pressed={p.theme === theme}
                onClick={() => void save({ theme, dark: i === 1 })}
              >
                <span
                  style={{
                    backgroundImage: `url(/grove-${["botanical", "academia", "minimal"][i]}.webp)`,
                  }}
                />
                {ui.tr(theme)}
              </button>
            ))}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={p.dark}
              onChange={() => void save({ dark: !p.dark })}
            />
            {ui.tr("Dark mode")}
          </label>
          <p>{ui.tr("Appearance changes save automatically.")}</p>
        </fieldset>
        <footer>
          {onboarding && step === 1 && (
            <button
              type="button"
              disabled={pending}
              onClick={() => void save({ onboarded: true, preferences: ui.p })}
            >
              {ui.tr("Skip setup")}
            </button>
          )}
          {onboarding && step === 2 && (
            <button type="button" onClick={() => setStep(1)}>
              {ui.tr("Back")}
            </button>
          )}
          <button className="account-action" disabled={pending || editing}>
            {onboarding
              ? step === 1
                ? ui.tr("Continue")
                : ui.tr("Open my workspace")
              : ui.tr("Save settings")}
          </button>
          <span role="status">{ui.tr(notice)}</span>
        </footer>
      </form>
      {error && <p role="alert">{ui.tr(error)}</p>}
      {!onboarding && (
        <details>
          <summary>{ui.tr("Change password")}</summary>
          <form onSubmit={endSession}>
            <label>
              {ui.tr("Current password")}
              <input
                name="old_password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <label>
              {ui.tr("New password")}
              <input
                name="new_password1"
                type="password"
                autoComplete="new-password"
                required
              />
            </label>
            <label>
              {ui.tr("Confirm new password")}
              <input
                name="new_password2"
                type="password"
                autoComplete="new-password"
                required
              />
            </label>
            <button disabled={busy || pending} className="account-action">
              {ui.tr("Update password and sign out")}
            </button>
          </form>
        </details>
      )}
      <button
        className="sign-out"
        disabled={busy || pending}
        onClick={() => void endSession()}
      >
        {ui.tr("Sign out")}
      </button>
    </div>
  );
}
