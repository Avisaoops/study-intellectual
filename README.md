# Study Intellectual

A decoupled study and active-recall platform built with **Django REST Framework** and **Next.js (App Router)**. It combines structured course and concept hierarchies, a knowledge graph, timed focus sessions, SM-2 spaced-repetition flashcards, auto-graded quizzes, and a rule-based Study Tutor.

---

## Architecture

* **Backend (`apps/`, `config/`)**: Django + Django REST Framework using `TokenAuthentication` (`Authorization: Token <key>`).
  * `accounts`: Registration, login/logout, token issuance, and current-user profile endpoints.
  * `courses`: Course and topic management with owner-scoped permissions.
  * `knowledge`: Concepts, definitions, and prerequisite/related concept links.
  * `progress`: Focus sessions and study progress tracking.
  * `flashcards`: SM-2 spaced-repetition scheduling (`ease_factor`, `interval_days`, `repetitions`, `next_review_at`) and due-card queues.
  * `quizzes`: Multiple-choice (`single`) and True/False (`true_false`) quizzes, question banks, and scored attempts.
  * `ai_tutor`: Multi-mode tutoring conversations (`socratic`, `direct`, `practice`) plus one-click flashcard and quiz-question generation.
* **Frontend (`frontend/`)**: Next.js 16 (App Router), TypeScript, and Tailwind CSS communicating with `/api/*` via a typed client (`frontend/src/lib/api.ts`).

---

## Local Setup

### 1. Backend (Django + DRF)

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py migrate
python manage.py runserver