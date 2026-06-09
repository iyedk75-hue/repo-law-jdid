# Candidate Types + Planning (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the super admin set a candidate's `account_type` (code/conduite), filter the candidates list by type, restrict driving-lesson assignment to `conduite` candidates, and add a weekly view to the planning page.

**Architecture:** Backend is FastAPI + Beanie/Mongo; `account_type` already exists on `User` and the candidate *update* endpoint already sets it (super-admin-only). Phase 1 adds: the field to the *create* endpoint, an `account_type` query filter + row field on the list, a conduite guard in planning create, and a `view=week` mode on the planning index. The web (React + Vite) gets a type selector on the shared candidate form, a list filter + badge, a conduite-only candidate picker in planning, and a Day/Week toggle with a new `WeekGrid`.

**Tech Stack:** FastAPI, Beanie, MongoDB, pytest + httpx + mongomock-motor (run in `python:3.12-slim` Docker); React 19, Vite 7, Tailwind 4, i18next (FR + AR).

---

## Conventions for every backend test run

Backend requires Python 3.12. Run the suite in Docker from `backend/`:

```bash
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd)":/code -w /code python:3.12-slim \
  sh -c "pip install -q -r requirements.txt -r requirements-dev.txt && python -m pytest -q"
```

To run a single test, append `tests/<file>.py::<test_name> -v` to the `pytest` command.

## File structure (Phase 1)

- **Modify** `backend/app/routers/admin_candidates.py` — `create` gains `account_type`; `index` gains an `account_type` filter + returns it per row.
- **Modify** `backend/app/routers/admin_planning.py` — `create` rejects non-conduite; `index` gains `view=day|week`; add an `_attach_names` helper.
- **Modify** `backend/tests/conftest.py` — seeded candidate becomes `conduite`.
- **Create** `backend/tests/test_candidate_types.py` — F1 + F2 tests.
- **Modify** `backend/tests/test_planning.py` — F3 + F4 tests.
- **Modify** `front/src/pages/admin/candidates/CandidateForm.jsx` — type selector.
- **Modify** `front/src/pages/admin/candidates/Create.jsx`, `Edit.jsx` — pass `isSuperAdmin`.
- **Modify** `front/src/pages/admin/candidates/Index.jsx` — type filter + row badge.
- **Modify** `front/src/pages/admin/planning/Index.jsx` — conduite-only picker, Day/Week toggle, `WeekGrid`.
- **Modify** `front/src/i18n/locales/fr.json`, `ar.json` — new keys.

---

## Task 1: Backend — `account_type` on candidate create

**Files:**
- Test: `backend/tests/test_candidate_types.py` (create)
- Modify: `backend/app/routers/admin_candidates.py:171-248` (`create`)

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/test_candidate_types.py`:

```python
"""Candidate account_type: create defaults + super-admin-only rule, list filter."""

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


@pytest.mark.asyncio
async def test_create_candidate_defaults_to_code(client, seeded_db):
    headers = await _admin_headers(client)
    school = seeded_db["school"]
    res = await client.post("/api/admin/candidates", data={
        "name": "Nouveau Un", "email": "new1@test.tn", "auto_school_id": str(school.id),
        "password": "Passw0rd!", "password_confirmation": "Passw0rd!",
    }, headers=headers)
    assert res.status_code == 200, res.text
    assert res.json()["account_type"] == "code"


@pytest.mark.asyncio
async def test_school_admin_cannot_set_conduite_on_create(client, seeded_db):
    headers = await _admin_headers(client)
    school = seeded_db["school"]
    res = await client.post("/api/admin/candidates", data={
        "name": "Nouveau Deux", "email": "new2@test.tn", "auto_school_id": str(school.id),
        "password": "Passw0rd!", "password_confirmation": "Passw0rd!",
        "account_type": "conduite",
    }, headers=headers)
    assert res.status_code == 403, res.text
```

- [ ] **Step 2: Run the tests to verify they fail**

Run the suite (see Conventions). Expected: `test_school_admin_cannot_set_conduite_on_create` FAILS (currently `account_type` is ignored on create, so it returns 200, not 403). `test_create_candidate_defaults_to_code` passes already.

- [ ] **Step 3: Add `account_type` to the create endpoint**

In `backend/app/routers/admin_candidates.py`, add the form field to the `create` signature (after `gender: str = Form(""),`):

```python
    gender: str = Form(""),
    account_type: str = Form("code"),
    profile_photo: UploadFile | None = File(None),
```

Then, just before the `candidate = User(...)` construction (after the quota check, around line 228), add the validation:

```python
    if account_type not in ("code", "conduite"):
        raise HTTPException(status_code=422, detail={"errors": {"account_type": ["Type invalide"]}})
    if account_type != "code" and user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Only super admin can set account type")
```

And set it on the new user — change the constructor to include `account_type`:

```python
    candidate = User(
        name=name, email=email or None, phone=phone or None, auto_school_id=parsed_school_id,
        password_hash=hash_password(password), role="candidate",
        status="active", gender=gender or None, account_type=account_type,
    )
```

- [ ] **Step 4: Run the tests to verify they pass**

Run the suite. Expected: both tests in `test_candidate_types.py` PASS; no other test regresses.

- [ ] **Step 5: Commit**

```bash
git add backend/app/routers/admin_candidates.py backend/tests/test_candidate_types.py
git commit -m "feat(backend): accept account_type on candidate create (super-admin only)"
```

---

## Task 2: Backend — candidates list filter + row field

**Files:**
- Test: `backend/tests/test_candidate_types.py` (append)
- Modify: `backend/app/routers/admin_candidates.py:50-123` (`index`)

- [ ] **Step 1: Write the failing test**

Append to `backend/tests/test_candidate_types.py`:

```python
@pytest.mark.asyncio
async def test_candidates_filter_by_account_type(client, seeded_db):
    from app.deps import hash_password
    from app.models.models import User

    school = seeded_db["school"]
    await User(
        name="Conduite One", email="c1@test.tn", password_hash=hash_password(PASSWORD),
        role="candidate", status="active", auto_school_id=school.id, account_type="conduite",
    ).insert()

    headers = await _admin_headers(client)
    res = await client.get("/api/admin/candidates?account_type=conduite", headers=headers)
    assert res.status_code == 200, res.text
    rows = res.json()["candidates"]["data"]
    names = [c["name"] for c in rows]
    assert "Conduite One" in names
    assert "Candidat Test" not in names  # seeded candidate is still code at this point
    row = next(c for c in rows if c["name"] == "Conduite One")
    assert row["account_type"] == "conduite"
```

- [ ] **Step 2: Run the test to verify it fails**

Run `tests/test_candidate_types.py::test_candidates_filter_by_account_type -v`. Expected: FAIL — the filter is ignored (so "Candidat Test" appears) and/or `row["account_type"]` is missing (KeyError).

- [ ] **Step 3: Add the filter param and the row field**

In `index`, add the parameter (change the signature line):

```python
async def index(
    q: str = "", auto_school_id: str | None = None,
    account_type: str | None = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(PER_PAGE, ge=1, le=50),
    user: User = Depends(require_admin),
):
```

After the `auto_school_id` filter block (after line 73), add:

```python
    if account_type in ("code", "conduite"):
        filters.append(User.account_type == account_type)
```

In the per-row dict (around line 119), add the field:

```python
        data.append({
            "id": str(c.id), "name": c.name, "email": c.email, "phone": c.phone,
            "status": c.status, "auto_school_name": school_name,
            "account_type": getattr(c, "account_type", "code"),
            "profile_avatar_url": c.profile_avatar_url,
        })
```

- [ ] **Step 4: Run the test to verify it passes**

Run the suite. Expected: the new test PASSES; nothing regresses.

- [ ] **Step 5: Commit**

```bash
git add backend/app/routers/admin_candidates.py backend/tests/test_candidate_types.py
git commit -m "feat(backend): filter candidates by account_type + return it per row"
```

---

## Task 3: Backend — planning rejects non-conduite candidates

**Files:**
- Modify: `backend/tests/conftest.py:55-60` (seeded candidate → conduite)
- Test: `backend/tests/test_planning.py` (append)
- Modify: `backend/app/routers/admin_planning.py:133-162` (`create`)

- [ ] **Step 1: Make the seeded candidate conduite + write the failing test**

In `backend/tests/conftest.py`, set the seeded candidate's type (so the existing driving-session tests, which assign this candidate, stay valid):

```python
    candidate = User(
        name="Candidat Test", email=CANDIDATE_EMAIL, phone="20000000",
        password_hash=hash_password(PASSWORD), role="candidate", status="active",
        auto_school_id=school.id, account_type="conduite",
    )
```

Append to `backend/tests/test_planning.py`:

```python
@pytest.mark.asyncio
async def test_planning_rejects_non_conduite_candidate(client, seeded_db):
    from app.deps import hash_password
    from app.models.models import User

    headers = await _admin_headers(client)
    school = seeded_db["school"]
    car = await _make_car(client, headers)
    code_cand = await User(
        name="Code Cand", email="codec@test.tn", password_hash=hash_password(PASSWORD),
        role="candidate", status="active", auto_school_id=school.id, account_type="code",
    ).insert()

    res = await client.post("/api/admin/driving-sessions", json={
        "car_id": car["id"], "user_id": str(code_cand.id), "date": "2026-06-10",
        "start_min": 480, "end_min": 540,
    }, headers=headers)
    assert res.status_code == 422, res.text
    assert "candidate_not_conduite" in res.text
```

- [ ] **Step 2: Run the test to verify it fails**

Run `tests/test_planning.py::test_planning_rejects_non_conduite_candidate -v`. Expected: FAIL — currently returns 200 (any candidate can be assigned).

- [ ] **Step 3: Add the conduite guard**

In `backend/app/routers/admin_planning.py` `create`, right after `candidate = await _owned_candidate(body.user_id, school_id)` (line 139), add:

```python
    if candidate.account_type != "conduite":
        raise HTTPException(status_code=422, detail={"errors": {"user_id": ["candidate_not_conduite"]}})
```

- [ ] **Step 4: Run the suite to verify it passes**

Run the full suite. Expected: the new test PASSES, and the existing planning tests (which now use a conduite seeded candidate) still PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/tests/conftest.py backend/tests/test_planning.py backend/app/routers/admin_planning.py
git commit -m "feat(backend): only conduite candidates can be assigned to driving lessons"
```

---

## Task 4: Backend — planning weekly view

**Files:**
- Test: `backend/tests/test_planning.py` (append)
- Modify: `backend/app/routers/admin_planning.py:103-130` (`index`) + add `_attach_names` helper

- [ ] **Step 1: Write the failing test**

Append to `backend/tests/test_planning.py`:

```python
@pytest.mark.asyncio
async def test_planning_week_view_returns_7_days(client, seeded_db):
    headers = await _admin_headers(client)
    car = await _make_car(client, headers)
    candidate = seeded_db["candidate"]  # conduite

    for d, start in [("2026-06-08", 480), ("2026-06-10", 600)]:
        r = await client.post("/api/admin/driving-sessions", json={
            "car_id": car["id"], "user_id": str(candidate.id), "date": d,
            "start_min": start, "end_min": start + 60,
        }, headers=headers)
        assert r.status_code == 200, r.text

    # 2026-06-09 is a Tuesday → week is Mon 06-08 .. Sun 06-14
    res = await client.get("/api/admin/driving-sessions?date=2026-06-09&view=week", headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["view"] == "week"
    assert len(body["days"]) == 7
    assert body["range"] == {"start": "2026-06-08", "end": "2026-06-14"}
    assert len(body["sessions"]) == 2
    assert all("user_name" in s for s in body["sessions"])
```

- [ ] **Step 2: Run the test to verify it fails**

Run `tests/test_planning.py::test_planning_week_view_returns_7_days -v`. Expected: FAIL — `view` is an unknown query param effect; the response has no `view`/`days`/`range`.

- [ ] **Step 3: Add the week branch + a name helper**

In `backend/app/routers/admin_planning.py`, add an import at the top (with the other datetime import):

```python
from datetime import date as date_cls, datetime, timedelta, timezone
```

Add a helper near `_session_out` (after line 52):

```python
async def _attach_names(sessions) -> list[dict]:
    user_ids = list({s.user_id for s in sessions})
    name_by_id = {}
    if user_ids:
        for u in await User.find({"_id": {"$in": user_ids}}).to_list():
            name_by_id[u.id] = u.name
    return [{**_session_out(s), "user_name": name_by_id.get(s.user_id, "")} for s in sessions]
```

Replace the whole `index` function (lines 103-130) with:

```python
@router.get("")
async def index(date: str = Query(...), view: str = Query("day"), user: User = Depends(require_admin)):
    school_id = _school_id(user)
    date = _validate_date(date)
    cars = await Car.find(Car.auto_school_id == school_id, Car.is_active == True).sort(+Car.created_at).to_list()
    cars_out = [{"id": str(c.id), "name": c.name, "plate": c.plate, "color": c.color} for c in cars]

    if view == "week":
        y, m, d = map(int, date.split("-"))
        monday = date_cls(y, m, d) - timedelta(days=date_cls(y, m, d).weekday())
        days = [(monday + timedelta(days=i)).isoformat() for i in range(7)]
        sessions = await DrivingSession.find(
            DrivingSession.auto_school_id == school_id,
            {"date": {"$in": days}},
        ).to_list()
        return {
            "view": "week",
            "date": date,
            "range": {"start": days[0], "end": days[6]},
            "days": days,
            "cars": cars_out,
            "sessions": await _attach_names(sessions),
            "day_start_min": DAY_START_MIN,
            "day_end_min": DAY_END_MIN,
        }

    sessions = await DrivingSession.find(
        DrivingSession.auto_school_id == school_id,
        DrivingSession.date == date,
    ).to_list()
    return {
        "view": "day",
        "date": date,
        "cars": cars_out,
        "sessions": await _attach_names(sessions),
        "day_start_min": DAY_START_MIN,
        "day_end_min": DAY_END_MIN,
    }
```

- [ ] **Step 4: Run the suite to verify it passes**

Run the full suite. Expected: the new test PASSES; the existing `test_planning` day-view tests still PASS (the day response now also includes `"view": "day"`, which they don't assert against).

- [ ] **Step 5: Commit**

```bash
git add backend/app/routers/admin_planning.py backend/tests/test_planning.py
git commit -m "feat(backend): planning weekly view (view=week returns the 7-day range)"
```

---

## Task 5: Frontend — candidate type selector on the form

**Files:**
- Modify: `front/src/pages/admin/candidates/CandidateForm.jsx:9-16, 116-129`
- Modify: `front/src/pages/admin/candidates/Create.jsx`, `front/src/pages/admin/candidates/Edit.jsx`
- Modify: `front/src/i18n/locales/fr.json`, `ar.json`

- [ ] **Step 1: Add i18n keys (FR + AR)**

In `front/src/i18n/locales/fr.json`, inside the `ui.admin_candidates` object (next to `"gender"`), add:

```json
      "account_type": "Type de permis",
      "type_code": "Code de la route",
      "type_conduite": "Conduite",
```

In `front/src/i18n/locales/ar.json`, same object, add:

```json
      "account_type": "نوع الرخصة",
      "type_code": "تعليم السياقة (Code)",
      "type_conduite": "سياقة (Conduite)",
```

- [ ] **Step 2: Add an `isSuperAdmin` prop + the selector to CandidateForm**

In `front/src/pages/admin/candidates/CandidateForm.jsx`, add `isSuperAdmin = false` to the props (line 9-16):

```jsx
export default function CandidateForm({
  candidate = {},
  schools = [],
  canChooseSchool = true,
  errors = {},
  isEdit = false,
  isSuperAdmin = false,
  onSchoolChange = null,
}) {
```

Immediately after the gender `</div>` block (after line 129, before the password block), add:

```jsx
      <div>
        <label className={candidateLabelClass}>{t('ui.admin_candidates.account_type')}</label>
        {isSuperAdmin ? (
          <Select
            name="account_type"
            className="profile-select-field mt-2"
            defaultValue={candidate.account_type || 'code'}
            options={[
              { value: 'code', label: t('ui.admin_candidates.type_code') },
              { value: 'conduite', label: t('ui.admin_candidates.type_conduite') },
            ]}
          />
        ) : (
          <div className={`${candidateFieldClass} flex items-center bg-white text-[#7c2d12]`}>
            {t(`ui.admin_candidates.type_${candidate.account_type || 'code'}`)}
          </div>
        )}
        <InputError messages={errors.account_type} className="mt-2" />
      </div>
```

- [ ] **Step 3: Pass `isSuperAdmin` from Create + Edit**

In both `front/src/pages/admin/candidates/Create.jsx` and `Edit.jsx`: import `useAuth` if not already present (`import { useAuth } from '@/contexts/AuthContext';`), read `const { isSuperAdmin } = useAuth();` in the component, and pass it to the form — change `<CandidateForm ... />` to include `isSuperAdmin={isSuperAdmin}`. (Both already render `<CandidateForm>`; add the one prop. `useAuth` is already used elsewhere in these pages for `adminBasePath`/`apiBasePath` — reuse that destructure.)

- [ ] **Step 4: Verify the build + i18n balance**

```bash
cd front && npm run build
```
Expected: `✓ built`. Then check FR/AR are balanced:
```bash
node -e "const fs=require('fs');const flat=(o,p='')=>Object.entries(o).flatMap(([k,v])=>v&&typeof v==='object'?flat(v,p+k+'.'):[p+k]);const fr=new Set(flat(require('./src/i18n/locales/fr.json')));const ar=new Set(flat(require('./src/i18n/locales/ar.json')));console.log('onlyFR',[...fr].filter(k=>!ar.has(k)).filter(k=>k.includes('account_type')||k.includes('type_')));console.log('onlyAR',[...ar].filter(k=>!fr.has(k)).filter(k=>k.includes('account_type')||k.includes('type_')));"
```
Expected: both arrays empty.

- [ ] **Step 5: Commit**

```bash
git add front/src/pages/admin/candidates/CandidateForm.jsx front/src/pages/admin/candidates/Create.jsx front/src/pages/admin/candidates/Edit.jsx front/src/i18n/locales/fr.json front/src/i18n/locales/ar.json
git commit -m "feat(web): candidate type selector on the form (super-admin editable, else read-only)"
```

---

## Task 6: Frontend — candidates list type filter + badge

**Files:**
- Modify: `front/src/pages/admin/candidates/Index.jsx` (filter read, fetch param, filter UI, row badge)
- Modify: `front/src/i18n/locales/fr.json`, `ar.json`

- [ ] **Step 1: Add i18n keys (FR + AR)**

In `ui.admin_candidates` of `fr.json` add:
```json
      "filter_type": "Type",
      "all_types": "Tous les types",
```
In `ar.json`:
```json
      "filter_type": "النوع",
      "all_types": "كل الأنواع",
```

- [ ] **Step 2: Read the filter from the URL + send it to the API**

In `front/src/pages/admin/candidates/Index.jsx`, next to `const schoolId = searchParams.get('auto_school_id') || '';` add:

```jsx
  const accountType = searchParams.get('account_type') || '';
```

In `buildFilterParams`, after the `auto_school_id` line, add:

```jsx
    if (accountType) params.set('account_type', accountType);
```

In the data-fetch effect, where the request params are built (after `if (schoolId) params.set('auto_school_id', schoolId);`), add:

```jsx
    if (accountType) params.set('account_type', accountType);
```

Add `accountType` to that effect's dependency array, and to the "reset page on filter change" effect's deps (the `[search, schoolId]` arrays become `[search, schoolId, accountType]`).

- [ ] **Step 3: Add the filter dropdown (both roles)**

In the toolbar `<form>` (after the super-admin school `<div>` block, around line 211), add a type filter visible to everyone:

```jsx
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="account_type" className="text-sm font-semibold text-slate-600">{t('ui.admin_candidates.filter_type')}</label>
                <Select
                  id="account_type"
                  name="account_type"
                  className="max-w-xs"
                  value={accountType}
                  onChange={(nextValue) => {
                    const params = buildFilterParams(searchInput, schoolId);
                    if (nextValue) params.set('account_type', nextValue); else params.delete('account_type');
                    setSearchParams(params);
                  }}
                  options={[
                    { value: '', label: t('ui.admin_candidates.all_types') },
                    { value: 'code', label: t('ui.admin_candidates.type_code') },
                    { value: 'conduite', label: t('ui.admin_candidates.type_conduite') },
                  ]}
                />
              </div>
```

> Note: `buildFilterParams` already includes `account_type` from Step 2; the `onChange` overrides it with the newly chosen value. Also include `accountType` in the `(search || schoolId)` reset-link condition so the Reset link shows when only a type is selected: change it to `(search || schoolId || accountType)`.

- [ ] **Step 4: Add the type badge to each row**

In the candidate row identity block, right after the status pill (`<span className={`status-pill ...`}>{statusLabel}</span>`, around line 258), add:

```jsx
                          <span className={`status-pill status-pill-${candidate.account_type === 'conduite' ? 'amber' : 'slate'}`}>
                            {t(`ui.admin_candidates.type_${candidate.account_type || 'code'}`)}
                          </span>
```

(`status-pill-amber` / `status-pill-slate` are existing pill styles used elsewhere in this list.)

- [ ] **Step 5: Verify build + i18n balance**

```bash
cd front && npm run build
```
Expected: `✓ built`. Re-run the i18n balance check from Task 5 Step 4 (it covers `type_*`; also eyeball `filter_type`/`all_types` exist in both files).

- [ ] **Step 6: Commit**

```bash
git add front/src/pages/admin/candidates/Index.jsx front/src/i18n/locales/fr.json front/src/i18n/locales/ar.json
git commit -m "feat(web): candidates list type filter + per-row type badge"
```

---

## Task 7: Frontend — planning candidate picker = conduite only

**Files:**
- Modify: `front/src/pages/admin/planning/Index.jsx` (candidate search call + empty hint)
- Modify: `front/src/i18n/locales/fr.json`, `ar.json`

- [ ] **Step 1: Add an i18n hint (FR + AR)**

In `ui.admin_planning` of `fr.json` add:
```json
      "only_conduite_hint": "Seuls les candidats « conduite » peuvent être assignés.",
      "no_conduite_results": "Aucun candidat « conduite » trouvé.",
```
In `ar.json`:
```json
      "only_conduite_hint": "يمكن إسناد الحصص لمترشّحي «السياقة» فقط.",
      "no_conduite_results": "لا يوجد مترشّح «سياقة».",
```

- [ ] **Step 2: Restrict the candidate search to conduite**

In `front/src/pages/admin/planning/Index.jsx`, the candidate search call (around line 266) currently is:
```jsx
        const data = await api.get(`${apiBasePath}/candidates?q=${encodeURIComponent(query.trim())}&per_page=15`);
```
Change it to add the type filter:
```jsx
        const data = await api.get(`${apiBasePath}/candidates?q=${encodeURIComponent(query.trim())}&account_type=conduite&per_page=15`);
```

- [ ] **Step 3: Show the conduite hint in the candidate field**

In `LessonForm`, under the candidate search input (after the results dropdown block, near the `<input ... candidate_search ... />`), add a small hint line:

```jsx
        <p className="mt-1 text-xs text-slate-400">{t('ui.admin_planning.only_conduite_hint')}</p>
```

And when a search returned no results, surface `no_conduite_results` — in the results dropdown, where `searching` is false and `results.length === 0` after a query, render:

```jsx
        {!searching && query.trim() && results.length === 0 && (
          <p className="px-3 py-2 text-xs text-slate-400">{t('ui.admin_planning.no_conduite_results')}</p>
        )}
```

(Place it inside the same dropdown container that already renders `searching`/`results`.)

- [ ] **Step 4: Verify build + i18n balance**

```bash
cd front && npm run build
```
Expected: `✓ built`. Confirm `only_conduite_hint`/`no_conduite_results` exist in both locale files.

- [ ] **Step 5: Commit**

```bash
git add front/src/pages/admin/planning/Index.jsx front/src/i18n/locales/fr.json front/src/i18n/locales/ar.json
git commit -m "feat(web): planning candidate picker restricted to conduite candidates"
```

---

## Task 8: Frontend — planning Day/Week toggle + WeekGrid

**Files:**
- Modify: `front/src/pages/admin/planning/Index.jsx` (view state, fetch, header toggle, week render, week-create)
- Modify: `front/src/i18n/locales/fr.json`, `ar.json`

- [ ] **Step 1: Add i18n keys (FR + AR)**

In `ui.admin_planning` of `fr.json` add:
```json
      "view_day": "Jour",
      "view_week": "Semaine",
```
In `ar.json`:
```json
      "view_day": "يوم",
      "view_week": "أسبوع",
```

- [ ] **Step 2: Add `view`/week state + week-aware fetch**

The component (`planning/Index.jsx:34-53`) uses separate `cars`/`sessions` states and a `loadDay` callback. Add three states next to `const [date, setDate] = useState(todayStr());`:
```jsx
  const [view, setView] = useState('day');
  const [weekDays, setWeekDays] = useState([]);
  const [weekRange, setWeekRange] = useState(null);
```
Replace the whole `loadDay` callback (lines 42-53) with a view-aware version that also stores the week metadata:
```jsx
  const loadDay = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get(`${apiBasePath}/driving-sessions?date=${date}&view=${view}`);
      setCars(data.cars || []);
      setSessions(data.sessions || []);
      setWeekDays(data.days || []);
      setWeekRange(data.range || null);
    } catch {
      setCars([]); setSessions([]); setWeekDays([]); setWeekRange(null);
    } finally {
      setLoading(false);
    }
  }, [apiBasePath, date, view]);
```
(`view` is now a dependency, so toggling Day/Week re-fetches automatically; the existing `useEffect(() => { loadDay(); }, [loadDay])` is unchanged.)

- [ ] **Step 3: Add the Day/Week toggle + week-aware navigation**

In the date-navigation bar (the row with the prev/today/next buttons), add a toggle before the arrows:

```jsx
              <div className="flex items-center gap-1 rounded-full border border-slate-200 p-1">
                <button type="button" onClick={() => setView('day')}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${view === 'day' ? 'bg-slate-800 text-white' : 'text-slate-600'}`}>
                  {t('ui.admin_planning.view_day')}
                </button>
                <button type="button" onClick={() => setView('week')}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${view === 'week' ? 'bg-slate-800 text-white' : 'text-slate-600'}`}>
                  {t('ui.admin_planning.view_week')}
                </button>
              </div>
```

Make the prev/next arrows step by 7 days in week view — change the two `shiftDate(d, -1)` / `shiftDate(d, 1)` handlers to `shiftDate(d, view === 'week' ? -7 : -1)` and `shiftDate(d, view === 'week' ? 7 : 1)`.

- [ ] **Step 4: Add the `WeekGrid` component**

Add this component near `DayGrid` in `front/src/pages/admin/planning/Index.jsx` (reuses `DAY_START`, `DAY_END`, `STEP`, `ROW_H`, `ROWS`, `HEADER_H`, `fmt`):

```jsx
/* ── Week grid (days as columns, sessions colored by car) ──────────── */
function WeekGrid({ days, cars, sessions, onSlot, onBar, locale }) {
  const rows = Array.from({ length: ROWS });
  const carById = Object.fromEntries(cars.map((c) => [c.id, c]));
  const byDay = Object.fromEntries(days.map((d) => [d, []]));
  for (const s of sessions) (byDay[s.date] = byDay[s.date] || []).push(s);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {cars.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />{c.name}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex min-w-full">
          <div className="w-14 shrink-0 border-e border-slate-100 bg-slate-50/40">
            <div style={{ height: HEADER_H }} className="border-b border-slate-100" />
            {rows.map((_, i) => {
              const m = DAY_START + i * STEP;
              return (
                <div key={i} className="border-t border-slate-100" style={{ height: ROW_H }}>
                  {m % 60 === 0 && <span className="block px-1 pt-0.5 text-end text-[10px] font-semibold text-slate-400">{fmt(m)}</span>}
                </div>
              );
            })}
          </div>
          <div className="flex min-w-0 flex-1">
            {days.map((d) => {
              const [y, mo, dy] = d.split('-').map(Number);
              const label = new Date(y, mo - 1, dy).toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });
              return (
                <div key={d} className="flex min-w-[120px] flex-1 flex-col border-s border-slate-100">
                  <div style={{ height: HEADER_H }} className="border-b border-slate-100 px-2 py-2">
                    <p className="truncate text-xs font-bold capitalize text-slate-700">{label}</p>
                  </div>
                  <div className="relative" style={{ height: ROWS * ROW_H }}>
                    {rows.map((_, i) => (
                      <div key={i} onClick={() => onSlot(d, DAY_START + i * STEP)}
                        className="cursor-pointer border-t border-slate-100 transition hover:bg-blue-50/60" style={{ height: ROW_H }} />
                    ))}
                    {(byDay[d] || []).map((s) => {
                      const top = ((s.start_min - DAY_START) / STEP) * ROW_H;
                      const height = ((s.end_min - s.start_min) / STEP) * ROW_H;
                      const car = carById[s.car_id];
                      const cancelled = s.status === 'cancelled';
                      return (
                        <button key={s.id} onClick={(e) => { e.stopPropagation(); onBar(s); }}
                          className="absolute inset-x-1 overflow-hidden rounded-lg px-1.5 py-1 text-start text-[11px] text-white shadow-md transition hover:brightness-110"
                          style={{ top: top + 2, height: Math.max(height - 4, 22), backgroundColor: cancelled ? '#94a3b8' : (car?.color || '#475569'), opacity: cancelled ? 0.7 : 1 }}>
                          <p className="truncate font-bold leading-tight">{s.user_name}</p>
                          <p className="truncate leading-tight opacity-90">{fmt(s.start_min)}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Wire week create + render the right grid**

The lesson modal must create on the clicked *day* (not the page's anchor date). Extend the lesson state with a `date` and a week-aware open handler. Add near `openCreate`:

```jsx
  const openCreateWeek = (dateStr, startMin) => {
    setLesson({ mode: 'create', carId: cars[0]?.id || '', startMin, endMin: Math.min(startMin + 60, DAY_END), candidate: null, note: '', date: dateStr, error: null });
  };
```

In `LessonForm`'s save (`onSaved`), make the POST use `state.date || date` for the `date` field. Find the create POST body and change `date,` to `date: state.date || date,`.

Then in the render, swap the grid by view (where `<DayGrid ... />` is rendered after the `cars.length === 0` check):

```jsx
          ) : view === 'week' ? (
            <WeekGrid days={weekDays} cars={cars} sessions={sessions} onSlot={openCreateWeek} onBar={openEdit} locale={locale} />
          ) : (
            <DayGrid cars={cars} sessionsByCar={sessionsByCar} onSlot={openCreate} onBar={openEdit} />
          )}
```

Also show the week range in the header in week view — where the `dateLabel` (`planning/Index.jsx:63-66`) is rendered, display `view === 'week' && weekRange ? `${weekRange.start} → ${weekRange.end}` : dateLabel`. (`weekDays`/`weekRange`/`sessions`/`cars`/`locale` are all in scope.)

- [ ] **Step 6: Verify build + i18n balance**

```bash
cd front && npm run build
```
Expected: `✓ built`. Confirm `view_day`/`view_week` exist in both locales.

- [ ] **Step 7: Commit**

```bash
git add front/src/pages/admin/planning/Index.jsx front/src/i18n/locales/fr.json front/src/i18n/locales/ar.json
git commit -m "feat(web): planning Day/Week toggle with a car-color-coded week grid"
```

---

## Task 9: Full verification

- [ ] **Step 1: Backend suite (Docker py3.12)**

Run the full suite (see Conventions). Expected: all tests pass (the original count + 4 new tests).

- [ ] **Step 2: Web build + i18n balance (whole files)**

```bash
cd front && npm run build
node -e "const fs=require('fs');const flat=(o,p='')=>Object.entries(o).flatMap(([k,v])=>v&&typeof v==='object'?flat(v,p+k+'.'):[p+k]);const fr=new Set(flat(require('./src/i18n/locales/fr.json')));const ar=new Set(flat(require('./src/i18n/locales/ar.json')));const of=[...fr].filter(k=>!ar.has(k));const oa=[...ar].filter(k=>!fr.has(k));console.log('onlyFR(new keys)',of.filter(k=>/account_type|type_|filter_type|all_types|only_conduite|no_conduite|view_day|view_week/.test(k)));console.log('onlyAR(new keys)',oa.filter(k=>/account_type|type_|filter_type|all_types|only_conduite|no_conduite|view_day|view_week/.test(k)));"
```
Expected: build succeeds; both arrays empty for the Phase 1 keys.

- [ ] **Step 3: Manual smoke test (against the running dev stack)**

Rebuild the backend container so the API changes are live: `docker compose up --build -d backend`. Then, with `npm run dev`:
- As **super admin**: create a candidate → choose **Conduite**; edit a candidate → change type; both apply immediately.
- As **school admin**: the type shows as a **read-only** value on the candidate form.
- Candidates list: the **Type** filter (All/Code/Conduite) narrows the list; each row shows a **type badge**.
- Planning: open "new lesson" → the candidate search only returns **conduite** candidates; assigning a code candidate is impossible from the UI.
- Planning: toggle **Day ↔ Week**; week shows 7 day-columns with car-color-coded bars + legend; prev/next steps by a week; clicking a week slot creates a lesson on that day.
- Switch language to **Arabic** and confirm RTL + the new labels render.

- [ ] **Step 4: Final commit (if any manual fixups were needed)**

```bash
git add -A
git commit -m "chore: Phase 1 candidate types + planning verification fixups"
```

---

## Out of scope (Phase 2 / follow-ups)
- School-admin **request → super-admin approve/reject** workflow + super-admin notifications + login pop-up (Phase 2 spec).
- Mobile parity for all of the above.
