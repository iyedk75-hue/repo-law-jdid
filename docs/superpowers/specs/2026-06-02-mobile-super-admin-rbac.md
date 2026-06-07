# Plan: Super-Admin on Mobile (RBAC parity with web)

**Date:** 2026-06-02
**Goal:** Add the **super-admin** role to the Massar mobile app so a platform owner can,
from their phone, oversee **all auto-schools, their school-admins, and all candidates
across the network** — including their **addresses** (school city/street) and **access
locations** (login IP/device logs) — reusing the same **RBAC** the web enforces.

---

## 0. What "addresses" means here

The app has two distinct "address" concepts; the super-admin mobile area surfaces both:

1. **Physical addresses** — `AutoSchool.city` + `AutoSchool.address`
   ([models.py:17-25](../../../backend/app/models/models.py#L17-L25)). Shown on the
   auto-schools list/detail. (Candidates/admins have **no** street address field today —
   they inherit their school's location. See Open Question Q3 if per-user street addresses
   are wanted.)
2. **Network addresses / access tracking** — `LoginLog.ip_address`, `device_type`,
   `device_id`, `os`, `created_at` ([models.py:219-235](../../../backend/app/models/models.py#L219-L235)),
   exposed by `GET /api/super-admin/logs` ([admin_logs.py:17-71](../../../backend/app/routers/admin_logs.py#L17-L71)).
   This is how the super-admin "tracks" where admins and candidates log in from.

---

## 1. Current state (what we can reuse)

### Backend — already mobile-ready
- **RBAC is bearer-compatible already.** Every role cookie dependency falls back to the
  mobile bearer token: `_user_from_cookie()` → bearer fallback
  ([deps.py:131-139](../../../backend/app/deps.py#L131-L139)). `require_super_admin`
  depends on `get_current_super_admin_user` → `_user_from_cookie(SUPER_ADMIN_TOKEN_COOKIE)`,
  so **a super-admin JWT in `Authorization: Bearer` already passes** all
  `/api/super-admin/*` guards ([deps.py:190-193](../../../backend/app/deps.py#L190-L193)).
- **Super-admin API already exists** and is mounted under `/api/super-admin`
  ([main.py:271-287](../../../backend/app/main.py#L271-L287)):
  - `dashboard`, `candidates`, `insights` (shared, super-scoped → **global**)
  - `auto-schools` CRUD + activate/deactivate ([admin_schools.py](../../../backend/app/routers/admin_schools.py))
  - `auto-schools/{id}/admins` CRUD ([admin_school_admins.py](../../../backend/app/routers/admin_school_admins.py))
  - `logs` (login/IP/device) ([admin_logs.py](../../../backend/app/routers/admin_logs.py))
  - `questions`, `courses`, `settings` (content authoring — deferred for mobile)
- **Single-device + 3-device limit + session-verifier** all apply unchanged (same
  `_do_login` path the candidate/admin mobile logins use).

### Backend — the ONE missing piece
- `auth_mobile.py` exposes only `/mobile/login` (candidate) and `/mobile/admin/login`
  (school admin) ([auth_mobile.py:58-67](../../../backend/app/routers/auth_mobile.py#L58-L67)).
  There is **no** `/mobile/super-admin/login`. Without it the app cannot mint a
  super-admin bearer token. **This is the only backend code change required.**

### Mobile — what must grow
- `AuthContext` only knows `isCandidate` / `isSchoolAdmin`
  ([AuthContext.tsx:88-89](../../../mobile/src/auth/AuthContext.tsx#L88-L89)); no
  `isSuperAdmin`, no `superAdminLogin()`.
- Routing gates (`app/index.tsx`, `app/(admin)/_layout.tsx`) only branch on
  candidate/school-admin. No `(super-admin)` route group exists.
- No super-admin login screen, tabs, or screens. No super-admin endpoints in
  `src/api/endpoints.ts`.

---

## 2. Architecture decisions

- **Reuse the web's super-admin REST API verbatim** over bearer auth — no new aggregation
  endpoints except where a mobile view needs a smaller payload (none identified yet).
- **Separate Expo Router group `app/(super-admin)/`** mirroring `(admin)/`, with its own
  tab bar and a role guard `_layout.tsx`. Keeps RBAC isolation explicit at the navigation
  layer (defense-in-depth on top of the server guards).
- **Single shared device-id / token store.** A super-admin logs in through the same
  `expo-secure-store` token slot; role is read from `GET /mobile/user`. Logging in as a
  different role replaces the stored token (same as today).
- **Scope (recommended P1):** the four things that match the request — **oversight, not
  content authoring**:
  1. Global dashboard + insights (reuse P2 insights, super-scoped)
  2. **Auto-schools** (list/detail/activate-deactivate + addresses) + **create/edit**
  3. **School-admins** per school (list/create/edit/deactivate)
  4. **Candidates** global (reuse admin candidate screens, super base path)
  5. **Logs / access tracking** (who, role, IP, device, when — filter by role/school)
  - **Deferred (web-only for now):** questions bank, course/media authoring, global
    settings. These are heavy authoring flows better on desktop (see Q2).

---

## 3. Backend changes (Part A — ~15 lines)

**A1. Mobile super-admin login** — `backend/app/routers/auth_mobile.py`
```python
@router.post("/super-admin/login")
async def mobile_super_admin_login(body: LoginRequest, request: Request):
    """Super-admin login for the mobile app."""
    return await _do_login(body, request, expected_role="super_admin")
```
`_do_login` already enforces role match, password, device-limit, single session, and
returns `{user, access_token, session_verifier, token_type}`
([auth_mobile.py:44-67](../../../backend/app/routers/auth_mobile.py#L44-L67)). Confirm
`expected_role` is compared against `user.role` and that `"super_admin"` is accepted.

**A2. (Verify only)** Confirm `_do_login`'s role check rejects mismatches (a candidate
hitting `/super-admin/login` → 401/403) and that `require_super_admin` rejects a
school-admin bearer on `/api/super-admin/*` (it does, via role check). No code change
expected — covered by tests in A3.

**A3. Tests** — `backend/tests/test_mobile_super_admin.py`
- `test_super_admin_login_and_access`: seed a super-admin, `POST /api/mobile/super-admin/login`
  → 200 + token; with that bearer, `GET /api/super-admin/insights`, `/auto-schools`,
  `/logs` → 200.
- `test_super_admin_login_rejects_non_super`: school-admin creds on `/super-admin/login`
  → 401/403.
- `test_school_admin_bearer_blocked_from_super_routes`: school-admin bearer on
  `/api/super-admin/auto-schools` → 403.
- Run in the `python:3.12-slim` Docker harness (existing pattern), expect all green.

> No changes to `main.py`, `deps.py`, or any `/api/super-admin/*` router.

---

## 4. Mobile API layer (Part B)

**B1. Types** — `mobile/src/api/types.ts`: add `AutoSchool`, `SchoolAdminRow`,
`LoginLogRow`, `LogsResponse`, `Paginated<…>` reuse. Shapes mirror the router JSON
(e.g. school: `{id,name,address,city,phone,max_candidates,current_candidates,is_active}`;
log: `{id,user_name,user_email,user_role,action,device_type,ip_address,device_id,os,created_at}`).

**B2. Endpoints** — `mobile/src/api/endpoints.ts`, new `superAdminApi` block (base
`/super-admin`):
```ts
export const superAdminApi = {
  dashboard:  () => get<AdminDashboard>("/super-admin/dashboard"),
  insights:   () => get<AdminInsights>("/super-admin/insights"),
  candidates: (p) => get<CandidateList>("/super-admin/candidates", p),
  candidate:  (id) => get<any>(`/super-admin/candidates/${id}`),
  schools:    (page=1) => get<Paginated<AutoSchool>>("/super-admin/auto-schools", { page }),
  createSchool: (form) => postForm("/super-admin/auto-schools", form, "post"),
  updateSchool: (id, form) => postForm(`/super-admin/auto-schools/${id}`, form, "put"),
  activateSchool:   (id) => patch(`/super-admin/auto-schools/${id}/activate`),
  deactivateSchool: (id) => patch(`/super-admin/auto-schools/${id}/deactivate`),
  schoolAdmins: (sid, page=1) => get(`/super-admin/auto-schools/${sid}/admins`, { page }),
  createSchoolAdmin: (sid, body) => post(`/super-admin/auto-schools/${sid}/admins`, body),
  updateSchoolAdmin: (sid, id, body) => patch(`/super-admin/auto-schools/${sid}/admins/${id}`, body),
  deleteSchoolAdmin: (sid, id) => del(`/super-admin/auto-schools/${sid}/admins/${id}`),
  logs: (p) => get<LogsResponse>("/super-admin/logs", p), // {q, role, auto_school_id, page}
};
```
- **Auth**: add `superAdminLogin` to `authApi` → `post("/mobile/super-admin/login", …)`.
- The shared axios client already attaches `Authorization`/`X-Session-Verifier`/`X-Device-Id`,
  so no client change.

---

## 5. Mobile auth, routing & RBAC (Part C)

**C1. AuthContext** — `mobile/src/auth/AuthContext.tsx`
- Add `isSuperAdmin: user?.role === "super_admin"` and `superAdminLogin(email,password)`
  (mirrors `adminLogin`, calls `authApi.superAdminLogin`).
- Extend the `AuthState` interface + memo deps.

**C2. Entry gate** — `mobile/app/index.tsx`: add
`if (isSuperAdmin) return <Redirect href="/(super-admin)/(tabs)/dashboard" />;` **before**
the school-admin branch.

**C3. New route group** — `mobile/app/(super-admin)/`:
- `_layout.tsx` — role guard: not authenticated → `/(auth)/super-admin-login`; not
  super-admin → redirect to their correct home (candidate/admin) ; renders `<Stack>` +
  `<ChatWidget/>` (mirror `(admin)/_layout.tsx`).
- `(tabs)/_layout.tsx` — tab bar: **Dashboard · Schools · Candidates · Logs · Profile**
  (icons: `grid-outline`, `business-outline`, `people-outline`, `pulse-outline`,
  `person-outline`).
- `(tabs)/dashboard.tsx`, `(tabs)/schools.tsx`, `(tabs)/candidates.tsx`,
  `(tabs)/logs.tsx`, `(tabs)/profile.tsx`.
- Detail/stack routes: `schools/[id].tsx` (school + its admins), `schools/new.tsx`,
  `schools/[id]/admins/new.tsx`, `candidates/[id].tsx`.
- Register `<Stack.Screen name="(super-admin)" />` in `app/_layout.tsx`.

**C4. Super-admin login screen** — `mobile/app/(auth)/super-admin-login.tsx`
- Clone `admin-login.tsx`; call `superAdminLogin`; on success route to
  `/(super-admin)/(tabs)/dashboard`. Distinct title/subtitle ("Espace super-admin" /
  "فضاء المشرف العام"). Keep it reachable from the admin-login screen via a small
  "Super-admin?" link (or a long-press / hidden affordance — see Q1).

---

## 6. Mobile screens (Part D)

**D1. Dashboard** (`(super-admin)/(tabs)/dashboard.tsx`)
- Reuse the P3 insights UI: 4 KPI tiles (network-wide candidates, avg score, completed
  quizzes, exams passed), registrations trend, weakest chapters, at-risk — fed by
  `superAdminApi.insights()` (global scope). Add a small **"Schools" KPI** (total active
  schools) from `superAdminApi.dashboard()`.

**D2. Auto-schools** (`schools.tsx` + `schools/[id].tsx`)
- List: card per school — name, **city · address**, candidate count `current/max`, active
  pill. Search + pagination (reuse `Paginated` pattern).
- Detail: school header (address block, WhatsApp phone → tap-to-call/WhatsApp),
  activate/deactivate toggle (toast on success/error — reuse existing toast system),
  embedded **school-admins** list with create/edit/deactivate, and a "Candidates of this
  school" shortcut (filter candidates by `auto_school_id`).
- Create/edit form: name, city, address, phone, max_candidates (`postForm`/`put`).

**D3. School-admins** (inside school detail + `schools/[id]/admins/new.tsx`)
- List admins (name, email, status); create (name/email/phone/password); edit; deactivate.
  Toasts on every mutation (parity with the rest of the app).

**D4. Candidates (global)** (`candidates.tsx` + `candidates/[id].tsx`)
- Reuse the existing admin candidate list/detail components but pointed at
  `superAdminApi` (global, all schools). Show the candidate's **school + city** so the
  super-admin sees "addresses". Read-only or full CRUD per Q2.

**D5. Logs / access tracking** (`logs.tsx`)
- Paginated list: who (name+email), **role badge**, action, **IP address**, device
  type/os, relative time. Filters: role (admin/candidate/super_admin), school
  (`auto_school_id`), text search — all already supported by the logs endpoint
  ([admin_logs.py:17-24](../../../backend/app/routers/admin_logs.py#L17-L24)). This is the
  core "track admins & candidates by address (IP) / location" view.

**D6. Profile** — reuse the shared profile screen; show role = Super-admin; logout.

> All mutations use the existing global success/error toast; all lists reuse
> `Loader`/`ErrorView`/`Muted`/`Card`/`Avatar`/`Pill`. RTL + Tajawal inherited.

---

## 7. i18n (Part E)

Add a balanced `superAdmin.*` block to **both** `mobile/src/i18n/locales/fr.json` and
`ar.json` (keys: `dashboard, schools, schoolsHint, address, city, phone, maxCandidates,
activeSchools, admins, addAdmin, candidatesOf, logs, logsHint, role, ipAddress, device,
when, filterRole, filterSchool, allRoles, allSchools, activate, deactivate, superAdminLogin,
…`). Add `tabs.schools`, `tabs.logs`. Verify with the existing key-balance node script
(must stay equal count, currently 248/248).

---

## 8. Verification (Part F)

- **Backend:** new pytest file green in `python:3.12-slim` Docker; full suite still passes.
- **Live:** rebuild backend container; `POST /api/mobile/super-admin/login` with the
  seeded super-admin → token; with that bearer hit `/api/super-admin/{insights,auto-schools,logs}`
  → 200 and populated (the P2 demo data already exists network-wide).
- **Mobile:** `npx tsc --noEmit` exit 0; i18n balance script equal; then on a device:
  log in as super-admin → land on super-admin tabs; browse schools (see addresses),
  open a school, add/deactivate a school-admin (toast), view global candidates, open
  Logs and filter by role/school (see IP addresses); switch language to AR (RTL); log out
  and confirm a candidate/school-admin login still routes correctly (RBAC isolation).
- **Negative RBAC:** confirm a school-admin token gets 403 on `/api/super-admin/*` and the
  mobile guard redirects a non-super user out of `(super-admin)`.

---

## 9. Phasing / todo backbone

1. **A** Backend: `/mobile/super-admin/login` + tests (verify RBAC bearer reaches super routes).
2. **C** Mobile auth+routing: `isSuperAdmin`, `superAdminLogin`, entry gate, `(super-admin)`
   group + guard + login screen → can log in and land on an (empty) dashboard.
3. **D1** Dashboard (reuse insights) → first real screen.
4. **D2/D3** Auto-schools + school-admins (addresses + admin management).
5. **D5** Logs (access/IP tracking).
6. **D4** Global candidates.
7. **E/F** i18n balance + full verification pass.

---

## 10. Risks & open questions

- **Q1 — Super-admin login discoverability.** Should the super-admin login be a visible
  link on the admin-login screen, or a hidden/guarded affordance (super-admin is a platform
  owner, not a public role)? *Recommendation: a small "Super-admin" text link on the
  admin-login screen.*
- **Q2 — Candidate/admin write scope on mobile.** Full CRUD (create/edit/deactivate) for
  schools/admins/candidates, or **read-only oversight** for P1 with writes added later?
  *Recommendation: schools + school-admins writable (that's the core ask); candidates
  read-only on mobile P1 (heavy create form already exists on web/admin).*
- **Q3 — Per-user street addresses.** The request says "candidates (addresses)". Today only
  schools have a street address; candidates inherit their school's city. If genuine
  per-candidate street addresses are wanted, add `User.address`/`User.city` (model +
  serializers + web/admin forms) — a separate, larger change. *Recommendation: treat
  "addresses" as school location + login IP for now; confirm before adding user address
  fields.*
- **Q4 — Content authoring (questions/courses/settings) on mobile.** Deferred. Confirm
  desktop-only is acceptable.
- **Device limit interaction:** a super-admin testing on phone + web counts toward the
  3-device limit; same behavior as other roles (reset via mongosh if needed during dev).
```
