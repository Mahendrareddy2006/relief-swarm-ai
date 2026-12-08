import type {
  DispatchOrderRecord,
  HazardZoneRecord,
  ReliefRequestRecord,
  SupplierRecord,
  VehicleRecord,
} from "../types";

interface TacticalMapProps {
  suppliers: SupplierRecord[];
  hazards: HazardZoneRecord[];
  requests: ReliefRequestRecord[];
  vehicles: VehicleRecord[];
  dispatches: DispatchOrderRecord[];
}

// Bounding box around Hyderabad / Telangana relief corridor
const MIN_LAT = 17.22;
const MAX_LAT = 17.52;
const MIN_LNG = 78.34;
const MAX_LNG = 78.60;

function project(lat: number, lng: number): [number, number] {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 760 + 20;
  const y = (1 - (lat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * 360 + 20;
  return [
    Math.max(20, Math.min(780, x)),
    Math.max(20, Math.min(380, y)),
  ];
}

export function TacticalMap({
  suppliers,
  hazards,
  requests,
  vehicles,
  dispatches,
}: TacticalMapProps) {
  return (
    <section
      aria-label="Live Tactical Hazard and Safe Route Map"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Tactical Corridor &amp; Hazard Avoidance Map
          </h2>
          <p className="text-xs text-slate-600">
            Real-time view of regional suppliers, active flood/storm zones, vehicles, and AI-routed safe corridors.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs font-medium text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Flood/Hazard
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Supplier
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Relief Zone
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Safe Route
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
        <svg
          viewBox="0 0 800 400"
          role="img"
          aria-label="Regional emergency supply map showing hazard zones and safe delivery routes"
          className="h-72 w-full sm:h-80"
        >
          {/* Subtle tactical grid */}
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#1e293b"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="800" height="400" fill="url(#grid)" />

          {/* Active Hazard Zones */}
          {hazards.map((h) => {
            const [cx, cy] = project(h.lat, h.lng);
            const r = Math.max(22, h.radius_km * 14);
            return (
              <g key={h.id}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="rgba(244, 63, 94, 0.22)"
                  stroke="#f43f5e"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
                <text
                  x={cx}
                  y={cy - r - 6}
                  textAnchor="middle"
                  fill="#fda4af"
                  fontSize="11"
                  fontWeight="600"
                >
                  {h.name} ({h.radius_km} km)
                </text>
              </g>
            );
          })}

          {/* AI Safe Routes */}
          {dispatches.map((d) => {
            const pts = d.route_waypoints
              .map(([lat, lng]) => project(lat, lng).join(","))
              .join(" ");
            return (
              <g key={d.id}>
                <polyline
                  points={pts}
                  fill="none"
                  stroke={d.hazard_avoided ? "#38bdf8" : "#60a5fa"}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

          {/* Suppliers */}
          {suppliers.map((s) => {
            const [x, y] = project(s.lat, s.lng);
            return (
              <g key={s.id}>
                <rect
                  x={x - 6}
                  y={y - 6}
                  width="12"
                  height="12"
                  rx="3"
                  fill="#10b981"
                  stroke="#ecfdf5"
                  strokeWidth="1.5"
                />
                <text
                  x={x}
                  y={y + 18}
                  textAnchor="middle"
                  fill="#a7f3d0"
                  fontSize="10"
                >
                  {s.city} ({s.supply_type})
                </text>
              </g>
            );
          })}

          {/* Relief Requests */}
          {requests.map((r) => {
            const [x, y] = project(r.lat, r.lng);
            return (
              <g key={r.id}>
                <circle
                  cx={x}
                  cy={y}
                  r="7"
                  fill={r.status === "dispatched" ? "#3b82f6" : "#f59e0b"}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                <text
                  x={x}
                  y={y - 12}
                  textAnchor="middle"
                  fill="#fde68a"
                  fontSize="10"
                  fontWeight="600"
                >
                  {r.zone_name}
                </text>
              </g>
            );
          })}

          {/* Vehicles */}
          {vehicles.map((v) => {
            const [x, y] = project(v.current_lat, v.current_lng);
            return (
              <circle
                key={v.id}
                cx={x}
                cy={y}
                r="4"
                fill={v.status === "available" ? "#e2e8f0" : "#38bdf8"}
              />
            );
          })}
        </svg>
      </div>
    </section>
  );
}
