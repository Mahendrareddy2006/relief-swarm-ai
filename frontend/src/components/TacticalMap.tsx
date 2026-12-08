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
      className="elq-card p-6 sm:p-7"
    >
      <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[#0d0d0c]/10 pb-5 md:flex-row md:items-end">
        <div>
          <p className="elq-eyebrow">Spatial Telemetry</p>
          <h2 className="mt-1.5 text-xl font-medium tracking-[-0.02em] text-[#0d0d0c] sm:text-2xl">
            Tactical Corridor &amp; Hazard Avoidance Map
          </h2>
          <p className="mt-1 text-xs text-[#525252] sm:text-sm">
            Real-time view of regional suppliers, active flood zones, rescue fleet, and AI-routed safe corridors.
          </p>
        </div>

        <div className="flex flex-wrap gap-4 text-xs font-medium text-[#525252]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d9534f]" aria-hidden="true" /> Flood/Hazard
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3d8b6e]" aria-hidden="true" /> Supplier
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d99b26]" aria-hidden="true" /> Relief Zone
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#7993a0]" aria-hidden="true" /> Safe Route
          </span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#0d0d0c]/12 bg-[#0d0d0c]">
        <svg
          viewBox="0 0 800 400"
          role="img"
          aria-label="Regional emergency supply map showing hazard zones and safe delivery routes"
          className="h-72 w-full sm:h-80 lg:h-96"
        >
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="rgba(255,255,255,0.06)"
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
                  fill="rgba(217, 83, 79, 0.16)"
                  stroke="#d9534f"
                  strokeWidth="1.75"
                  strokeDasharray="5 4"
                  className="elq-hazard-pulse"
                />
                <text
                  x={cx}
                  y={cy - r - 6}
                  textAnchor="middle"
                  fill="#f3b6b4"
                  fontSize="11"
                  fontWeight="500"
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
                  stroke={d.hazard_avoided ? "#e0f07d" : "#7993a0"}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="elq-route-animated"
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
                  x={x - 5.5}
                  y={y - 5.5}
                  width="11"
                  height="11"
                  rx="2.5"
                  fill="#3d8b6e"
                  stroke="#f5f5f5"
                  strokeWidth="1.5"
                />
                <text
                  x={x}
                  y={y + 18}
                  textAnchor="middle"
                  fill="#b8ddd0"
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
                  r="6.5"
                  fill={r.status === "dispatched" ? "#7993a0" : "#d99b26"}
                  stroke="#ffffff"
                  strokeWidth="1.75"
                />
                <text
                  x={x}
                  y={y - 12}
                  textAnchor="middle"
                  fill="#f5e1b8"
                  fontSize="10"
                  fontWeight="500"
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
                r="3.8"
                fill={v.status === "available" ? "#f5f5f5" : "#e0f07d"}
              />
            );
          })}
        </svg>
      </div>
    </section>
  );
}
