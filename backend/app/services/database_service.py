"""Structured SQLite relational database with optional Firebase Firestore cloud sync."""

from contextlib import contextmanager
import json
import logging
import os
import sqlite3
import uuid
from pathlib import Path
from typing import Dict, Iterator, List, Optional

from app.core.config import get_settings
from app.core.security import hash_password
from app.models.schemas import (
    AgentLogRecord,
    DispatchOrderRecord,
    HazardZoneRecord,
    ReliefRequestRecord,
    RequestStatus,
    SeverityLevel,
    SupplierRecord,
    SupplyCategory,
    UserPublic,
    UserRole,
    VehicleRecord,
)

logger = logging.getLogger(__name__)


class SwarmDatabase:
    """Persistent relational SQLite database (with optional Firestore mirror)."""

    def __init__(self, db_path: Optional[str] = None) -> None:
        settings = get_settings()
        self.db_path = db_path or settings.database_path
        Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        self._firestore = None
        self._init_firestore(settings.firebase_project_id)
        self._init_schema()
        self._seed_initial_data_if_empty()

    def _init_firestore(self, project_id: str) -> None:
        if not project_id:
            return
        try:  # pragma: no cover
            import firebase_admin
            from firebase_admin import firestore

            if not firebase_admin._apps:
                firebase_admin.initialize_app(options={"projectId": project_id})
            self._firestore = firestore.client()
            logger.info("Connected to Firebase Firestore (%s).", project_id)
        except Exception as exc:
            logger.warning("Firestore unavailable (%s); using SQLite.", exc)

    @property
    def persistence_mode(self) -> str:
        return "sqlite+firestore" if self._firestore is not None else "sqlite"

    @contextmanager
    def _conn(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def _init_schema(self) -> None:
        with self._conn() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    password_hash TEXT NOT NULL,
                    role TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS suppliers (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    city TEXT NOT NULL,
                    lat REAL NOT NULL,
                    lng REAL NOT NULL,
                    supply_type TEXT NOT NULL,
                    available_units INTEGER NOT NULL,
                    reliability_score REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS vehicles (
                    id TEXT PRIMARY KEY,
                    callsign TEXT NOT NULL,
                    vehicle_type TEXT NOT NULL,
                    current_lat REAL NOT NULL,
                    current_lng REAL NOT NULL,
                    capacity_units INTEGER NOT NULL,
                    status TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS hazard_zones (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    hazard_type TEXT NOT NULL,
                    lat REAL NOT NULL,
                    lng REAL NOT NULL,
                    radius_km REAL NOT NULL,
                    weather_alert TEXT NOT NULL,
                    active INTEGER NOT NULL DEFAULT 1,
                    reported_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS relief_requests (
                    id TEXT PRIMARY KEY,
                    zone_name TEXT NOT NULL,
                    lat REAL NOT NULL,
                    lng REAL NOT NULL,
                    supply_type TEXT NOT NULL,
                    quantity_units INTEGER NOT NULL,
                    severity TEXT NOT NULL,
                    notes TEXT NOT NULL,
                    requested_by TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS dispatches (
                    id TEXT PRIMARY KEY,
                    request_id TEXT NOT NULL REFERENCES relief_requests(id),
                    supplier_id TEXT NOT NULL REFERENCES suppliers(id),
                    supplier_name TEXT NOT NULL,
                    vehicle_id TEXT NOT NULL REFERENCES vehicles(id),
                    vehicle_callsign TEXT NOT NULL,
                    supply_type TEXT NOT NULL,
                    allocated_units INTEGER NOT NULL,
                    route_waypoints TEXT NOT NULL,
                    distance_km REAL NOT NULL,
                    eta_minutes INTEGER NOT NULL,
                    hazard_avoided INTEGER NOT NULL,
                    ai_rationale TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS agent_logs (
                    id TEXT PRIMARY KEY,
                    agent_name TEXT NOT NULL,
                    action TEXT NOT NULL,
                    detail TEXT NOT NULL,
                    timestamp TEXT NOT NULL
                );
                """
            )

    def _seed_initial_data_if_empty(self) -> None:
        with self._conn() as conn:
            count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            if count > 0:
                return

            demo_users = [
                ("usr_coord", "Command Coordinator", "coordinator@relief.org", hash_password("relief123"), UserRole.COORDINATOR.value),
                ("usr_supp", "Regional Supplier", "supplier@relief.org", hash_password("supply123"), UserRole.SUPPLIER.value),
                ("usr_view", "Field Observer", "viewer@relief.org", hash_password("view123"), UserRole.VIEWER.value),
            ]
            conn.executemany(
                "INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)",
                demo_users,
            )

            suppliers = [
                ("sup_1", "Deccan Aqua & Relief Hub", "Secunderabad", 17.4399, 78.4983, "water", 4500, 98.0),
                ("sup_2", "Apollo MedSupply Depot", "Banjara Hills", 17.4156, 78.4347, "medical", 1800, 99.0),
                ("sup_3", "Telangana Grain & Ration Center", "Uppal", 17.4058, 78.5591, "food", 6000, 96.0),
                ("sup_4", "GridSafe Portable Power", "Madhapur", 17.4483, 78.3915, "power", 350, 95.0),
                ("sup_5", "RapidShelter Logistics", "Shamshabad", 17.2403, 78.4294, "shelter", 900, 94.0),
            ]
            conn.executemany(
                "INSERT INTO suppliers (id, name, city, lat, lng, supply_type, available_units, reliability_score) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                suppliers,
            )

            vehicles = [
                ("veh_1", "RESCUE-TRUCK-01", "4x4 Relief Truck", 17.4320, 78.4850, 2000, "available"),
                ("veh_2", "MED-VAN-04", "Cold-Chain Van", 17.4120, 78.4400, 800, "available"),
                ("veh_3", "HEAVY-CARGO-07", "High-Clearance Truck", 17.3900, 78.5400, 5000, "available"),
                ("veh_4", "AIR-DRONE-02", "Heavy Cargo Drone", 17.4450, 78.3950, 150, "available"),
            ]
            conn.executemany(
                "INSERT INTO vehicles (id, callsign, vehicle_type, current_lat, current_lng, capacity_units, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
                vehicles,
            )

            hazards = [
                ("haz_1", "Musi River Floodplain Surge", "Flash Flood", 17.3720, 78.4820, 3.5, "Red Alert: Roadway submerged > 1.2m", 1, "2026-12-08T09:00:00Z"),
                ("haz_2", "Hussain Sagar Overflow Corridor", "Waterlogging", 17.4239, 78.4738, 1.8, "Orange Alert: Severe storm gusts 65 km/h", 1, "2026-12-08T09:30:00Z"),
            ]
            conn.executemany(
                "INSERT INTO hazard_zones (id, name, hazard_type, lat, lng, radius_km, weather_alert, active, reported_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                hazards,
            )

            requests_seed = [
                ("req_1", "Old City Relief Camp Alpha", 17.3500, 78.4750, "water", 600, SeverityLevel.CRITICAL.value, "Drinking water depleted after flash flood.", "coordinator@relief.org", RequestStatus.PENDING.value, "2026-12-08T10:15:00Z"),
                ("req_2", "Kukatpally Community Shelter", 17.4849, 78.4138, "medical", 250, SeverityLevel.HIGH.value, "First-aid kits and insulin cold-packs needed.", "coordinator@relief.org", RequestStatus.PENDING.value, "2026-12-08T10:25:00Z"),
            ]
            conn.executemany(
                "INSERT INTO relief_requests (id, zone_name, lat, lng, supply_type, quantity_units, severity, notes, requested_by, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                requests_seed,
            )

            conn.execute(
                "INSERT INTO agent_logs (id, agent_name, action, detail, timestamp) VALUES (?, ?, ?, ?, ?)",
                ("log_seed_1", "Weather & Hazard Monitor Agent", "HAZARDS_INDEXED", "Monitoring 2 active flood/storm hazard zones across Hyderabad.", "2026-12-08T10:30:00Z"),
            )

    def reset_for_tests(self) -> None:
        """Reset database tables cleanly for automated tests."""
        if os.path.exists(self.db_path):
            os.remove(self.db_path)
        self._init_schema()
        self._seed_initial_data_if_empty()

    # --- Users ---
    def get_user_by_email(self, email: str) -> Optional[Dict[str, str]]:
        with self._conn() as conn:
            row = conn.execute(
                "SELECT id, name, email, password_hash, role FROM users WHERE email = ?",
                (email.strip().lower(),),
            ).fetchone()
            return dict(row) if row else None

    def create_user(self, name: str, email: str, password: str, role: UserRole) -> UserPublic:
        uid = f"usr_{uuid.uuid4().hex[:8]}"
        pw_hash = hash_password(password)
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)",
                (uid, name, email.lower(), pw_hash, role.value),
            )
        return UserPublic(id=uid, name=name, email=email.lower(), role=role)

    # --- Suppliers & Vehicles ---
    def list_suppliers(self, supply_type: Optional[SupplyCategory] = None) -> List[SupplierRecord]:
        with self._conn() as conn:
            if supply_type is not None:
                rows = conn.execute(
                    "SELECT * FROM suppliers WHERE supply_type = ? ORDER BY available_units DESC",
                    (supply_type.value,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM suppliers ORDER BY name").fetchall()
            return [SupplierRecord(**dict(r)) for r in rows]

    def update_supplier_stock(self, supplier_id: str, delta: int) -> Optional[SupplierRecord]:
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM suppliers WHERE id = ?", (supplier_id,)).fetchone()
            if not row:
                return None
            new_units = max(0, int(row["available_units"]) + delta)
            conn.execute(
                "UPDATE suppliers SET available_units = ? WHERE id = ?",
                (new_units, supplier_id),
            )
            updated = conn.execute("SELECT * FROM suppliers WHERE id = ?", (supplier_id,)).fetchone()
            return SupplierRecord(**dict(updated))

    def list_vehicles(self, only_available: bool = False) -> List[VehicleRecord]:
        with self._conn() as conn:
            q = "SELECT * FROM vehicles" + (" WHERE status = 'available'" if only_available else "")
            rows = conn.execute(q).fetchall()
            return [VehicleRecord(**dict(r)) for r in rows]

    def set_vehicle_status(self, vehicle_id: str, status: str) -> None:
        with self._conn() as conn:
            conn.execute("UPDATE vehicles SET status = ? WHERE id = ?", (status, vehicle_id))

    # --- Hazard Zones ---
    def list_hazards(self, active_only: bool = True) -> List[HazardZoneRecord]:
        with self._conn() as conn:
            q = "SELECT * FROM hazard_zones" + (" WHERE active = 1" if active_only else "")
            rows = conn.execute(q).fetchall()
            return [HazardZoneRecord(**{**dict(r), "active": bool(r["active"])}) for r in rows]

    def add_hazard(self, hazard: HazardZoneRecord) -> HazardZoneRecord:
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO hazard_zones (id, name, hazard_type, lat, lng, radius_km, weather_alert, active, reported_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (hazard.id, hazard.name, hazard.hazard_type, hazard.lat, hazard.lng, hazard.radius_km, hazard.weather_alert, 1 if hazard.active else 0, hazard.reported_at),
            )
        return hazard

    # --- Relief Requests ---
    def list_requests(self, status_filter: Optional[RequestStatus] = None) -> List[ReliefRequestRecord]:
        with self._conn() as conn:
            if status_filter is not None:
                rows = conn.execute(
                    "SELECT * FROM relief_requests WHERE status = ? ORDER BY created_at DESC",
                    (status_filter.value,),
                ).fetchall()
            else:
                rows = conn.execute("SELECT * FROM relief_requests ORDER BY created_at DESC").fetchall()
            return [ReliefRequestRecord(**dict(r)) for r in rows]

    def get_request(self, request_id: str) -> Optional[ReliefRequestRecord]:
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM relief_requests WHERE id = ?", (request_id,)).fetchone()
            return ReliefRequestRecord(**dict(row)) if row else None

    def add_request(self, req: ReliefRequestRecord) -> ReliefRequestRecord:
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO relief_requests (id, zone_name, lat, lng, supply_type, quantity_units, severity, notes, requested_by, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (req.id, req.zone_name, req.lat, req.lng, req.supply_type.value, req.quantity_units, req.severity.value, req.notes, req.requested_by, req.status.value, req.created_at),
            )
        return req

    def update_request_status(self, request_id: str, status: RequestStatus) -> None:
        with self._conn() as conn:
            conn.execute("UPDATE relief_requests SET status = ? WHERE id = ?", (status.value, request_id))

    def update_request_status_and_sync(
        self, request_id: str, new_status: RequestStatus
    ) -> Optional[ReliefRequestRecord]:
        """Update request status and synchronize linked dispatches and vehicles atomically."""
        with self._conn() as conn:
            row = conn.execute(
                "SELECT * FROM relief_requests WHERE id = ?", (request_id,)
            ).fetchone()
            if not row:
                return None

            conn.execute(
                "UPDATE relief_requests SET status = ? WHERE id = ?",
                (new_status.value, request_id),
            )
            if new_status == RequestStatus.DELIVERED:
                linked = conn.execute(
                    "SELECT vehicle_id FROM dispatches WHERE request_id = ?",
                    (request_id,),
                ).fetchall()
                conn.execute(
                    "UPDATE dispatches SET status = 'delivered' WHERE request_id = ?",
                    (request_id,),
                )
                for item in linked:
                    conn.execute(
                        "UPDATE vehicles SET status = 'available' WHERE id = ?",
                        (item["vehicle_id"],),
                    )
            elif new_status == RequestStatus.DISPATCHED:
                conn.execute(
                    "UPDATE dispatches SET status = 'en_route' WHERE request_id = ?",
                    (request_id,),
                )

            updated = conn.execute(
                "SELECT * FROM relief_requests WHERE id = ?", (request_id,)
            ).fetchone()
            return ReliefRequestRecord(**dict(updated))

    def delete_request(self, request_id: str) -> Optional[ReliefRequestRecord]:
        """Delete a relief request, clean up linked dispatches, and release assigned vehicles."""
        with self._conn() as conn:
            row = conn.execute(
                "SELECT * FROM relief_requests WHERE id = ?", (request_id,)
            ).fetchone()
            if not row:
                return None

            linked = conn.execute(
                "SELECT vehicle_id FROM dispatches WHERE request_id = ?",
                (request_id,),
            ).fetchall()
            for item in linked:
                conn.execute(
                    "UPDATE vehicles SET status = 'available' WHERE id = ?",
                    (item["vehicle_id"],),
                )
            conn.execute("DELETE FROM dispatches WHERE request_id = ?", (request_id,))
            conn.execute("DELETE FROM relief_requests WHERE id = ?", (request_id,))
            return ReliefRequestRecord(**dict(row))

    # --- Dispatches ---
    def list_dispatches(self) -> List[DispatchOrderRecord]:
        with self._conn() as conn:
            rows = conn.execute("SELECT * FROM dispatches ORDER BY created_at DESC").fetchall()
            out = []
            for r in rows:
                d = dict(r)
                d["route_waypoints"] = json.loads(d["route_waypoints"])
                d["hazard_avoided"] = bool(d["hazard_avoided"])
                out.append(DispatchOrderRecord(**d))
            return out

    def add_dispatch(self, order: DispatchOrderRecord) -> DispatchOrderRecord:
        with self._conn() as conn:
            conn.execute(
                """INSERT INTO dispatches
                (id, request_id, supplier_id, supplier_name, vehicle_id, vehicle_callsign, supply_type,
                 allocated_units, route_waypoints, distance_km, eta_minutes, hazard_avoided, ai_rationale, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    order.id, order.request_id, order.supplier_id, order.supplier_name,
                    order.vehicle_id, order.vehicle_callsign, order.supply_type.value,
                    order.allocated_units, json.dumps(order.route_waypoints), order.distance_km,
                    order.eta_minutes, 1 if order.hazard_avoided else 0, order.ai_rationale,
                    order.status, order.created_at,
                ),
            )
        return order

    # --- Agent Logs ---
    def log_agent(self, agent_name: str, action: str, detail: str) -> AgentLogRecord:
        entry = AgentLogRecord(
            id=f"log_{uuid.uuid4().hex[:8]}",
            agent_name=agent_name,
            action=action,
            detail=detail,
        )
        with self._conn() as conn:
            conn.execute(
                "INSERT INTO agent_logs (id, agent_name, action, detail, timestamp) VALUES (?, ?, ?, ?, ?)",
                (entry.id, entry.agent_name, entry.action, entry.detail, entry.timestamp),
            )
        return entry

    def list_agent_logs(self, limit: int = 40) -> List[AgentLogRecord]:
        with self._conn() as conn:
            rows = conn.execute(
                "SELECT * FROM agent_logs ORDER BY timestamp DESC LIMIT ?", (limit,)
            ).fetchall()
            return [AgentLogRecord(**dict(r)) for r in rows]


_db_instance: Optional[SwarmDatabase] = None


def get_db() -> SwarmDatabase:
    global _db_instance
    if _db_instance is None:
        _db_instance = SwarmDatabase()
    return _db_instance
