"""School-admin cars CRUD (vehicles used in the driving-lesson planning agenda)."""

from datetime import datetime, timezone

from beanie import PydanticObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Depends, HTTPException

from app.deps import require_admin
from app.models.models import Car, DrivingSession, User
from app.schemas.schemas import CarCreate, CarUpdate

router = APIRouter(prefix="/cars", tags=["admin-cars"])


def _school_id(user: User) -> PydanticObjectId:
    if not user.auto_school_id:
        raise HTTPException(status_code=403, detail="Admin is not assigned to an auto-school")
    return user.auto_school_id


def _parse_id(raw: str) -> PydanticObjectId:
    try:
        return PydanticObjectId(raw)
    except InvalidId:
        raise HTTPException(status_code=422, detail="Invalid id")


def _car_out(c: Car) -> dict:
    return {
        "id": str(c.id),
        "name": c.name,
        "plate": c.plate,
        "color": c.color,
        "is_active": c.is_active,
    }


async def _get_owned_car(car_id: str, user: User) -> Car:
    car = await Car.find_one(Car.id == _parse_id(car_id), Car.auto_school_id == _school_id(user))
    if not car:
        raise HTTPException(status_code=404, detail="Car not found")
    return car


@router.get("")
async def index(user: User = Depends(require_admin)):
    cars = await Car.find(Car.auto_school_id == _school_id(user)).sort(+Car.created_at).to_list()
    return {"cars": [_car_out(c) for c in cars]}


@router.post("")
async def create(body: CarCreate, user: User = Depends(require_admin)):
    name = (body.name or "").strip()
    if not name:
        raise HTTPException(status_code=422, detail={"errors": {"name": ["Le nom est requis"]}})
    car = Car(
        auto_school_id=_school_id(user),
        name=name,
        plate=(body.plate or "").strip() or None,
        color=body.color or "#2563eb",
    )
    await car.insert()
    return _car_out(car)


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
    car.updated_at = datetime.now(timezone.utc)
    await car.save()
    return _car_out(car)


@router.delete("/{car_id}")
async def delete(car_id: str, user: User = Depends(require_admin)):
    car = await _get_owned_car(car_id, user)
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    upcoming = await DrivingSession.find(
        DrivingSession.car_id == car.id,
        DrivingSession.status == "scheduled",
        DrivingSession.date >= today,
    ).count()
    if upcoming > 0:
        raise HTTPException(
            status_code=409,
            detail={"errors": {"car": ["Cette voiture a des séances à venir. Annulez-les d'abord."]}},
        )
    # Soft-retire so historical sessions keep referencing it.
    car.is_active = False
    car.updated_at = datetime.now(timezone.utc)
    await car.save()
    return {"status": "retired"}
