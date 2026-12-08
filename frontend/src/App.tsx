import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Activity,
  AlertTriangle,
  Bot,
  CloudRain,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Truck,
  UserCheck,
  Zap,
} from "lucide-react";
import { getStoredToken, setStoredToken, swarmApi } from "./api/client";
import { AuthModal } from "./components/AuthModal";
import { LandingPage } from "./components/LandingPage";
import { SupabaseAuthModal } from "./components/SupabaseAuthModal";
import { TacticalMap } from "./components/TacticalMap";
import { supabase, supabaseConfigError } from "./services/supabase";
import type {
  DashboardData,
  SeverityLevel,
  SupplyCategory,
  UserPublic,
} from "./types";

type Tab = "overview" | "suppliers" | "agents";

interface WeatherTelemetry {
  source: string;
  temperature_c: number | null;
  wind_kmh: number | null;
  precipitation_mm: number | null;
}

interface DisasterSummary {
  live: boolean;
  count: number;
  headline: string;
}

export default function App() {
  const [supabaseSession, setSupabaseSession] = useState<Session | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(Boolean(supabase));
  const [showSupabaseAuth, setShowSupabaseAuth] = useState(false);
  const [supabaseAuthMode, setSupabaseAuthMode] = useState<"login" | "signup">("login");

  const [data, setData] = useState<DashboardData | null>(null);
  const [weather, setWeather] = useState<WeatherTelemetry | null>(null);
  const [disasters, setDisasters] = useState<DisasterSummary | null>(null);
  const [autoMonitor, setAutoMonitor] = useState(true);
  const [user, setUser] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [showAuth, setShowAuth] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);

  const [zoneName, setZoneName] = useState("");
  const [lat, setLat] = useState("17.3457");
  const [lng, setLng] = useState("78.5522");
  const [supplyType, setSupplyType] = useState<SupplyCategory>("food");
  const [quantity, setQuantity] = useState("400");
  const [severity, setSeverity] = useState<SeverityLevel>("critical");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!supabase) {
      setAuthChecking(false);
      return;
    }

    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data: sessionData }) => {
        if (!mounted) return;
        setSupabaseSession(sessionData.session);
        setAuthChecking(false);
      })
      .catch(() => {
        if (!mounted) return;
        setAuthChecking(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSupabaseSession(nextSession);
      if (nextSession) {
        setShowSupabaseAuth(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleSupabaseSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSupabaseSession(null);
    setBanner(null);
  };

  const loadDashboard = useCallback(async () => {
    if (!supabaseSession) return;
    setError(null);
    try {
      const [dash, w, d] = await Promise.all([
        swarmApi.getDashboard(),
        swarmApi.getWeather(),
        swarmApi.getDisastersLive().catch(() => null),
      ]);
      setData(dash);
      setWeather(w);
      if (d) {
        const top = d.events[0];
        setDisasters({
          live: d.live,
          count: d.events.length,
          headline: top
            ? `M${top.magnitude ?? "—"} ${top.place}`
            : d.live
            ? "No M4.5+ events in latest feed"
            : "USGS feed unavailable",
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [supabaseSession]);

  useEffect(() => {
    if (!supabaseSession) return;
    setLoading(true);
    void loadDashboard();
    if (getStoredToken()) {
      swarmApi.me().then(setUser).catch(() => setStoredToken(null));
    }
  }, [supabaseSession, loadDashboard]);

  // Continuous 15-second auto-refresh for weather and vehicle telemetry
  useEffect(() => {
    if (!supabaseSession || !autoMonitor) return;
    const timer = window.setInterval(() => {
      void loadDashboard();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [supabaseSession, autoMonitor, loadDashboard]);

  const handleCoordinateSwarm = async () => {
    setError(null);
    setBusy(true);
    try {
      const orders = await swarmApi.coordinateSwarm();
      await loadDashboard();
      setBanner(
        orders.length > 0
          ? `Swarm dispatched ${orders.length} relief order(s) with hazard-safe routing.`
          : "No pending requests to dispatch."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Swarm coordination failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRequest = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await swarmApi.createRequest({
        zone_name: zoneName,
        lat: Number(lat),
        lng: Number(lng),
        supply_type: supplyType,
        quantity_units: Number(quantity),
        severity,
        notes,
      });
      setShowRequestModal(false);
      setZoneName("");
      setNotes("");
      await loadDashboard();
      setBanner("Relief request logged. Click 'Coordinate Swarm' to dispatch.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create request.");
    } finally {
      setBusy(false);
    }
  };

  const handleRestock = async (supplierId: string) => {
    setError(null);
    setBusy(true);
    try {
      await swarmApi.restockSupplier(supplierId, 500);
      await loadDashboard();
      setBanner("Supplier inventory restocked (+500 units).");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restock failed.");
    } finally {
      setBusy(false);
    }
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#05070c] text-sm font-medium text-slate-300">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin text-emerald-400" aria-hidden="true" />
        Verifying operator session...
      </div>
    );
  }

  if (!supabaseSession) {
    return (
      <>
        <LandingPage
          configError={supabaseConfigError}
          onOpenAuth={(mode) => {
            setSupabaseAuthMode(mode);
            setShowSupabaseAuth(true);
          }}
        />
        {showSupabaseAuth && (
          <SupabaseAuthModal
            initialMode={supabaseAuthMode}
            onClose={() => setShowSupabaseAuth(false)}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 transition-opacity duration-300">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white shadow-sm">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                ReliefSwarm AI
              </h1>
              <p className="text-xs text-slate-600">
                Autonomous Emergency Supply Chain &amp; Safe Routing Swarm
              </p>
            </div>
          </div>

          <nav aria-label="Command actions" className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoMonitor((m) => !m)}
              aria-pressed={autoMonitor}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                autoMonitor
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              Auto-Monitor: {autoMonitor ? "ON (15s)" : "OFF"}
            </button>

            <button
              type="button"
              onClick={() => setShowRequestModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Relief Request
            </button>

            <button
              type="button"
              onClick={handleCoordinateSwarm}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-60"
            >
              <Zap className="h-4 w-4" aria-hidden="true" />
              {busy ? "Coordinating..." : "Coordinate Swarm"}
            </button>

            {user ? (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs">
                <UserCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span className="font-semibold text-slate-900">
                  {user.name} ({user.role})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStoredToken(null);
                    setUser(null);
                  }}
                  aria-label="Sign out"
                  className="text-slate-600 hover:text-rose-700"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuth(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Sign In (RBAC)
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleSupabaseSignOut()}
              aria-label={`Sign out ${supabaseSession.user.email ?? "operator"}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {supabaseSession.user.email ?? "Operator"} · Sign Out
              </span>
              <span className="sm:hidden">Sign Out</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {weather && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-xs text-white">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-2">
                <CloudRain className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <strong>Live Weather Telemetry:</strong>{" "}
                {weather.temperature_c ?? "—"}°C · Wind {weather.wind_kmh ?? "—"} km/h · Precip{" "}
                {weather.precipitation_mm ?? "—"} mm ({weather.source})
              </span>
              {disasters && (
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                  <strong>USGS Feed:</strong> {disasters.headline} ({disasters.count} events)
                </span>
              )}
            </div>
            <span className="text-slate-300">
              {autoMonitor ? "Polling every 15s" : "Auto-polling paused"}
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {banner && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-950"
          >
            <span>{banner}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading || !data ? (
          <div className="flex items-center justify-center py-20 text-sm font-medium text-slate-600">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Loading live emergency situational data...
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Pending Requests
                </p>
                <p className="mt-1 text-2xl font-bold text-amber-700">
                  {data.requests.filter((r) => r.status === "pending").length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Active Dispatches
                </p>
                <p className="mt-1 text-2xl font-bold text-blue-700">
                  {data.dispatches.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Hazard Zones
                </p>
                <p className="mt-1 text-2xl font-bold text-rose-700">
                  {data.hazards.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Available Fleet
                </p>
                <p className="mt-1 text-2xl font-bold text-emerald-700">
                  {data.vehicles.filter((v) => v.status === "available").length} /{" "}
                  {data.vehicles.length}
                </p>
              </div>
            </div>

            <TacticalMap
              suppliers={data.suppliers}
              hazards={data.hazards}
              requests={data.requests}
              vehicles={data.vehicles}
              dispatches={data.dispatches}
            />

            <div
              role="tablist"
              aria-label="Operations sections"
              className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
            >
              {(
                [
                  { id: "overview", label: `Requests & Dispatches (${data.requests.length})` },
                  { id: "suppliers", label: `Suppliers & Hazards (${data.suppliers.length})` },
                  { id: "agents", label: `Swarm Agent Logs (${data.agent_logs.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    activeTab === t.id
                      ? "bg-blue-700 text-white"
                      : "bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === "overview" && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section aria-label="Relief Requests" className="space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Relief Requests</h2>
                  {data.requests.map((r) => (
                    <article
                      key={r.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold uppercase text-rose-800">
                          {r.severity}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-800">
                          {r.status}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-bold text-slate-900">
                        {r.zone_name} — {r.quantity_units} units ({r.supply_type})
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">{r.notes}</p>
                    </article>
                  ))}
                </section>

                <section aria-label="AI Dispatch Orders" className="space-y-3">
                  <h2 className="text-base font-bold text-slate-900">
                    Coordinated Dispatch Orders
                  </h2>
                  {data.dispatches.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
                      Sign in as Coordinator and click <strong>Coordinate Swarm</strong> to dispatch relief orders.
                    </div>
                  ) : (
                    data.dispatches.map((d) => (
                      <article
                        key={d.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-blue-800">
                            {d.vehicle_callsign}
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                            {d.distance_km} km · ~{d.eta_minutes} min ETA
                          </span>
                        </div>
                        <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                          {d.allocated_units} {d.supply_type} units from {d.supplier_name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-700">{d.ai_rationale}</p>
                      </article>
                    ))
                  )}
                </section>
              </div>
            )}

            {activeTab === "suppliers" && (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section aria-label="Regional Suppliers" className="space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Regional Suppliers</h2>
                  {data.suppliers.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">{s.name}</p>
                        <p className="text-xs text-slate-600">
                          {s.city} · {s.supply_type} · <strong>{s.available_units}</strong> units
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRestock(s.id)}
                        disabled={busy}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                      >
                        +500 Stock
                      </button>
                    </div>
                  ))}
                </section>

                <section aria-label="Active Hazard Zones" className="space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Active Weather &amp; Flood Hazards</h2>
                  {data.hazards.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-xl border border-rose-200 bg-rose-50 p-4"
                    >
                      <div className="flex items-center gap-2 text-sm font-bold text-rose-900">
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                        <span>{h.name}</span>
                      </div>
                      <p className="mt-1 text-xs text-rose-800">
                        {h.hazard_type} ({h.radius_km} km radius) — {h.weather_alert}
                      </p>
                    </div>
                  ))}
                </section>
              </div>
            )}

            {activeTab === "agents" && (
              <ol className="space-y-2.5">
                {data.agent_logs.map((l) => (
                  <li
                    key={l.id}
                    className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
                  >
                    <Bot className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900">{l.agent_name}</p>
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                          {l.action}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-slate-700">{l.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </main>

      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onSuccess={(token, u) => {
            setStoredToken(token);
            setUser(u);
            setBanner(`Signed in as ${u.name} (${u.role}).`);
          }}
        />
      )}

      {showRequestModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="req-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 id="req-modal-title" className="text-lg font-bold text-slate-900">
              Submit Emergency Relief Request
            </h2>
            <form onSubmit={handleCreateRequest} className="mt-4 space-y-3">
              <div>
                <label htmlFor="req-zone" className="block text-sm font-medium text-slate-800">
                  Affected Zone / Camp
                </label>
                <input
                  id="req-zone"
                  type="text"
                  required
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  placeholder="LB Nagar Relief Camp"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="req-lat" className="block text-xs font-medium text-slate-700">
                    Latitude
                  </label>
                  <input
                    id="req-lat"
                    type="number"
                    step="0.0001"
                    required
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="req-lng" className="block text-xs font-medium text-slate-700">
                    Longitude
                  </label>
                  <input
                    id="req-lng"
                    type="number"
                    step="0.0001"
                    required
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="req-sup" className="block text-xs font-medium text-slate-700">
                    Supply
                  </label>
                  <select
                    id="req-sup"
                    value={supplyType}
                    onChange={(e) => setSupplyType(e.target.value as SupplyCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  >
                    <option value="water">Water</option>
                    <option value="medical">Medical</option>
                    <option value="food">Food</option>
                    <option value="power">Power</option>
                    <option value="shelter">Shelter</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="req-qty" className="block text-xs font-medium text-slate-700">
                    Units
                  </label>
                  <input
                    id="req-qty"
                    type="number"
                    min="1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="req-sev" className="block text-xs font-medium text-slate-700">
                    Severity
                  </label>
                  <select
                    id="req-sev"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="moderate">Moderate</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="req-notes" className="block text-sm font-medium text-slate-800">
                  Notes
                </label>
                <input
                  id="req-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Urgent rations for 400 evacuees"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
