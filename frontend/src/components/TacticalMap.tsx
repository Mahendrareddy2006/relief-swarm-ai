import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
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

export function TacticalMap({
  suppliers,
  hazards,
  requests,
  vehicles,
  dispatches,
}: TacticalMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [17.405, 78.475],
      zoom: 11,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
      {
        attribution: "&copy; OpenStreetMap &copy; CARTO",
        subdomains: "abcd",
        maxZoom: 19,
      }
    ).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    // 1. Active Flood & Storm Hazard Zones
    hazards.forEach((h) => {
      boundsPoints.push([h.lat, h.lng]);
      L.circle([h.lat, h.lng], {
        radius: h.radius_km * 1000,
        color: "#d9534f",
        weight: 2,
        dashArray: "6 4",
        fillColor: "#d9534f",
        fillOpacity: 0.16,
      })
        .bindPopup(
          `<div style="font-family:sans-serif;font-size:12px;">
            <strong style="color:#b42318;">${h.name}</strong><br/>
            ${h.hazard_type} (${h.radius_km} km radius)<br/>
            <span>${h.weather_alert}</span>
          </div>`
        )
        .addTo(group);
    });

    // 2. AI-Routed Safe Corridors
    dispatches.forEach((d) => {
      if (d.route_waypoints.length >= 2) {
        const latlngs = d.route_waypoints.map(
          ([lat, lng]) => [lat, lng] as L.LatLngExpression
        );
        latlngs.forEach((pt) => boundsPoints.push(pt));
        L.polyline(latlngs, {
          color: d.status === "delivered" ? "#3d8b6e" : d.hazard_avoided ? "#0d0d0c" : "#7993a0",
          weight: 3.5,
          opacity: 0.9,
          dashArray: d.status === "delivered" ? undefined : "8 6",
        })
          .bindPopup(
            `<div style="font-family:sans-serif;font-size:12px;">
              <strong>${d.vehicle_callsign}</strong> (${d.status})<br/>
              ${d.allocated_units} ${d.supply_type} units · ${d.distance_km} km (~${d.eta_minutes} min)<br/>
              <span>${d.ai_rationale}</span>
            </div>`
          )
          .addTo(group);
      }
    });

    // 3. Regional Suppliers
    suppliers.forEach((s) => {
      boundsPoints.push([s.lat, s.lng]);
      L.circleMarker([s.lat, s.lng], {
        radius: 7,
        color: "#ffffff",
        weight: 2,
        fillColor: "#3d8b6e",
        fillOpacity: 1,
      })
        .bindTooltip(`${s.city} (${s.supply_type})`, {
          direction: "bottom",
          offset: [0, 6],
        })
        .bindPopup(
          `<div style="font-family:sans-serif;font-size:12px;">
            <strong>${s.name}</strong><br/>
            ${s.city} · ${s.supply_type}<br/>
            Available: <strong>${s.available_units}</strong> units
          </div>`
        )
        .addTo(group);
    });

    // 4. Relief Requests
    requests.forEach((r) => {
      boundsPoints.push([r.lat, r.lng]);
      const color =
        r.status === "delivered"
          ? "#3d8b6e"
          : r.status === "dispatched"
          ? "#2563eb"
          : "#d99b26";
      L.circleMarker([r.lat, r.lng], {
        radius: 8,
        color: "#0d0d0c",
        weight: 2,
        fillColor: color,
        fillOpacity: 1,
      })
        .bindTooltip(`${r.zone_name} (${r.status})`, {
          direction: "top",
          offset: [0, -8],
        })
        .bindPopup(
          `<div style="font-family:sans-serif;font-size:12px;">
            <strong>${r.zone_name}</strong><br/>
            ${r.quantity_units} ${r.supply_type} · Severity: ${r.severity}<br/>
            Status: <strong style="text-transform:capitalize;">${r.status}</strong>
          </div>`
        )
        .addTo(group);
    });

    // 5. Fleet Vehicles
    vehicles.forEach((v) => {
      boundsPoints.push([v.current_lat, v.current_lng]);
      L.circleMarker([v.current_lat, v.current_lng], {
        radius: 5,
        color: "#0d0d0c",
        weight: 1.5,
        fillColor: v.status === "available" ? "#ffffff" : "#e0f07d",
        fillOpacity: 1,
      })
        .bindTooltip(`${v.callsign} (${v.status})`, { direction: "right" })
        .addTo(group);
    });

    if (boundsPoints.length > 0) {
      map.fitBounds(L.latLngBounds(boundsPoints), {
        padding: [36, 36],
        maxZoom: 12,
      });
    }
    map.invalidateSize();
  }, [suppliers, hazards, requests, vehicles, dispatches]);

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
            Interactive map of regional suppliers, active flood zones, rescue fleet, and AI-routed safe corridors.
          </p>
        </div>

        <div className="flex flex-wrap gap-4 text-xs font-medium text-[#525252]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d9534f]" aria-hidden="true" /> Flood/Hazard
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3d8b6e]" aria-hidden="true" /> Supplier / Delivered
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#d99b26]" aria-hidden="true" /> Pending Zone
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0d0d0c]" aria-hidden="true" /> Safe Route
          </span>
        </div>
      </div>

      <div
        ref={containerRef}
        role="region"
        aria-label="Interactive relief map showing suppliers, hazard circles, and detour routes"
        className="relative z-0 h-[360px] w-full overflow-hidden rounded-xl border border-[#0d0d0c]/12 bg-[#ebebea] sm:h-[430px]"
      />
    </section>
  );
}
