"""School-admin driving-lesson planning: the day-view agenda (cars × time).

Sessions are stored as date (YYYY-MM-DD) + minute offsets from midnight, which
keeps the grid math and overlap checks to simple integers and avoids timezone bugs.
"""

import re
from datetime import date as date_cls, datetime, timedelta, timezone

from beanie import PydanticObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException, Query

from app.deps import require_admin
from app.models.models import Car, DrivingSession, Notification, User
from app.schemas.schemas import DrivingSessionCreate, DrivingSessionUpdate

router = APIRouter(prefix="/driving-sessions", tags=["admin-planning"])

DAY_START_MIN = 8 * 60   # 08:00
DAY_END_MIN = 20 * 60    # 20:00
_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _school_id(user: User) -> PydanticObjectId:
    if not user.auto_school_id:
        raise HTTPException(status_code=403, detail="Admin is not assigned to an auto-school")
    return user.auto_school_id


def _parse_id(raw: str) -> PydanticObjectId:
    try:
        return PydanticObjectId(raw)
    except InvalidId:
        raise HTTPException(status_code=422, detail="Invalid id")


def _fmt_time(minutes: int) -> str:
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def _session_out(s: DrivingSession) -> dict:
    return {
        "id": str(s.id),
        "car_id": str(s.car_id),
        "user_id": str(s.user_id),
        "date": s.date,
        "start_min": s.start_min,
        "end_min": s.end_min,
        "status": s.status,
        "note": s.note,
    }


async def _attach_names(sessions) -> list[dict]:
    user_ids = list({s.user_id for s in sessions})
    name_by_id = {}
    if user_ids:
        for u in await User.find({"_id": {"$in": user_ids}}).to_list():
            name_by_id[u.id] = u.name
    return [{**_session_out(s), "user_name": name_by_id.get(s.user_id, "")} for s in sessions]


def _validate_times(start_min: int, end_min: int) -> None:
    if start_min is None or end_min is None:
        raise HTTPException(status_code=422, detail={"errors": {"time": ["Horaire requis"]}})
    if end_min <= start_min:
        raise HTTPException(status_code=422, detail={"errors": {"time": ["L'heure de fin doit suivre le début"]}})
    if start_min < DAY_START_MIN or end_min > DAY_END_MIN:
        raise HTTPException(
            status_code=422,
            detail={"errors": {"time": [f"Hors plage ({_fmt_time(DAY_START_MIN)}–{_fmt_time(DAY_END_MIN)})"]}},
        )


def _validate_date(date: str) -> str:
    if not date or not _DATE_RE.match(date):
        raise HTTPException(status_code=422, detail={"errors": {"date": ["Date invalide (YYYY-MM-DD)"]}})
    return date


async def _owned_car(car_id: str, school_id: PydanticObjectId) -> Car:
    car = await Car.find_one(Car.id == _parse_id(car_id), Car.auto_school_id == school_id)
    if not car:
        raise HTTPException(status_code=404, detail="Car not found")
    return car


async def _owned_candidate(user_id: str, school_id: PydanticObjectId) -> User:
    cand = await User.get(_parse_id(user_id))
    if not cand or cand.role != "candidate" or cand.auto_school_id != school_id:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return cand


async def _assert_no_overlap(car_id, date, start_min, end_min, exclude_id=None):
    rows = await DrivingSession.find(
        DrivingSession.car_id == car_id,
        DrivingSession.date == date,
        DrivingSession.status != "cancelled",
    ).to_list()
    for r in rows:
        if exclude_id and r.id == exclude_id:
            continue
        if r.start_min < end_min and r.end_min > start_min:
            raise HTTPException(
                status_code=409,
                detail={"errors": {"time": ["Cette voiture a déjà une séance sur ce créneau"]}},
            )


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


@router.post("")
async def create(body: DrivingSessionCreate, user: User = Depends(require_admin)):
    school_id = _school_id(user)
    date = _validate_date(body.date)
    _validate_times(body.start_min, body.end_min)
    car = await _owned_car(body.car_id, school_id)
    candidate = await _owned_candidate(body.user_id, school_id)
    if candidate.account_type != "conduite":
        raise HTTPException(status_code=422, detail={"errors": {"user_id": ["candidate_not_conduite"]}})
    await _assert_no_overlap(car.id, date, body.start_min, body.end_min)

    session = DrivingSession(
        auto_school_id=school_id,
        car_id=car.id,
        user_id=candidate.id,
        date=date,
        start_min=body.start_min,
        end_min=body.end_min,
        note=(body.note or None),
        created_by=user.id,
    )
    await session.insert()

    # Notify the candidate (shows in the bell + drives the entry pop-up).
    await Notification(
        user_id=candidate.id,
        title="Séance de conduite programmée",
        message=f"Une séance de conduite est prévue le {date} à {_fmt_time(body.start_min)} — voiture {car.name}.",
        type="driving_session",
    ).insert()

    return {**_session_out(session), "user_name": candidate.name}


@router.patch("/{session_id}")
async def update(session_id: str, body: DrivingSessionUpdate, user: User = Depends(require_admin)):
    school_id = _school_id(user)
    session = await DrivingSession.find_one(
        DrivingSession.id == _parse_id(session_id),
        DrivingSession.auto_school_id == school_id,
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    car_id = session.car_id
    if body.car_id is not None:
        car_id = (await _owned_car(body.car_id, school_id)).id
    date = _validate_date(body.date) if body.date is not None else session.date
    start_min = body.start_min if body.start_min is not None else session.start_min
    end_min = body.end_min if body.end_min is not None else session.end_min
    _validate_times(start_min, end_min)

    status = session.status
    if body.status is not None:
        if body.status not in ("scheduled", "done", "cancelled"):
            raise HTTPException(status_code=422, detail={"errors": {"status": ["Statut invalide"]}})
        status = body.status

    if status != "cancelled":
        await _assert_no_overlap(car_id, date, start_min, end_min, exclude_id=session.id)

    session.car_id = car_id
    session.date = date
    session.start_min = start_min
    session.end_min = end_min
    session.status = status
    if body.note is not None:
        session.note = body.note or None
    session.updated_at = datetime.now(timezone.utc)
    await session.save()

    cand = await User.get(session.user_id)
    return {**_session_out(session), "user_name": cand.name if cand else ""}


@router.delete("/{session_id}", status_code=204)
async def delete(session_id: str, user: User = Depends(require_admin)):
    school_id = _school_id(user)
    session = await DrivingSession.find_one(
        DrivingSession.id == _parse_id(session_id),
        DrivingSession.auto_school_id == school_id,
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    await session.delete()
