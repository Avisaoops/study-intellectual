
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api";

const TOKEN_STORAGE_KEY = "study_intellectual_auth_token";

// ==============================
// DTO Interfaces
// ==============================

export interface TopicDTO {
  id: number;
  course: number;
  title: string;
  description: string;
  order?: number;
  created_at?: string;
}

export interface CourseDTO {
  id: number;
  title: string;
  description: string;
  owner_username: string;
  topics: TopicDTO[];
  created_at?: string;
  updated_at?: string;
}

export interface ConceptDTO {
  id: number;
  topic: number;
  topic_title?: string;
  title: string;
  definition: string;
  explanation?: string;
  example?: string;
  difficulty?: string;
  notes?: string[];
  created_at?: string;
  updated_at?: string;
}

export interface ConceptRelationDTO {
  id: number;
  source_concept: number;
  source_title?: string;
  target_concept: number;
  target_title?: string;
  relation_type: string;
}

export interface FocusSessionDTO {
  id: number;
  mode: "focus" | "short_break" | "long_break";
  duration_minutes: number;
  label: string;
  completed_at: string;
}

// ==============================
// Quiz DTOs
// ==============================

export type QuestionOptionKey = "A" | "B" | "C" | "D";

export interface QuestionDTO {
  id: number;
  quiz: number;
  text: string;
  question_type: "single" | "true_false";
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: QuestionOptionKey;
  explanation: string;
  hint: string;
}

export interface QuizDTO {
  id: number;
  title: string;
  course: number | null;
  course_title?: string | null;
  topic: number | null;
  topic_title?: string | null;
  concept: number | null;
  questions: QuestionDTO[];
  created_at: string;
}

export interface QuizAttemptDTO {
  id: number;
  quiz: number | null;
  quiz_title?: string;
  score: number;
  completed: boolean;
  started_at: string;
  completed_at: string | null;
}

// ==============================
// Flashcard DTO
// ==============================

export type FlashcardRating = "again" | "hard" | "good" | "easy";

export interface FlashcardDTO {
  id: number;
  concept: number;
  concept_title?: string | null;
  front: string;
  back: string;
  last_rating: FlashcardRating;
  review_count: number;
  next_review: string;
  repetitions: number;
  interval_days: number;
  ease_factor: number;
  created_at: string;
}

// ==============================
// Authentication
// ==============================

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;

  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string): void {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  window.dispatchEvent(new Event("study-auth"));
}

export function clearAuthToken(): void {
  if (typeof window === "undefined") return;

  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.dispatchEvent(new Event("study-auth"));
}

export async function loginWithToken(
  username: string,
  password: string
): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/auth/token/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ username, password }),
  });

  if (!response.ok) {
    throw new Error(`Authentication failed (${response.status})`);
  }

  const data: { token: string } = await response.json();

  setAuthToken(data.token);

  return data.token;
}

// ==============================
// Base API Fetch
// ==============================

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(init.headers);

  if (!headers.has("Content-Type") && init.body && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Token ${token}`);
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    if (response.status === 401 && token && token === getAuthToken()) {
      clearAuthToken();
      throw new Error("Your session expired. Please sign in again.");
    }
    const errorText = await response.text();
    if (response.headers.get("content-type")?.includes("text/html")) {
      throw new Error("The study service is unavailable. Please try again later.");
    }

    throw new Error(
      `API request failed (${response.status} ${response.statusText}): ${errorText}`
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

// ==============================
// Courses API
// ==============================

export const coursesApi = {
  list: () => apiFetch<CourseDTO[]>("/courses/"),

  create: (payload: {
    title: string;
    description: string;
  }) =>
    apiFetch<CourseDTO>("/courses/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  remove: (id: number) =>
    apiFetch<void>(`/courses/${id}/`, {
      method: "DELETE",
    }),
};

// ==============================
// Topics API
// ==============================

export const topicsApi = {
  list: (courseId?: number) =>
    apiFetch<TopicDTO[]>(
      courseId ? `/topics/?course=${courseId}` : "/topics/"
    ),

  create: (payload: {
    course: number;
    title: string;
    description?: string;
  }) =>
    apiFetch<TopicDTO>("/topics/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  remove: (id: number) =>
    apiFetch<void>(`/topics/${id}/`, {
      method: "DELETE",
    }),
};

// ==============================
// Concepts API
// ==============================

export const conceptsApi = {
  list: (topicId?: number) =>
    apiFetch<ConceptDTO[]>(
      topicId ? `/concepts/?topic=${topicId}` : "/concepts/"
    ),

  create: (payload: {
    topic: number;
    title: string;
    definition: string;
    notes?: string[];
  }) =>
    apiFetch<ConceptDTO>("/concepts/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (
    id: number,
    payload: Partial<{
      title: string;
      definition: string;
      notes: string[];
    }>
  ) =>
    apiFetch<ConceptDTO>(`/concepts/${id}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  remove: (id: number) =>
    apiFetch<void>(`/concepts/${id}/`, {
      method: "DELETE",
    }),
};

// ==============================
// Concept Relations API
// ==============================

export const relationsApi = {
  list: () => apiFetch<ConceptRelationDTO[]>("/relations/"),

  create: (payload: {
    source_concept: number;
    target_concept: number;
    relation_type: string;
  }) =>
    apiFetch<ConceptRelationDTO>("/relations/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  remove: (id: number) =>
    apiFetch<void>(`/relations/${id}/`, {
      method: "DELETE",
    }),
};

// ==============================
// Focus Sessions API
// ==============================

export const focusApi = {
  list: () => apiFetch<FocusSessionDTO[]>("/focus-sessions/"),

  create: (payload: {
    mode: "focus" | "short_break" | "long_break";
    duration_minutes: number;
    label?: string;
  }) =>
    apiFetch<FocusSessionDTO>("/focus-sessions/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

// ==============================
// Quizzes API
// ==============================

export const quizzesApi = {
  list: (topicId?: number) =>
    apiFetch<QuizDTO[]>(
      topicId ? `/quizzes/?topic=${topicId}` : "/quizzes/"
    ),

  createQuiz: (payload: {
    title: string;
    topic?: number | null;
    course?: number | null;
    concept?: number | null;
  }) =>
    apiFetch<QuizDTO>("/quizzes/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createQuestion: (payload: {
    quiz: number;
    text: string;
    question_type?: "single" | "true_false";
    option_a: string;
    option_b: string;
    option_c?: string;
    option_d?: string;
    correct_option: QuestionOptionKey;
    explanation?: string;
    hint?: string;
  }) =>
    apiFetch<QuestionDTO>("/questions/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  submitAttempt: (payload: {
    quiz: number;
    score: number;
    answers?: Record<number, QuestionOptionKey>;
    completed?: boolean;
  }) =>
    apiFetch<QuizAttemptDTO>("/quiz-attempts/", {
      method: "POST",
      body: JSON.stringify({ completed: true, ...payload }),
    }),

  listAttempts: () => apiFetch<QuizAttemptDTO[]>("/quiz-attempts/"),
};

// ==============================
// Flashcards API
// ==============================

export const flashcardsApi = {
  list: (dueOnly = false) =>
    apiFetch<FlashcardDTO[]>(dueOnly ? "/flashcards/?due=true" : "/flashcards/"),
  create: (payload: { concept: number; front: string; back: string }) =>
    apiFetch<FlashcardDTO>("/flashcards/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  review: (id: number, quality: 1 | 3 | 4 | 5) =>
    apiFetch<FlashcardDTO>(`/flashcards/${id}/review/`, {
      method: "POST",
      body: JSON.stringify({ quality }),
    }),
  remove: (id: number) =>
    apiFetch<void>(`/flashcards/${id}/`, {
      method: "DELETE",
    }),
};
export type AITutorMode = "socratic" | "direct" | "practice";

export interface AIMessageDTO {
  id: number;
  conversation: number;
  sender: "user" | "ai";
  content: string;
  created_at: string;
}

export interface AIConversationDTO {
  id: number;
  concept: number | null;
  concept_title?: string | null;
  mode: AITutorMode;
  title: string;
  messages: AIMessageDTO[];
  created_at: string;
  updated_at: string;
}

export interface SendAIMessageResponse {
  user_message: AIMessageDTO;
  ai_message: AIMessageDTO;
}

export const aiTutorApi = {
  listConversations: () =>
    apiFetch<AIConversationDTO[]>("/ai-tutor/conversations/"),
  createConversation: (payload: {
    concept?: number | null;
    mode?: AITutorMode;
  }) =>
    apiFetch<AIConversationDTO>("/ai-tutor/conversations/", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  sendMessage: (conversationId: number, prompt: string) =>
    apiFetch<SendAIMessageResponse>(
      `/ai-tutor/conversations/${conversationId}/message/`,
      {
        method: "POST",
        body: JSON.stringify({ prompt }),
      }
    ),
  generateFlashcard: (
    conversationId: number,
    payload?: { concept_id?: number; prompt?: string }
  ) =>
    apiFetch<FlashcardDTO>(
      `/ai-tutor/conversations/${conversationId}/generate-flashcard/`,
      {
        method: "POST",
        body: JSON.stringify(payload ?? {}),
      }
    ),
    generateQuestion: (
    conversationId: number,
    payload: { quiz_id: number; concept_id?: number; prompt?: string }
  ) =>
    apiFetch<{ id: number; quiz: number; text: string; correct_option: string }>(
      `/ai-tutor/conversations/${conversationId}/generate-question/`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),
};

