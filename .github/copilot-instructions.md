# Copilot Instructions — Massar

Massar is a Tunisian driving-school management platform (auto-école). It handles candidate registration, quiz-based exam prep, course delivery, and multi-school administration.

## Architecture

**Monorepo with three services** orchestrated via `docker-compose.yml`:

| Service | Tech | Port |
|---------|------|------|
| `backend` | FastAPI + Beanie (MongoDB ODM) + Motor | 8000 |
| `frontend` | React 19 + Vite + Tailwind CSS v4 | 3000 (nginx) / 5173 (dev) |
| `db` | MongoDB 7 | 27017 |

### Three-tier role system

Every route, cookie, and API prefix is scoped to one of three roles:

| Role | Cookie | API prefix | Frontend path prefix |
|------|--------|------------|---------------------|
| `candidate` | `access_token` | `/api` | `/dashboard`, `/quiz`, `/courses` |
| `admin` (school) | `admin_access_token` | `/api/admin` | `/admin/*` |
| `super_admin` | `super_admin_access_token` | `/api/super-admin` | `/super-admin/*` |

Shared admin routers (`admin_dashboard`, `admin_candidates`) are mounted at both `/api/admin` and `/api/super-admin` with different dependency guards.

### Auth & security flow

- **Cookie-based JWT auth** — no Bearer tokens. JWTs contain `sub` (user ID), `exp`, and `sid` (session ID).
- **Single-device enforcement** — each login creates an `ActiveSession` tied to a device ID (`X-Device-Id` header). Old sessions are invalidated. After 3 unique devices, candidate accounts are auto-deactivated.
- **CSRF protection** — state-changing requests require `X-CSRF-Token` header matching the `csrf_token` cookie. Login/register/logout endpoints are exempt.
- **Super-admin step-up** — write operations under `/api/super-admin` require recent password confirmation (stored as `password_confirmed_at` on `ActiveSession`). The frontend saves the pending action to `sessionStorage`, redirects to `/confirm-password`, then replays it.

### Frontend API layer (`front/src/lib/api.js`)

All API calls go through a centralized `request()` wrapper that:
- Attaches `X-Device-Id` from localStorage
- Reads `csrf_token` cookie and sends it as `X-CSRF-Token` for POST/PUT/PATCH/DELETE
- Uses `credentials: 'include'` for cookie transport
- On 401 → dispatches `auth:unauthorized` custom event (caught by `AuthContext`)
- On 403 "Password confirmation required" → saves action to sessionStorage, redirects to confirm-password page

### Frontend auth bootstrap (`front/src/contexts/AuthContext.jsx`)

On mount, probes endpoints sequentially: `/super-admin/user` → `/admin/user` → `/user`. First success determines the user role. Re-verifies every 15 seconds and on window focus.

### i18n

Two languages: Arabic (`ar`, default) and French (`fr`). Translations live in `front/src/i18n/locales/`. Locale is persisted in localStorage. RTL is toggled via CSS classes (`locale-rtl` / `locale-ltr`) on `<html>`.

### Data model conventions (Beanie/MongoDB)

- All documents have `created_at` / `updated_at` fields defaulting to UTC.
- References between documents use `PydanticObjectId` (soft references, no foreign keys).
- Multi-language content fields use `_ar` / `_fr` suffixes (e.g., `title_ar`, `title_fr` on `Course`).
- `AppSettings` is a singleton document for global config (quiz timer, exam question count).

## Commands

### Run everything (Docker)

```sh
docker compose up --build
```

### Backend (local dev)

```sh
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Seed the database:

```sh
python seed.py
```

Default seed accounts: `super@massar.tn`, `admin@massar.tn`, `admin.sfax@massar.tn`, `ahmed@test.tn` — all with password `password`.

### Frontend (local dev)

```sh
cd front
npm install
npm run dev       # Vite dev server on :5173, proxies /api and /uploads to :8000
npm run build
npm run lint
```

### Environment

Copy `.env.example` to `.env`. Key variables: `MONGODB_URL`, `SECRET_KEY`, `COOKIE_SECURE`, `CSRF_COOKIE_NAME`.

## Conventions

### Backend

- **Router organization**: `backend/app/routers/` — prefixed with `admin_` for admin routes, `candidate_` for candidate routes. `auth.py` handles all login/register/logout.
- **Schemas**: Pydantic models in `backend/app/schemas/schemas.py`.
- **Dependencies**: Auth guards in `backend/app/deps.py` — use `require_candidate`, `require_school_admin`, `require_super_admin` as FastAPI dependencies.
- **Datetime handling**: Use `ensure_utc()` and `utc_iso()` from `backend/app/datetime_utils.py` for consistent UTC formatting (ISO 8601 with `Z` suffix).
- **Password hashing**: `hash_password()` / `verify_password()` from `deps.py` (passlib + bcrypt).

### Frontend

- **Path alias**: `@` maps to `src/` (configured in `vite.config.js`). Use `@/components/...`, `@/lib/api`, etc.
- **Route guards**: Defined in `App.jsx` — `RequireAuth`, `RequireCandidate`, `RequireSchoolAdmin`, `RequireSuperAdmin`, `GuestOnly`.
- **API calls**: Always use the `api` object from `@/lib/api.js`. Never use raw `fetch`.
- **Layouts**: `AppLayout` (authenticated, sidebar) and `GuestLayout` (split-panel auth pages).
- **Components**: Reusable UI components in `front/src/components/ui/`.

### Design system

- Admin theme: brown/amber palette. Candidate theme: blue palette.
- CTA buttons: orange, `rounded-full`.
- Cards: `rounded-2xl` or `rounded-3xl` with glassmorphism.
- Inputs: `rounded-xl`.
- Mobile-first responsive design. Arabic is the primary language (RTL-first).

### Nginx (production)

- `/api/` and `/uploads/` are proxied to the backend container.
- `/assets/` gets 1-year immutable cache (Vite hashed filenames).
- All other paths fall back to `index.html` (SPA routing).
- Max upload body: 500MB.
