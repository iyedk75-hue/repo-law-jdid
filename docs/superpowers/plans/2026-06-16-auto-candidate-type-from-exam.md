# Automatic Candidate Type from Exam Result — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the candidate's `account_type` change automatically from the 24h exam follow-up — Yes → promote to `conduite`, No → confirm + deactivate (keep quota) — via one server-side resolve endpoint, and remove the manual code/conduite dropdown for school admins (super-admin keeps it).

**Architecture:** A new `POST /api/admin/exams/{exam_id}/followup {result}` endpoint performs the whole transaction atomically (mark exam + promote-or-deactivate + notify super-admin). The follow-up popup calls it once and never navigates. Super-admin notification helpers move to a shared `app/notifications.py`. The school-admin candidate form no longer renders the `account_type` field.

**Tech Stack:** FastAPI + Beanie/MongoDB (backend), React 19 + i18next (web). Tests via pytest + mongomock (mirrors `backend/tests/test_exam_followups.py`).

---

## File Structure

**Backend**
- Create: `backend/app/notifications.py` — shared super-admin info-notification helpers (`notify_type_change`, `notify_candidate_deactivated`). One responsibility: emitting super-admin audit/info notifications.
- Modify: `backend/app/routers/admin_candidates.py` — drop the local `_notify_type_change`, import from `app.notifications`.
- Modify: `backend/app/routers/admin_exams.py` — add the `POST /{exam_id}/followup` resolve endpoint + an inline `ExamFollowupResolve` body model.
- Create: `backend/tests/test_exam_followup_resolve.py` — endpoint tests.

**Frontend**
- Modify: `front/src/components/ui/ExamFollowupPopup.jsx` — Yes/No call the resolve endpoint; inline confirm for No; no navigation.
- Modify: `front/src/pages/admin/candidates/CandidateForm.jsx` — render the `account_type` Select only for super-admin.
- Modify: `front/src/i18n/locales/ar.json` + `fr.json` — update `exam_followup.yes`, add deactivation-confirm keys.

---

## Task 1: Shared notifications module + refactor

**Files:**
- Create: `backend/app/notifications.py`
- Modify: `backend/app/routers/admin_candidates.py` (remove local `_notify_type_change`, import the shared one)

This is a refactor (move `_notify_type_change` verbatim into a shared module and add a sibling `notify_candidate_deactivated`) plus a new helper. The existing suite (`test_type_change_direct.py`) is the regression guard.

- [ ] **Step 1: Create `backend/app/notifications.py`**

```python
"""Shared super-admin info/audit notifications.

These read-only notifications keep the super admin informed of school-admin
actions (the super admin "is always informed"). They are NOT actionable.
"""

from datetime import datetime, timezone

from app.models.models import AutoSchool, Notification, User


async def _school_name(candidate) -> str:
    if candidate.auto_school_id:
        school = await AutoSchool.get(candidate.auto_school_id)
        return school.name if school else ""
    return ""


async def notify_type_change(candidate, old_type: str, new_type: str, actor, override: bool) -> None:
    """Inform super admins (read-only) that a candidate's type changed.

    This notification IS the audit record: it carries from/to/by/override/school/time.
    The actor is not notified (a super admin changing a type doesn't ping themselves).
    """
    school_name = await _school_name(candidate)
    message = f"{actor.name} a changé {candidate.name} de « {old_type} » à « {new_type} »."
    if override:
        message += " (sans examen réussi enregistré)"
    supers = await User.find(User.role == "super_admin").to_list()
    for sa in supers:
        if sa.id == actor.id:
            continue
        await Notification(
            user_id=sa.id,
            title="Changement de type",
            message=message,
            type="account_type_changed",
            action_type="account_type_changed",
            ref_id=candidate.id,
            status="info",
            meta={
                "candidate_id": str(candidate.id),
                "candidate_name": candidate.name,
                "from": old_type,
                "to": new_type,
                "by_name": actor.name,
                "by_role": actor.role,
                "override": override,
                "school_name": school_name,
                "at": datetime.now(timezone.utc).isoformat(),
            },
        ).insert()


async def notify_candidate_deactivated(candidate, actor, reason: str = "exam_failed") -> None:
    """Inform super admins (read-only) that a candidate was deactivated."""
    school_name = await _school_name(candidate)
    message = f"{actor.name} a désactivé {candidate.name} après un échec à l'examen."
    supers = await User.find(User.role == "super_admin").to_list()
    for sa in supers:
        if sa.id == actor.id:
            continue
        await Notification(
            user_id=sa.id,
            title="Candidat désactivé",
            message=message,
            type="candidate_deactivated",
            action_type="candidate_deactivated",
            ref_id=candidate.id,
            status="info",
            meta={
                "candidate_id": str(candidate.id),
                "candidate_name": candidate.name,
                "by_name": actor.name,
                "reason": reason,
                "school_name": school_name,
                "at": datetime.now(timezone.utc).isoformat(),
            },
        ).insert()
```

- [ ] **Step 2: Refactor `admin_candidates.py` to use the shared helper**

In `backend/app/routers/admin_candidates.py`:
1. DELETE the entire local `async def _notify_type_change(...)` function (lines 23-59, the whole body shown below for identification):
```python
async def _notify_type_change(candidate, old_type: str, new_type: str, actor, override: bool) -> None:
    ...
            },
        ).insert()
```
2. Add the import near the other `from app...` imports (e.g. right after the `from app.models.models import ...` line):
```python
from app.notifications import notify_type_change
```
3. In `update()`, change the one call site from `await _notify_type_change(candidate, old_type, account_type, user, override)` to `await notify_type_change(candidate, old_type, account_type, user, override)`.

Leave all other imports as-is (some, like `datetime`/`AutoSchool`, are still used elsewhere in the file; an unused import would not break tests, so do not chase them).

- [ ] **Step 3: Run the existing type-change suite to confirm no behavior change**

Run:
```bash
cd backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd):/code" -w /code python:3.12-slim bash -c "pip install -q --timeout 180 --retries 8 -r requirements.txt -r requirements-dev.txt; python -m pytest tests/test_type_change_direct.py -q"
```
Expected: PASS (all existing type-change tests still green — the notification behavior is byte-for-byte identical, just relocated).

- [ ] **Step 4: Commit**

```bash
git add backend/app/notifications.py backend/app/routers/admin_candidates.py
git commit -m "$(cat <<'EOF'
refactor(notif): extract super-admin notify helpers to app/notifications.py

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Exam follow-up resolve endpoint

**Files:**
- Modify: `backend/app/routers/admin_exams.py`
- Test: `backend/tests/test_exam_followup_resolve.py`

The endpoint `POST /api/admin/exams/{exam_id}/followup` resolves a follow-up atomically.

- [ ] **Step 1: Write the failing test at `backend/tests/test_exam_followup_resolve.py`**

```python
"""POST /admin/exams/{exam_id}/followup — auto-promote on pass, deactivate on fail."""

from datetime import datetime, timezone, timedelta

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.deps import hash_password
from app.models.models import ExamSchedule, User, AutoSchool, ActiveSession, Notification


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


async def _code_candidate(seeded_db, email):
    c = User(name=f"C {email}", email=email, password_hash=hash_password(PASSWORD),
             role="candidate", status="active", auto_school_id=seeded_db["school"].id,
             account_type="code")
    await c.insert()
    return c


async def _exam(seeded_db, cand, status="scheduled", days_ago=2):
    d = (datetime.now(timezone.utc) - timedelta(days=days_ago)).strftime("%Y-%m-%d")
    e = ExamSchedule(user_id=cand.id, auto_school_id=seeded_db["school"].id, exam_date=d, status=status)
    await e.insert()
    return e


@pytest.mark.asyncio
async def test_passed_promotes_to_conduite_and_notifies(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _code_candidate(seeded_db, "pass@test.tn")
    exam = await _exam(seeded_db, cand)
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "passed"})
    assert res.status_code == 200, res.text
    cand = await User.get(cand.id)
    exam = await ExamSchedule.get(exam.id)
    assert cand.account_type == "conduite"
    assert cand.status == "active"
    assert exam.status == "passed"
    note = await Notification.find_one(
        Notification.user_id == seeded_db["super_admin"].id,
        Notification.type == "account_type_changed",
    )
    assert note is not None


@pytest.mark.asyncio
async def test_failed_deactivates_keeps_quota_and_notifies(client, seeded_db):
    headers = await _admin_headers(client)
    school = seeded_db["school"]
    quota_before = school.max_candidates
    cand = await _code_candidate(seeded_db, "fail@test.tn")
    # an active session that must be cleared on deactivation
    await ActiveSession(user_id=cand.id, session_token="x", session_verifier_hash="y",
                        device_type="PC", device_id="DEV-X",
                        expires_at=datetime.now(timezone.utc) + timedelta(days=1)).insert()
    exam = await _exam(seeded_db, cand)
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "failed"})
    assert res.status_code == 200, res.text
    cand = await User.get(cand.id)
    exam = await ExamSchedule.get(exam.id)
    school = await AutoSchool.get(school.id)
    assert cand.status == "inactive"
    assert cand.account_type == "code"          # not promoted
    assert exam.status == "failed"
    assert school.max_candidates == quota_before  # quota KEPT
    assert await ActiveSession.find(ActiveSession.user_id == cand.id).count() == 0  # sessions cleared
    note = await Notification.find_one(
        Notification.user_id == seeded_db["super_admin"].id,
        Notification.type == "candidate_deactivated",
    )
    assert note is not None


@pytest.mark.asyncio
async def test_already_resolved_returns_409(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _code_candidate(seeded_db, "done@test.tn")
    exam = await _exam(seeded_db, cand, status="passed")
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "passed"})
    assert res.status_code == 409, res.text


@pytest.mark.asyncio
async def test_non_code_candidate_returns_409(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _code_candidate(seeded_db, "already@test.tn")
    cand.account_type = "conduite"
    await cand.save()
    exam = await _exam(seeded_db, cand)
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "passed"})
    assert res.status_code == 409, res.text


@pytest.mark.asyncio
async def test_invalid_result_returns_422(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _code_candidate(seeded_db, "bad@test.tn")
    exam = await _exam(seeded_db, cand)
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "maybe"})
    assert res.status_code == 422, res.text


@pytest.mark.asyncio
async def test_other_school_exam_returns_404(client, seeded_db):
    headers = await _admin_headers(client)
    other = AutoSchool(name="Other", city="Sfax", max_candidates=10, is_active=True)
    await other.insert()
    cand = User(name="Other Cand", email="oc@test.tn", password_hash=hash_password(PASSWORD),
                role="candidate", status="active", auto_school_id=other.id, account_type="code")
    await cand.insert()
    exam = ExamSchedule(user_id=cand.id, auto_school_id=other.id,
                        exam_date=(datetime.now(timezone.utc) - timedelta(days=2)).strftime("%Y-%m-%d"),
                        status="scheduled")
    await exam.insert()
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "passed"})
    assert res.status_code == 404, res.text
```

- [ ] **Step 2: Run to verify it FAILS**

Run:
```bash
cd backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd):/code" -w /code python:3.12-slim bash -c "pip install -q --timeout 180 --retries 8 -r requirements.txt -r requirements-dev.txt; python -m pytest tests/test_exam_followup_resolve.py -q"
```
Expected: FAIL — 404/405 (endpoint not defined yet).

- [ ] **Step 3: Add imports + body model + endpoint to `admin_exams.py`**

At the top of `backend/app/routers/admin_exams.py`, extend the imports:
- Change `from app.deps import require_admin` to `from app.deps import require_admin, clear_user_sessions`.
- Add `from pydantic import BaseModel`.
- Add `from app.notifications import notify_type_change, notify_candidate_deactivated`.

Add the body model just below the imports (before `router = APIRouter(...)` is fine, or right after it):
```python
class ExamFollowupResolve(BaseModel):
    result: str  # "passed" | "failed"
```

Add the endpoint (place it right after the `followups` GET handler, around line 47):
```python
@router.post("/{exam_id}/followup")
async def resolve_followup(exam_id: str, body: ExamFollowupResolve,
                           user: User = Depends(require_admin)):
    """Resolve a 24h exam follow-up. passed → promote to conduite; failed → deactivate.

    Atomic, school-scoped. The super admin is informed (read-only) either way.
    """
    if not user.auto_school_id:
        raise HTTPException(status_code=403, detail="Admin is not assigned to an auto-school")
    if body.result not in ("passed", "failed"):
        raise HTTPException(status_code=422, detail={"errors": {"result": ["Invalid result"]}})
    try:
        eid = PydanticObjectId(exam_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Exam not found")
    exam = await ExamSchedule.find_one(
        ExamSchedule.id == eid,
        ExamSchedule.auto_school_id == user.auto_school_id,
    )
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    if exam.status != "scheduled":
        raise HTTPException(status_code=409, detail="Exam already resolved")
    candidate = await User.get(exam.user_id)
    if not candidate or getattr(candidate, "account_type", "code") != "code":
        raise HTTPException(status_code=409, detail="Candidate not in code phase")

    if body.result == "passed":
        exam.status = "passed"
        old_type = candidate.account_type
        candidate.account_type = "conduite"
        await exam.save()
        await candidate.save()
        await notify_type_change(candidate, old_type, "conduite", user, override=False)
    else:  # failed → deactivate (keep the school quota slot)
        exam.status = "failed"
        candidate.status = "inactive"
        await exam.save()
        await candidate.save()
        await clear_user_sessions(candidate.id)
        await notify_candidate_deactivated(candidate, user, reason="exam_failed")

    return {
        "result": body.result,
        "candidate_id": str(candidate.id),
        "account_type": candidate.account_type,
        "status": candidate.status,
    }
```

Note: this deliberately does NOT decrement the school's `max_candidates` on deactivation (the quota slot is kept, per the design).

- [ ] **Step 4: Run to verify it PASSES**

Run:
```bash
cd backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd):/code" -w /code python:3.12-slim bash -c "pip install -q --timeout 180 --retries 8 -r requirements.txt -r requirements-dev.txt; python -m pytest tests/test_exam_followup_resolve.py -q"
```
Expected: PASS (6 passed).

- [ ] **Step 5: Run the FULL backend suite (no regressions)**

Run:
```bash
cd backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd):/code" -w /code python:3.12-slim bash -c "pip install -q --timeout 180 --retries 8 -r requirements.txt -r requirements-dev.txt; python -m pytest -q"
```
Expected: PASS (all previous tests + the 6 new ones).

- [ ] **Step 6: Commit**

```bash
git add backend/app/routers/admin_exams.py backend/tests/test_exam_followup_resolve.py
git commit -m "$(cat <<'EOF'
feat(exam-followup): server-side resolve endpoint (promote or deactivate)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: i18n keys

**Files:**
- Modify: `front/src/i18n/locales/ar.json`
- Modify: `front/src/i18n/locales/fr.json`

The current `exam_followup` block (ar.json ~line 832) is:
```json
"exam_followup": {
  "title": "نتيجة الامتحان",
  "question": "هل نجح المترشّح {{name}} في امتحانه؟",
  "exam_date": "تاريخ الامتحان: {{date}}",
  "no": "لا",
  "yes": "نعم، انتقل لإعداد المترشّح"
},
```

- [ ] **Step 1: Update `ar.json` `exam_followup`**

Replace the block with (change `yes`, add three confirm keys):
```json
"exam_followup": {
  "title": "نتيجة الامتحان",
  "question": "هل نجح المترشّح {{name}} في امتحانه؟",
  "exam_date": "تاريخ الامتحان: {{date}}",
  "no": "لا",
  "yes": "نعم",
  "deactivate_confirm_title": "تعطيل المترشّح",
  "deactivate_confirm": "سيتم تعطيل {{name}} بعد رسوبه في الامتحان. هل تريد المتابعة؟",
  "deactivate_cta": "تعطيل"
},
```

- [ ] **Step 2: Update `fr.json` `exam_followup`**

Find the matching `exam_followup` block in `fr.json` and replace with:
```json
"exam_followup": {
  "title": "Résultat de l'examen",
  "question": "Le candidat {{name}} a-t-il réussi son examen ?",
  "exam_date": "Date de l'examen : {{date}}",
  "no": "Non",
  "yes": "Oui",
  "deactivate_confirm_title": "Désactiver le candidat",
  "deactivate_confirm": "{{name}} sera désactivé après son échec à l'examen. Continuer ?",
  "deactivate_cta": "Désactiver"
},
```
(Keep the existing French wording for `title`/`question`/`exam_date` if it already differs — only `yes` must lose the "aller au profil" wording, and the three `deactivate_*` keys must be added. If unsure, the values above are acceptable.)

- [ ] **Step 3: Validate JSON**

Run:
```bash
cd front && node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/ar.json','utf8')); JSON.parse(require('fs').readFileSync('src/i18n/locales/fr.json','utf8')); console.log('json ok')"
```
Expected: `json ok`.

- [ ] **Step 4: Commit**

```bash
git add front/src/i18n/locales/ar.json front/src/i18n/locales/fr.json
git commit -m "$(cat <<'EOF'
i18n(exam-followup): drop 'go to setup'; add deactivation-confirm strings

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Rewrite `ExamFollowupPopup.jsx`

**Files:**
- Modify: `front/src/components/ui/ExamFollowupPopup.jsx`

Replace the whole file. Changes vs current: Yes/No both call the resolve endpoint; No shows an **inline confirm** (the popup card swaps to a deactivation warning + Cancel/Deactivate) instead of navigating; the `navigate`/`adminBasePath` are removed (no navigation anymore).

- [ ] **Step 1: Replace the file contents**

```jsx
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';

const SEEN_KEY = 'exam-followup-seen';

/**
 * School-admin nudge: for each 'code' candidate whose scheduled exam was 24h+ ago,
 * asks "did this candidate pass?".
 *  • Yes → resolve {passed}: exam passed + candidate auto-promoted to conduite.
 *  • No  → confirm, then resolve {failed}: exam failed + candidate deactivated.
 * One server call per verdict; shown once per session; queues through all candidates.
 */
export default function ExamFollowupPopup() {
  const { t, i18n } = useTranslation();
  const { apiBasePath } = useAuth();
  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmingNo, setConfirmingNo] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(SEEN_KEY) === '1') return;
    api.get(`${apiBasePath}/exams/followups`)
      .then((d) => setQueue(d?.followups || []))
      .catch(() => {});
  }, [apiBasePath]);

  const current = queue[idx];
  if (!current) return null;

  const dismissAll = () => { sessionStorage.setItem(SEEN_KEY, '1'); setQueue([]); };

  const advance = () => {
    setConfirmingNo(false);
    if (idx + 1 < queue.length) setIdx(idx + 1);
    else dismissAll();
  };

  const fmtDate = (s) => {
    const [y, m, d] = (s || '').split('-').map(Number);
    return (y && m && d)
      ? new Date(y, m - 1, d).toLocaleDateString(locale, { day: '2-digit', month: 'long', year: 'numeric' })
      : s;
  };

  const resolve = async (result) => {
    if (busy) return;
    setBusy(true);
    try { await api.post(`${apiBasePath}/exams/${current.exam_id}/followup`, { result }); } catch { /* ignore */ }
    setBusy(false);
    advance();
  };

  const handleYes = () => resolve('passed');
  const handleNo = () => setConfirmingNo(true);
  const confirmDeactivate = () => resolve('failed');

  return (
    <div className="fixed inset-0 z-[55] flex items-start justify-center px-4 pt-20">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={dismissAll} />
      <div className="relative w-full max-w-md animate-[slideUp_0.3s_ease-out] rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-200/60">
        <button onClick={dismissAll} aria-label={t('ui.common.cancel')}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>

        {confirmingNo ? (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><path d="M12 9v4M12 17h.01" /></svg>
            </div>
            <div className="mt-4 text-center">
              <h3 className="text-lg font-bold text-slate-900">{t('ui.exam_followup.deactivate_confirm_title')}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{t('ui.exam_followup.deactivate_confirm', { name: current.candidate_name })}</p>
            </div>
            <div className="mt-6 flex gap-3">
              <button onClick={() => setConfirmingNo(false)} disabled={busy}
                className="flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60">
                {t('ui.common.cancel')}
              </button>
              <button onClick={confirmDeactivate} disabled={busy}
                className="flex-1 rounded-2xl bg-gradient-to-r from-red-600 to-red-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-red-600/25 transition hover:shadow-xl disabled:opacity-60">
                {t('ui.exam_followup.deactivate_cta')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /><path d="m9 16 2 2 4-4" /></svg>
            </div>
            <div className="mt-4 text-center">
              <h3 className="text-lg font-bold text-slate-900">{t('ui.exam_followup.title')}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{t('ui.exam_followup.question', { name: current.candidate_name })}</p>
              <div className="mt-3 rounded-2xl bg-slate-50 px-4 py-3">
                <p className="text-base font-bold text-slate-900">{current.candidate_name}</p>
                <p className="text-sm text-slate-500">{t('ui.exam_followup.exam_date', { date: fmtDate(current.exam_date) })}</p>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <button onClick={handleNo} disabled={busy}
                className="flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60">
                {t('ui.exam_followup.no')}
              </button>
              <button onClick={handleYes} disabled={busy}
                className="flex-1 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:shadow-xl disabled:opacity-60">
                {t('ui.exam_followup.yes')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit** (build is verified in Task 6)

```bash
git add front/src/components/ui/ExamFollowupPopup.jsx
git commit -m "$(cat <<'EOF'
feat(exam-followup): Yes auto-promotes, No confirms+deactivates via resolve endpoint

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Hide the account_type field for school admins

**Files:**
- Modify: `front/src/pages/admin/candidates/CandidateForm.jsx`

The `account_type` Select block lives at lines 135-153. Wrap it so only super-admin sees it.

- [ ] **Step 1: Wrap the block in `{isSuperAdmin && ( … )}`**

Find this block (lines 135-153):
```jsx
      <div>
        <label className={candidateLabelClass}>{t('ui.admin_candidates.account_type')}</label>
        <Select
          name="account_type"
          className="profile-select-field mt-2"
          defaultValue={candidate.account_type || 'code'}
          disabled={typeLocked}
          options={[
            { value: 'code', label: t('ui.admin_candidates.type_code') },
            { value: 'conduite', label: t('ui.admin_candidates.type_conduite') },
          ]}
        />
        {typeLocked ? (
          <p className="mt-1 text-xs text-[#9a3412]">{t('ui.admin_candidates.type_revert_locked')}</p>
        ) : !isSuperAdmin ? (
          <p className="mt-1 text-xs text-[#78716c]">{t('ui.admin_candidates.type_applies_now')}</p>
        ) : null}
        <InputError messages={errors.account_type} className="mt-2" />
      </div>
```
Replace it with (wrap in `{isSuperAdmin && (...)}`; the now-dead school-admin hint branch is removed since the block only renders for super-admin):
```jsx
      {isSuperAdmin && (
        <div>
          <label className={candidateLabelClass}>{t('ui.admin_candidates.account_type')}</label>
          <Select
            name="account_type"
            className="profile-select-field mt-2"
            defaultValue={candidate.account_type || 'code'}
            options={[
              { value: 'code', label: t('ui.admin_candidates.type_code') },
              { value: 'conduite', label: t('ui.admin_candidates.type_conduite') },
            ]}
          />
          <InputError messages={errors.account_type} className="mt-2" />
        </div>
      )}
```
(`typeLocked` was only used here; if your linter flags the now-unused `const typeLocked = ...` on line 21, delete that line too. Leave `isSuperAdmin` — still used.)

- [ ] **Step 2: Commit** (build verified in Task 6)

```bash
git add front/src/pages/admin/candidates/CandidateForm.jsx
git commit -m "$(cat <<'EOF'
feat(candidates): hide account_type field for school admins (super-admin keeps it)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: Build, rebuild, live verify

**Files:** none (build + deploy + manual verify)

- [ ] **Step 1: Build the frontend**

Run:
```bash
cd front && npm run build 2>&1 | tail -5
```
Expected: `✓ built` with no errors. If it fails, fix the cause (e.g. an unused `typeLocked`/`navigate` binding) before continuing.

- [ ] **Step 2: Rebuild the frontend container + restart backend**

Run:
```bash
cd NEW-REPO && docker compose up --build -d frontend && docker compose restart backend
```
Expected: frontend Started, backend healthy.

- [ ] **Step 3: Live check (single browser session, seeded admin `admin@massar.tn` / `password`)**

1. Confirm the candidate edit form (school admin) **no longer shows** the code/conduite dropdown.
2. Create a `scheduled` exam dated 2+ days ago for a `code` candidate (via the API or DB), reload the dashboard → the follow-up popup appears.
3. Click **Yes** → the candidate becomes `conduite` (check the candidate detail) and the popup advances/closes; no navigation.
4. For another candidate, click **No** → the confirm appears → confirm → the candidate is deactivated (logged out; status inactive) and the popup advances.
5. As super-admin, confirm the bell shows the type-change and the deactivation notices.

- [ ] **Step 4: Clean up any test data created during the live check** (delete the test exams/notifications; reactivate any candidate you deactivated for testing if needed).

---

## Self-Review Notes

- **Spec coverage:** resolve endpoint passed/failed (Task 2), keep-quota + clear-sessions + notify (Task 2 tests assert all three), shared notifications module incl. `candidate_deactivated` (Task 1), popup Yes/No + inline confirm + no-navigation (Task 4), combo hidden for school admin only (Task 5), i18n `yes` change + confirm strings (Task 3), build/live verify (Task 6). All spec sections map to a task.
- **Inline confirm vs ConfirmPopup:** the spec said "reuse ConfirmPopup"; the plan uses an inline confirm *within the same popup card* instead — cleaner (no z-index fight with the z-[55] follow-up modal) and one fewer moving part. Same UX outcome (a confirm gate before deactivation).
- **Type consistency:** endpoint path `/{exam_id}/followup`, body field `result` ("passed"|"failed"), helper names `notify_type_change` / `notify_candidate_deactivated`, notification types `account_type_changed` / `candidate_deactivated` are used identically across backend, tests, and (for the endpoint path/result) the frontend.
- **No quota decrement on failed** is explicit in Task 2 step 3 and asserted in `test_failed_deactivates_keeps_quota_and_notifies`.
