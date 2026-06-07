"""Support contact — exposes the user's auto-school WhatsApp number for the
in-app chatbot's "contact the school" handoff. Works for candidate and admin,
cookie or bearer auth (get_current_user accepts both)."""

from fastapi import APIRouter, Depends

from app.deps import get_current_user
from app.models.models import AutoSchool, User

router = APIRouter(tags=["support"])


@router.get("/support-contact")
async def support_contact(user: User = Depends(get_current_user)):
    whatsapp = None
    if user.auto_school_id:
        school = await AutoSchool.get(user.auto_school_id)
        if school:
            whatsapp = school.whatsapp_phone
    return {"whatsapp": whatsapp}
