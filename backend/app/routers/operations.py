"""Operations router: situational dashboard, live weather & disaster feeds, RBAC-protected requests, hazards, restock, and swarm dispatch."""

from datetime import datetime, timezone
import uuid
from typing import Dict, List
import httpx
from fastapi import APIRouter, Depends, HTTPException, status

from app.agents.swarm import LogisticsSwarmOrchestrator
from app.core.security import require_roles
from app.models.schemas import (
    DispatchOrderRecord,
    HazardZoneCreate,
    HazardZoneRecord,
    ReliefRequestCreate,
    ReliefRequestRecord,
    ReliefRequestStatusUpdate,
    RequestStatus,
    SupplierRecord,
    SupplierRestock,
)
from app.services.database_service import get_db
from app.services.gemini_service import get_advisor

router = APIRouter(prefix="/api", tags=["operations"])

# Allowlisted upstream HTTPS endpoints (prevents SSRF)
_OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
_USGS_FEED_URL = "https://earthquake.usgs.gov/fdsnws/event/1/query"


@router.get("/health")
def health_check() -> dict:
    """Return service health, database mode, and Gemini AI mode."""
    return {
        "status": "healthy",
        "service": "emergency-logistics-swarm",
        "persistence_mode": get_db().persistence_mode,
        "ai_mode": get_advisor().ai_mode,
    }


@router.get("/weather")
async def get_live_weather(lat: float = 17.3850, lng: float = 78.4867) -> dict:
    """Fetch live weather telemetry from Open-Meteo with honest status reporting."""
    safe_lat = max(-90.0, min(90.0, lat))
    safe_lng = max(-180.0, min(180.0, lng))
    fetched_at = datetime.now(timezone.utc).isoformat()
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            res = await client.get(
                _OPEN_METEO_URL,
                params={
                    "latitude": safe_lat,
                    "longitude": safe_lng,
                    "current": "temperature_2m,wind_speed_10m,precipitation,weather_code",
                },
            )
            res.raise_for_status()
            current = res.json().get("current", {})
            return {
                "live": True,
                "source": "open-meteo.com",
                "fetched_at": fetched_at,
                "temperature_c": current.get("temperature_2m"),
                "wind_kmh": current.get("wind_speed_10m"),
                "precipitation_mm": current.get("precipitation"),
                "weather_code": current.get("weather_code"),
            }
    except Exception:
        return {
            "live": False,
            "source": "unavailable",
            "fetched_at": fetched_at,
            "error": "Live weather feed temporarily unreachable.",
            "temperature_c": None,
            "wind_kmh": None,
            "precipitation_mm": None,
        }


@router.get("/disasters/live")
async def get_live_disasters() -> dict:
    """Fetch live global seismic/disaster events from USGS GeoJSON API with honest status."""
    fetched_at = datetime.now(timezone.utc).isoformat()
    try:
        async with httpx.AsyncClient(timeout=4.5) as client:
            res = await client.get(
                _USGS_FEED_URL,
                params={"format": "geojson", "limit": 5, "minmagnitude": 4.5},
            )
            res.raise_for_status()
            features = res.json().get("features", [])
            events = []
            for f in features:
                props = f.get("properties", {})
                coords = f.get("geometry", {}).get("coordinates", [0, 0])
                events.append(
                    {
                        "id": f.get("id", ""),
                        "place": props.get("place", "Unknown location"),
                        "magnitude": props.get("mag"),
                        "time_ms": props.get("time"),
                        "lng": coords[0] if len(coords) > 0 else 0,
                        "lat": coords[1] if len(coords) > 1 else 0,
                        "url": props.get("url", ""),
                    }
                )
            return {
                "live": True,
                "source": "earthquake.usgs.gov",
                "fetched_at": fetched_at,
                "events": events,
            }
    except Exception:
        return {
            "live": False,
            "source": "unavailable",
            "fetched_at": fetched_at,
            "error": "Live USGS disaster feed temporarily unreachable.",
            "events": [],
        }


@router.get("/dashboard")
def get_dashboard() -> dict:
    """Return live situational state: suppliers, fleet, hazards, requests, dispatches, and logs."""
    db = get_db()
    return {
        "suppliers": db.list_suppliers(),
        "vehicles": db.list_vehicles(),
        "hazards": db.list_hazards(active_only=True),
        "requests": db.list_requests(),
        "dispatches": db.list_dispatches(),
        "agent_logs": db.list_agent_logs(),
    }


@router.post("/requests", response_model=ReliefRequestRecord, status_code=status.HTTP_201_CREATED)
def create_relief_request(
    payload: ReliefRequestCreate,
    user: Dict[str, str] = Depends(require_roles("coordinator", "dispatcher")),
) -> ReliefRequestRecord:
    """Create a new emergency relief request (coordinator/dispatcher only)."""
    db = get_db()
    record = ReliefRequestRecord(
        id=f"req_{uuid.uuid4().hex[:8]}",
        zone_name=payload.zone_name,
        lat=payload.lat,
        lng=payload.lng,
        supply_type=payload.supply_type,
        quantity_units=payload.quantity_units,
        severity=payload.severity,
        notes=payload.notes,
        requested_by=user["email"],
    )
    db.add_request(record)
    db.log_agent(
        "Emergency Intake",
        "REQUEST_LOGGED",
        f"{payload.severity.value.upper()} request for {payload.quantity_units} {payload.supply_type.value} at {payload.zone_name}.",
    )
    return record


@router.patch("/requests/{request_id}/status", response_model=ReliefRequestRecord)
def update_relief_request_status(
    request_id: str,
    payload: ReliefRequestStatusUpdate,
    user: Dict[str, str] = Depends(require_roles("coordinator", "dispatcher")),
) -> ReliefRequestRecord:
    """Update relief request status and sync linked dispatch/vehicle state (coordinator/dispatcher only)."""
    db = get_db()
    updated = db.update_request_status_and_sync(request_id, payload.status)
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Relief request not found."
        )
    db.log_agent(
        "Dispatch & Coordination Agent",
        "STATUS_UPDATED",
        f"Request '{updated.zone_name}' marked {payload.status.value} by {user['email']}.",
    )
    return updated


@router.delete("/requests/{request_id}")
def delete_relief_request(
    request_id: str,
    user: Dict[str, str] = Depends(require_roles("coordinator", "dispatcher")),
) -> dict:
    """Delete a relief request, remove linked dispatches, and free assigned vehicles."""
    db = get_db()
    removed = db.delete_request(request_id)
    if removed is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Relief request not found."
        )
    db.log_agent(
        "Emergency Intake",
        "REQUEST_DELETED",
        f"Removed request '{removed.zone_name}' ({removed.id}) by {user['email']}.",
    )
    return {"status": "deleted", "request_id": request_id}


@router.post("/swarm/coordinate", response_model=List[DispatchOrderRecord])
def coordinate_swarm(
    user: Dict[str, str] = Depends(require_roles("coordinator", "dispatcher")),
) -> List[DispatchOrderRecord]:
    """Trigger the 4-agent AI swarm to fulfill all pending relief requests."""
    swarm = LogisticsSwarmOrchestrator()
    return swarm.coordinate_all_pending()


@router.post("/dispatches/{dispatch_id}/deliver")
def mark_dispatch_delivered(
    dispatch_id: str,
    user: Dict[str, str] = Depends(require_roles("coordinator", "dispatcher")),
) -> dict:
    """Mark a dispatch delivered and release its rescue vehicle back to available."""
    db = get_db()
    dispatches = db.list_dispatches()
    target = next((d for d in dispatches if d.id == dispatch_id), None)
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dispatch not found.")
    with db._conn() as conn:
        conn.execute("UPDATE dispatches SET status = 'delivered' WHERE id = ?", (dispatch_id,))
    db.update_request_status(target.request_id, RequestStatus.DELIVERED)
    db.set_vehicle_status(target.vehicle_id, "available")
    db.log_agent(
        "Dispatch & Coordination Agent",
        "DELIVERY_CONFIRMED",
        f"{target.vehicle_callsign} completed delivery of {target.allocated_units} {target.supply_type.value} units.",
    )
    return {"status": "delivered", "dispatch_id": dispatch_id}


@router.post("/hazards", response_model=HazardZoneRecord, status_code=status.HTTP_201_CREATED)
def report_hazard_zone(
    payload: HazardZoneCreate,
    user: Dict[str, str] = Depends(require_roles("coordinator", "dispatcher")),
) -> HazardZoneRecord:
    """Report an active flood or weather hazard zone (coordinator/dispatcher only)."""
    db = get_db()
    hazard = HazardZoneRecord(
        id=f"haz_{uuid.uuid4().hex[:8]}",
        name=payload.name,
        hazard_type=payload.hazard_type,
        lat=payload.lat,
        lng=payload.lng,
        radius_km=payload.radius_km,
        weather_alert=payload.weather_alert,
    )
    db.add_hazard(hazard)
    db.log_agent(
        "Weather & Hazard Monitor Agent",
        "HAZARD_REPORTED",
        f"New {payload.hazard_type} zone '{payload.name}' ({payload.radius_km} km radius): {payload.weather_alert}.",
    )
    return hazard


@router.post("/suppliers/{supplier_id}/restock", response_model=SupplierRecord)
def restock_supplier(
    supplier_id: str,
    payload: SupplierRestock,
    user: Dict[str, str] = Depends(require_roles("supplier", "coordinator")),
) -> SupplierRecord:
    """Adjust regional supplier inventory (supplier/coordinator only)."""
    db = get_db()
    updated = db.update_supplier_stock(supplier_id, payload.units_delta)
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found.")
    db.log_agent(
        "Supplier & Inventory Agent",
        "INVENTORY_UPDATED",
        f"{updated.name} stock updated by {payload.units_delta:+d} units (now {updated.available_units}).",
    )
    return updated
