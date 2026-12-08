"""Collaborative 4-Agent Swarm: HazardMonitor -> Inventory -> SafeRouting -> Dispatch."""

import math
import uuid
from typing import List, Optional, Tuple

from app.models.schemas import (
    DispatchOrderRecord,
    HazardZoneRecord,
    ReliefRequestRecord,
    RequestStatus,
    SupplierRecord,
    VehicleRecord,
)
from app.services.database_service import SwarmDatabase, get_db
from app.services.gemini_service import GeminiSwarmAdvisor, get_advisor


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Compute great-circle distance in kilometers."""
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def _segment_intersects_hazard(
    lat1: float, lng1: float, lat2: float, lng2: float, hazard: HazardZoneRecord
) -> bool:
    """Check if midpoint or quarter-points of corridor fall within hazard radius."""
    for t in (0.25, 0.5, 0.75):
        plat = lat1 + t * (lat2 - lat1)
        plng = lng1 + t * (lng2 - lng1)
        if haversine_km(plat, plng, hazard.lat, hazard.lng) <= hazard.radius_km:
            return True
    return False


def compute_safe_route(
    src_lat: float,
    src_lng: float,
    dst_lat: float,
    dst_lng: float,
    hazards: List[HazardZoneRecord],
) -> Tuple[List[List[float]], float, bool]:
    """Compute safe waypoints avoiding active flood/storm hazard zones."""
    for haz in hazards:
        if _segment_intersects_hazard(src_lat, src_lng, dst_lat, dst_lng, haz):
            # Compute perpendicular offset waypoint outside hazard radius
            dx = dst_lng - src_lng
            dy = dst_lat - src_lat
            norm = math.hypot(dx, dy) or 1.0
            # ~0.01 deg ~ 1.1 km; offset outside radius_km + 1.5 km buffer
            offset_deg = (haz.radius_km + 1.5) / 111.0
            wp_lat = round(haz.lat + (-dx / norm) * offset_deg, 5)
            wp_lng = round(haz.lng + (dy / norm) * offset_deg, 5)
            dist = round(
                haversine_km(src_lat, src_lng, wp_lat, wp_lng)
                + haversine_km(wp_lat, wp_lng, dst_lat, dst_lng),
                2,
            )
            return [[src_lat, src_lng], [wp_lat, wp_lng], [dst_lat, dst_lng]], dist, True

    dist = max(0.5, haversine_km(src_lat, src_lng, dst_lat, dst_lng))
    return [[src_lat, src_lng], [dst_lat, dst_lng]], dist, False


class LogisticsSwarmOrchestrator:
    """Coordinates 4 specialized agents to fulfill pending emergency relief requests."""

    def __init__(
        self,
        db: Optional[SwarmDatabase] = None,
        advisor: Optional[GeminiSwarmAdvisor] = None,
    ) -> None:
        self.db = db or get_db()
        self.advisor = advisor or get_advisor()

    def coordinate_request(self, request_id: str) -> Optional[DispatchOrderRecord]:
        """Run the 4-agent swarm for a single pending relief request."""
        req = self.db.get_request(request_id)
        if req is None or req.status != RequestStatus.PENDING:
            return None

        # Agent 1: Weather & Hazard Monitor Agent
        hazards = self.db.list_hazards(active_only=True)
        self.db.log_agent(
            "Weather & Hazard Monitor Agent",
            "CORRIDOR_SCAN",
            f"Scanned {len(hazards)} active hazard zone(s) for '{req.zone_name}'.",
        )

        # Agent 2: Supplier & Inventory Agent
        suppliers = self.db.list_suppliers(supply_type=req.supply_type)
        eligible_suppliers = [s for s in suppliers if s.available_units > 0]
        if not eligible_suppliers:
            self.db.log_agent(
                "Supplier & Inventory Agent",
                "STOCK_SHORTAGE",
                f"No regional supplier has available {req.supply_type.value} stock for '{req.zone_name}'.",
            )
            return None

        best_supplier: SupplierRecord = min(
            eligible_suppliers,
            key=lambda s: haversine_km(s.lat, s.lng, req.lat, req.lng) / (s.reliability_score / 100.0),
        )
        allocated = min(req.quantity_units, best_supplier.available_units)

        # Agent 3: Safe Route & Fleet Agent
        vehicles = self.db.list_vehicles(only_available=True)
        if not vehicles:
            self.db.log_agent(
                "Safe Route & Fleet Agent",
                "FLEET_BUSY",
                f"All rescue vehicles are currently deployed; '{req.zone_name}' queued.",
            )
            return None

        best_vehicle: VehicleRecord = min(
            vehicles,
            key=lambda v: haversine_km(v.current_lat, v.current_lng, best_supplier.lat, best_supplier.lng),
        )
        waypoints, distance_km, hazard_avoided = compute_safe_route(
            best_supplier.lat, best_supplier.lng, req.lat, req.lng, hazards
        )
        eta_minutes = max(8, int(round((distance_km / 35.0) * 60)))

        self.db.log_agent(
            "Safe Route & Fleet Agent",
            "ROUTE_COMPUTED",
            f"Assigned {best_vehicle.callsign} ({distance_km} km, {eta_minutes} min ETA, hazard_avoided={hazard_avoided}).",
        )

        # Agent 4: Dispatch & Coordination Agent
        rationale = self.advisor.generate_dispatch_rationale(
            zone_name=req.zone_name,
            supply_type=req.supply_type.value,
            units=allocated,
            supplier_name=best_supplier.name,
            vehicle_callsign=best_vehicle.callsign,
            distance_km=distance_km,
            eta_minutes=eta_minutes,
            hazard_avoided=hazard_avoided,
        )

        order = DispatchOrderRecord(
            id=f"dsp_{uuid.uuid4().hex[:8]}",
            request_id=req.id,
            supplier_id=best_supplier.id,
            supplier_name=best_supplier.name,
            vehicle_id=best_vehicle.id,
            vehicle_callsign=best_vehicle.callsign,
            supply_type=req.supply_type,
            allocated_units=allocated,
            route_waypoints=waypoints,
            distance_km=distance_km,
            eta_minutes=eta_minutes,
            hazard_avoided=hazard_avoided,
            ai_rationale=rationale,
        )

        self.db.update_supplier_stock(best_supplier.id, -allocated)
        self.db.set_vehicle_status(best_vehicle.id, "en_route")
        self.db.update_request_status(req.id, RequestStatus.DISPATCHED)
        self.db.add_dispatch(order)
        self.db.log_agent(
            "Dispatch & Coordination Agent",
            "ORDER_DISPATCHED",
            f"Dispatched {allocated} {req.supply_type.value} units to '{req.zone_name}' via {best_vehicle.callsign}.",
        )
        return order

    def coordinate_all_pending(self) -> List[DispatchOrderRecord]:
        """Autonomously coordinate all pending relief requests."""
        pending = self.db.list_requests(status_filter=RequestStatus.PENDING)
        dispatched: List[DispatchOrderRecord] = []
        for req in pending:
            order = self.coordinate_request(req.id)
            if order is not None:
                dispatched.append(order)
        return dispatched
