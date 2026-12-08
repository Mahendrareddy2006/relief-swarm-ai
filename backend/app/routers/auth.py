"""Authentication router: register, login, and current user profile."""

from typing import Dict
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.security import (
    create_access_token,
    get_current_user,
    verify_password,
)
from app.models.schemas import AuthResponse, UserLogin, UserPublic, UserRegister, UserRole
from app.services.database_service import get_db

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister) -> AuthResponse:
    """Register a new user with PBKDF2 password hashing and issue a JWT."""
    db = get_db()
    if db.get_user_by_email(payload.email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    user = db.create_user(payload.name, payload.email, payload.password, payload.role)
    token = create_access_token(user.id, user.email, user.role.value, user.name)
    return AuthResponse(access_token=token, user=user)


@router.post("/login", response_model=AuthResponse)
def login(payload: UserLogin) -> AuthResponse:
    """Authenticate user credentials and return signed JWT access token."""
    db = get_db()
    record = db.get_user_by_email(payload.email)
    if not record or not verify_password(payload.password, record["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    user = UserPublic(
        id=record["id"],
        name=record["name"],
        email=record["email"],
        role=UserRole(record["role"]),
    )
    token = create_access_token(user.id, user.email, user.role.value, user.name)
    return AuthResponse(access_token=token, user=user)


@router.get("/me", response_model=UserPublic)
def me(current_user: Dict[str, str] = Depends(get_current_user)) -> UserPublic:
    """Return the authenticated user's claims."""
    return UserPublic(
        id=current_user["sub"],
        name=current_user["name"],
        email=current_user["email"],
        role=UserRole(current_user["role"]),
    )
