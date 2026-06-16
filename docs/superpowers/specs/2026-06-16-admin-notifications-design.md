# Admin Notifications — Design

**Date:** 2026-06-16
**Status:** Approved (design)
**Area:** School-admin notification feed (bell + badge) and one urgent pop-up

## Problem

The candidate experience has a real notification feed plus proactive pop-ups
(`ExamNotificationPopup`, `DrivingSessionPopup`). The super-admin has a working
notification dropdown. The **school admin has almost nothing**: the bell icon
renders in the topbar, but `Topbar` bails out with `if (!isSuperAdmin) return;`
([front/src/components/Navigation.jsx:119](../../../front/src/components/Navigation.jsx)),
so a school admin's bell is always empty. The only proactive admin signal is the
recently-built `ExamFollowupPopup`.

School admins want to be kept informed about candidate and exam activity in their
school. This adds a school-admin notification feed (bell + unread badge) and wires
the relevant events into it.

## Decisions

- **Delivery:** bell feed + unread badge for everything; pop-ups only for the one
  urgent, action-required event (exam result needs recording — the existing
  `ExamFollowupPopup`).
- **Recipient model:** one admin per school; every candidate belongs to a school.
  Every notification targets that single school admin (`Notification.user_id = admin.id`).
- **Generation strategy:** **lazy materialization on read** (no cron). An idempotent
  "ensure" pass creates any missing notification rows when the admin opens the bell
  (or dashboard), deduped by a deterministic key so it never double-fires.
- **Localization:** the admin space is Arabic-first. Notification text is rendered
  **client-side** from `type` + `meta` via i18n keys, falling back to the stored
  `message`. (The existing super-admin bell renders stored French text directly; the
  new admin bell improves on that.)

## Notification catalog

Five types, all targeting the school admin of the candidate's school.

| # | `type` | Fires when | Source | Delivery | Links to |
|---|--------|-----------|--------|----------|----------|
| 1 | `candidate_added` | Super-admin creates a candidate for this admin's school | Event-driven | Feed | Candidate |
| 2 | `exam_result_due` | A `scheduled` exam is 24h+ past, candidate still `code` | Lazy | **Pop-up** (existing) + feed | Candidate setup |
| 3 | `exam_upcoming` | A `scheduled` exam is **today or tomorrow** | Lazy | Feed | Candidate |
| 4 | `driving_session_today` | A driving session is scheduled **today** | Lazy | Feed | Candidate |
| 5 | `candidate_ready` | A `code` candidate has completed a quiz session for **every chapter category** and has no upcoming exam | Lazy | Feed | Candidate |

Notes:
- **#1** is inserted the moment the super-admin creates the candidate (only when
  `actor.role == super_admin` and the candidate has an `auto_school_id`; a school
  admin creating their own candidate does **not** notify themselves).
- **#2** keeps the existing `ExamFollowupPopup` (polls `/admin/exams/followups`)
  unchanged; the ensure pass additionally drops a matching feed row so it appears in
  history with the others.
- **#5 "ready" definition:** a `code` candidate with at least one `completed`
  `QuizSession` for every chapter category that exists (excluding `final_exam`), and
  no `scheduled` exam. Completion is measured from `QuizSession`
  (`status == "completed"`, `question_category`), the same data the candidate
  dashboard uses.

## Backend architecture

### Model
Reuse `Notification` as-is (`type`, `ref_id`, `meta`, `is_read`, `created_at`).
No schema change. `user_id` is the recipient school admin.

`meta` carries the structured data the frontend needs to render localized text and
build links, e.g.:
```json
{ "candidate_id": "...", "candidate_name": "...", "exam_date": "2026-06-17" }
```

### New router: `admin_notifications.py` (`/api/admin/notifications`)
Mirrors `candidate_notifications.py`:
- `GET ""` — runs `ensure_admin_notifications(admin)`, then returns paginated rows
  (sorted `-created_at`) + `unreadCount`. Guarded by `require_admin`, scoped to
  `Notification.user_id == admin.id`.
- `PATCH /{id}/read` — mark one read (scoped to this admin).
- `POST /read-all` — mark all this admin's unread as read.

### Service: `ensure_admin_notifications(admin)`
Idempotent lazy pass, scoped to `admin.auto_school_id`. For each lazy type it
computes the candidate rows and inserts only those **missing**, deduped by a
deterministic key:

| Type | Dedup key | Condition |
|------|-----------|-----------|
| `exam_result_due` | `(type, ref_id=exam_id)` | `scheduled` exam, `exam_date + 24h < now`, candidate active + `code` |
| `exam_upcoming` | `(type, ref_id=exam_id)` | `scheduled` exam, `exam_date ∈ {today, tomorrow}` |
| `driving_session_today` | `(type, ref_id=session_id)` | session `date == today` |
| `candidate_ready` | `(type, ref_id=candidate_id)` | `code` candidate, all chapter quizzes completed, no `scheduled` exam |

Dedup is by existence check on `(user_id=admin.id, type, ref_id)` — fires once per
referenced entity regardless of read state. Cost is a handful of indexed queries on
one school, only when the admin opens the bell.

Reuses the `_parse_exam_dt` helper already in `admin_exams.py` for the `exam_date`
string ("YYYY-MM-DD") handling.

### Event-driven: `candidate_added`
In `admin_candidates.create`, after insert: if `actor.role == "super_admin"` and the
new candidate has an `auto_school_id`, find that school's admin
(`User.find_one(User.role == "admin", User.auto_school_id == candidate.auto_school_id)`)
and insert a `candidate_added` notification to them. (School-admin role string is
`"admin"`; `require_admin` requires exactly `role == "admin"`.)

## Frontend architecture

### Bell (Topbar in `Navigation.jsx`)
- Remove the `if (!isSuperAdmin) return;` guard; load notifications from the
  role-appropriate endpoint: school admin → `/admin/notifications`, super-admin →
  existing `/super-admin/notifications`.
- **Unread badge** on the bell icon driven by `unreadCount`.
- On open: render the dropdown; mark rows read (per-row on click, plus a read-all
  affordance). Badge clears as rows are read.
- **Localized rendering:** each row's text comes from `t('ui.admin_notifications.<type>.title')`
  and `...message` with `meta` interpolation (`{{name}}`, `{{date}}`), falling back
  to `n.message`. Each row links to the relevant entity (candidate edit / detail).

### Pop-up
`ExamFollowupPopup` is unchanged.

## i18n
New `ui.admin_notifications.*` block in `ar.json` and `fr.json`: a `title` and
`message` template per type, plus an optional `view` link label. AR is primary
(RTL), FR mirrored. Both files stay key-balanced.

## Testing
Backend (mirrors `test_exam_followups.py`):
- Each lazy type fires once for a qualifying candidate; dedup holds on re-run (no
  duplicate rows).
- Wrong-school candidates/exams excluded.
- `exam_upcoming` fires for today and tomorrow, not for later dates.
- `candidate_ready` fires only when all chapter quizzes are completed and no exam
  is scheduled.
- `candidate_added` inserts for the school admin when a super-admin creates a
  candidate, and does **not** fire when a school admin creates their own.
- Read-state persists (`PATCH read`, `read-all`); `unreadCount` correct.

## Out of scope
- No cron / background scheduler.
- No changes to candidate or super-admin notification behavior.
- No new notification delivery channels (email/SMS/push).
- No schema migration (existing `Notification` fields suffice).
