# Study Grove

[Docker setup and Windows walkthrough](docker/README.md)

A decoupled study and active-recall platform built with **Django REST Framework** and **Next.js (App Router)**. It combines structured course and concept hierarchies, a knowledge graph, timed focus sessions, SM-2 spaced-repetition flashcards, auto-graded quizzes, and a rule-based Study Tutor.

---

## Architecture

* **Backend (`apps/`, `config/`)**: Django + Django REST Framework using `TokenAuthentication` (`Authorization: Token <key>`).
  * `accounts`: Registration, login/logout, token issuance, and current-user profile endpoints.
  * `courses`: Course and topic management with owner-scoped permissions.
  * `knowledge`: Concepts, definitions, and prerequisite/related concept links.
  * `progress`: Focus sessions and study progress tracking.
  * `flashcards`: SM-2 spaced-repetition scheduling (`ease_factor`, `interval_days`, `repetitions`, `next_review`) and due-card queues.
  * `quizzes`: Multiple-choice (`single`) and True/False (`true_false`) quizzes, question banks, and scored attempts.
  * `ai_tutor`: Multi-mode tutoring conversations (`socratic`, `direct`, `practice`) plus one-click flashcard and quiz-question generation.
* **Frontend (`frontend/`)**: Next.js 16 (App Router), TypeScript, and Tailwind CSS communicating with `/api/*` via a typed client (`frontend/src/lib/api.ts`).

---

## Local Setup

### Backend

Use Python 3.12 and PostgreSQL 16. Create a local database and a role that owns it. Django tests also require permission to create a temporary database.

```sh
python -m venv venv
source venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

On Windows PowerShell, activate with `.\venv\Scripts\Activate.ps1`. Copy the generated key into `SECRET_KEY` in the root `.env` file. Set `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_HOST` and `DATABASE_PORT` to match your local PostgreSQL instance. The rule-based tutor works offline without AI credentials.

```sh
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

### Frontend

In a second terminal with Node.js 24 and npm installed, run

```sh
cd frontend
npm ci
npm run dev
```

Open http://localhost:3000 and sign in with the account created above. The client defaults to http://127.0.0.1:8000/api. To change it, set `NEXT_PUBLIC_API_BASE_URL` in `frontend/.env.local` and restart Next.js.

### Backend tests

Run `python manage.py test` from the repository root with the virtual environment active. Name new test modules `test_*.py` so Django discovers them automatically.

### Personalization and accessibility

Study Grove combines a personal library, learning paths, an adaptive planner, focus sessions, spaced repetition and progress insights. Choose English or فارسی in the navigation bar. Settings and onboarding include Gregorian or Jalali dates, a configurable first weekday, time format, reading size, contrast, reduced motion, a personal quote and home widgets. Persian uses a right-to-left layout and locally bundled Vazirmatn. Saved learning materials stay in their original language.

The API stores ISO Gregorian dates. The planner and analytics convert calendar boundaries for display. A week can start on Saturday, Sunday or Monday. Availability stays attached to the original weekdays.

Run the frontend checks from `frontend` using Node.js 24.

```sh
npm run lint
node --test src/lib/calendar.test.mjs src/lib/insights.test.mjs src/lib/planner.test.mjs
npm run build
```
