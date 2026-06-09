# Design: Candidate types (code/conduite) + Planning enhancements

**Date:** 2026-06-08
**Scope:** Web app (`front/` + `backend/`). Mobile parity is a follow-up, out of scope here.

Two phases, each with its own implementation plan:

- **Phase 1 — Core types & planning:** super-admin sets a candidate's `account_type` directly; candidates list gains a type filter + badge; driving-lesson assignment is restricted to `conduite` candidates; planning gains a weekly view.
- **Phase 2 — Approval workflow:** a school admin can *request* a type change on edit; the super admin approves/rejects it from a new super-admin notification list + login pop-up.

---

## Current state (what already exists)

- `User.account_type: Optional[str] = "code"` — values `"code"` | `"conduite"` ([models.py:45](../../../backend/app/models/models.py#L45)).
- `is_eligible_for_driving(user)` already gates candidate-side driving notifications on `account_type == "conduite"` ([deps.py:201](../../../backend/app/deps.py#L201)).
- The candidate **update** endpoint already validates + sets `account_type`; the **create** endpoint does **not** ([admin_candidates.py:171](../../../backend/app/routers/admin_candidates.py#L171)).
- `account_type` is serialized everywhere a candidate is returned.
- Planning lesson assignment searches candidates via `GET /…/candidates?q=…` ([planning/Index.jsx:266](../../../front/src/pages/admin/planning/Index.jsx#L266)); `_owned_candidate` checks role+school but **not** `account_type`.
- **Notifications are candidate-only** — model `Notification {user_id,title,message,is_read,type,created_at}`; router `/candidate/notifications` is `require_candidate`. **There is no admin/super-admin notification list, bell, or pop-up.** Phase 2 builds this.

### Roles, restated (from the user)
- **School admins do not create candidates** — they only edit. So the type *selector on create* is **super-admin only**.
- **Super admin:** sets/changes type directly (create + edit), applies immediately.
- **School admin:** editing the type submits a **request** that the super admin must approve.

---

# Phase 1 — Core types & planning

## F1 · Set candidate type (super-admin direct)

**Backend** (`admin_candidates.py`)
- `create` (POST): add `account_type: str = Form("code")`; validate `in ("code","conduite")` (422 otherwise); set on the new `User`.
- `update` (PATCH): already sets `account_type`, but gate it: **only apply when `user.role == "super_admin"`**. For a school admin, ignore the field in Phase 1 (Phase 2 turns it into a request). This keeps type changes super-admin-only until the approval flow lands.

**Frontend** (shared candidate form + create/edit pages)
- Add an `account_type` selector (segmented control or `Select`: **Code de la route** / **Conduite**), default `code`.
- Render it **editable only for super admin** (`useAuth().isSuperAdmin`). A school admin sees the current type as a **read-only badge** in Phase 1.
- Submit `account_type` as form data (super admin only).

**i18n:** `account_type`, `type_code`, `type_conduite` (FR + AR).

## F2 · Candidates list — filter + badge

**Backend** (`admin_candidates.py` `index`)
- Add `account_type: str | None = None` query param; when `in ("code","conduite")`, add `User.account_type == account_type` to the filter list. Available to both roles.

**Frontend** (`candidates/Index.jsx`)
- Add a **Type** filter `Select` (All / Code / Conduite) beside the existing school filter, stored in the URL (`account_type`) like the school filter (kept out of pagination state).
- Add a small **type badge** on each candidate row (e.g. amber "Conduite" / slate "Code").

**i18n:** `filter_type`, `all_types`, plus reuse `type_code`/`type_conduite`.

## F3 · Planning assignment = conduite only

**Frontend** (`planning/Index.jsx`, lesson modal)
- The candidate search call passes `&account_type=conduite` (reuses F2's param) → only conduite candidates are searchable.
- Empty-state hint when no conduite candidates exist: "Only 'conduite' candidates can be assigned to driving lessons."

**Backend** (`admin_planning.py` `_owned_candidate`)
- After the role/school checks, also require `cand.account_type == "conduite"`; otherwise 422 `{"errors":{"user_id":["candidate_not_conduite"]}}`. Defense-in-depth so the rule holds even if the UI is bypassed. Applies to `create` and `update` (reassignment).

**i18n:** `only_conduite_hint`, `candidate_not_conduite`.

## F4 · Planning weekly view

**Backend** (`admin_planning.py` `index`)
- Add `view: str = Query("day")` (`day` | `week`).
- `day` → unchanged (sessions for `date`).
- `week` → compute the **Monday-start week** containing `date`; return sessions for those 7 days. Response adds `view`, `range: {start, end}`, and `days: [ISO dates]`. `cars` unchanged. (Keep the existing per-day shape for `day`.)

**Frontend** (`planning/Index.jsx`)
- **Day / Week toggle** in the header. Date-nav steps ±1 day (day) or ±7 days (week); the "Today" button and the date label adapt (week shows the range).
- **Day view:** existing cars-as-columns grid, untouched.
- **Week view (new `WeekGrid`):** **7 day-columns × time-rows**; each session rendered as a **bar colored by its car**, with a **car color legend** above the grid. Clicking an empty slot opens the existing lesson modal (which already has a car picker) pre-filled with that day+time. Reuses the day grid's geometry (DAY_START/END, ROW_H) and the mobile tap-row sizing.
- **Mobile:** week view is desktop-oriented; on small screens default to **day** view (toggle still available, week scrolls horizontally).

**i18n:** `view_day`, `view_week`, `week_of`.

## Phase 1 — verification
- Backend tests (Docker `python:3.12`): create-with-`account_type` (super), index `account_type` filter, planning rejects a `code` candidate (422), week endpoint returns 7 days.
- `cd front && npm run build`; i18n key-balance (FR == AR).
- Manual: super admin sets type on create/edit; school admin sees read-only badge; candidates filter + badges; assign a conduite candidate (and confirm a code candidate can't be searched/assigned); Day↔Week toggle, AR/RTL.

---

# Phase 2 — Approval workflow

A school admin requests a type change; the super admin approves/rejects from a new super-admin notification surface.

## Data model

**`User`** — add:
- `pending_account_type: Optional[str] = None` — the requested new type, or `None` when nothing is pending.
- `pending_account_type_by: Optional[PydanticObjectId] = None` — requesting admin.
- `pending_account_type_at: Optional[datetime] = None`.

**`Notification`** — add (all optional → backward-compatible):
- `action_type: Optional[str] = None` — e.g. `"account_type_request"`.
- `ref_id: Optional[PydanticObjectId] = None` — the candidate.
- `meta: Optional[dict] = None` — `{candidate_name, current_type, requested_type, requested_by_name, school_name}`.
- `status: Optional[str] = None` — `"pending" | "approved" | "rejected"` for actionable notifications.

## Flow

1. **Request (school admin edits type)** — `update` (PATCH) in `admin_candidates.py`: when `user.role == "admin"` and the submitted `account_type` differs from the candidate's current type:
   - Do **not** change `account_type`. Set `pending_account_type` (+ `_by`, `_at`).
   - Create a `Notification` for **every** `super_admin` user: `action_type="account_type_request"`, `ref_id=candidate.id`, `status="pending"`, `meta={…}`.
   - If a pending request already exists, **supersede** it (overwrite pending fields; mark the old pending notifications `superseded`/read).
   - Return a flag so the UI shows "Request sent — awaiting super-admin approval."

2. **Super-admin notifications (new router, `require_super_admin`)**
   - `GET /super-admin/notifications?page=` — list newest-first.
   - `POST /super-admin/notifications/{id}/approve` — guard `action_type=="account_type_request"` & `status=="pending"`; load candidate via `ref_id`; set `candidate.account_type = candidate.pending_account_type`; clear the pending fields; set notification `status="approved", is_read=True`; mark sibling pending notifications for the same candidate resolved; create a Notification for the requesting admin ("approved").
   - `POST /super-admin/notifications/{id}/reject` — clear the candidate's pending fields; notification `status="rejected", is_read=True`; resolve siblings; notify the admin ("rejected").
   - `POST /super-admin/notifications/read-all` (optional parity).

3. **Super-admin direct change supersedes pending** — if the super admin edits the type directly while a request is pending, apply it and clear the pending fields + resolve sibling notifications.

## Frontend (Phase 2)

- **Super-admin notification list** (bell dropdown + a `/super-admin/notifications` page): renders each `account_type_request` with the candidate name, current → requested type, requester, school, and inline **Approuver / Rejeter** buttons that call the endpoints and refresh. Each item also links to the candidate's edit page.
- **Login pop-up** for the super admin when `status=="pending"` requests exist (reuse the candidate `ExamNotificationPopup` pattern): "N candidate type changes awaiting your approval." Buttons: review / dismiss.
- **School-admin side:** the candidate's edit form/list shows a **"pending → conduite (awaiting approval)"** indicator while `pending_account_type` is set. School admins have no notification bell today, so the approve/reject *result* is surfaced minimally: once resolved, the pending indicator simply clears (the row shows the new type after approval, or the unchanged type after rejection). A dedicated admin notification bell is a follow-up.

**i18n:** `notifications`, `type_request_title`, `type_request_msg`, `approve`, `reject`, `request_sent`, `pending_approval`, `approved`, `rejected` (FR + AR).

## Edge cases
- **Multiple super admins:** notify all; the first to act resolves; siblings are marked resolved so they don't double-apply.
- **Candidate switched conduite→code with future driving sessions:** leave existing sessions in place (no auto-cancel) for Phase 1/2; surface as a possible future cleanup. (Decision: keep — avoids destructive side effects.)
- **Approve when candidate deleted/changed:** guard endpoints; if the candidate or pending state is gone, return 409 and mark the notification resolved.

## Phase 2 — verification
- Backend tests: school-admin type edit creates a pending request + super-admin notification and does **not** change `account_type`; approve applies + clears pending; reject discards; both endpoints reject non-super-admins; sibling-resolution works.
- Web build + i18n balance.
- Manual: school admin requests change → super admin sees pop-up + list → Approuver applies it (candidate now conduite, assignable in planning) / Rejeter discards.

---

## Out of scope (follow-ups)
- **Mobile** parity for all of the above (type selector, filter, planning conduite-only, weekly view, super-admin notifications).
- A full admin-facing notification bell (Phase 2 uses a minimal flash for the school admin's approve/reject result).
- Auto-cancelling driving sessions when a candidate leaves `conduite`.
