import type {
  DashboardData,
  DispatchOrderRecord,
  HazardZoneRecord,
  ReliefRequestRecord,
  SeverityLevel,
  SupplierRecord,
  SupplyCategory,
  UserPublic,
  UserRole,
} from "../types";

const TOKEN_KEY = "reliefswarm_jwt";

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) msg = String(body.detail);
    } catch {
      // ignore non-JSON body
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const swarmApi = {
  getHealth: () =>
    requestJson<{ status: string; persistence_mode: string; ai_mode: string }>("/api/health"),

  getWeather: () =>
    requestJson<{
      live?: boolean;
      source: string;
      temperature_c: number | null;
      wind_kmh: number | null;
      precipitation_mm: number | null;
    }>("/api/weather"),

  getDisastersLive: () =>
    requestJson<{
      live: boolean;
      source: string;
      fetched_at: string;
      events: Array<{
        id: string;
        place: string;
        magnitude: number | null;
        time_ms: number | null;
        lat: number;
        lng: number;
        url: string;
      }>;
    }>("/api/disasters/live"),

  getDashboard: () => requestJson<DashboardData>("/api/dashboard"),

  login: (email: string, password: string) =>
    requestJson<{ access_token: string; user: UserPublic }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (name: string, email: string, password: string, role: UserRole) =>
    requestJson<{ access_token: string; user: UserPublic }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password, role }),
    }),

  me: () => requestJson<UserPublic>("/api/auth/me"),

  createRequest: (payload: {
    zone_name: string;
    lat: number;
    lng: number;
    supply_type: SupplyCategory;
    quantity_units: number;
    severity: SeverityLevel;
    notes: string;
  }) =>
    requestJson<ReliefRequestRecord>("/api/requests", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateRequestStatus: (
    requestId: string,
    status: "pending" | "dispatched" | "delivered"
  ) =>
    requestJson<ReliefRequestRecord>(
      `/api/requests/${encodeURIComponent(requestId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    ),

  deleteRequest: (requestId: string) =>
    requestJson<{ status: string; request_id: string }>(
      `/api/requests/${encodeURIComponent(requestId)}`,
      {
        method: "DELETE",
      }
    ),

  markDelivered: (dispatchId: string) =>
    requestJson<{ status: string; dispatch_id: string }>(
      `/api/dispatches/${encodeURIComponent(dispatchId)}/deliver`,
      {
        method: "POST",
      }
    ),

  coordinateSwarm: () =>
    requestJson<DispatchOrderRecord[]>("/api/swarm/coordinate", {
      method: "POST",
    }),

  reportHazard: (payload: {
    name: string;
    hazard_type: string;
    lat: number;
    lng: number;
    radius_km: number;
    weather_alert: string;
  }) =>
    requestJson<HazardZoneRecord>("/api/hazards", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  restockSupplier: (supplierId: string, unitsDelta: number) =>
    requestJson<SupplierRecord>(`/api/suppliers/${encodeURIComponent(supplierId)}/restock`, {
      method: "POST",
      body: JSON.stringify({ units_delta: unitsDelta }),
    }),
};
