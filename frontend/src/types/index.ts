export type UserRole = "coordinator" | "dispatcher" | "supplier" | "viewer";
export type SupplyCategory = "water" | "medical" | "food" | "power" | "shelter";
export type SeverityLevel = "critical" | "high" | "moderate";

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface SupplierRecord {
  id: string;
  name: string;
  city: string;
  lat: number;
  lng: number;
  supply_type: SupplyCategory;
  available_units: number;
  reliability_score: number;
}

export interface VehicleRecord {
  id: string;
  callsign: string;
  vehicle_type: string;
  current_lat: number;
  current_lng: number;
  capacity_units: number;
  status: string;
}

export interface HazardZoneRecord {
  id: string;
  name: string;
  hazard_type: string;
  lat: number;
  lng: number;
  radius_km: number;
  weather_alert: string;
  active: boolean;
  reported_at: string;
}

export interface ReliefRequestRecord {
  id: string;
  zone_name: string;
  lat: number;
  lng: number;
  supply_type: SupplyCategory;
  quantity_units: number;
  severity: SeverityLevel;
  notes: string;
  requested_by: string;
  status: "pending" | "dispatched" | "delivered";
  created_at: string;
}

export interface DispatchOrderRecord {
  id: string;
  request_id: string;
  supplier_id: string;
  supplier_name: string;
  vehicle_id: string;
  vehicle_callsign: string;
  supply_type: SupplyCategory;
  allocated_units: number;
  route_waypoints: number[][];
  distance_km: number;
  eta_minutes: number;
  hazard_avoided: boolean;
  ai_rationale: string;
  status: string;
  created_at: string;
}

export interface AgentLogRecord {
  id: string;
  agent_name: string;
  action: string;
  detail: string;
  timestamp: string;
}

export interface DashboardData {
  suppliers: SupplierRecord[];
  vehicles: VehicleRecord[];
  hazards: HazardZoneRecord[];
  requests: ReliefRequestRecord[];
  dispatches: DispatchOrderRecord[];
  agent_logs: AgentLogRecord[];
}
