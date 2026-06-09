# Candidate Types — Phase 2 (Approval Workflow) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Builds on Phase 1 (branch `feat/candidate-types-planning-phase1`).

**Goal:** A school admin can *request* a candidate's `account_type` change; the request goes to the super admin, who **approves or rejects** it from a notification bell dropdown (with inline buttons) and a login pop-up. The super admin still changes types directly.

**Architecture:** The pending change is stored on the candidate (`pending_account_type` + who/when). The existing `Notification` model gains optional action fields (`action_type`, `ref_id`, `meta`, `status`). A new `require_super_admin` notifications router lists actionable notifications and applies approve/reject. The web fills the already-present (but empty) non-candidate topbar bell dropdown with these notifications + Approuver/Rejeter buttons, adds an unread badge, and a login pop-up. The school-admin candidate form becomes editable for type (submitting a request) with a "pending" indicator.

**Tech Stack:** FastAPI, Beanie/MongoDB, pytest + httpx + mongomock-motor (Docker `python:3.12-slim`); React 19, Vite 7, i18next (FR + AR).

---

## Conventions

Backend test command (from `backend/`):
```
cd c:/dev/Auto_E/NEW-REPO/backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd)":/code -w /code python:3.12-slim sh -c "pip install -q -r requirements.txt -r requirements-dev.txt && python -m pytest -q"
```
Single test: append `tests/<file>.py::<name> -v`.

Phase 1 left two important states that Phase 2 changes:
- The candidate **update** endpoint currently makes `account_type` **super-admin-only (403 for school admins)**. Phase 2 turns the school-admin path into a *request*.
- The shared candidate form (`CandidateForm.jsx`) shows the type **read-only** for non-super-admins. Phase 2 makes it an **editable selector** for school admins (submitting a request) and adds a pending indicator.

## File structure (Phase 2)

- **Modify** `backend/app/models/models.py` — `User` pending fields; `Notification` action fields.
- **Create** `backend/app/routers/super_admin_notifications.py` — list / approve / reject.
- **Modify** `backend/app/main.py` — mount the new router.
- **Modify** `backend/app/routers/admin_candidates.py` — update endpoint: school-admin type edit → pending request + notify super admins; super-admin → apply + clear pending.
- **Create** `backend/tests/test_account_type_approval.py` — workflow tests.
- **Modify** `backend/tests/conftest.py` — add a `super_admin` user to `seeded_db`.
- **Modify** `front/src/components/Navigation.jsx` — fill the non-candidate bell dropdown + badge.
- **Modify** `front/src/layouts/AppLayout.jsx` + **Create** `front/src/components/ui/TypeRequestPopup.jsx` — super-admin login pop-up.
- **Modify** `front/src/pages/admin/candidates/CandidateForm.jsx` — editable type for school admins + pending indicator.
- **Modify** `front/src/i18n/locales/fr.json`, `ar.json`.

---

## Task 1: Backend — model fields

**Files:** Modify `backend/app/models/models.py` (`User` class, `Notification` class).

- [ ] **Step 1: Add the fields**

In the `User` class, after `account_type: Optional[str] = "code"`, add:
```python
    # Pending account_type change requested by a school admin, awaiting super-admin approval.
    pending_account_type: Optional[str] = None
    pending_account_type_by: Optional[PydanticObjectId] = None
    pending_account_type_at: Optional[datetime] = None
```

In the `Notification` class, after `type: str = "general"  # ...`, add:
```python
    # Actionable notifications (e.g. super-admin approval requests).
    action_type: Optional[str] = None  # e.g. "account_type_request"
    ref_id: Optional[PydanticObjectId] = None  # the referenced entity (candidate)
    status: Optional[str] = None  # "pending" | "approved" | "rejected" | "superseded"
    meta: Optional[dict] = None
```

- [ ] **Step 2: Verify it imports (no test yet — fields are exercised by later tasks)**

Run the full suite (see Conventions). Expected: still passes (these are optional fields; nothing references them yet). 26 passed.

- [ ] **Step 3: Commit**
```
git add backend/app/models/models.py
git commit -m "feat(backend): pending account_type fields + actionable Notification fields

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 2: Backend — seeded super admin

**Files:** Modify `backend/tests/conftest.py`.

- [ ] **Step 1: Add a super_admin to `seeded_db`**

In the `seeded_db` fixture, after the `admin` user is inserted, add:
```python
    super_admin = User(
        name="Super Admin", email="super@test.tn",
        password_hash=hash_password(PASSWORD), role="super_admin", status="active",
    )
    await super_admin.insert()
```
And change the return to include it:
```python
    return {"school": school, "candidate": candidate, "admin": admin, "super_admin": super_admin}
```

- [ ] **Step 2: Run the suite — confirm no regression (26 passed).**

- [ ] **Step 3: Commit**
```
git add backend/tests/conftest.py
git commit -m "test(backend): seed a super_admin user for approval-workflow tests

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 3: Backend — request on school-admin type edit

**Files:** Test `backend/tests/test_account_type_approval.py`; Modify `backend/app/routers/admin_candidates.py` (the `update` endpoint's `account_type` block).

Note: school-admin writes use the mobile bearer (`_admin_headers`), which bypasses CSRF (no auth cookie). Super-admin writes go through web cookies + CSRF + password step-up, which is impractical in tests — so **Task 3 tests the school-admin request path**, and **Task 4 tests approve/reject by calling the router functions' effects via the bearer where possible** (the notifications router will be reachable by a super-admin bearer because role deps fall back to bearer; see Task 4).

- [ ] **Step 1: Write the failing test**

Create `backend/tests/test_account_type_approval.py`:
```python
"""Phase 2: school-admin type-change request -> super-admin approve/reject."""

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.models.models import Notification, User


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


@pytest.mark.asyncio
async def test_school_admin_type_edit_creates_pending_request(client, seeded_db):
    headers = await _admin_headers(client)
    candidate = seeded_db["candidate"]  # account_type == "conduite"
    super_admin = seeded_db["super_admin"]

    res = await client.patch(f"/api/admin/candidates/{candidate.id}", data={"account_type": "code"}, headers=headers)
    assert res.status_code == 200, res.text
    assert res.json().get("pending_account_type") == "code"

    # The candidate's real type is unchanged; a pending request is recorded.
    fresh = await User.get(candidate.id)
    assert fresh.account_type == "conduite"
    assert fresh.pending_account_type == "code"

    # The super admin received a pending notification.
    notif = await Notification.find_one(
        Notification.user_id == super_admin.id,
        Notification.action_type == "account_type_request",
    )
    assert notif is not None and notif.status == "pending"
    assert str(notif.ref_id) == str(candidate.id)
    assert notif.meta["requested_type"] == "code"
```

- [ ] **Step 2: Run it; confirm FAIL** (currently a school admin sending `account_type` gets 403). Append `tests/test_account_type_approval.py::test_school_admin_type_edit_creates_pending_request -v`.

- [ ] **Step 3: Implement.** In `backend/app/routers/admin_candidates.py`, REPLACE the existing `account_type` block in the `update` function:
```python
    if account_type:
        if user.role != "super_admin":
            raise HTTPException(status_code=403, detail="Only super admin can change account type")
        if account_type not in ("code", "conduite"):
            raise HTTPException(status_code=422, detail={"errors": {"account_type": ["Type invalide"]}})
        candidate.account_type = account_type
```
with:
```python
    if account_type:
        if account_type not in ("code", "conduite"):
            raise HTTPException(status_code=422, detail={"errors": {"account_type": ["Type invalide"]}})
        if user.role == "super_admin":
            candidate.account_type = account_type
            await _clear_pending_account_type(candidate, "superseded")
        elif account_type != candidate.account_type:
            await _request_account_type_change(candidate, account_type, user)
```
Add these helpers near the top of `admin_candidates.py` (after the imports; they need `Notification`, `User`, `datetime`/`timezone` — add `from datetime import datetime, timezone` and `from app.models.models import Notification` if not already imported):
```python
async def _resolve_pending_notifications(candidate_id, status: str) -> None:
    await Notification.find(
        Notification.ref_id == candidate_id,
        Notification.action_type == "account_type_request",
        Notification.status == "pending",
    ).update({"$set": {"status": status, "is_read": True}})


async def _clear_pending_account_type(candidate, status: str) -> None:
    if candidate.pending_account_type:
        candidate.pending_account_type = None
        candidate.pending_account_type_by = None
        candidate.pending_account_type_at = None
        await _resolve_pending_notifications(candidate.id, status)


async def _request_account_type_change(candidate, new_type: str, requester) -> None:
    # Supersede any prior pending request, then record the new one + notify super admins.
    await _resolve_pending_notifications(candidate.id, "superseded")
    candidate.pending_account_type = new_type
    candidate.pending_account_type_by = requester.id
    candidate.pending_account_type_at = datetime.now(timezone.utc)
    school_name = ""
    if candidate.auto_school_id:
        school = await AutoSchool.get(candidate.auto_school_id)
        school_name = school.name if school else ""
    supers = await User.find(User.role == "super_admin").to_list()
    for sa in supers:
        await Notification(
            user_id=sa.id,
            title="Demande de changement de type",
            message=f"{requester.name} demande de passer {candidate.name} en « {new_type} ».",
            type="account_type_request",
            action_type="account_type_request",
            ref_id=candidate.id,
            status="pending",
            meta={
                "candidate_id": str(candidate.id),
                "candidate_name": candidate.name,
                "current_type": candidate.account_type,
                "requested_type": new_type,
                "requested_by_name": requester.name,
                "school_name": school_name,
            },
        ).insert()
```
Finally, the update endpoint's response must expose `pending_account_type`. The function returns a `UserOut(...).model_dump()` — add `pending_account_type` to the returned dict. After building the `UserOut` dump (the return near the end of `update`), merge it:
```python
    out = UserOut(...).model_dump()  # existing
    out["pending_account_type"] = candidate.pending_account_type
    return out
```
(If `update` currently `return UserOut(...).model_dump()` directly, split it into the two lines above.)

- [ ] **Step 4: Run the full suite.** Expected: the new test passes; Phase-1 tests still pass. Note: the Phase-1 test `test_school_admin_cannot_set_conduite_on_create` is about *create* (unchanged) and still passes. 27 passed.

- [ ] **Step 5: Commit**
```
git add backend/app/routers/admin_candidates.py backend/tests/test_account_type_approval.py
git commit -m "feat(backend): school-admin type edit creates a pending approval request

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 4: Backend — super-admin notifications router (list / approve / reject)

**Files:** Create `backend/app/routers/super_admin_notifications.py`; Modify `backend/app/main.py`; Test in `backend/tests/test_account_type_approval.py`.

A super-admin bearer reaches `/api/super-admin/*` because the role deps fall back to the bearer token. There is no mobile super-admin login, so tests mint a bearer by calling the existing web super-admin login through the ASGI client and reusing the returned cookie is not bearer — instead, the test will **drive approve/reject by seeding the request (via the school-admin path from Task 3) and then calling the notifications endpoints with a super-admin bearer obtained from a small helper that logs in via `/api/super-admin/login` and reads the `session_verifier` + token from cookies**. To keep it simple and avoid CSRF/step-up, the notifications router's read/approve/reject use `require_super_admin` which accepts the bearer fallback; the test helper below mints that bearer.

- [ ] **Step 1: Write the failing tests** (append to `backend/tests/test_account_type_approval.py`):
```python
async def _super_headers(client, seeded_db):
    # Mint a bearer for the seeded super admin by issuing a JWT the same way mobile login does.
    from app.deps import create_access_token, hash_session_verifier
    from app.models.models import ActiveSession
    import secrets
    sa = seeded_db["super_admin"]
    token, session_id, expires_at = create_access_token(sa.id)
    verifier = secrets.token_urlsafe(32)
    await ActiveSession(
        user_id=sa.id, session_token=session_id,
        session_verifier_hash=hash_session_verifier(verifier),
        device_type="PC", device_id=DEVICE_ID, expires_at=expires_at,
    ).insert()
    return _bearer(token, verifier)


@pytest.mark.asyncio
async def test_super_admin_lists_and_approves_request(client, seeded_db):
    admin_headers = await _admin_headers(client)
    candidate = seeded_db["candidate"]
    await client.patch(f"/api/admin/candidates/{candidate.id}", data={"account_type": "code"}, headers=admin_headers)

    sh = await _super_headers(client, seeded_db)
    listed = await client.get("/api/super-admin/notifications", headers=sh)
    assert listed.status_code == 200, listed.text
    items = listed.json()["notifications"]["data"]
    req = next(n for n in items if n["action_type"] == "account_type_request")
    assert req["status"] == "pending"

    approved = await client.post(f"/api/super-admin/notifications/{req['id']}/approve", headers=sh)
    assert approved.status_code == 200, approved.text

    fresh = await User.get(candidate.id)
    assert fresh.account_type == "code"          # applied
    assert fresh.pending_account_type is None     # cleared


@pytest.mark.asyncio
async def test_super_admin_rejects_request(client, seeded_db):
    admin_headers = await _admin_headers(client)
    candidate = seeded_db["candidate"]
    await client.patch(f"/api/admin/candidates/{candidate.id}", data={"account_type": "code"}, headers=admin_headers)

    sh = await _super_headers(client, seeded_db)
    req = next(n for n in (await client.get("/api/super-admin/notifications", headers=sh)).json()["notifications"]["data"]
               if n["action_type"] == "account_type_request")
    rejected = await client.post(f"/api/super-admin/notifications/{req['id']}/reject", headers=sh)
    assert rejected.status_code == 200, rejected.text

    fresh = await User.get(candidate.id)
    assert fresh.account_type == "conduite"       # unchanged
    assert fresh.pending_account_type is None      # cleared


@pytest.mark.asyncio
async def test_notifications_require_super_admin(client, seeded_db):
    admin_headers = await _admin_headers(client)
    res = await client.get("/api/super-admin/notifications", headers=admin_headers)
    assert res.status_code in (401, 403)
```
> Before writing, confirm the exact names of the token/verifier helpers in `app/deps.py` (`create_access_token`, `hash_session_verifier`) — they are used by `auth.py`'s register flow. If a name differs, match it.

- [ ] **Step 2: Run the new tests; confirm they FAIL** (router doesn't exist → 404).

- [ ] **Step 3: Create the router** `backend/app/routers/super_admin_notifications.py`:
```python
"""Super-admin notifications: list actionable items + approve/reject type requests."""

from datetime import datetime, timezone

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Query

from app.deps import require_super_admin
from app.datetime_utils import utc_iso
from app.pagination import DEFAULT_PAGE_SIZE
from app.models.models import Notification, User

router = APIRouter(prefix="/notifications", tags=["super-admin-notifications"])
PER_PAGE = DEFAULT_PAGE_SIZE


def _out(n: Notification) -> dict:
    return {
        "id": str(n.id),
        "title": n.title,
        "message": n.message,
        "type": n.type,
        "action_type": n.action_type,
        "ref_id": str(n.ref_id) if n.ref_id else None,
        "status": n.status,
        "meta": n.meta,
        "is_read": n.is_read,
        "created_at": utc_iso(n.created_at),
    }


@router.get("")
async def index(page: int = Query(1, ge=1), user: User = Depends(require_super_admin)):
    filters = [Notification.user_id == user.id]
    total = await Notification.find(*filters).count()
    rows = await (
        Notification.find(*filters).sort(-Notification.created_at)
        .skip((page - 1) * PER_PAGE).limit(PER_PAGE).to_list()
    )
    pending = await Notification.find(
        Notification.user_id == user.id,
        Notification.action_type == "account_type_request",
        Notification.status == "pending",
    ).count()
    return {
        "notifications": {"data": [_out(n) for n in rows], "total": total,
                          "last_page": max(1, -(-total // PER_PAGE))},
        "pendingCount": pending,
    }


async def _load_pending(notification_id: str, user: User) -> Notification:
    notif = await Notification.find_one(
        Notification.id == PydanticObjectId(notification_id),
        Notification.user_id == user.id,
    )
    if not notif or notif.action_type != "account_type_request":
        raise HTTPException(status_code=404, detail="Request not found")
    if notif.status != "pending":
        raise HTTPException(status_code=409, detail="Already resolved")
    return notif


async def _resolve_siblings(ref_id, status: str) -> None:
    await Notification.find(
        Notification.ref_id == ref_id,
        Notification.action_type == "account_type_request",
        Notification.status == "pending",
    ).update({"$set": {"status": status, "is_read": True}})


@router.post("/{notification_id}/approve")
async def approve(notification_id: str, user: User = Depends(require_super_admin)):
    notif = await _load_pending(notification_id, user)
    candidate = await User.get(notif.ref_id) if notif.ref_id else None
    if not candidate or not candidate.pending_account_type:
        await _resolve_siblings(notif.ref_id, "superseded")
        raise HTTPException(status_code=409, detail="No pending change")
    candidate.account_type = candidate.pending_account_type
    candidate.pending_account_type = None
    candidate.pending_account_type_by = None
    candidate.pending_account_type_at = None
    candidate.updated_at = datetime.now(timezone.utc)
    await candidate.save()
    await _resolve_siblings(notif.ref_id, "approved")  # marks this + siblings approved/read
    return {"ok": True, "account_type": candidate.account_type}


@router.post("/{notification_id}/reject")
async def reject(notification_id: str, user: User = Depends(require_super_admin)):
    notif = await _load_pending(notification_id, user)
    candidate = await User.get(notif.ref_id) if notif.ref_id else None
    if candidate and candidate.pending_account_type:
        candidate.pending_account_type = None
        candidate.pending_account_type_by = None
        candidate.pending_account_type_at = None
        await candidate.save()
    await _resolve_siblings(notif.ref_id, "rejected")
    return {"ok": True}
```

- [ ] **Step 4: Mount the router.** In `backend/app/main.py`, import it with the other super-admin routers and include it under the super-admin prefix:
```python
from app.routers import (..., super_admin_notifications)
...
app.include_router(super_admin_notifications.router, prefix=SUPER_ADMIN_PREFIX)
```
(Place the `include_router` next to the other `SUPER_ADMIN_PREFIX` routers like `admin_logs`.)

- [ ] **Step 5: Run the full suite.** Expected: the three new tests pass; nothing regresses. 30 passed.

- [ ] **Step 6: Commit**
```
git add backend/app/routers/super_admin_notifications.py backend/app/main.py backend/tests/test_account_type_approval.py
git commit -m "feat(backend): super-admin notifications list + approve/reject type requests

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 5: Frontend — school-admin requestable type + pending indicator

**Files:** Modify `front/src/pages/admin/candidates/CandidateForm.jsx`; `front/src/i18n/locales/{fr,ar}.json`.

- [ ] **Step 1: i18n keys (FR + AR)** — in `ui.admin_candidates`:
FR:
```json
      "type_request_hint": "La modification du type sera soumise au super-admin pour validation.",
      "type_pending": "En attente d'approbation : {{type}}",
      "request_sent": "Demande envoyée au super-admin.",
```
AR:
```json
      "type_request_hint": "سيُعرض تغيير النوع على المشرف العام للموافقة.",
      "type_pending": "في انتظار الموافقة: {{type}}",
      "request_sent": "تم إرس. الطلب إلى المشرف العام.",
```

- [ ] **Step 2: Make the type editable for school admins + show pending**

In `CandidateForm.jsx`, replace the type block added in Phase 1. Currently it renders an editable `Select` only when `isSuperAdmin`, else a read-only div. Change it so BOTH roles get the `Select` (school admin's submit becomes a request server-side), and add a hint (school admin only) + a pending indicator:
```jsx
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
        {!isSuperAdmin && (
          <p className="mt-1 text-xs text-[#9a3412]">{t('ui.admin_candidates.type_request_hint')}</p>
        )}
        {candidate.pending_account_type && (
          <p className="mt-1 text-xs font-semibold text-amber-700">
            {t('ui.admin_candidates.type_pending', { type: t(`ui.admin_candidates.type_${candidate.pending_account_type}`) })}
          </p>
        )}
        <InputError messages={errors.account_type} className="mt-2" />
      </div>
```
(The `isSuperAdmin` prop is still passed from Phase 1; keep it for the hint. The edit form must receive `candidate.pending_account_type` — Task 3 added it to the update response and the candidate `/edit` payload already serializes via `UserOut`; ALSO add `pending_account_type` to the `edit_form` response in `admin_candidates.py` `edit_form`: after building `out`, set `out["pending_account_type"] = candidate.pending_account_type`.)

- [ ] **Step 3: Surface "request sent" to the school admin.** In `Edit.jsx`, after a successful save, the API returns the (unchanged) candidate plus `pending_account_type`. If `data.pending_account_type` is set and the user is not super admin, navigate back with a flash `t('ui.admin_candidates.request_sent')` instead of the normal "updated" flash. (Edit.jsx already navigates with a flash on success — branch the message on `data.pending_account_type`.)

- [ ] **Step 4: Build + i18n balance**
```
cd front && npm run build
```
Then the i18n balance check (from Phase 1 Task 9) — confirm `type_request_hint`, `type_pending`, `request_sent` exist in both locales.

- [ ] **Step 5: Commit**
```
git add front/src/pages/admin/candidates/CandidateForm.jsx front/src/pages/admin/candidates/Edit.jsx backend/app/routers/admin_candidates.py front/src/i18n/locales/fr.json front/src/i18n/locales/ar.json
git commit -m "feat(web): school admins can request a candidate type change (pending indicator)

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 6: Frontend — super-admin notification bell (list + approve/reject + badge)

**Files:** Modify `front/src/components/Navigation.jsx`; `front/src/i18n/locales/{fr,ar}.json`.

- [ ] **Step 1: i18n keys (FR + AR)** — add a `ui.notifications` group (note `ui.notifications.title` already exists in FR; add the rest to BOTH):
FR:
```json
      "approve": "Approuver",
      "reject": "Rejeter",
      "type_request": "{{requester}} → {{candidate}} : {{type}}",
      "empty": "Pas de notifications pour le moment",
      "view_candidate": "Voir le candidat",
```
AR (and add `"title"` to AR since it's currently FR-only):
```json
      "title": "الإشعارات",
      "approve": "موافقة",
      "reject": "رفض",
      "type_request": "{{requester}} ← {{candidate}} : {{type}}",
      "empty": "لا توجد إشعارات حاليًا",
      "view_candidate": "عرض المترشّح",
```

- [ ] **Step 2: Fetch + render real notifications in the bell dropdown**

In `Navigation.jsx` `Topbar`, the non-candidate dropdown (`{!isCandidate && notifOpen && (...)}`, ~lines 137-148) currently shows a hardcoded empty state. Replace with a data-driven list. `Topbar` already calls `useAuth()` and destructures `isCandidate` — ADD `isSuperAdmin` to that existing destructure (do not add a second `useAuth()` call). Then add near the top of `Topbar`:
```jsx
  const [notifs, setNotifs] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);

  const loadNotifs = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      const data = await api.get('/super-admin/notifications');
      setNotifs(data.notifications?.data || []);
      setPendingCount(data.pendingCount || 0);
    } catch { /* ignore */ }
  }, [isSuperAdmin]);

  useEffect(() => { loadNotifs(); }, [loadNotifs]);
  useEffect(() => { if (notifOpen) loadNotifs(); }, [notifOpen, loadNotifs]);
```
(Import `useState, useEffect, useCallback` from React, `api` from `@/lib/api`, `useAuth` if not present.)

Add the approve/reject handlers:
```jsx
  const act = async (id, action) => {
    try {
      await api.post(`/super-admin/notifications/${id}/${action}`);
      await loadNotifs();
    } catch { /* ignore */ }
  };
```

Render a badge on the bell button (where the bell `<button>` is) when `pendingCount > 0`:
```jsx
          {isSuperAdmin && pendingCount > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{pendingCount}</span>
          )}
```

Replace the empty dropdown body with the list:
```jsx
          {!isCandidate && notifOpen && (
            <div className="topbar-notif-dropdown">
              <div className="topbar-notif-header">
                <span className="topbar-notif-title">{t('ui.notifications.title')}</span>
              </div>
              {notifs.length === 0 ? (
                <div className="topbar-notif-empty">
                  <p className="topbar-notif-empty-text">{t('ui.notifications.empty')}</p>
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto">
                  {notifs.map((n) => (
                    <div key={n.id} className="border-b border-slate-100 px-3 py-2.5 last:border-0">
                      <p className="text-sm font-semibold text-slate-800">{n.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{n.message}</p>
                      {n.action_type === 'account_type_request' && n.status === 'pending' && (
                        <div className="mt-2 flex items-center gap-2">
                          <button onClick={() => act(n.id, 'approve')} className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700">{t('ui.notifications.approve')}</button>
                          <button onClick={() => act(n.id, 'reject')} className="rounded-full border border-rose-300 px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50">{t('ui.notifications.reject')}</button>
                          {n.ref_id && <Link to={`/super-admin/candidates/${n.ref_id}/edit`} onClick={() => setNotifOpen(false)} className="text-xs font-semibold text-blue-600 hover:underline">{t('ui.notifications.view_candidate')}</Link>}
                        </div>
                      )}
                      {n.status && n.status !== 'pending' && (
                        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{n.status}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
```
(Ensure `Link` and `t` are in scope — `Topbar` already uses `useTranslation`; import `Link` from `react-router-dom` if not present.)

- [ ] **Step 3: Build + i18n balance.** `cd front && npm run build`; confirm the new `ui.notifications.*` keys are balanced FR/AR (this also fixes the pre-existing `ui.notifications.title` FR-only imbalance).

- [ ] **Step 4: Commit**
```
git add front/src/components/Navigation.jsx front/src/i18n/locales/fr.json front/src/i18n/locales/ar.json
git commit -m "feat(web): super-admin notification bell with approve/reject + unread badge

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 7: Frontend — super-admin login pop-up for pending requests

**Files:** Create `front/src/components/ui/TypeRequestPopup.jsx`; Modify `front/src/layouts/AppLayout.jsx`; `front/src/i18n/locales/{fr,ar}.json`.

- [ ] **Step 1: i18n keys (FR + AR)** — in `ui.notifications`:
FR:
```json
      "pending_popup_title": "Demandes en attente",
      "pending_popup_body": "Vous avez {{count}} demande(s) de changement de type à examiner.",
      "review": "Examiner",
      "later": "Plus tard",
```
AR:
```json
      "pending_popup_title": "طلبات في الانتظار",
      "pending_popup_body": "لديك {{count}} طلب لتغيير النوع للمراجعة.",
      "review": "مراجعة",
      "later": "لاحقًا",
```

- [ ] **Step 2: Create the popup** `front/src/components/ui/TypeRequestPopup.jsx`:
```jsx
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';

/** Shows once per session for a super admin when type-change requests are pending. */
export default function TypeRequestPopup() {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin) return;
    if (sessionStorage.getItem('type-requests-seen') === '1') return;
    api.get('/super-admin/notifications').then((data) => {
      const n = data.pendingCount || 0;
      if (n > 0) { setCount(n); setOpen(true); }
    }).catch(() => {});
  }, [isSuperAdmin]);

  const dismiss = () => { sessionStorage.setItem('type-requests-seen', '1'); setOpen(false); };
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={dismiss} />
      <div className="relative w-full max-w-sm animate-[slideUp_0.3s_ease-out] rounded-2xl bg-white p-6 text-center shadow-2xl">
        <h3 className="text-lg font-bold text-slate-900">{t('ui.notifications.pending_popup_title')}</h3>
        <p className="mt-2 text-sm text-slate-600">{t('ui.notifications.pending_popup_body', { count })}</p>
        <div className="mt-5 flex justify-center gap-3">
          <button onClick={dismiss} className="btn-ghost">{t('ui.notifications.later')}</button>
          <button onClick={dismiss} className="btn-admin-entry">{t('ui.notifications.review')}</button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Mount it for super admins** in `AppLayout.jsx`. Import it, and next to the existing `{isCandidate && <ExamNotificationPopup .../>}` lines add:
```jsx
      {isSuperAdmin && <TypeRequestPopup />}
```
(`isSuperAdmin` is already destructured from `useAuth()` in `AppLayout`.)

- [ ] **Step 4: Build + i18n balance.** `cd front && npm run build`; confirm balance.

- [ ] **Step 5: Commit**
```
git add front/src/components/ui/TypeRequestPopup.jsx front/src/layouts/AppLayout.jsx front/src/i18n/locales/fr.json front/src/i18n/locales/ar.json
git commit -m "feat(web): super-admin login pop-up for pending type-change requests

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Task 8: Full verification

- [ ] **Step 1: Backend suite (Docker py3.12).** Expected: all pass (30 from Task 4 + any added).
- [ ] **Step 2: Web build + full i18n balance.** `cd front && npm run build`; run the full FR/AR balance check — the only acceptable remaining imbalances are the pre-existing `ui.auth.*` keys (NOT `ui.notifications.*`, which Task 6 balanced).
- [ ] **Step 3: Manual smoke test** (rebuild backend container `docker compose up --build -d backend`, run `npm run dev`):
  - As **school admin**: edit a candidate, change type → save shows "request sent"; the candidate's type is unchanged with a "pending" indicator.
  - As **super admin**: the login pop-up reports pending requests; the bell shows a badge; the dropdown lists the request with **Approuver / Rejeter**. Approve → candidate's type changes (and it becomes assignable/blocked in planning accordingly). Reject → unchanged. The badge/count updates.
  - Switch to **Arabic** (RTL) and confirm labels.
- [ ] **Step 4: Final commit** (any fixups): `git add -A && git commit -m "chore: Phase 2 verification fixups"` (only if needed).

---

## Notes / out of scope
- School admins have no notification bell; the approve/reject result is surfaced only by the pending indicator clearing on their candidate (per the spec). A full admin bell is a later follow-up.
- Mobile parity for the approval workflow is out of scope.
- The super-admin login pop-up shows once per browser session (`sessionStorage`), matching the lightweight intent.
