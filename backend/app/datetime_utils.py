from __future__ import annotations

from datetime import datetime, timezone


def ensure_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def utc_iso(dt: datetime | None) -> str:
    normalized = ensure_utc(dt)
    if normalized is None:
        return ""
    return normalized.isoformat().replace("+00:00", "Z")


def parse_exam_dt(value: str):
    """Parse a 'YYYY-MM-DD' (or ISO) exam/session date string to an aware UTC datetime.

    Returns None if the value is empty or unparseable.
    """
    if not value:
        return None
    raw = value.strip().replace("Z", "")
    for candidate in (raw, raw[:10]):
        try:
            dt = datetime.fromisoformat(candidate)
        except ValueError:
            continue
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    return None
