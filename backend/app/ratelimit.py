"""Shared application rate limiter (slowapi).

Keyed by the *real* client IP. Because the app sits behind nginx (and, in
production, a CDN), ``request.client.host`` is the proxy address — identical for
every user — so we read the forwarded client IP instead, mirroring how login
logs already derive the IP.

Rate limiting can be turned off for the test suite via ``RATE_LIMIT_ENABLED``.

NOTE (shared NAT): a whole driving school often shares one public IP, so per-IP
limits must stay generous. The fine-grained brute-force protection lives at the
account level (single-device sessions + the 3-device limit). These limits only
exist to stop a single IP from flooding expensive endpoints (bcrypt, etc.).
"""

import os

from fastapi import Request
from slowapi import Limiter


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


_ENABLED = os.getenv("RATE_LIMIT_ENABLED", "true").lower() not in ("0", "false", "no")

limiter = Limiter(key_func=client_ip, enabled=_ENABLED)
