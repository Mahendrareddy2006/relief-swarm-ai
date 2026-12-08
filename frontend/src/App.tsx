import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Activity,
  AlertTriangle,
  Bot,
  Building2,
  CheckCircle2,
  CloudRain,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
  Zap,
} from "lucide-react";
import { getStoredToken, setStoredToken, swarmApi } from "./api/client";
import { AuthModal } from "./components/AuthModal";
import { LandingPage } from "./components/LandingPage";
import {
  ArrowSwap,
  CursorTiltCard,
  MagneticWrap,
  ScrollProgressBar,
  ScrollScrub,
  SlideIn,
  SlotRollText,
} from "./components/MotionPrimitives";
import { extractOperatorProfile, ProfileModal } from "./components/ProfileModal";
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
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [data, setData] = useState<DashboardData | null>(null);
  const [weather, setWeather] = useState<WeatherTelemetry | null>(null);
  const [disasters, setDisasters] = useState<DisasterSummary | null>(null);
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

  // Continuous 15-second background auto-refresh (always ON by default)
  useEffect(() => {
    if (!supabaseSession) return;
    const timer = window.setInterval(() => {
      void loadDashboard();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [supabaseSession, loadDashboard]);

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

  const handleUpdateRequestStatus = async (
    requestId: string,
    nextStatus: "pending" | "dispatched" | "delivered"
  ) => {
    if (!data) return;
    const prev = data;
    setError(null);
    // Super-fast optimistic UI update across requests, dispatches, and fleet
    setData({
      ...data,
      requests: data.requests.map((r) =>
        r.id === requestId ? { ...r, status: nextStatus } : r
      ),
      dispatches: data.dispatches.map((d) =>
        d.request_id === requestId
          ? {
              ...d,
              status:
                nextStatus === "delivered"
                  ? "delivered"
                  : nextStatus === "dispatched"
                  ? "en_route"
                  : d.status,
            }
          : d
      ),
      vehicles:
        nextStatus === "delivered"
          ? data.vehicles.map((v) =>
              data.dispatches.some(
                (d) => d.request_id === requestId && d.vehicle_id === v.id
              )
                ? { ...v, status: "available" }
                : v
            )
          : data.vehicles,
    });
    try {
      await swarmApi.updateRequestStatus(requestId, nextStatus);
      setBanner(`Request status updated to ${nextStatus}.`);
      void loadDashboard();
    } catch (err) {
      setData(prev);
      setError(err instanceof Error ? err.message : "Failed to update request status.");
    }
  };

  const handleDeleteRequest = async (requestId: string) => {
    if (!data) return;
    const prev = data;
    setError(null);
    const linkedVehicles = new Set(
      data.dispatches
        .filter((d) => d.request_id === requestId)
        .map((d) => d.vehicle_id)
    );
    // Optimistically remove request + linked dispatches and free assigned vehicles
    setData({
      ...data,
      requests: data.requests.filter((r) => r.id !== requestId),
      dispatches: data.dispatches.filter((d) => d.request_id !== requestId),
      vehicles: data.vehicles.map((v) =>
        linkedVehicles.has(v.id) ? { ...v, status: "available" } : v
      ),
    });
    try {
      await swarmApi.deleteRequest(requestId);
      setBanner("Relief request deleted and assigned fleet released.");
      void loadDashboard();
    } catch (err) {
      setData(prev);
      setError(err instanceof Error ? err.message : "Failed to delete relief request.");
    }
  };

  const handleMarkDelivered = async (dispatchId: string) => {
    if (!data) return;
    const prev = data;
    const target = data.dispatches.find((d) => d.id === dispatchId);
    setError(null);
    if (target) {
      setData({
        ...data,
        dispatches: data.dispatches.map((d) =>
          d.id === dispatchId ? { ...d, status: "delivered" } : d
        ),
        requests: data.requests.map((r) =>
          r.id === target.request_id ? { ...r, status: "delivered" } : r
        ),
        vehicles: data.vehicles.map((v) =>
          v.id === target.vehicle_id ? { ...v, status: "available" } : v
        ),
      });
    }
    try {
      await swarmApi.markDelivered(dispatchId);
      setBanner("Delivery confirmed and vehicle released back to available.");
      void loadDashboard();
    } catch (err) {
      setData(prev);
      setError(err instanceof Error ? err.message : "Could not confirm delivery.");
    }
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f5] text-sm font-medium text-[#525252]">
        <RefreshCw className="mr-2 h-4 w-4 animate-spin text-[#0d0d0c]" aria-hidden="true" />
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

  const operatorProfile = extractOperatorProfile(supabaseSession.user);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f5f5f5] text-[#0d0d0c] transition-opacity duration-300">
      <ScrollProgressBar />
      <header className="sticky top-0 z-30 border-b border-[#0d0d0c]/10 bg-[#f5f5f5]/90 backdrop-blur-md">
        <div className="elq-container flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0d0d0c] text-white">
              <span className="inline-grid grid-cols-2 gap-0.5" aria-hidden="true">
                <span className="h-1.5 w-1.5 bg-white" />
                <span className="h-1.5 w-1.5 rounded-full border border-white" />
                <span className="h-1.5 w-1.5 rounded-full border border-white" />
                <span className="h-1.5 w-1.5 bg-white" />
              </span>
            </div>
            <div>
              <h1 className="text-base font-medium tracking-[-0.02em] text-[#0d0d0c] sm:text-lg">
                ReliefSwarm Command
              </h1>
              <p className="text-xs text-[#737373]">
                Autonomous Emergency Supply Chain &amp; Safe Routing Swarm
              </p>
            </div>
          </div>

          <nav aria-label="Command actions" className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRequestModal(true)}
              className="elq-btn-outline group px-4 py-2 text-xs sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <SlotRollText text="New Relief Request" />
            </button>

            <MagneticWrap strength={5}>
              <button
                type="button"
                onClick={handleCoordinateSwarm}
                disabled={busy}
                className="elq-btn-dark group px-5 py-2 text-xs sm:text-sm"
              >
                <Zap className="h-4 w-4" aria-hidden="true" />
                <SlotRollText text={busy ? "Coordinating..." : "Coordinate Swarm"} />
                <ArrowSwap />
              </button>
            </MagneticWrap>

            {user ? (
              <div className="flex items-center gap-2 rounded-full border border-[#0d0d0c]/15 bg-white px-3.5 py-1.5 text-xs">
                <UserCheck className="h-3.5 w-3.5 text-[#3d8b6e]" aria-hidden="true" />
                <span className="font-medium text-[#0d0d0c]">
                  {user.name} ({user.role})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStoredToken(null);
                    setUser(null);
                  }}
                  aria-label="Sign out RBAC role"
                  className="text-[#737373] transition-colors hover:text-[#d9534f]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuth(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#0d0d0c]/20 bg-white px-4 py-2 text-xs font-medium text-[#0d0d0c] transition-colors hover:border-[#0d0d0c] sm:text-sm"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Sign In (RBAC)
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              aria-label={`Open operator profile for ${operatorProfile.fullName}`}
              className="inline-flex items-center gap-2 rounded-full border border-[#0d0d0c]/15 bg-white py-1 pl-1.5 pr-3 text-xs font-medium text-[#0d0d0c] transition-colors hover:border-[#0d0d0c]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0d0d0c] text-[10px] font-medium text-white">
                {operatorProfile.initials}
              </span>
              <span className="hidden max-w-[140px] truncate sm:inline">
                {operatorProfile.fullName}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleSupabaseSignOut()}
              aria-label={`Sign out ${operatorProfile.email}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#0d0d0c]/15 bg-transparent px-3.5 py-2 text-xs font-medium text-[#525252] transition-colors hover:border-[#0d0d0c] hover:text-[#0d0d0c]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="elq-container py-8 sm:py-10">
        {/* Operator Profile Summary Card in Dashboard */}
        <SlideIn direction="up">
          <section
            aria-label="Operator Profile"
            className="elq-card mb-6 flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0d0d0c] text-sm font-medium text-white">
                {operatorProfile.initials}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-medium tracking-[-0.02em] text-[#0d0d0c]">
                    {operatorProfile.fullName}
                  </h2>
                  <span className="rounded-full bg-[#f5f5f5] px-2.5 py-0.5 text-xs font-medium text-[#0d0d0c]">
                    {operatorProfile.operatorRole}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#525252]">
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-[#737373]" aria-hidden="true" />
                    {operatorProfile.organization}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#737373]" aria-hidden="true" />
                    {operatorProfile.station}
                  </span>
                  <span className="text-[#737373]">{operatorProfile.email}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="elq-btn-outline group self-start px-4 py-2 text-xs sm:self-auto"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <SlotRollText text="Edit Profile" />
            </button>
          </section>
        </SlideIn>
        {weather && (
          <SlideIn direction="up" delayMs={60}>
            <div className="dark-surface mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0d0d0c] px-5 py-3.5 text-xs text-white">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="inline-flex items-center gap-2">
                  <CloudRain className="h-4 w-4 text-[#7993a0]" aria-hidden="true" />
                  <strong className="font-medium">Live Weather:</strong>{" "}
                  <span className="text-[#d4d4d4]">
                    {weather.temperature_c ?? "—"}°C · Wind {weather.wind_kmh ?? "—"} km/h · Precip{" "}
                    {weather.precipitation_mm ?? "—"} mm ({weather.source})
                  </span>
                </span>
                {disasters && (
                  <span className="inline-flex items-center gap-1.5 text-[#a2a4a6]">
                    <Activity className="h-3.5 w-3.5 text-[#e0f07d]" aria-hidden="true" />
                    <strong className="font-medium text-white">USGS Feed:</strong> {disasters.headline} (
                    {disasters.count} events)
                  </span>
                )}
              </div>
              <span className="font-mono text-[11px] text-[#a2a4a6]">
                Live 15s sync active
              </span>
            </div>
          </SlideIn>
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm font-medium text-rose-950"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-medium underline underline-offset-4"
            >
              Dismiss
            </button>
          </div>
        )}

        {banner && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 flex items-center justify-between rounded-2xl border border-[#0d0d0c]/15 bg-white px-5 py-3.5 text-sm font-medium text-[#0d0d0c]"
          >
            <span>{banner}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs font-medium text-[#525252] underline underline-offset-4 hover:text-[#0d0d0c]"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading || !data ? (
          <div className="flex items-center justify-center py-24 text-sm font-medium text-[#525252]">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin text-[#0d0d0c]" aria-hidden="true" />
            Loading live emergency situational data...
          </div>
        ) : (
          <div className="space-y-8">
            <div className="elq-field grid grid-cols-2 gap-4 sm:grid-cols-4">
              <ScrollScrub fromX={-40} fromY={30}>
                <CursorTiltCard>
                  <div className="elq-tile elq-card p-5 sm:p-6">
                    <p className="elq-eyebrow">Pending Requests</p>
                    <p className="mt-2 text-3xl font-medium tracking-[-0.03em] text-[#0d0d0c] sm:text-4xl">
                      {data.requests.filter((r) => r.status === "pending").length}
                    </p>
                  </div>
                </CursorTiltCard>
              </ScrollScrub>
              <ScrollScrub fromX={-15} fromY={45}>
                <CursorTiltCard>
                  <div className="elq-tile elq-card p-5 sm:p-6">
                    <p className="elq-eyebrow">Active Dispatches</p>
                    <p className="mt-2 text-3xl font-medium tracking-[-0.03em] text-[#0d0d0c] sm:text-4xl">
                      {data.dispatches.length}
                    </p>
                  </div>
                </CursorTiltCard>
              </ScrollScrub>
              <ScrollScrub fromX={15} fromY={45}>
                <CursorTiltCard>
                  <div className="elq-tile elq-card p-5 sm:p-6">
                    <p className="elq-eyebrow">Hazard Zones</p>
                    <p className="mt-2 text-3xl font-medium tracking-[-0.03em] text-[#b42318] sm:text-4xl">
                      {data.hazards.length}
                    </p>
                  </div>
                </CursorTiltCard>
              </ScrollScrub>
              <ScrollScrub fromX={40} fromY={30}>
                <CursorTiltCard>
                  <div className="elq-tile elq-card p-5 sm:p-6">
                    <p className="elq-eyebrow">Available Fleet</p>
                    <p className="mt-2 text-3xl font-medium tracking-[-0.03em] text-[#0d0d0c] sm:text-4xl">
                      {data.vehicles.filter((v) => v.status === "available").length}
                      <span className="text-lg text-[#737373]"> / {data.vehicles.length}</span>
                    </p>
                  </div>
                </CursorTiltCard>
              </ScrollScrub>
            </div>

            <ScrollScrub fromY={50} fromScale={0.96}>
              <TacticalMap
                suppliers={data.suppliers}
                hazards={data.hazards}
                requests={data.requests}
                vehicles={data.vehicles}
                dispatches={data.dispatches}
              />
            </ScrollScrub>

            <div
              role="tablist"
              aria-label="Operations sections"
              className="flex flex-wrap gap-2 border-b border-[#0d0d0c]/10 pb-4"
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
                  className={`rounded-full px-5 py-2 text-sm font-medium tracking-[-0.01em] transition-all ${
                    activeTab === t.id
                      ? "bg-[#0d0d0c] text-white"
                      : "border border-[#0d0d0c]/15 bg-white text-[#525252] hover:border-[#0d0d0c] hover:text-[#0d0d0c]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === "overview" && (
              <div className="elq-tab-panel grid grid-cols-1 gap-8 lg:grid-cols-2">
                <section aria-label="Relief Requests" className="space-y-3.5">
                  <div className="flex items-baseline justify-between">
                    <h2 className="text-lg font-medium tracking-[-0.02em] text-[#0d0d0c]">
                      Relief Requests
                    </h2>
                    <span className="elq-eyebrow">{data.requests.length} total</span>
                  </div>
                  {data.requests.length === 0 ? (
                    <div className="elq-card border-dashed p-8 text-center text-sm text-[#737373]">
                      No relief requests logged yet.
                    </div>
                  ) : (
                    data.requests.map((r) => (
                      <ScrollScrub key={r.id} fromX={-65} fromY={25}>
                        <CursorTiltCard>
                          <article className="elq-card p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-0.5 text-[11px] font-medium uppercase tracking-wider text-rose-900">
                              {r.severity}
                            </span>
                            <div className="flex items-center gap-2">
                              <label htmlFor={`req-status-${r.id}`} className="sr-only">
                                Update status for {r.zone_name}
                              </label>
                              <select
                                id={`req-status-${r.id}`}
                                value={r.status}
                                onChange={(e) =>
                                  void handleUpdateRequestStatus(
                                    r.id,
                                    e.target.value as "pending" | "dispatched" | "delivered"
                                  )
                                }
                                className="rounded-full border border-[#0d0d0c]/15 bg-[#f5f5f5] px-3 py-1 text-xs font-medium capitalize text-[#0d0d0c] transition-colors hover:border-[#0d0d0c] focus:border-[#0d0d0c] focus:outline-none"
                              >
                                <option value="pending">Pending</option>
                                <option value="dispatched">Dispatched</option>
                                <option value="delivered">Delivered</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => void handleDeleteRequest(r.id)}
                                aria-label={`Delete request ${r.zone_name}`}
                                title="Delete request (Coordinator / Dispatcher)"
                                className="rounded-full border border-[#0d0d0c]/15 p-1.5 text-[#737373] transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                          <h3 className="mt-3 text-base font-medium tracking-[-0.015em] text-[#0d0d0c]">
                            {r.zone_name} — {r.quantity_units} units ({r.supply_type})
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#525252]">{r.notes}</p>
                        </article>
                        </CursorTiltCard>
                      </ScrollScrub>
                    ))
                  )}
                </section>

                <section aria-label="AI Dispatch Orders" className="space-y-3.5">
                  <div className="flex items-baseline justify-between">
                    <h2 className="text-lg font-medium tracking-[-0.02em] text-[#0d0d0c]">
                      Coordinated Dispatch Orders
                    </h2>
                    <span className="elq-eyebrow">{data.dispatches.length} active</span>
                  </div>
                  {data.dispatches.length === 0 ? (
                    <div className="elq-card border-dashed p-8 text-center text-sm text-[#525252]">
                      Sign in as Coordinator via <strong>Sign In (RBAC)</strong> and click{" "}
                      <strong>Coordinate Swarm</strong> to dispatch relief orders.
                    </div>
                  ) : (
                    data.dispatches.map((d) => (
                      <ScrollScrub key={d.id} fromX={65} fromY={25}>
                        <CursorTiltCard>
                          <article className="elq-card p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-xs font-medium text-[#0d0d0c]">
                              {d.vehicle_callsign}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-[#f5f5f5] px-3 py-0.5 text-xs font-medium text-[#0d0d0c]">
                                {d.distance_km} km · ~{d.eta_minutes} min ETA
                              </span>
                              {d.status === "delivered" ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-900">
                                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                  Delivered
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleMarkDelivered(d.id)}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#0d0d0c] px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-[#232321]"
                                >
                                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                  Mark Delivered
                                </button>
                              )}
                            </div>
                          </div>
                          <h3 className="mt-2.5 text-base font-medium tracking-[-0.015em] text-[#0d0d0c]">
                            {d.allocated_units} {d.supply_type} units from {d.supplier_name}
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#525252]">
                            {d.ai_rationale}
                          </p>
                        </article>
                        </CursorTiltCard>
                      </ScrollScrub>
                    ))
                  )}
                </section>
              </div>
            )}

            {activeTab === "suppliers" && (
              <div className="elq-tab-panel grid grid-cols-1 gap-8 lg:grid-cols-2">
                <section aria-label="Regional Suppliers" className="space-y-3.5">
                  <h2 className="text-lg font-medium tracking-[-0.02em] text-[#0d0d0c]">
                    Regional Suppliers
                  </h2>
                  {data.suppliers.map((s, idx) => (
                    <SlideIn key={s.id} direction="left" delayMs={idx * 60}>
                      <div className="elq-card flex items-center justify-between gap-4 p-5">
                        <div>
                          <p className="text-base font-medium tracking-[-0.015em] text-[#0d0d0c]">
                            {s.name}
                          </p>
                          <p className="mt-1 text-xs text-[#525252]">
                            {s.city} · {s.supply_type} ·{" "}
                            <strong className="font-medium text-[#0d0d0c]">
                              {s.available_units}
                            </strong>{" "}
                            units
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRestock(s.id)}
                          disabled={busy}
                          className="elq-btn-outline px-4 py-1.5 text-xs"
                        >
                          +500 Stock
                        </button>
                      </div>
                    </SlideIn>
                  ))}
                </section>

                <section aria-label="Active Hazard Zones" className="space-y-3.5">
                  <h2 className="text-lg font-medium tracking-[-0.02em] text-[#0d0d0c]">
                    Active Weather &amp; Flood Hazards
                  </h2>
                  {data.hazards.map((h, idx) => (
                    <SlideIn key={h.id} direction="right" delayMs={idx * 60}>
                      <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-5">
                        <div className="flex items-center gap-2 text-base font-medium text-rose-950">
                          <AlertTriangle className="h-4 w-4 text-rose-700" aria-hidden="true" />
                          <span>{h.name}</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-rose-900">
                          {h.hazard_type} ({h.radius_km} km radius) — {h.weather_alert}
                        </p>
                      </div>
                    </SlideIn>
                  ))}
                </section>
              </div>
            )}

            {activeTab === "agents" && (
              <ol className="elq-tab-panel space-y-3">
                {data.agent_logs.map((l, idx) => (
                  <SlideIn key={l.id} direction="up" delayMs={Math.min(idx, 6) * 50}>
                    <li className="elq-card flex items-start gap-3.5 p-4 sm:p-5">
                      <Bot className="mt-0.5 h-5 w-5 shrink-0 text-[#0d0d0c]" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-[#0d0d0c]">{l.agent_name}</p>
                          <span className="rounded-full bg-[#f5f5f5] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#525252]">
                            {l.action}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#525252]">{l.detail}</p>
                      </div>
                    </li>
                  </SlideIn>
                ))}
              </ol>
            )}
          </div>
        )}
      </main>

      {showProfileModal && (
        <ProfileModal
          user={supabaseSession.user}
          onClose={() => setShowProfileModal(false)}
          onUpdated={(updatedUser) => {
            setSupabaseSession((prev) =>
              prev ? { ...prev, user: updatedUser } : prev
            );
            setBanner("Operator profile updated.");
          }}
        />
      )}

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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0d0c]/55 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#0d0d0c]/12 bg-white p-7 text-[#0d0d0c] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#0d0d0c]/10 pb-4">
              <div>
                <p className="elq-eyebrow">Emergency Intake</p>
                <h2
                  id="req-modal-title"
                  className="mt-1.5 text-xl font-medium tracking-[-0.02em] text-[#0d0d0c]"
                >
                  Submit Emergency Relief Request
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowRequestModal(false)}
                aria-label="Close relief request modal"
                className="rounded-full p-2 text-[#737373] transition-colors hover:bg-[#f5f5f5] hover:text-[#0d0d0c]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateRequest} className="mt-5 space-y-4">
              <div>
                <label htmlFor="req-zone" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
                  Affected Zone / Camp
                </label>
                <input
                  id="req-zone"
                  type="text"
                  required
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  placeholder="LB Nagar Relief Camp"
                  className="elq-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="req-lat" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
                    Latitude
                  </label>
                  <input
                    id="req-lat"
                    type="number"
                    step="0.0001"
                    required
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="elq-input"
                  />
                </div>
                <div>
                  <label htmlFor="req-lng" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
                    Longitude
                  </label>
                  <input
                    id="req-lng"
                    type="number"
                    step="0.0001"
                    required
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="elq-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="req-sup" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
                    Supply
                  </label>
                  <select
                    id="req-sup"
                    value={supplyType}
                    onChange={(e) => setSupplyType(e.target.value as SupplyCategory)}
                    className="elq-input px-2.5"
                  >
                    <option value="water">Water</option>
                    <option value="medical">Medical</option>
                    <option value="food">Food</option>
                    <option value="power">Power</option>
                    <option value="shelter">Shelter</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="req-qty" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
                    Units
                  </label>
                  <input
                    id="req-qty"
                    type="number"
                    min="1"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="elq-input px-2.5"
                  />
                </div>
                <div>
                  <label htmlFor="req-sev" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
                    Severity
                  </label>
                  <select
                    id="req-sev"
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as SeverityLevel)}
                    className="elq-input px-2.5"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="moderate">Moderate</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="req-notes" className="block text-xs font-medium uppercase tracking-wider text-[#525252]">
                  Notes
                </label>
                <input
                  id="req-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Urgent rations for 400 evacuees"
                  className="elq-input"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="elq-btn-outline px-5 py-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="elq-btn-dark group px-5 py-2"
                >
                  Submit Request
                  <ArrowSwap />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
