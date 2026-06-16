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
