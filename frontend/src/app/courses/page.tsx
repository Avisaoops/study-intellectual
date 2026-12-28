
"use client";

import { useStudyData } from "@/lib/useStudyData";

import React, { useCallback, useState } from "react";
import {
  clearAuthToken,
  conceptsApi,
  ConceptDTO,
  coursesApi,
  CourseDTO,
  loginWithToken,
  TopicDTO,
  topicsApi,
} from "@/lib/api";

export default function CoursesPage() {
  const [username, setUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  const [finished, setFinished] = useState<number[]>([]);
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
  const [concepts, setConcepts] = useState<ConceptDTO[]>([]);

  // Create Course state
  const [courseTitle, setCourseTitle] = useState<string>("");
  const [courseDescription, setCourseDescription] = useState<string>("");
  const [creatingCourse, setCreatingCourse] = useState<boolean>(false);

  // Create Topic state
  const [topicTitle, setTopicTitle] = useState<string>("");
  const [topicDescription, setTopicDescription] = useState<string>("");
  const [creatingTopic, setCreatingTopic] = useState<boolean>(false);

  // Create Concept state
  const [newTitle, setNewTitle] = useState<string>("");
  const [newDefinition, setNewDefinition] = useState<string>("");
  const [newNote, setNewNote] = useState<string>("");
  const [creatingConcept, setCreatingConcept] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const selectedCourse: CourseDTO | undefined = courses.find(
    (c) => c.id === selectedCourseId
  );

  const topics: TopicDTO[] = selectedCourse?.topics ?? [];

  // ==============================
  // Load Concepts
  // ==============================

  const loadConceptsForTopic = useCallback(async (topicId: number | null) => {
    if (!topicId) {
      setConcepts([]);
      return;
    }

    try {
      const data = await conceptsApi.list(topicId);
      setConcepts(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load concepts"
      );
    }
  }, []);

  // ==============================
  // Load Courses
  // ==============================

  const loadCourses = useCallback(
    async (preferredCourseId?: number, preferredTopicId?: number) => {
      setLoading(true);
      setError(null);

      try {
        const data = await coursesApi.list();
        setCourses(data);
        try {
          const saved = localStorage.getItem("study-topics:" + data[0]?.owner_username);
          const ids = JSON.parse(saved ?? "[]");
          setFinished(Array.isArray(ids) ? ids : []);
        } catch { setFinished([]); }

        if (data.length > 0) {
          const targetCourse =
            data.find((c) => c.id === preferredCourseId) ?? data[0];

          setSelectedCourseId(targetCourse.id);

          const targetTopic =
            targetCourse.topics?.find(
              (t) => t.id === preferredTopicId
            ) ??
            targetCourse.topics?.[0] ??
            null;

          const nextTopicId = targetTopic ? targetTopic.id : null;

          setSelectedTopicId(nextTopicId);
          await loadConceptsForTopic(nextTopicId);
        } else {
          setSelectedCourseId(null);
          setSelectedTopicId(null);
          setConcepts([]);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load courses"
        );
      } finally {
        setLoading(false);
      }
    },
    [loadConceptsForTopic]
  );

  // ==============================
  // Initial Load
  // ==============================

  const hasToken = useStudyData(loadCourses);

  // ==============================
  // Authentication
  // ==============================

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();

    setAuthLoading(true);
    setError(null);

    try {
      await loginWithToken(username, password);

      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    clearAuthToken();

    setCourses([]);
    setConcepts([]);
    setSelectedCourseId(null);
    setSelectedTopicId(null);
  }

  // ==============================
  // Selection
  // ==============================

  async function handleSelectCourse(course: CourseDTO) {
    setSelectedCourseId(course.id);

    const firstTopic = course.topics?.[0] ?? null;
    const nextTopicId = firstTopic ? firstTopic.id : null;

    setSelectedTopicId(nextTopicId);

    await loadConceptsForTopic(nextTopicId);
  }

  async function handleSelectTopic(topicId: number) {
    setSelectedTopicId(topicId);

    await loadConceptsForTopic(topicId);
  }

  // ==============================
  // Create Course
  // ==============================

  async function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();

    if (!courseTitle.trim()) return;

    setCreatingCourse(true);
    setError(null);

    try {
      const created = await coursesApi.create({
        title: courseTitle.trim(),
        description: courseDescription.trim(),
      });

      setCourseTitle("");
      setCourseDescription("");

      await loadCourses(created.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create course"
      );
    } finally {
      setCreatingCourse(false);
    }
  }

  // ==============================
  // Create Topic
  // ==============================

  async function handleCreateTopic(e: React.FormEvent) {
    e.preventDefault();

    if (!selectedCourseId || !topicTitle.trim()) return;

    setCreatingTopic(true);
    setError(null);

    try {
      const created = await topicsApi.create({
        course: selectedCourseId,
        title: topicTitle.trim(),
        description: topicDescription.trim(),
      });

      setTopicTitle("");
      setTopicDescription("");

      await loadCourses(selectedCourseId, created.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create topic"
      );
    } finally {
      setCreatingTopic(false);
    }
  }

  // ==============================
  // Create Concept
  // ==============================

  async function handleCreateConcept(e: React.FormEvent) {
    e.preventDefault();

    if (!selectedTopicId) return;

    setCreatingConcept(true);
    setError(null);

    try {
      await conceptsApi.create({
        topic: selectedTopicId,
        title: newTitle.trim(),
        definition: newDefinition.trim(),
        notes: newNote.trim() ? [newNote.trim()] : [],
      });

      setNewTitle("");
      setNewDefinition("");
      setNewNote("");

      await loadConceptsForTopic(selectedTopicId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create concept"
      );
    } finally {
      setCreatingConcept(false);
    }
  }

  // ==============================
  // Delete Course
  // ==============================

  async function handleDeleteCourse(courseId: number) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this course?"
    );

    if (!confirmed) return;

    setError(null);

    try {
      await coursesApi.remove(courseId);

      if (courseId === selectedCourseId) {
        await loadCourses();
      } else {
        await loadCourses(
          selectedCourseId ?? undefined,
          selectedTopicId ?? undefined
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete course"
      );
    }
  }

  // ==============================
  // Delete Topic
  // ==============================

  async function handleDeleteTopic(topicId: number) {
    if (!selectedCourseId) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this topic?"
    );

    if (!confirmed) return;

    setError(null);

    try {
      await topicsApi.remove(topicId);

      await loadCourses(
        selectedCourseId,
        topicId === selectedTopicId
          ? undefined
          : selectedTopicId ?? undefined
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete topic"
      );
    }
  }

  // ==============================
  // Delete Concept
  // ==============================

  async function handleDeleteConcept(conceptId: number) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this concept?"
    );

    if (!confirmed) return;

    setError(null);

    try {
      await conceptsApi.remove(conceptId);

      setConcepts((prev) =>
        prev.filter((concept) => concept.id !== conceptId)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete concept"
      );
    }
  }

  // ==============================
  // Render
  // ==============================

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">

      {/* Header */}

      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold">
            Courses &amp; Knowledge Base
          </h1>

          <p className="text-sm text-stone-600">
            Create and organize your courses, topics, and linked concepts.
          </p>
        </div>

        {hasToken && (
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100"
          >
            Sign Out
          </button>
        )}
      </header>

      {/* Error Message */}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Login */}

      {!hasToken ? (
        <form
          onSubmit={handleLogin}
          className="max-w-md space-y-4 rounded-xl border border-stone-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-semibold">
            Sign in to your workspace
          </h2>

          <div className="space-y-1">
            <label
              htmlFor="username"
              className="block text-sm font-medium"
            >
              Username
            </label>

            <input
              id="username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="password"
              className="block text-sm font-medium"
            >
              Password
            </label>

            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={authLoading}
            className="rounded-lg bg-[#2F4F3E] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {authLoading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      ) : loading ? (
        <p className="text-sm text-stone-600">
          Loading courses...
        </p>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">

          {/* =================================
              Column 1: Courses
          ================================= */}

          <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-4">

            <h2 className="font-semibold">
              Courses ({courses.length})
            </h2>

            {/* Create Course Form */}

            <form
              onSubmit={handleCreateCourse}
              className="space-y-2 rounded-lg border border-stone-200 bg-[#FAF7F2] p-3 text-sm"
            >
              <div className="font-medium text-stone-800">
                New Course
              </div>

              <input
                type="text"
                required
                placeholder="Course title (e.g., Operating Systems)"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
              />

              <input
                type="text"
                placeholder="Short description (optional)"
                value={courseDescription}
                onChange={(e) => setCourseDescription(e.target.value)}
                className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
              />

              <button
                type="submit"
                disabled={creatingCourse}
                className="rounded bg-[#2F4F3E] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              >
                {creatingCourse ? "Creating..." : "Create Course"}
              </button>
            </form>

            {/* Courses List */}

            {courses.length === 0 ? (
              <p className="text-sm text-stone-500">
                No courses yet. Create your first course above.
              </p>
            ) : (
              <ul className="space-y-2">
                {courses.map((course) => {
                  const active = course.id === selectedCourseId;
                  const done = course.topics.filter(t => finished.includes(t.id)).length;

                  return (
                    <li
                      key={course.id}
                      className="notebook" data-active={active}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectCourse(course)}
                        className="flex-1 text-left"
                      >
                        <strong>{course.title}</strong>

                        <div className="text-xs text-stone-500">
                          {done} of {course.topics.length} topics complete
                          <progress aria-label={course.title} max={course.topics.length || 1} value={done}/>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteCourse(course.id)}
                        aria-label={`Delete ${course.title}`}
                        className="rounded border border-stone-300 px-2 py-0.5 text-xs text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* =================================
              Column 2: Topics
          ================================= */}

          <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-4">

            <h2 className="font-semibold">
              Topics ({topics.length})
            </h2>

            {/* Create Topic Form */}

            {selectedCourseId && (
              <form
                onSubmit={handleCreateTopic}
                className="space-y-2 rounded-lg border border-stone-200 bg-[#FAF7F2] p-3 text-sm"
              >
                <div className="font-medium text-stone-800">
                  New Topic
                </div>

                <input
                  type="text"
                  required
                  placeholder="Topic title (e.g., Concurrency)"
                  value={topicTitle}
                  onChange={(e) => setTopicTitle(e.target.value)}
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />

                <input
                  type="text"
                  placeholder="Description (optional)"
                  value={topicDescription}
                  onChange={(e) => setTopicDescription(e.target.value)}
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />

                <button
                  type="submit"
                  disabled={creatingTopic}
                  className="rounded bg-[#2F4F3E] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                >
                  {creatingTopic ? "Adding..." : "Add Topic"}
                </button>
              </form>
            )}

            {/* Topics List */}

            {!selectedCourseId ? (
              <p className="text-sm text-stone-500">
                Select or create a course first.
              </p>
            ) : topics.length === 0 ? (
              <p className="text-sm text-stone-500">
                No topics in this course yet.
              </p>
            ) : (
              <ul className="space-y-2">
                <li className="text-xs text-stone-500">Check off completed topics. Progress is saved on this device.</li>
                {topics.map((topic) => {
                  const active = topic.id === selectedTopicId;

                  return (
                    <li
                      key={topic.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border p-3 text-sm transition ${
                        active
                          ? "border-[#2F4F3E] bg-[#2F4F3E]/10 font-medium"
                          : "border-stone-200 hover:bg-stone-50"
                      }`}
                    >
                      <input type="checkbox" className="size-5 shrink-0" aria-label={`Complete ${topic.title}`}
                        checked={finished.includes(topic.id)} onChange={event => {
                          const next = event.target.checked ? [...finished, topic.id] : finished.filter(id => id !== topic.id);
                          setFinished(next);
                          try { localStorage.setItem("study-topics:" + selectedCourse?.owner_username, JSON.stringify(next)); }
                          catch { setError("Progress could not be saved in this browser."); }
                        }}/>
                      <button
                        type="button"
                        onClick={() => handleSelectTopic(topic.id)}
                        className="flex-1 text-left"
                      >
                        {topic.title}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteTopic(topic.id)}
                        aria-label={`Delete ${topic.title}`}
                        className="rounded border border-stone-300 px-2 py-0.5 text-xs text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* =================================
              Column 3: Concepts
          ================================= */}

          <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-4">

            <h2 className="font-semibold">
              Concepts ({concepts.length})
            </h2>

            {/* Create Concept Form */}

            {selectedTopicId && (
              <form
                onSubmit={handleCreateConcept}
                className="space-y-2 rounded-lg border border-stone-200 bg-[#FAF7F2] p-3 text-sm"
              >
                <div className="font-medium text-stone-800">
                  Add Concept
                </div>

                <input
                  type="text"
                  required
                  placeholder="Concept title"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />

                <textarea
                  required
                  rows={2}
                  placeholder="Core definition"
                  value={newDefinition}
                  onChange={(e) => setNewDefinition(e.target.value)}
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />

                <input
                  type="text"
                  placeholder="Initial note (optional)"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5"
                />

                <button
                  type="submit"
                  disabled={creatingConcept}
                  className="rounded bg-[#2F4F3E] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                >
                  {creatingConcept ? "Saving..." : "Save Concept"}
                </button>
              </form>
            )}

            {/* Concepts List */}

            {!selectedTopicId ? (
              <p className="text-sm text-stone-500">
                Select or create a topic first.
              </p>
            ) : concepts.length === 0 ? (
              <p className="text-sm text-stone-500">
                No concepts found for this topic yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {concepts.map((concept) => (
                  <li
                    key={concept.id}
                    className="rounded-lg border border-stone-200 p-3 text-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium">
                        {concept.title}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteConcept(concept.id)}
                        aria-label={`Delete ${concept.title}`}
                        className="rounded border border-stone-300 px-2 py-0.5 text-xs text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>

                    <p className="mt-1 text-stone-600">
                      {concept.definition}
                    </p>

                    {concept.notes && concept.notes.length > 0 && (
                      <ul className="mt-2 list-disc pl-4 text-xs text-stone-500">
                        {concept.notes.map((note, idx) => (
                          <li key={idx}>{note}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
