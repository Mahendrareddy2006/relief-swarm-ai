"""Authentication (PBKDF2 + HMAC-SHA256 JWT + optional Firebase Auth) and RBAC dependencies."""

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import Callable, Dict, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import get_settings

_bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str, salt: Optional[str] = None) -> str:
    """Hash password with PBKDF2-HMAC-SHA256 and random 16-byte salt."""
    used_salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), used_salt.encode("utf-8"), 120_000
    )
    return f"{used_salt}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification of PBKDF2 password hash."""
    if "$" not in stored_hash:
        return False
    salt, _ = stored_hash.split("$", 1)
    expected = hash_password(password, salt=salt)
    return hmac.compare_digest(expected, stored_hash)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def create_access_token(user_id: str, email: str, role: str, name: str) -> str:
    """Create signed HS256 JWT token."""
    settings = get_settings()
    now = int(time.time())
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    payload = _b64url_encode(
        json.dumps(
            {
                "sub": user_id,
                "email": email,
                "role": role,
                "name": name,
                "iat": now,
                "exp": now + settings.jwt_exp_minutes * 60,
            }
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(settings.jwt_secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> Dict[str, str]:
    """Verify HS256 JWT signature and expiration (with optional Firebase ID token fallback)."""
    settings = get_settings()
    parts = token.split(".")
    if len(parts) == 3:
        header_b64, payload_b64, sig_b64 = parts
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(
            settings.jwt_secret.encode("utf-8"), signing_input, hashlib.sha256
        ).digest()
        try:
            actual_sig = _b64url_decode(sig_b64)
            if hmac.compare_digest(expected_sig, actual_sig):
                claims = json.loads(_b64url_decode(payload_b64))
                if int(claims.get("exp", 0)) < int(time.time()):
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Session token expired.",
                    )
                return claims
        except HTTPException:
            raise
        except Exception:
            pass

    # Optional Firebase Auth ID token verification when Firebase is configured
    if settings.firebase_project_id:  # pragma: no cover
        try:
            from firebase_admin import auth as fb_auth

            decoded = fb_auth.verify_id_token(token)
            return {
                "sub": decoded["uid"],
                "email": decoded.get("email", ""),
                "role": decoded.get("role", "coordinator"),
                "name": decoded.get("name", "Firebase User"),
            }
        except Exception:
            pass

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or missing authentication token.",
    )


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> Dict[str, str]:
    """FastAPI dependency that extracts and validates the authenticated user."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide Bearer token.",
        )
    return decode_access_token(credentials.credentials)


def require_roles(*allowed_roles: str) -> Callable[[Dict[str, str]], Dict[str, str]]:
    """RBAC dependency factory restricting endpoints to specific user roles."""

    def _checker(user: Dict[str, str] = Depends(get_current_user)) -> Dict[str, str]:
        if user.get("role") not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{user.get('role')}' lacks permission. Required: {', '.join(allowed_roles)}.",
            )
        return user

    return _checker
