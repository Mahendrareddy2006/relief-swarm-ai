import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CloudRain,
  Compass,
  Lock,
  PackageCheck,
  Radio,
  ShieldCheck,
  Truck,
  Zap,
} from "lucide-react";
import { swarmApi } from "../api/client";

interface LandingPageProps {
  onOpenAuth: (mode: "login" | "signup") => void;
  configError: string | null;
}

interface TelemetryTicker {
  weatherText: string;
  seismicText: string;
  liveWeather: boolean;
  liveSeismic: boolean;
}

const CAPABILITIES = [
  {
    code: "01",
    name: "Weather & Hazard Monitor Agent",
    tag: "CORRIDOR_SCAN",
    summary:
      "Continuously ingests Open-Meteo telemetry and USGS seismic alerts to index active flash-flood and storm perimeters before convoys depart.",
    metric: "15s Telemetry Loop",
    detail: "Scans corridor midpoints & quarter-points against active hazard radii.",
    accent: "text-rose-300 border-rose-500/30 bg-rose-500/10",
    icon: CloudRain,
  },
  {
    code: "02",
    name: "Supplier & Inventory Agent",
    tag: "STOCK_ALLOCATED",
    summary:
      "Ranks regional relief hubs by real-time stock depth, reliability score, and great-circle proximity to prevent single-depot bottlenecks.",
    metric: "5 Regional Depots",
    detail: "Atomically reserves water, medical cold-chain, food, power, and shelter kits.",
    accent: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10",
    icon: PackageCheck,
  },
  {
    code: "03",
    name: "Safe Route & Fleet Agent",
    tag: "ROUTE_COMPUTED",
    summary:
      "Synthesizes perpendicular detour waypoints outside submerged flood zones (radius + 1.5 km buffer) and assigns the closest idle vehicle.",
    metric: "Zero-Hazard Buffers",
    detail: "Pairs 4x4 trucks, cold-chain vans, heavy cargo haulers, and drones.",
    accent: "text-sky-300 border-sky-500/30 bg-sky-500/10",
    icon: Compass,
  },
  {
    code: "04",
    name: "Dispatch & Coordination Agent",
    tag: "ORDER_DISPATCHED",
    summary:
      "Generates Gemini 2.5 Flash tactical dispatch rationales, tracks ETA progress, and writes an auditable SQLite + Firestore trail.",
    metric: "Gemini 2.5 Flash",
    detail: "Enforces JWT + RBAC operator roles across every mission state transition.",
    accent: "text-amber-300 border-amber-500/30 bg-amber-500/10",
    icon: Bot,
  },
] as const;

function RevealSection({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`reveal-block transition-all duration-700 ease-out ${
        visible ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function LandingPage({ onOpenAuth, configError }: LandingPageProps) {
  const [selectedAgent, setSelectedAgent] = useState(0);
  const [ticker, setTicker] = useState<TelemetryTicker>({
    weatherText: "HYDERABAD CORRIDOR · SYNCING OPEN-METEO...",
    seismicText: "USGS SEISMIC FEED · CONNECTING...",
    liveWeather: false,
    liveSeismic: false,
  });

  useEffect(() => {
    let mounted = true;
    const fetchFeeds = async () => {
      try {
        const [weatherRes, disasterRes] = await Promise.allSettled([
          swarmApi.getWeather(),
          swarmApi.getDisastersLive(),
        ]);
        if (!mounted) return;

        let weatherText = "OPEN-METEO FEED · STANDBY";
        let liveWeather = false;
        if (weatherRes.status === "fulfilled" && weatherRes.value.temperature_c !== null) {
          const w = weatherRes.value;
          liveWeather = true;
          weatherText = `HYDERABAD ${w.temperature_c}°C · WIND ${w.wind_kmh ?? 0} KM/H · PRECIP ${w.precipitation_mm ?? 0} MM`;
        }

        let seismicText = "USGS GLOBAL FEED · STANDBY";
        let liveSeismic = false;
        if (disasterRes.status === "fulfilled" && disasterRes.value.events.length > 0) {
          const top = disasterRes.value.events[0];
          liveSeismic = disasterRes.value.live;
          seismicText = `USGS M${top.magnitude ?? "—"} · ${top.place.toUpperCase()}`;
        }

        setTicker({ weatherText, seismicText, liveWeather, liveSeismic });
      } catch {
        // Keep clean fallback text on transient network failure
      }
    };

    void fetchFeeds();
    return () => {
      mounted = false;
    };
  }, []);

  const activeCap = CAPABILITIES[selectedAgent];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#05070c] text-slate-100 selection:bg-emerald-400 selection:text-slate-950">
      {/* Architectural animated grid & ambient aurora glow */}
      <div
        aria-hidden="true"
        className="editorial-grid-bg pointer-events-none fixed inset-0 opacity-70"
      />
      <div
        aria-hidden="true"
        className="aurora-blob pointer-events-none fixed -top-40 left-1/2 h-[520px] w-[720px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-emerald-500/20 via-sky-500/15 to-amber-500/10 blur-3xl"
      />

      {/* Editorial Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#05070c]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300 shadow-inner">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="block font-mono text-xs font-bold uppercase tracking-[0.22em] text-white">
                ReliefSwarm AI
              </span>
              <span className="block font-mono text-[11px] text-slate-400">
                PS 02 // AUTONOMOUS LOGISTICS SWARM
              </span>
            </div>
          </div>

          <nav aria-label="Landing navigation" className="flex items-center gap-5">
            <a
              href="#capabilities"
              className="hidden text-xs font-semibold uppercase tracking-widest text-slate-300 transition hover:text-white sm:inline"
            >
              01–04 Agents
            </a>
            <a
              href="#architecture"
              className="hidden text-xs font-semibold uppercase tracking-widest text-slate-300 transition hover:text-white sm:inline"
            >
              Architecture
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="magnetic-cta inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/90 px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:border-emerald-400/60 hover:bg-slate-800"
            >
              <Lock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Sign In
            </button>
          </nav>
        </div>
      </header>

      <main className="relative z-10">
        {/* Kinetic Hero Section */}
        <section
          aria-label="Hero overview"
          className="mx-auto max-w-7xl px-5 pb-16 pt-12 sm:px-8 sm:pt-20"
        >
          {/* Live Open-Meteo & USGS Ticker Pill */}
          <div className="mb-8 inline-flex max-w-full flex-wrap items-center gap-2.5 rounded-full border border-slate-800 bg-[#0b101b]/95 px-4 py-2 font-mono text-[11px] text-slate-200 shadow-lg">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
              <span
                className={`h-2 w-2 rounded-full ${
                  ticker.liveWeather || ticker.liveSeismic
                    ? "animate-pulse bg-emerald-400"
                    : "bg-amber-400"
                }`}
                aria-hidden="true"
              />
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              LIVE TELEMETRY
            </span>
            <span className="text-slate-600" aria-hidden="true">
              //
            </span>
            <span className="truncate text-slate-200">{ticker.weatherText}</span>
            <span className="hidden text-slate-600 md:inline" aria-hidden="true">
              |
            </span>
            <span className="hidden truncate text-sky-300 md:inline">
              {ticker.seismicText}
            </span>
          </div>

          <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="mb-4 font-mono text-xs font-semibold uppercase tracking-[0.26em] text-emerald-400">
                [ GOOGLE GEMINI 2.5 FLASH + MULTI-AGENT DISPATCH ]
              </p>
              <h1 className="text-4xl font-extrabold leading-[1.04] tracking-tight text-white sm:text-6xl lg:text-7xl">
                Autonomous Relief.{" "}
                <span className="bg-gradient-to-r from-emerald-300 via-sky-300 to-teal-200 bg-clip-text text-transparent">
                  Zero Blind Spots.
                </span>
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                A 4-agent disaster logistics swarm that senses live flood &amp; seismic
                corridors, ranks regional relief inventory, computes hazard-safe detour
                waypoints, and coordinates emergency fleets with full operator RBAC.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onOpenAuth("login")}
                  className="magnetic-cta inline-flex items-center gap-2.5 rounded-full bg-emerald-400 px-7 py-3.5 text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-xl shadow-emerald-500/25 hover:bg-emerald-300"
                >
                  Enter Command Center
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth("signup")}
                  className="magnetic-cta inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/80 px-6 py-3.5 text-sm font-semibold text-slate-100 hover:border-sky-400/60 hover:bg-slate-800"
                >
                  Create Operator Account
                </button>
              </div>

              {configError && (
                <p
                  role="alert"
                  className="mt-4 inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/50 px-3.5 py-2 text-xs text-amber-200"
                >
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                  {configError}
                </p>
              )}
            </div>

            {/* Editorial Telemetry Dossier Card */}
            <div className="lg:col-span-4">
              <div className="rounded-2xl border border-slate-800 bg-[#0b101b]/95 p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <span className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-400">
                    SWARM READINESS
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                    <Activity className="h-3 w-3" aria-hidden="true" />
                    ACTIVE
                  </span>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-800/80 bg-slate-950/80 p-3.5">
                    <dt className="font-mono text-[11px] uppercase text-slate-400">
                      AI Agents
                    </dt>
                    <dd className="mt-1 text-2xl font-bold text-white">04</dd>
                  </div>
                  <div className="rounded-xl border border-slate-800/80 bg-slate-950/80 p-3.5">
                    <dt className="font-mono text-[11px] uppercase text-slate-400">
                      Hazard Buffer
                    </dt>
                    <dd className="mt-1 text-2xl font-bold text-emerald-300">+1.5 km</dd>
                  </div>
                  <div className="rounded-xl border border-slate-800/80 bg-slate-950/80 p-3.5">
                    <dt className="font-mono text-[11px] uppercase text-slate-400">
                      Auth Gate
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-sky-300">Supabase + RBAC</dd>
                  </div>
                  <div className="rounded-xl border border-slate-800/80 bg-slate-950/80 p-3.5">
                    <dt className="font-mono text-[11px] uppercase text-slate-400">
                      Persistence
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-amber-300">SQLite + Cloud</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Numbered 01-04 Swarm Capability Showcase */}
        <section
          id="capabilities"
          aria-label="4-Agent Swarm Capabilities"
          className="mx-auto max-w-7xl border-t border-slate-800/80 px-5 py-16 sm:px-8"
        >
          <RevealSection>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.24em] text-sky-400">
                  [ 01 — 04 // AUTONOMOUS PIPELINE ]
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-4xl">
                  Four Specialized Agents. One Synchronized Loop.
                </h2>
              </div>
              <p className="max-w-md text-sm text-slate-400">
                Select any agent stage below to inspect how incoming distress signals
                become verified hazard-free relief dispatches.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                {CAPABILITIES.map((cap, idx) => {
                  const Icon = cap.icon;
                  const isActive = idx === selectedAgent;
                  return (
                    <button
                      key={cap.code}
                      type="button"
                      onClick={() => setSelectedAgent(idx)}
                      aria-pressed={isActive}
                      className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition duration-300 ${
                        isActive
                          ? "border-emerald-400/70 bg-[#0f1726] shadow-lg shadow-emerald-500/10"
                          : "border-slate-800 bg-[#0b101b]/90 hover:-translate-y-0.5 hover:border-slate-700"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-lg font-extrabold text-slate-400 group-hover:text-white">
                            {cap.code}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${cap.accent}`}
                          >
                            <Icon className="h-3 w-3" aria-hidden="true" />
                            {cap.tag}
                          </span>
                        </div>
                        <h3 className="mt-4 text-base font-bold text-white">{cap.name}</h3>
                        <p className="mt-2 text-xs leading-relaxed text-slate-300">
                          {cap.summary}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 font-mono text-[11px] text-slate-400">
                        <span>{cap.metric}</span>
                        <span className="text-emerald-300">
                          {isActive ? "INSPECTING" : "INSPECT →"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Interactive Inspector Bento Panel */}
              <div className="lg:col-span-5">
                <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-800 bg-gradient-to-b from-[#0e1524] to-[#080c14] p-6 shadow-2xl">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold uppercase tracking-widest text-emerald-400">
                        STAGE {activeCap.code} // PROTOCOL
                      </span>
                      <Zap className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-2xl font-bold text-white">{activeCap.name}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-slate-300">
                      {activeCap.summary}
                    </p>
                    <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/90 p-4 font-mono text-xs text-slate-200">
                      <p className="text-slate-400">$ swarm.execute(stage=&quot;{activeCap.code}&quot;)</p>
                      <p className="mt-2 text-emerald-300">&gt; ACTION: {activeCap.tag}</p>
                      <p className="mt-1 text-sky-300">&gt; {activeCap.detail}</p>
                      <p className="mt-1 text-slate-300">&gt; SLA: {activeCap.metric}</p>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4">
                    <span className="text-xs text-slate-400">
                      Ready to inspect live corridor dispatches?
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenAuth("login")}
                      className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300 hover:text-emerald-200"
                    >
                      Launch Console <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </RevealSection>
        </section>

        {/* Bento Architecture Grid */}
        <section
          id="architecture"
          aria-label="Platform Architecture"
          className="mx-auto max-w-7xl border-t border-slate-800/80 px-5 py-16 sm:px-8"
        >
          <RevealSection>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-800 bg-[#0b101b] p-6 md:col-span-2">
                <p className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-400">
                  HARDENED ACCESS &amp; RBAC
                </p>
                <h3 className="mt-2 text-xl font-bold text-white">
                  Dual-Layer Auth: Supabase Operator Gate + FastAPI Role Enforcement
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Sign in with Supabase Email &amp; Password to unlock the live Tactical
                  Command Center, while backend API mutations enforce PBKDF2-HMAC-SHA256
                  credentials, signed HS256 JWTs, per-IP rate limiting, and strict Pydantic
                  schema validation.
                </p>
              </div>
              <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0b101b] p-6">
                <div>
                  <ShieldCheck className="h-6 w-6 text-sky-400" aria-hidden="true" />
                  <h3 className="mt-3 text-lg font-bold text-white">
                    Production Security Headers
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    HSTS, COOP, X-Frame-Options DENY, nosniff, and immutable asset caching
                    verified on every response.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAuth("login")}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300 hover:text-sky-200"
                >
                  Authenticate Now <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </RevealSection>
        </section>
      </main>

      <footer className="relative z-10 border-t border-slate-800/80 bg-[#05070c]/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-slate-400 sm:px-8">
          <span className="font-mono">
            RELIEFSWARM AI // AUTONOMOUS EMERGENCY LOGISTICS SWARM (PS 02)
          </span>
          <span>Google Gemini 2.5 Flash · FastAPI · React + TypeScript · Supabase Auth</span>
        </div>
      </footer>
    </div>
  );
}
