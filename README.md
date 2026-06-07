# Massar (مسار) — Driving-School Management & E-Learning Platform

> **Massar** ("the path / itinerary" in Arabic) is an all-in-one platform that takes a
> driving-school candidate from their **first Code de la Route lesson to passing the exam** —
> and gives the auto-école everything it needs to **manage candidates, exams, and cars** in
> one place. Bilingual **Arabic (RTL) / French**, available on **web and mobile**.

Built for the Tunisian / North-African driving-school market, where candidates study the
**code de la route** and book **driving lessons (conduite)**, and small auto-écoles juggle
candidates, exam dates, and a handful of cars — usually on paper or WhatsApp.

---

## Why Massar

**The driving school in your pocket — and the back-office on autopilot.**

Most auto-écoles still run on notebooks, photocopied tests, and last-minute WhatsApp
messages. Candidates study from PDFs and never know how ready they really are. Massar
replaces all of that with **one bilingual app, on web and mobile**:

- 📚 **Candidates actually learn** — interactive courses and **timed exam-style quizzes** that
  show, chapter by chapter, exactly where they stand before the real Code de la Route exam.
- 🚗 **Schools stop double-booking** — a visual, **car-by-car day planner** and exam calendar
  that auto-reminds candidates, so no slot, car, or exam date slips through the cracks.
- 🇹🇳 **Made for the local reality** — **Arabic-first (RTL) and French**, a built-in **guide
  assistant** that walks users through the app, and a one-tap **WhatsApp** line to the school.
- 🔒 **Trustworthy by design** — single-device accounts, secure auth, and a guide chatbot that
  runs **fully on-device** (no data sent to any AI service).

The result: candidates pass faster, schools fill more cars, and everything lives in **one
place that's always in sync** between the office screen and the student's phone.

---

## What it does, at a glance

| For the **candidate (student)** | For the **auto-école (school admin)** | For the **super admin (operator)** |
| --- | --- | --- |
| Study **courses** (video / PDF / audio) | Manage **candidates** (enroll, edit, activate) | Curate the shared **question bank** |
| Take **timed quizzes** per chapter + a **final mock exam** | Schedule & track **exams** (passed / failed / rescheduled) | Manage **courses** & content |
| Track **progress, scores & history** | Plan **driving lessons** on a **car-by-car day agenda** | Manage **auto-écoles** & their admins |
| Get **exam & lesson reminders** (pop-ups + notifications) | See a **dashboard** of registrations & upcoming exams | Audit **login logs** & global **settings** |
| Use the **in-app guide chatbot** to find anything | Use the **guide chatbot** for how-tos | — |

Everything is backed by **one API and one database**, so the web and mobile apps are always
in sync.

---

## Feature highlights

### 🎓 E-learning (Code de la Route)

- **Courses** with mixed media — embedded **video**, a **PDF** viewer, and **audio** lessons,
  with Arabic/French content and graceful fallback.
- **Chapter-based quizzes** (signalisation, priorité, stationnement, secours…) plus a
  **final mock exam**, each with a **per-question timer** and instant scoring.
- **Progress dashboard**: average score, completion, per-chapter stats, best/weakest chapter,
  and a full **quiz history**.

### 🚗 School management

- **Candidate management** — enrollment with photo, search, per-school quotas, activate/deactivate.
- **Exam scheduling** — calendar + agenda, status tracking (scheduled / passed / failed / cancelled),
  and automatic **48h & 24h reminders**.
- **Driving-lesson planning** — a **day agenda with one column per car**: tap a slot, assign a
  candidate, and a colored lesson bar appears. **Overlap-proof** (a car can't be double-booked).
  Inline **car management** (name, plate, color). The candidate is **notified** and sees the
  lesson on their dashboard + an entry pop-up.

### 🔔 Notifications & guidance

- In-app **notifications** with read/unread, plus **entry pop-ups** for the next exam and next
  driving lesson.
- An **in-app guide chatbot** (bottom corner, AR/FR) that asks questions, **navigates you to the
  right page**, explains how to use features, supports **local keyword search**, and offers a
  **WhatsApp-the-school** fallback — all **on-device, no AI service, no cost, fully private**.

### 🌍 Bilingual + accessible by design

- Full **Arabic (RTL)** and **French** across web and mobile, switchable at runtime.
- **Dark mode** (web), safe-area-aware mobile UI, and a consistent design system.

---

## Two apps, one platform

| Area | **Web** (browser) | **Mobile** (Android / iOS) |
| --- | --- | --- |
| Candidate (courses, quizzes, exams, notifications, profile) | ✅ | ✅ |
| School admin (candidates, exams, **driving planning + cars**) | ✅ | ✅ |
| Super admin (questions, courses, schools, logs, settings) | ✅ | — *(by design)* |
| Guide chatbot (guided + local search + WhatsApp) | ✅ | ✅ |
| Bilingual AR/FR · success/error toasts · entry pop-ups | ✅ | ✅ |

- The **web app** serves all three roles (operator console + school back-office + student portal).
- The **mobile app** targets the two daily-use audiences — **candidates and school admins** —
  with a native, offline-tolerant experience.

---

## Architecture

```text
        ┌─────────────────┐        ┌─────────────────┐
        │   Web (React)   │        │ Mobile (Expo RN)│
        │  cookie + CSRF  │        │  Bearer token   │
        └────────┬────────┘        └────────┬────────┘
                 │   HTTPS / JSON  /api/...  │
                 └───────────┬───────────────┘
                       ┌─────▼─────┐
                       │  FastAPI  │  (Python 3.12, async)
                       │  + Beanie │
                       └─────┬─────┘
                       ┌─────▼─────┐
                       │  MongoDB  │
                       └───────────┘
```

- **One REST API** (`/api/...`) serves both clients. The **web** authenticates with
  **HTTP-only cookies + CSRF + a session-verifier**; the **mobile** app uses a **Bearer-token**
  layer (`/api/mobile/login`) that reuses the *same* security rules and data routes.
- **Single-device security**: one active session per account, device-fingerprinted, with a
  **3-device limit** (a 4th device deactivates the account) — same policy on web and mobile.
- **Static media** (course PDFs/audio/video, avatars) served from `/uploads`.

---

## Tech stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Python 3.12 · **FastAPI** · **Beanie ODM** + **Motor** · **MongoDB 7** · JWT (`python-jose`) · `passlib`/bcrypt · Docker |
| **Web** | **React 19** · **Vite** · React Router 7 · **Tailwind CSS 4** · MUI 7 · **i18next** (AR/FR) · pdf.js |
| **Mobile** | **Expo SDK 54** · **React Native 0.81** · React 19 · **Expo Router** · React Query · axios · i18next · expo-secure-store · expo-av |
| **Tooling / tests** | **pytest** (+ `mongomock-motor`, `httpx`) · TypeScript · ESLint · EAS Build (APK/IPA) |

---

## Repository structure

```text
NEW-REPO/
├── backend/        FastAPI + MongoDB API (app/, routers/, models/, tests/)
├── front/          Web app — React + Vite (src/pages, components, i18n, …)
├── mobile/         Mobile app — Expo / React Native (app/, src/, README.md)
├── docs/           Design specs (docs/superpowers/specs)
└── docker-compose.yml   db + backend + web frontend
```

---

## Getting started

### 1) Backend + database (Docker — easiest)

```bash
cd NEW-REPO
docker compose up --build                     # MongoDB + API (:8000) + web frontend (:3000)
docker compose exec backend python seed.py    # demo data + accounts
```

Health check: `http://localhost:8000/api/health` → `{"status":"ok"}`.

**Seeded demo accounts** (password: `password`):
`super@massar.tn` (super admin) · `admin@massar.tn` (school admin – Tunis) ·
`ahmed@test.tn` (candidate).

### 2) Web app (dev)

```bash
cd front
npm install
npm run dev          # Vite dev server, proxies /api → http://127.0.0.1:8000
```

### 3) Mobile app

```bash
cd mobile
npm install
# set expo.extra.apiUrl in app.json to your machine's LAN IP (phones can't use localhost)
npx expo start       # scan the QR with Expo Go
```

Build an installable **APK** with EAS: `eas build -p android --profile preview`.
Full mobile instructions: [`mobile/README.md`](mobile/README.md).

---

## Testing

```bash
cd backend
pip install -r requirements-dev.txt
pytest                      # API, auth, planning, support — runs on mongomock (no DB needed)
```

Web: `cd front && npm run build` · Mobile: `cd mobile && npx tsc --noEmit`.

---

## Security & privacy notes

- HTTP-only cookies + CSRF (web) and Bearer + session-verifier (mobile); single-device,
  3-device-limit enforcement.
- Passwords hashed with **bcrypt**; super-admin write actions require **password re-confirmation**.
- The guide **chatbot runs fully on-device** (guided tree + local keyword search) — **no user
  query is ever sent to a third-party AI service**.
- Dev configs allow cleartext HTTP for LAN testing; use HTTPS in production.

---

## Roadmap

- **Account types** (`code` vs `conduite`) selector for super admins (backend already prepped).
- **Chatbot Phase 3** (optional): an external LLM for open-ended Tunisian-derja Q&A, behind a
  backend proxy with route guardrails.
- **Super-admin** section on mobile · **payments/billing** · push notifications.

---

*Massar — from the first lesson to the license. مسار — من أول درس إلى رخصة السياقة.*
