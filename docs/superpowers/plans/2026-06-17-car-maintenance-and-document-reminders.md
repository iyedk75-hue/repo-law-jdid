# Car Maintenance & Document Reminders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add mileage (+5000 km maintenance alert with a "maintenance done" reset) and insurance/technical-inspection dates to cars, surfaced as school-admin bell notifications (7 days before through overdue).

**Architecture:** Four new optional `Car` fields. `admin_cars` validates the dates, manages the maintenance baseline, exposes a `maintenance-done` endpoint, and clears stale car notifications when a date changes. Three new types are added to the lazy `ensure_admin_notifications` pass (reusing `_ensure_row`'s `(user,type,ref_id)` dedup). The bell renders them via existing i18n-by-type; the `CarsModal` form gains the new inputs + a maintenance-done button.

**Tech Stack:** FastAPI + Beanie/MongoDB (backend), React 19 + i18next (web). Tests via pytest + mongomock (mirror `backend/tests/test_admin_notifications.py`).

## Global Constraints

- School-admin role string is `"admin"`; car routes use `require_admin` and are mounted under `/api/admin`.
- Dates are strings `"YYYY-MM-DD"`; parse/validate with `parse_exam_dt` from `app.datetime_utils` (returns `None` if invalid).
- Maintenance threshold is exactly **5000 km**; date reminder window is **7 days before** the date, continuing **while overdue**.
- Notification dedup is by `(user_id, type, ref_id)` via the existing `_ensure_row`; `ref_id` for car notifications is the **car id**.
- Backend tests run in a fresh root container:
  `cd backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd):/code" -w /code python:3.12-slim bash -c "pip install -q --timeout 180 --retries 8 -r requirements.txt -r requirements-dev.txt; python -m pytest <args>"`
- Commit messages end with `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>` (use a heredoc).

---

## Task 1: Car model + schemas + admin_cars (fields, validation, maintenance-done, clear-on-date-change)

**Files:**
- Modify: `backend/app/models/models.py` (the `Car` document)
- Modify: `backend/app/schemas/schemas.py` (`CarCreate`, `CarUpdate`)
- Modify: `backend/app/routers/admin_cars.py`
- Test: `backend/tests/test_admin_cars.py`

**Interfaces:**
- Produces: `Car.kilometrage`, `Car.maintenance_baseline_km`, `Car.insurance_date`, `Car.inspection_date` (all `Optional`); `_car_out(c)` returns those plus `maintenance_due: bool`; endpoint `POST /api/admin/cars/{car_id}/maintenance-done`.

- [ ] **Step 1: Add the four fields to the `Car` document**

In `backend/app/models/models.py`, in `class Car(Document)`, after the `is_active: bool = True` line, add:
```python
    kilometrage: Optional[int] = None
    maintenance_baseline_km: Optional[int] = None
    insurance_date: Optional[str] = None  # "YYYY-MM-DD"
    inspection_date: Optional[str] = None  # "YYYY-MM-DD" (visite technique)
```
(`Optional` is already imported in this file.)

- [ ] **Step 2: Extend the Car schemas**

In `backend/app/schemas/schemas.py`, replace `CarCreate` and `CarUpdate` with:
```python
class CarCreate(BaseModel):
    name: str
    plate: Optional[str] = None
    color: str = "#2563eb"
    kilometrage: Optional[int] = None
    insurance_date: str
    inspection_date: str


class CarUpdate(BaseModel):
    name: Optional[str] = None
    plate: Optional[str] = None
    color: Optional[str] = None
    is_active: Optional[bool] = None
    kilometrage: Optional[int] = None
    insurance_date: Optional[str] = None
    inspection_date: Optional[str] = None
```

- [ ] **Step 3: Write the failing tests at `backend/tests/test_admin_cars.py`**

```python
"""Admin cars: new mileage/date fields, maintenance-done reset, date-change clears alerts."""

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.models.models import Car, Notification, User


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


async def _create(client, headers, **over):
    body = {"name": "Clio", "insurance_date": "2026-12-01", "inspection_date": "2026-11-01"}
    body.update(over)
    return await client.post("/api/admin/cars", headers=headers, json=body)


@pytest.mark.asyncio
async def test_create_requires_dates(client, seeded_db):
    headers = await _admin_headers(client)
    res = await client.post("/api/admin/cars", headers=headers, json={"name": "NoDates"})
    assert res.status_code == 422, res.text


@pytest.mark.asyncio
async def test_create_sets_baseline_to_kilometrage(client, seeded_db):
    headers = await _admin_headers(client)
    res = await _create(client, headers, kilometrage=20000)
    assert res.status_code == 200, res.text
    car = await Car.get(__import__("beanie").PydanticObjectId(res.json()["id"]))
    assert car.kilometrage == 20000
    assert car.maintenance_baseline_km == 20000
    assert res.json()["maintenance_due"] is False


@pytest.mark.asyncio
async def test_maintenance_due_flag_after_5000(client, seeded_db):
    headers = await _admin_headers(client)
    cid = (await _create(client, headers, kilometrage=20000)).json()["id"]
    res = await client.patch(f"/api/admin/cars/{cid}", headers=headers, json={"kilometrage": 25000})
    assert res.status_code == 200, res.text
    assert res.json()["maintenance_due"] is True


@pytest.mark.asyncio
async def test_maintenance_done_resets_baseline(client, seeded_db):
    headers = await _admin_headers(client)
    cid = (await _create(client, headers, kilometrage=20000)).json()["id"]
    await client.patch(f"/api/admin/cars/{cid}", headers=headers, json={"kilometrage": 25000})
    res = await client.post(f"/api/admin/cars/{cid}/maintenance-done", headers=headers)
    assert res.status_code == 200, res.text
    assert res.json()["maintenance_baseline_km"] == 25000
    assert res.json()["maintenance_due"] is False


@pytest.mark.asyncio
async def test_update_insurance_date_clears_old_alert(client, seeded_db):
    headers = await _admin_headers(client)
    cid = (await _create(client, headers)).json()["id"]
    admin = seeded_db["admin"]
    from beanie import PydanticObjectId
    await Notification(user_id=admin.id, title="x", message="y", type="car_insurance_due",
                       ref_id=PydanticObjectId(cid)).insert()
    res = await client.patch(f"/api/admin/cars/{cid}", headers=headers, json={"insurance_date": "2027-01-01"})
    assert res.status_code == 200, res.text
    left = await Notification.find(Notification.type == "car_insurance_due",
                                   Notification.ref_id == PydanticObjectId(cid)).count()
    assert left == 0
```

- [ ] **Step 4: Run to verify FAIL**

Run: `cd backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd):/code" -w /code python:3.12-slim bash -c "pip install -q --timeout 180 --retries 8 -r requirements.txt -r requirements-dev.txt; python -m pytest tests/test_admin_cars.py -q"`
Expected: FAIL (422 on dates not yet enforced / endpoint missing / fields absent).

- [ ] **Step 5: Update `admin_cars.py` imports**

At the top of `backend/app/routers/admin_cars.py`, change the model import line to include `Notification`, and add the date parser:
```python
from app.deps import require_admin
from app.datetime_utils import parse_exam_dt
from app.models.models import Car, DrivingSession, Notification, User
from app.schemas.schemas import CarCreate, CarUpdate
```

- [ ] **Step 6: Update `_car_out` to return the new fields + `maintenance_due`**

Replace the `_car_out` function with:
```python
def _car_out(c: Car) -> dict:
    due = (
        c.kilometrage is not None
        and c.maintenance_baseline_km is not None
        and c.kilometrage - c.maintenance_baseline_km >= 5000
    )
    return {
        "id": str(c.id),
        "name": c.name,
        "plate": c.plate,
        "color": c.color,
        "is_active": c.is_active,
        "kilometrage": c.kilometrage,
        "maintenance_baseline_km": c.maintenance_baseline_km,
        "insurance_date": c.insurance_date,
        "inspection_date": c.inspection_date,
        "maintenance_due": due,
    }
```

- [ ] **Step 7: Update `create` to validate dates + seed the baseline**

Replace the `create` handler body (keep the decorator/signature) with:
```python
@router.post("")
async def create(body: CarCreate, user: User = Depends(require_admin)):
    name = (body.name or "").strip()
    if not name:
        raise HTTPException(status_code=422, detail={"errors": {"name": ["Le nom est requis"]}})
    for field, val in (("insurance_date", body.insurance_date), ("inspection_date", body.inspection_date)):
        if parse_exam_dt(val) is None:
            raise HTTPException(status_code=422, detail={"errors": {field: ["Date invalide"]}})
    car = Car(
        auto_school_id=_school_id(user),
        name=name,
        plate=(body.plate or "").strip() or None,
        color=body.color or "#2563eb",
        kilometrage=body.kilometrage,
        maintenance_baseline_km=body.kilometrage,
        insurance_date=body.insurance_date,
        inspection_date=body.inspection_date,
    )
    await car.insert()
    return _car_out(car)
```

- [ ] **Step 8: Update `update` for new fields, date validation, and clearing stale alerts**

Replace the `update` handler body (keep decorator/signature) with:
```python
@router.patch("/{car_id}")
async def update(car_id: str, body: CarUpdate, user: User = Depends(require_admin)):
    car = await _get_owned_car(car_id, user)
    if body.name is not None:
        name = body.name.strip()
        if not name:
            raise HTTPException(status_code=422, detail={"errors": {"name": ["Le nom est requis"]}})
        car.name = name
    if body.plate is not None:
        car.plate = body.plate.strip() or None
    if body.color is not None:
        car.color = body.color
    if body.is_active is not None:
        car.is_active = body.is_active
    if body.kilometrage is not None:
        car.kilometrage = body.kilometrage
        if car.maintenance_baseline_km is None:
            car.maintenance_baseline_km = body.kilometrage
    if body.insurance_date is not None:
        if parse_exam_dt(body.insurance_date) is None:
            raise HTTPException(status_code=422, detail={"errors": {"insurance_date": ["Date invalide"]}})
        car.insurance_date = body.insurance_date
        await Notification.find(
            Notification.type == "car_insurance_due", Notification.ref_id == car.id
        ).delete()
    if body.inspection_date is not None:
        if parse_exam_dt(body.inspection_date) is None:
            raise HTTPException(status_code=422, detail={"errors": {"inspection_date": ["Date invalide"]}})
        car.inspection_date = body.inspection_date
        await Notification.find(
            Notification.type == "car_inspection_due", Notification.ref_id == car.id
        ).delete()
    car.updated_at = datetime.now(timezone.utc)
    await car.save()
    return _car_out(car)
```

- [ ] **Step 9: Add the `maintenance-done` endpoint**

Add immediately after `update` (before `delete`):
```python
@router.post("/{car_id}/maintenance-done")
async def maintenance_done(car_id: str, user: User = Depends(require_admin)):
    car = await _get_owned_car(car_id, user)
    car.maintenance_baseline_km = car.kilometrage
    car.updated_at = datetime.now(timezone.utc)
    await car.save()
    await Notification.find(
        Notification.type == "car_maintenance_due", Notification.ref_id == car.id
    ).delete()
    return _car_out(car)
```

- [ ] **Step 10: Run to verify PASS**

Run: `cd backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd):/code" -w /code python:3.12-slim bash -c "pip install -q --timeout 180 --retries 8 -r requirements.txt -r requirements-dev.txt; python -m pytest tests/test_admin_cars.py -q"`
Expected: PASS (5 passed).

- [ ] **Step 11: Commit**

```bash
git add backend/app/models/models.py backend/app/schemas/schemas.py backend/app/routers/admin_cars.py backend/tests/test_admin_cars.py
git commit -m "$(cat <<'EOF'
feat(cars): mileage + insurance/inspection dates, maintenance-done reset

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Car alerts in the ensure-pass

**Files:**
- Modify: `backend/app/routers/admin_notifications.py`
- Test: `backend/tests/test_car_notifications.py`

**Interfaces:**
- Consumes: `Car` fields from Task 1; `_ensure_row(admin_id, type_, ref_id, meta, title, message)` (existing).
- Produces: notification types `car_maintenance_due`, `car_insurance_due`, `car_inspection_due` with `meta` `{car_id, car_name, km?, baseline?, date?}`.

- [ ] **Step 1: Write the failing tests at `backend/tests/test_car_notifications.py`**

```python
"""Car alerts generated by the admin notification ensure-pass."""

from datetime import datetime, timezone, timedelta

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.models.models import Car, AutoSchool, User


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


def _day(offset):
    return (datetime.now(timezone.utc) + timedelta(days=offset)).strftime("%Y-%m-%d")


async def _car(seeded_db, **over):
    data = dict(auto_school_id=seeded_db["school"].id, name="Clio", color="#2563eb", is_active=True)
    data.update(over)
    c = Car(**data)
    await c.insert()
    return c


async def _types(client, headers):
    res = await client.get("/api/admin/notifications", headers=headers)
    assert res.status_code == 200, res.text
    return [n["type"] for n in res.json()["notifications"]["data"]]


@pytest.mark.asyncio
async def test_maintenance_due_fires_at_5000(client, seeded_db):
    headers = await _admin_headers(client)
    await _car(seeded_db, kilometrage=25000, maintenance_baseline_km=20000)
    assert "car_maintenance_due" in await _types(client, headers)


@pytest.mark.asyncio
async def test_maintenance_not_due_below_5000(client, seeded_db):
    headers = await _admin_headers(client)
    await _car(seeded_db, kilometrage=24000, maintenance_baseline_km=20000)
    assert "car_maintenance_due" not in await _types(client, headers)


@pytest.mark.asyncio
async def test_insurance_due_within_7_days(client, seeded_db):
    headers = await _admin_headers(client)
    await _car(seeded_db, insurance_date=_day(5))
    assert "car_insurance_due" in await _types(client, headers)


@pytest.mark.asyncio
async def test_insurance_due_when_overdue(client, seeded_db):
    headers = await _admin_headers(client)
    await _car(seeded_db, insurance_date=_day(-3))
    assert "car_insurance_due" in await _types(client, headers)


@pytest.mark.asyncio
async def test_insurance_not_due_far_future(client, seeded_db):
    headers = await _admin_headers(client)
    await _car(seeded_db, insurance_date=_day(30))
    assert "car_insurance_due" not in await _types(client, headers)


@pytest.mark.asyncio
async def test_inspection_due_within_7_days(client, seeded_db):
    headers = await _admin_headers(client)
    await _car(seeded_db, inspection_date=_day(2))
    assert "car_inspection_due" in await _types(client, headers)


@pytest.mark.asyncio
async def test_other_school_car_excluded(client, seeded_db):
    headers = await _admin_headers(client)
    other = AutoSchool(name="Other", city="Sfax", max_candidates=10, is_active=True)
    await other.insert()
    await Car(auto_school_id=other.id, name="Golf", color="#2563eb", is_active=True,
              insurance_date=_day(1)).insert()
    assert "car_insurance_due" not in await _types(client, headers)
```

- [ ] **Step 2: Run to verify FAIL**

Run: `cd backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd):/code" -w /code python:3.12-slim bash -c "pip install -q --timeout 180 --retries 8 -r requirements.txt -r requirements-dev.txt; python -m pytest tests/test_car_notifications.py -q"`
Expected: FAIL (car types never produced).

- [ ] **Step 3: Add `Car` to the imports in `admin_notifications.py`**

Change the model import to:
```python
from app.models.models import (
    Notification, User, ExamSchedule, DrivingSession, QuizSession, Question, Car,
)
```

- [ ] **Step 4: Add the cars block to `ensure_admin_notifications`**

At the end of `ensure_admin_notifications` (after the `candidate_ready` block), add:
```python
    # Cars: maintenance (+5000 km) + insurance/inspection date reminders (7 days before, and while overdue).
    cars = await Car.find(Car.auto_school_id == sid, Car.is_active == True).to_list()  # noqa: E712
    for car in cars:
        if (car.kilometrage is not None and car.maintenance_baseline_km is not None
                and car.kilometrage - car.maintenance_baseline_km >= 5000):
            await _ensure_row(
                admin.id, "car_maintenance_due", car.id,
                {"car_id": str(car.id), "car_name": car.name, "km": car.kilometrage,
                 "baseline": car.maintenance_baseline_km},
                "Entretien à faire",
                f"Voiture {car.name} : entretien recommandé ({car.kilometrage} km).",
            )
        for dtype, dval, label in (
            ("car_insurance_due", car.insurance_date, "Assurance"),
            ("car_inspection_due", car.inspection_date, "Visite technique"),
        ):
            if not dval:
                continue
            d = parse_exam_dt(dval)
            if d is None or now < d - timedelta(days=7):
                continue
            await _ensure_row(
                admin.id, dtype, car.id,
                {"car_id": str(car.id), "car_name": car.name, "date": dval},
                f"{label} — échéance",
                f"{label} de la voiture {car.name} : {dval}.",
            )
```

- [ ] **Step 5: Run to verify PASS**

Run: `cd backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd):/code" -w /code python:3.12-slim bash -c "pip install -q --timeout 180 --retries 8 -r requirements.txt -r requirements-dev.txt; python -m pytest tests/test_car_notifications.py -q"`
Expected: PASS (7 passed).

- [ ] **Step 6: Run the FULL backend suite (no regressions)**

Run: `cd backend && MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd):/code" -w /code python:3.12-slim bash -c "pip install -q --timeout 180 --retries 8 -r requirements.txt -r requirements-dev.txt; python -m pytest -q"`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add backend/app/routers/admin_notifications.py backend/tests/test_car_notifications.py
git commit -m "$(cat <<'EOF'
feat(admin-notif): car maintenance + insurance/inspection bell alerts

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: i18n (form labels + car notification types)

**Files:**
- Modify: `front/src/i18n/locales/ar.json`
- Modify: `front/src/i18n/locales/fr.json`

- [ ] **Step 1: Add car form labels under `ui.admin_planning` in `ar.json`**

Find the `"admin_planning"` block (it contains `car_name`, `car_plate`, `car_color`). After `car_color`'s line, add:
```json
      "car_kilometrage": "المسافة المقطوعة (كم)",
      "car_insurance_date": "تاريخ التأمين",
      "car_inspection_date": "تاريخ الفحص الفني",
      "car_maintenance_done": "تمت الصيانة",
      "car_maintenance_badge": "صيانة مستحقة",
      "car_dates_required": "تاريخ التأمين والفحص الفني مطلوبان.",
```

- [ ] **Step 2: Add the same keys under `ui.admin_planning` in `fr.json`**

```json
      "car_kilometrage": "Kilométrage (km)",
      "car_insurance_date": "Date d'assurance",
      "car_inspection_date": "Date de visite technique",
      "car_maintenance_done": "Entretien effectué",
      "car_maintenance_badge": "Entretien à faire",
      "car_dates_required": "La date d'assurance et de visite technique sont requises.",
```

- [ ] **Step 3: Add the three car notification types under `ui.admin_notifications` in `ar.json`**

Find `"admin_notifications"` and after the `"view"` key (or any existing top-level key, before the first nested type object) add:
```json
      "car_maintenance_due": {
        "title": "صيانة مستحقة",
        "message": "السيارة {{name}}: تحقّق من الصيانة (المسافة {{km}} كم)."
      },
      "car_insurance_due": {
        "title": "تأمين ينتهي قريبًا",
        "message": "تأمين السيارة {{name}} ينتهي بتاريخ {{date}}."
      },
      "car_inspection_due": {
        "title": "فحص فني قريبًا",
        "message": "الفحص الفني للسيارة {{name}} بتاريخ {{date}}."
      },
```

- [ ] **Step 4: Add the same three under `ui.admin_notifications` in `fr.json`**

```json
      "car_maintenance_due": {
        "title": "Entretien à faire",
        "message": "Voiture {{name}} : vérifiez l'entretien ({{km}} km)."
      },
      "car_insurance_due": {
        "title": "Assurance bientôt expirée",
        "message": "L'assurance de la voiture {{name}} expire le {{date}}."
      },
      "car_inspection_due": {
        "title": "Visite technique bientôt",
        "message": "La visite technique de la voiture {{name}} : {{date}}."
      },
```

- [ ] **Step 5: Validate JSON**

Run: `cd front && node -e "JSON.parse(require('fs').readFileSync('src/i18n/locales/ar.json','utf8')); JSON.parse(require('fs').readFileSync('src/i18n/locales/fr.json','utf8')); console.log('json ok')"`
Expected: `json ok`.

- [ ] **Step 6: Commit**

```bash
git add front/src/i18n/locales/ar.json front/src/i18n/locales/fr.json
git commit -m "$(cat <<'EOF'
i18n(cars): mileage/date form labels + car notification strings

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Frontend — CarsModal fields + maintenance-done button + bell rendering

**Files:**
- Modify: `front/src/pages/admin/planning/Index.jsx` (the `CarsModal` function, ~lines 469-554)
- Modify: `front/src/components/Navigation.jsx` (the `displayOf` helper in `Topbar`)

**Interfaces:**
- Consumes: `GET/POST/PATCH /admin/cars` returning the new fields + `maintenance_due`; `POST /admin/cars/{id}/maintenance-done`; the Task 3 i18n keys.

- [ ] **Step 1: Extend the `CarsModal` form state**

In `CarsModal`, change the initial state and `reset` to include the new fields:
```jsx
  const [form, setForm] = useState({ id: null, name: '', plate: '', color: PALETTE[0], kilometrage: '', insurance_date: '', inspection_date: '' });
```
```jsx
  const reset = () => setForm({ id: null, name: '', plate: '', color: PALETTE[0], kilometrage: '', insurance_date: '', inspection_date: '' });
```

- [ ] **Step 2: Update `submit` to send the new fields + require dates on create**

Replace the `submit` function with:
```jsx
  const submit = async () => {
    if (!form.name.trim()) { setError(t('ui.admin_planning.car_name')); return; }
    if (!form.id && (!form.insurance_date || !form.inspection_date)) {
      setError(t('ui.admin_planning.car_dates_required')); return;
    }
    setSaving(true); setError(null);
    const payload = {
      name: form.name, plate: form.plate, color: form.color,
      kilometrage: form.kilometrage === '' ? null : Number(form.kilometrage),
      insurance_date: form.insurance_date || null,
      inspection_date: form.inspection_date || null,
    };
    try {
      if (form.id) await api.patch(`${apiBasePath}/cars/${form.id}`, payload);
      else await api.post(`${apiBasePath}/cars`, payload);
      reset(); await load(); onChanged();
    } catch (err) { setError(err?.message); } finally { setSaving(false); }
  };
```

- [ ] **Step 3: Add a `maintenanceDone` handler**

Add right after `submit`:
```jsx
  const maintenanceDone = async (id) => {
    try { await api.post(`${apiBasePath}/cars/${id}/maintenance-done`); await load(); onChanged(); }
    catch (err) { setError(err?.message); }
  };
```

- [ ] **Step 4: Show a "maintenance done" button on due cars, and pre-fill new fields on edit**

In the existing-cars list, replace the row's edit button line and add the maintenance button. Replace this block:
```jsx
              <button onClick={() => setForm({ id: c.id, name: c.name, plate: c.plate || '', color: c.color })} className="text-xs font-semibold text-blue-600 hover:underline">{t('ui.common.edit', 'Modifier')}</button>
              <button onClick={() => retire(c.id)} className="text-xs font-semibold text-red-500 hover:underline">{t('ui.admin_planning.car_retire')}</button>
```
with:
```jsx
              {c.maintenance_due && (
                <button onClick={() => maintenanceDone(c.id)} className="text-xs font-semibold text-amber-600 hover:underline">{t('ui.admin_planning.car_maintenance_done')}</button>
              )}
              <button onClick={() => setForm({ id: c.id, name: c.name, plate: c.plate || '', color: c.color, kilometrage: c.kilometrage ?? '', insurance_date: c.insurance_date || '', inspection_date: c.inspection_date || '' })} className="text-xs font-semibold text-blue-600 hover:underline">{t('ui.common.edit', 'Modifier')}</button>
              <button onClick={() => retire(c.id)} className="text-xs font-semibold text-red-500 hover:underline">{t('ui.admin_planning.car_retire')}</button>
```

- [ ] **Step 5: Add the three inputs to the add/edit form**

In the add/edit form `<div className="rounded-xl border ...">`, after the colour block's closing `</div>` (the one closing the colour row) and before the `{error && ...}` line, insert:
```jsx
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600">{t('ui.admin_planning.car_kilometrage')}</label>
              <input type="number" min="0" value={form.kilometrage} onChange={(e) => setForm((f) => ({ ...f, kilometrage: e.target.value }))} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">{t('ui.admin_planning.car_insurance_date')}</label>
              <input type="date" value={form.insurance_date} onChange={(e) => setForm((f) => ({ ...f, insurance_date: e.target.value }))} className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">{t('ui.admin_planning.car_inspection_date')}</label>
              <input type="date" value={form.inspection_date} onChange={(e) => setForm((f) => ({ ...f, inspection_date: e.target.value }))} className={inputClass} />
            </div>
          </div>
```

- [ ] **Step 6: Make the bell render car notifications (name/km/date)**

In `front/src/components/Navigation.jsx`, locate the `displayOf` helper inside `Topbar`. Replace it with:
```jsx
  const displayOf = (n) => {
    const base = `ui.admin_notifications.${n.type}`;
    const name = n.meta?.candidate_name || n.meta?.car_name || '';
    const date = fmtDate(n.meta?.exam_date || n.meta?.date || '');
    const km = n.meta?.km ?? '';
    const title = i18n.exists(`${base}.title`) ? t(`${base}.title`) : n.title;
    const message = i18n.exists(`${base}.message`) ? t(`${base}.message`, { name, date, km }) : n.message;
    const candidateId = n.meta?.candidate_id;
    return { title, message, link: candidateId ? `${adminBasePath}/candidates/${candidateId}` : null };
  };
```
(The change: add `car_name` fallback for `name`, add `km`, and use only `meta.candidate_id` for the link — so car notifications, which have no `candidate_id`, get no candidate link instead of mislinking via `ref_id`.)

- [ ] **Step 7: Build**

Run: `cd front && npm run build 2>&1 | tail -5`
Expected: `✓ built`, no errors. Fix any unused-binding/JSX error before continuing.

- [ ] **Step 8: Commit**

```bash
git add front/src/pages/admin/planning/Index.jsx front/src/components/Navigation.jsx
git commit -m "$(cat <<'EOF'
feat(cars): mileage/date inputs + maintenance-done button; bell renders car alerts

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Rebuild container + live verification

**Files:** none (deploy + manual verify)

- [ ] **Step 1: Rebuild frontend + restart backend**

Run: `cd NEW-REPO && docker compose up --build -d frontend && docker compose restart backend`
Expected: frontend Started, backend healthy.

- [ ] **Step 2: Live check (school admin `admin@massar.tn` / `password`, planning → cars dialog)**

1. Open the cars dialog → the add/edit form shows **kilometrage**, **insurance date**, **inspection date**. Creating a car without the dates is blocked.
2. Create a car with `kilometrage=20000`, dates a few days out. Edit it, set `kilometrage=25000` → open the bell → **car_maintenance_due** appears ("تحقّق من الصيانة"); an insurance/inspection reminder appears for the near date.
3. Click **تمت الصيانة** on the car → the maintenance alert is gone on the next bell open; the badge clears.
4. Confirm the bell text renders in Arabic with the car name/km/date.

- [ ] **Step 3: Clean up any test cars created during the live check** (retire them via the dialog, or delete via the DB).

---

## Self-Review Notes

- **Spec coverage:** model fields (Task 1), required-on-create dates + optional-on-update (Task 1 create/update), maintenance baseline + maintenance-done reset (Task 1), date-change clears stale alerts (Task 1 update), three bell types within window/overdue + dedup (Task 2), modify/edit form with new fields + maintenance-done button (Task 4), bell localized rendering (Task 4 displayOf + Task 3 keys), tests (Tasks 1-2), live verify (Task 5). All spec sections map to a task.
- **Type consistency:** notification types `car_maintenance_due` / `car_insurance_due` / `car_inspection_due` and meta keys `car_id`/`car_name`/`km`/`date` are identical across backend ensure-pass, the clear-on-change deletes, the i18n keys, and the frontend `displayOf`. `maintenance_done` endpoint path `/cars/{id}/maintenance-done` matches the frontend call.
- **Overdue:** the date condition `now < d - timedelta(days=7)` skips only far-future dates; in-window and overdue both fire (asserted in `test_insurance_due_when_overdue`).
- **No quota/cron:** lazy ensure-pass only; no scheduler added.
