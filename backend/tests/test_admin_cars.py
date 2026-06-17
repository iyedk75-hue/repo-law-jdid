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
    from beanie import PydanticObjectId
    car = await Car.get(PydanticObjectId(res.json()["id"]))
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
