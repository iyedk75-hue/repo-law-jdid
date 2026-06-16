# Automatic Candidate Type from Exam Result — Design

**Date:** 2026-06-16
**Status:** Approved (design)
**Area:** Candidate `account_type` lifecycle — driven automatically by the exam-result follow-up

## Problem

Today a school admin sets a candidate's `account_type` (code ↔ conduite) manually via a
dropdown in the candidate profile form, and the 24h exam follow-up popup
([ExamFollowupPopup.jsx](../../../front/src/components/ui/ExamFollowupPopup.jsx)) only
marks the exam passed/failed and then *navigates the admin to the profile* to change the
type by hand.

We want the type to change **automatically** from the exam result, removing the manual
step:
- **Yes** (candidate passed) → promote to `conduite` automatically.
- **No** (candidate failed) → deactivate the candidate's account.
- The manual dropdown is removed for the school admin; the super admin keeps it.
- The super admin is always informed (read-only), as today.

## Decisions (confirmed)

- **On "No":** mark the exam `failed`, set candidate `status="inactive"` (logged out),
  **keep the school quota slot** (do NOT decrement `max_candidates`), notify super admin,
  super admin can reactivate later. A **confirm dialog** precedes deactivation (destructive,
  reversible only by super admin).
- **On "Yes":** mark the exam `passed`, set candidate `account_type="conduite"`, notify
  super admin. **No navigation** — the popup advances to the next queued candidate.
- **Dropdown removal:** the `account_type` Select is removed from the school-admin form.
  The **super admin keeps it** (manual set/revert, exactly as today).
- **Wiring:** a single server-side endpoint resolves the follow-up atomically (Approach A).

## Architecture

### Backend — new resolve endpoint

`POST /api/admin/exams/{exam_id}/followup` — school-admin guarded
(`require_school_admin`), in `backend/app/routers/admin_exams.py`. Body:

```json
{ "result": "passed" | "failed" }
```

Validation (all → 4xx, no state change):
- exam exists and `exam.auto_school_id == admin.auto_school_id` (else 404)
- `exam.status == "scheduled"` (else 409 — already resolved)
- candidate exists and `account_type == "code"` (else 409 — not in code phase)
- `result` ∈ {`passed`, `failed`} (else 422)

Transaction:
- **passed:** `exam.status = "passed"`; `candidate.account_type = "conduite"`;
  `_notify_type_change(candidate, "code", "conduite", admin, override=False)`;
  save both.
- **failed:** `exam.status = "failed"`; `candidate.status = "inactive"`
  (max_candidates **unchanged**); `await clear_user_sessions(candidate.id)`;
  notify super admins of the deactivation (see below); save both.

Returns `{ "result": <result>, "candidate_id": ..., "account_type": ..., "status": ... }`.

`_notify_type_change` already exists in `admin_candidates.py`. To avoid a cross-router
import, factor the super-admin notification helpers into a small shared module
`backend/app/notifications.py` (functions `notify_type_change(...)` and a new
`notify_candidate_deactivated(candidate, actor, reason)`), and have both
`admin_candidates.py` and `admin_exams.py` import from it. This keeps each router file
focused and removes the duplication risk.

**Super-admin deactivation notification:** a new `Notification` of
`type="candidate_deactivated"`, `status="info"`, `ref_id=candidate.id`, targeting each
super admin, with a French stored message (e.g. "{actor} a désactivé {candidate} après
un échec à l'examen.") and `meta` `{candidate_id, candidate_name, by_name, reason:
"exam_failed", at}`. Mirrors the existing `account_type_changed` info notification. The
super-admin bell renders stored text (it has no AR i18n key, same as
`account_type_changed`), so no new i18n key is required on the super-admin side.

### Backend — unchanged

- `update()` `account_type` branch stays (super admin keeps the combo; forward-only for
  school admin remains, but the school-admin form no longer submits it).
- Super-admin-only `deactivate` / `activate` endpoints and the `status`-change gate in
  `update()` are untouched. The new followup endpoint is the **only** new
  school-admin-allowed deactivation and is narrowly scoped (exam-failed, keeps quota).

### Frontend — `ExamFollowupPopup.jsx`

- Replace the two-step (PATCH exam + navigate) with a single call to the resolve endpoint.
- **Yes** → `api.post(`${apiBasePath}/exams/${current.exam_id}/followup`, { result: 'passed' })`
  → advance queue (`idx+1` or `dismissAll`). Remove the `navigate(...)` to candidate edit.
- **No** → open a confirm (reuse `ConfirmPopup`) titled/bodied from
  `ui.exam_followup.deactivate_confirm*`; on confirm →
  `api.post(... , { result: 'failed' })` → advance queue.
- Keep the once-per-session `SEEN_KEY` behavior and the queue.
- Errors (409/404) are swallowed and the queue advances (the exam was already resolved or
  no longer eligible).

### Frontend — `CandidateForm.jsx`

Wrap the `account_type` Select block (and its hint text) in `{isSuperAdmin && ( … )}`.
The school-admin form then neither shows nor submits `account_type`. No other field
changes. The override-confirm in `Edit.jsx` now only triggers for super admin (school
admin can't change type via the form) and is left as-is — still correct for super admin.

### i18n (`ar.json` / `fr.json`)

- `ui.exam_followup.yes`: change to "نعم" / "Oui" (drop "go to setup").
- Add `ui.exam_followup.deactivate_confirm_title` ("تعطيل المترشّح" / "Désactiver le
  candidat"), `ui.exam_followup.deactivate_confirm` ("سيتم تعطيل {{name}} بعد رسوبه في
  الامتحان. هل تريد المتابعة؟" / FR), and `ui.exam_followup.deactivate_cta` ("تعطيل" /
  "Désactiver").

## Data flow

```
24h after exam (scheduled, candidate=code)
        │  GET /admin/exams/followups  → queue
        ▼
ExamFollowupPopup (school admin)
   ├── Yes ─────────────► POST /admin/exams/{id}/followup {passed}
   │                         exam=passed, candidate=conduite, notify super-admin
   │                         popup → next
   └── No ──► ConfirmPopup ─► POST /admin/exams/{id}/followup {failed}
                                exam=failed, candidate=inactive (quota kept),
                                sessions cleared, notify super-admin
                                popup → next
```

## Testing

Backend (`backend/tests/test_exam_followup_resolve.py`):
- `passed` → exam status `passed`, candidate `account_type=="conduite"`, a
  super-admin `account_type_changed` notification exists.
- `failed` → exam status `failed`, candidate `status=="inactive"`, school
  `max_candidates` **unchanged**, candidate sessions cleared, a super-admin
  `candidate_deactivated` notification exists.
- Rejections: wrong-school exam (404), already-resolved exam (409), non-code candidate
  (409), invalid `result` (422).
- A school admin cannot resolve another school's exam.

Frontend: `npm run build` passes; live check of Yes (promotes, popup advances) and No
(confirm → deactivates, popup advances).

## Out of scope

- No change to the `/admin/exams/followups` query (its 24h/code/scheduled filter already
  matches who is eligible).
- No retake workflow (a deactivated candidate is reactivated by the super admin, who then
  manages re-scheduling — existing behavior).
- No change to candidate/super-admin notification mechanics beyond the one new
  `candidate_deactivated` info notification.
