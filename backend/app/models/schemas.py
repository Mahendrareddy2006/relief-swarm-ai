"""Strict Pydantic schemas for Emergency Response & Supply Chain Logistics Swarm."""

from datetime import datetime, timezone
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field

try:
    from pydantic import field_validator as _validator
except ImportError:  # pragma: no cover
    from pydantic import validator as _validator  # type: ignore


class UserRole(str, Enum):
    COORDINATOR = "coordinator"
    DISPATCHER = "dispatcher"
    SUPPLIER = "supplier"
    VIEWER = "viewer"


class SeverityLevel(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MODERATE = "moderate"


class SupplyCategory(str, Enum):
    WATER = "water"
    MEDICAL = "medical"
    FOOD = "food"
    POWER = "power"
    SHELTER = "shelter"


class RequestStatus(str, Enum):
    PENDING = "pending"
    DISPATCHED = "dispatched"
    DELIVERED = "delivered"


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    role: UserRole = UserRole.COORDINATOR

    @_validator("email")
    @classmethod
    def check_email(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
            raise ValueError("Invalid email format.")
        return cleaned


class UserLogin(BaseModel):
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=4, max_length=128)


class UserPublic(BaseModel):
    id: str
    name: str
    email: str
    role: UserRole


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class ReliefRequestCreate(BaseModel):
    zone_name: str = Field(..., min_length=2, max_length=120)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lng: float = Field(..., ge=-180.0, le=180.0)
    supply_type: SupplyCategory
    quantity_units: int = Field(..., ge=1, le=50000)
    severity: SeverityLevel = SeverityLevel.HIGH
    notes: str = Field(default="", max_length=500)


class ReliefRequestRecord(ReliefRequestCreate):
    id: str
    requested_by: str
    status: RequestStatus = RequestStatus.PENDING
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


class ReliefRequestStatusUpdate(BaseModel):
    status: RequestStatus


class SupplierRecord(BaseModel):
    id: str
    name: str
    city: str
    lat: float
    lng: float
    supply_type: SupplyCategory
    available_units: int = Field(..., ge=0)
    reliability_score: float = Field(default=95.0, ge=0.0, le=100.0)


class SupplierRestock(BaseModel):
    units_delta: int = Field(..., ge=-5000, le=50000)


class VehicleRecord(BaseModel):
    id: str
    callsign: str
    vehicle_type: str
    current_lat: float
    current_lng: float
    capacity_units: int
    status: str = "available"


class HazardZoneCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    hazard_type: str = Field(..., min_length=2, max_length=60)
    lat: float = Field(..., ge=-90.0, le=90.0)
    lng: float = Field(..., ge=-180.0, le=180.0)
    radius_km: float = Field(..., gt=0.1, le=200.0)
    weather_alert: str = Field(..., min_length=3, max_length=200)


class HazardZoneRecord(HazardZoneCreate):
    id: str
    active: bool = True
    reported_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


class DispatchOrderRecord(BaseModel):
    id: str
    request_id: str
    supplier_id: str
    supplier_name: str
    vehicle_id: str
    vehicle_callsign: str
    supply_type: SupplyCategory
    allocated_units: int
    route_waypoints: List[List[float]]
    distance_km: float
    eta_minutes: int
    hazard_avoided: bool
    ai_rationale: str
    status: str = "en_route"
    created_at: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )


class AgentLogRecord(BaseModel):
    id: str
    agent_name: str
    action: str
    detail: str
    timestamp: str = Field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
