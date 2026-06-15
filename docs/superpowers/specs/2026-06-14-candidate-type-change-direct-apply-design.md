# Candidate type change — direct apply (no super-admin approval)

**Date:** 2026-06-14
**Status:** Approved, ready for implementation plan

## Problem / goal

Today, when a **school admin** changes a candidate's `account_type` (`code` ↔ `conduite`),
the change is **not applied** — it is recorded as `pending_account_type` and a
`account_type_request` notification is sent to super admins, who **approve/reject** it.
(Super admin changes apply immediately.)

We want to remove the approval gate: the **school admin has full authority** and the
change applies **directly to the database**. The **super admin is only informed** (a
read-only notification — no approve/reject), so they retain oversight.

`account_type` drives the phase gates already built (`conduite` → driving agenda, no
quiz/courses; `code` → learning, no driving — enforced server-side in
`deps.is_eligible_for_driving` / `ensure_code_phase`). Those gates are unchanged.

## Decided behaviour

1. **Direct apply.** A school admin's type change writes `account_type` to the DB immediately.
2. **Forward-only for the school admin.** Admin may do `code → conduite` only.
   `conduite → code` is **super-admin only** (error-correction escape hatch).
3. **Soft gate on `code → conduite`.** "conduite" means *the candidate passed the code
   (theory) exam and entered the driving phase.* If the candidate has **no exam marked
   `passed`** (`ExamSchedule.status == "passed"`), the admin sees a **warning + override
   confirm**; the switch still proceeds and is flagged as an override. **No time delay.**
4. **Inform, don't gate.** Every type change emits a read-only notification to all super
   admins **except the actor**, carrying `from / to / by / override / school / timestamp`.
   This notification *is* the audit record.

## Architecture decision

**Reuse the existing `Notification` channel** (chosen over a dedicated audit model + feed
page). A new informational notification with `action_type="account_type_changed"` renders
as a plain read-only row in the existing super-admin bell dropdown — approve/reject buttons
are already gated to `action_type === "account_type_request"`, so they will not appear.
The whole approval subsystem (pending fields, request creation, approve/reject endpoints,
the pending popup) is **retired**.

## Backend changes

### `backend/app/routers/admin_candidates.py`
- **`update()` — the `account_type` branch (currently lines ~429–438):** replace the
  pending-request path with direct apply:
  - If `new_type == candidate.account_type` → no-op.
  - **Direction guard:** if `new_type == "code"` (i.e. `conduite → code`) and the actor is
    **not** super admin → `HTTPException(403, "cannot_revert_type")`.
  - **Soft gate** (only for `code → conduite`): `has_passed_exam = await ExamSchedule.find_one(ExamSchedule.user_id == candidate.id, ExamSchedule.status == "passed")` is not None. Do **not** block on it; compute `override = not has_passed_exam`.
  - Apply: `candidate.account_type = new_type`.
  - Call a new helper `_notify_type_change(candidate, old_type, new_type, actor, override)`.
- **New helper `_notify_type_change(...)`:** insert a `Notification` for every
  `User.role == "super_admin"` whose `id != actor.id`:
  - `type = action_type = "account_type_changed"`, `ref_id = candidate.id`,
    `status = "info"`, `is_read = False`.
  - `message` (FR, mirrors existing style): `"{actor.name} a changé {candidate.name} de « {old_type} » à « {new_type} »."` + `" (sans examen réussi enregistré)"` when `override`.
  - `meta = {candidate_id, candidate_name, from: old_type, to: new_type, by_name, by_role, override, school_name, at}`.
- **Remove** `_request_account_type_change`, `_clear_pending_account_type`,
  `_resolve_pending_notifications`, and the super-admin `_clear_pending_account_type` call.
- **`edit_form()`:** add `out["has_passed_exam"] = await ExamSchedule.find_one(...status=="passed") is not None`. Stop returning `pending_account_type` (or return `None`).
- **`create()`:** unchanged — admins still create `code`-only candidates; new candidates start as `code`.

### `backend/app/routers/super_admin_notifications.py`
- **Remove** the `approve` and `reject` endpoints and `_load_pending` / `_resolve_siblings`.
- **`index()`:** drop `pendingCount` (or keep returning `0`); it now lists info notifications.

### `backend/app/models/models.py`
- `User.pending_account_type*` fields are **left in place but unused** (Mongo is schemaless;
  no migration). They may be removed in a later cleanup.

### Legacy data
- Any `account_type_request` notifications already in the DB remain as historical rows and
  are ignored. No migration. A candidate carrying a stale `pending_account_type` is unaffected
  — the next change applies directly regardless.

## Frontend changes

### `front/src/pages/admin/candidates/CandidateForm.jsx` (+ `Edit.jsx`)
- Make the `account_type` `Select` **controlled** (track the chosen value) so submit logic
  can inspect it.
- **Lock for school admin on a conduite candidate:** when `!isSuperAdmin && candidate.account_type === "conduite"`, render the field disabled/locked on `conduite` with a hint
  (`type_revert_locked`: "Seul le super-admin peut revenir au code").
- **Override confirm:** in the edit submit (`Edit.jsx handleSubmit`), if switching
  `code → conduite` and `candidate.has_passed_exam` is false → show a confirm
  ("Aucun examen réussi enregistré — changer quand même ?"). On cancel, abort submit.
- **Remove** the pending-approval note (`type_pending`) and change `type_request_hint`
  to a "applies immediately" hint (or remove). `Edit.jsx` reads `has_passed_exam` from
  `edit_form` and passes it to the form.
- Super admin: both directions, no lock, no soft warning required.

### `front/src/components/Navigation.jsx` (super-admin bell)
- `account_type_changed` rows already render read-only. **Remove** the approve/reject
  button block and the `act(id, action)` calls (endpoints are gone). Keep the
  "view candidate" link.

### Remove the approval popup
- Delete `front/src/components/ui/TypeRequestPopup.jsx` and its mount in
  `front/src/layouts/AppLayout.jsx` (`{isSuperAdmin && <TypeRequestPopup />}`).
- The `massar:open-notifications` event wiring added for that popup can be removed too,
  unless reused elsewhere.

### i18n (`ar.json` / `fr.json`, keep balanced)
- Add: `cannot_revert_type` error, `type_revert_locked` hint, `type_override_confirm` text,
  `type_applies_now` hint, and a `notifications.type_changed_*` label if needed.
- The `type_pending` / `type_request_*` keys become unused (may be removed).

## Edge cases
- School-admin `conduite → code`: blocked in UI (locked field) **and** backend (403).
- Override (no passed exam): `override: true` in notification meta + message note.
- Multiple super admins: all except the actor are notified.
- Super-admin revert `conduite → code`: candidate regains learning / loses driving via the
  existing phase gates. Driving sessions, quiz history and exams are untouched in the DB.

## Testing
Extend `backend/tests` (mock Mongo, like existing suite):
- School admin `code → conduite` **with** a passed exam → `account_type == "conduite"`,
  one `account_type_changed` notification to super admin, `meta.override == false`.
- School admin `code → conduite` **without** a passed exam → applies; `meta.override == true`.
- School admin `conduite → code` → `403`.
- Super admin `conduite → code` → applies.
- Notification `meta` carries correct `from/to/by_role`.
- Phase isolation after change is already covered by `test_phase_isolation.py`.

Frontend: manual verification — locked field for school admin on a conduite candidate,
override confirm on `code → conduite` without a passed exam, and a read-only super-admin
notification.

## Out of scope
- The AI/automation work (separate effort).
- Removing the unused `pending_account_type*` model fields (optional later cleanup).
- A filterable "type changes" history page (could replace the notification feed later).
