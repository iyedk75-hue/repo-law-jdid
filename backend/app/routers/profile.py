"""User profile – update info and password."""

import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form

from app.deps import get_current_user, hash_password, verify_password
from app.models.models import User
from app.schemas.schemas import PasswordUpdateRequest

router = APIRouter(tags=["profile"])

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads", "avatars")


@router.get("/profile")
async def show(user: User = Depends(get_current_user)):
    return {
        "id": str(user.id),
        "name": user.name,
        "email": user.email,
        "phone": user.phone,
        "gender": user.gender,
        "profile_avatar_url": user.profile_avatar_url,
        "role": user.role,
        "status": user.status,
    }


@router.patch("/profile")
async def update_profile(
    name: str = Form(""),
    email: str = Form(""),
    phone: str = Form(""),
    gender: str = Form(""),
    remove_profile_photo: str = Form(""),
    profile_photo: UploadFile | None = File(None),
    user: User = Depends(get_current_user),
):
    if name:
        user.name = name
    if email and email != user.email:
        dup = await User.find_one(User.email == email, User.id != user.id)
        if dup:
            raise HTTPException(status_code=422, detail={"errors": {"email": ["Email already taken"]}})
        user.email = email
    if phone != (user.phone or ""):
        if phone:
            dup = await User.find_one(User.phone == phone, User.id != user.id)
            if dup:
                raise HTTPException(status_code=422, detail={"errors": {"phone": ["Phone already taken"]}})
            user.phone = phone
        else:
            user.phone = None
    if gender:
        user.gender = gender

    # Handle photo removal
    if remove_profile_photo in ("1", "true"):
        user.profile_avatar_url = None
    # Handle photo upload
    elif profile_photo and profile_photo.filename:
        allowed = {"image/jpeg", "image/png", "image/webp"}
        if profile_photo.content_type not in allowed:
            raise HTTPException(status_code=422, detail={"errors": {"profile_photo": ["Invalid file type"]}})
        os.makedirs(UPLOAD_DIR, exist_ok=True)
        ext = profile_photo.filename.rsplit(".", 1)[-1] if "." in (profile_photo.filename or "") else "jpg"
        filename = f"{uuid.uuid4().hex}.{ext}"
        filepath = os.path.join(UPLOAD_DIR, filename)
        contents = await profile_photo.read()
        if len(contents) > 5 * 1024 * 1024:
            raise HTTPException(status_code=422, detail={"errors": {"profile_photo": ["Max 5 MB"]}})
        with open(filepath, "wb") as f:
            f.write(contents)
        user.profile_avatar_url = f"/uploads/avatars/{filename}"

    await user.save()
    return {"user": {"id": str(user.id), "name": user.name, "email": user.email,
                     "phone": user.phone, "gender": user.gender, "profile_avatar_url": user.profile_avatar_url}}


@router.put("/password")
async def update_password(body: PasswordUpdateRequest,
                          user: User = Depends(get_current_user)):
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status_code=422, detail={"errors": {"current_password": ["Current password is incorrect"]}})
    if body.password != body.password_confirmation:
        raise HTTPException(status_code=422, detail={"errors": {"password": ["Passwords don't match"]}})
    if body.current_password == body.password:
        raise HTTPException(status_code=422, detail={"errors": {"password": ["New password must be different from current password"]}})
    user.password_hash = hash_password(body.password)
    await user.save()
    return {"message": "Password updated"}


