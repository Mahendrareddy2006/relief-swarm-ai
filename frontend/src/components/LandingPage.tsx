import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { swarmApi } from "../api/client";

interface LandingPageProps {
  onOpenAuth: (mode: "login" | "signup") => void;
  configError: string | null;
}

interface TelemetryTicker {
  weatherText: string;
  seismicText: string;
  live: boolean;
}

const AGENT_STAGES = [
  {
    code: "01",
    name: "Weather & Hazard Monitor",
    tag: "CORRIDOR_SCAN",
    metric: "15s Open-Meteo & USGS Loop",
    summary:
      "Ingests live Open-Meteo precipitation, wind, and temperature telemetry alongside USGS seismic feeds to index active hazard perimeters.",
    protocol:
      "Evaluates corridor quarter-points and midpoints against every active flood/storm radius before any vehicle is cleared.",
  },
  {
    code: "02",
    name: "Supplier & Inventory",
    tag: "STOCK_ALLOCATED",
    metric: "5 Regional Relief Hubs",
    summary:
      "Ranks regional depots by real-time stock depth, reliability score, and great-circle proximity to prevent single-depot shortages.",
    protocol:
      "Atomically reserves water, medical cold-chain, food rations, portable power, and emergency shelter kits.",
  },
  {
    code: "03",
    name: "Safe Route & Fleet",
    tag: "ROUTE_COMPUTED",
    metric: "+1.5 km Safety Buffer",
    summary:
      "Synthesizes perpendicular detour waypoints safely outside submerged roadways and assigns the nearest idle rescue vehicle.",
    protocol:
      "Pairs 4x4 trucks, cold-chain vans, heavy cargo haulers, and cargo drones with dynamic ETA calculations.",
  },
  {
    code: "04",
    name: "Dispatch & Coordination",
    tag: "ORDER_DISPATCHED",
    metric: "Gemini 2.5 Flash",
    summary:
      "Generates concise Gemini tactical dispatch rationales, updates mission status, and records an immutable audit trail.",
    protocol:
      "Persists relational state to SQLite + optional Firestore while enforcing JWT & RBAC operator permissions.",
  },
] as const;

const PROOF_CARDS = [
  {
    figure: "04",
    unit: "Agents",
    title: "Autonomous Swarm Pipeline",
    description:
      "Hazard scanning, inventory ranking, detour synthesis, and Gemini dispatch orchestration run in one synchronized pass.",
  },
  {
    figure: "+1.5",
    unit: "km Buffer",
    title: "Flood & Storm Detour Routing",
    description:
      "Intersecting corridors automatically compute perpendicular safe waypoints clear of active flood radii.",
  },
  {
    figure: "15s",
    unit: "Interval",
    title: "Live Environmental Telemetry",
    description:
      "Continuous polling against Open-Meteo weather and USGS GeoJSON seismic feeds with honest status reporting.",
  },
  {
    figure: "RBAC",
    unit: "4 Roles",
    title: "Zero-Trust Operator Control",
    description:
      "Supabase Email/Password session gate paired with PBKDF2-HMAC-SHA256 & HS256 JWT role enforcement.",
  },
] as const;

function Reveal({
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
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`elq-reveal ${
        visible ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function LandingPage({ onOpenAuth, configError }: LandingPageProps) {
  const [selectedStage, setSelectedStage] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [ticker, setTicker] = useState<TelemetryTicker>({
    weatherText: "Hyderabad Corridor · Syncing Open-Meteo",
    seismicText: "USGS Feed · Connecting",
    live: false,
  });

  useEffect(() => {
    let mounted = true;
    const loadFeeds = async () => {
      try {
        const [wRes, dRes] = await Promise.allSettled([
          swarmApi.getWeather(),
          swarmApi.getDisastersLive(),
        ]);
        if (!mounted) return;

        let weatherText = "Open-Meteo Weather · Standby";
        let live = false;
        if (wRes.status === "fulfilled" && wRes.value.temperature_c !== null) {
          const w = wRes.value;
          live = true;
          weatherText = `Hyderabad ${w.temperature_c}°C · Wind ${w.wind_kmh ?? 0} km/h · Precip ${w.precipitation_mm ?? 0} mm`;
        }

        let seismicText = "USGS Seismic · Standby";
        if (dRes.status === "fulfilled" && dRes.value.events.length > 0) {
          const top = dRes.value.events[0];
          live = live || dRes.value.live;
          seismicText = `USGS M${top.magnitude ?? "—"} · ${top.place}`;
        }

        setTicker({ weatherText, seismicText, live });
      } catch {
        // Keep standby fallback cleanly
      }
    };

    void loadFeeds();
    return () => {
      mounted = false;
    };
  }, []);

  const activeStage = AGENT_STAGES[selectedStage];

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-[#0d0d0c] selection:bg-[#0d0d0c] selection:text-white">
      {/* Eloqwnt-style adaptive floating header */}
      <header className="fixed inset-x-0 top-0 z-40 mix-blend-difference text-white">
        <div className="elq-container flex h-20 items-center justify-between">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-base font-medium tracking-[-0.02em] text-white"
          >
            <span className="inline-grid grid-cols-2 gap-0.5" aria-hidden="true">
              <span className="h-2 w-2 bg-white" />
              <span className="h-2 w-2 rounded-full border border-white" />
              <span className="h-2 w-2 rounded-full border border-white" />
              <span className="h-2 w-2 bg-white" />
            </span>
            <span>ReliefSwarm</span>
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-10 text-sm font-normal tracking-[-0.015em] text-white md:flex"
          >
            <a href="#mandate" className="transition-opacity duration-200 hover:opacity-65">
              Mandate
            </a>
            <a href="#capabilities" className="transition-opacity duration-200 hover:opacity-65">
              Agents
            </a>
            <a href="#architecture" className="transition-opacity duration-200 hover:opacity-65">
              Architecture
            </a>
            <a href="#method" className="transition-opacity duration-200 hover:opacity-65">
              Method
            </a>
            <a href="#access" className="transition-opacity duration-200 hover:opacity-65">
              Access
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="hidden items-center gap-1.5 rounded-full border border-white/40 px-4 py-1.5 text-sm font-medium tracking-[-0.01em] text-white transition-colors duration-200 hover:bg-white hover:text-[#0d0d0c] md:inline-flex"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/40 px-3.5 py-1.5 text-xs font-medium text-white md:hidden"
            >
              {mobileMenuOpen ? (
                <>
                  <X className="h-4 w-4" aria-hidden="true" /> Close
                </>
              ) : (
                <>
                  <Menu className="h-4 w-4" aria-hidden="true" /> Menu
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="dark-surface fixed inset-0 z-30 flex flex-col justify-between bg-[#0d0d0c] px-6 pb-10 pt-28 text-white md:hidden"
        >
          <nav aria-label="Mobile sections" className="flex flex-col border-t border-white/10">
            {[
              { href: "#mandate", label: "Mandate" },
              { href: "#capabilities", label: "01–04 Agents" },
              { href: "#architecture", label: "Architecture" },
              { href: "#method", label: "Swarm Method" },
              { href: "#access", label: "Operator Access" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="border-b border-white/10 py-4 text-2xl font-medium tracking-[-0.02em] text-white"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth("login");
              }}
              className="elq-btn-light w-full"
            >
              Enter Command Center
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth("signup");
              }}
              className="elq-btn-outline-light w-full"
            >
              Create Operator Account
            </button>
          </div>
        </div>
      )}

      <main id="top">
        {/* Section 1: Full-Viewport Atmospheric Hero */}
        <section
          aria-label="Hero overview"
          className="dark-surface relative flex min-h-[92vh] w-full flex-col justify-end overflow-hidden bg-[#0d0d0c] pb-14 pt-32 text-white md:pb-24"
        >
          {/* Calm atmospheric slate-blue horizon glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] opacity-55"
            style={{
              background:
                "radial-gradient(ellipse 85% 70% at 50% 100%, rgba(121, 147, 160, 0.55) 0%, rgba(13, 13, 12, 0) 72%)",
            }}
          />

          <div className="elq-container relative z-10">
            <div className="mb-8 inline-flex max-w-full flex-wrap items-center gap-2.5 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs text-[#d4d4d4] backdrop-blur-sm">
              <span
                className={`h-2 w-2 rounded-full ${
                  ticker.live ? "bg-[#e0f07d]" : "bg-[#7993a0]"
                }`}
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] uppercase tracking-wider text-white">
                Live Feed
              </span>
              <span className="text-white/30" aria-hidden="true">
                /
              </span>
              <span className="truncate">{ticker.weatherText}</span>
              <span className="hidden text-white/30 sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden truncate text-[#a2a4a6] sm:inline">
                {ticker.seismicText}
              </span>
            </div>

            <p className="mb-4 text-sm font-medium tracking-[-0.01em] text-[#a2a4a6]">
              Autonomous emergency response &amp; supply chain swarm
            </p>

            <h1 className="max-w-4xl text-4xl font-medium leading-[1.1] tracking-[-0.035em] text-white sm:text-6xl lg:text-[5rem] lg:leading-[1.08]">
              Autonomous relief. Zero blind spots.
            </h1>

            <div className="mt-8 flex flex-col justify-between gap-8 border-t border-white/10 pt-8 md:flex-row md:items-end">
              <p className="max-w-xl text-base leading-relaxed text-[#d4d4d4] sm:text-lg">
                Four coordinated AI agents monitor live flood &amp; seismic hazards, rank
                regional relief stock, and route emergency vehicles safely around blocked
                corridors.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAuth("login")}
                  className="elq-btn-light group"
                >
                  Enter Command Center
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth("signup")}
                  className="elq-btn-outline-light"
                >
                  Create Account
                </button>
              </div>
            </div>

            {configError && (
              <p
                role="alert"
                className="mt-5 inline-flex items-center rounded-xl border border-amber-300/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200"
              >
                {configError}
              </p>
            )}
          </div>
        </section>

        {/* Section 2: Editorial Thesis ("Swarm Mandate") */}
        <section
          id="mandate"
          aria-label="Swarm mandate"
          className="bg-[#f5f5f5] py-20 text-[#0d0d0c] md:py-36"
        >
          <div className="elq-container">
            <Reveal>
              <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:gap-12">
                <div className="md:col-span-4">
                  <p className="elq-eyebrow">Why it matters</p>
                  <p className="mt-3 text-sm text-[#525252]">
                    PS 02 · Disaster Logistics Coordination
                  </p>
                </div>
                <div className="md:col-span-8">
                  <h2 className="text-3xl font-medium leading-[1.15] tracking-[-0.03em] text-[#0d0d0c] sm:text-4xl lg:text-[3.25rem]">
                    In active flood and storm zones, dispatch blind spots cost lives.
                  </h2>
                  <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#525252] sm:text-lg">
                    ReliefSwarm replaces fragmented spreadsheets and manual routing with one
                    auditable swarm loop: scanning real-time environmental risk, pairing
                    closest verified depots, computing safe detour corridors, and logging
                    every decision with Gemini 2.5 Flash.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Section 3: Atmospheric Horizon Bridge + Signature Hover-Dimming Capabilities List */}
        <section
          id="capabilities"
          aria-label="Swarm agent capabilities"
          className="elq-horizon-bridge py-20 text-[#0d0d0c] md:py-32"
        >
          <div className="elq-container">
            <Reveal>
              <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#0d0d0c]/70">
                    Across every corridor
                  </p>
                  <h2 className="mt-3 text-3xl font-medium leading-[1.12] tracking-[-0.03em] text-[#0d0d0c] sm:text-5xl">
                    Four specialized agents.
                  </h2>
                </div>
                <p className="max-w-md text-sm leading-relaxed text-[#404040] sm:text-base">
                  Select or hover any stage to inspect how distress requests become verified,
                  hazard-free relief dispatches.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
                <div className="elq-list border-b border-[#0d0d0c]/15 lg:col-span-7">
                  {AGENT_STAGES.map((stage, idx) => {
                    const active = idx === selectedStage;
                    return (
                      <button
                        key={stage.code}
                        type="button"
                        onClick={() => setSelectedStage(idx)}
                        onMouseEnter={() => setSelectedStage(idx)}
                        aria-pressed={active}
                        className="elq-row flex w-full items-center justify-between gap-4 border-t border-[#0d0d0c]/15 py-6 text-left"
                      >
                        <div className="flex items-baseline gap-5">
                          <span className="font-mono text-xs text-[#737373]">
                            {stage.code}
                          </span>
                          <span className="elq-row-title text-2xl font-medium tracking-[-0.025em] sm:text-3xl">
                            {stage.name}
                          </span>
                        </div>
                        <span className="hidden font-mono text-xs uppercase tracking-wider text-[#525252] sm:inline">
                          {stage.tag}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Editorial Protocol Inspector Card */}
                <div className="lg:col-span-5">
                  <div className="elq-card flex h-full flex-col justify-between p-7 sm:p-8">
                    <div>
                      <div className="flex items-center justify-between border-b border-[#0d0d0c]/10 pb-4">
                        <span className="font-mono text-xs uppercase tracking-widest text-[#737373]">
                          Stage {activeStage.code} // {activeStage.tag}
                        </span>
                        <span className="rounded-full bg-[#f5f5f5] px-3 py-1 text-xs font-medium text-[#0d0d0c]">
                          {activeStage.metric}
                        </span>
                      </div>
                      <h3 className="mt-6 text-2xl font-medium tracking-[-0.02em] text-[#0d0d0c]">
                        {activeStage.name}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-[#525252] sm:text-base">
                        {activeStage.summary}
                      </p>
                      <p className="mt-5 border-l-2 border-[#0d0d0c] pl-4 text-xs leading-relaxed text-[#404040] sm:text-sm">
                        {activeStage.protocol}
                      </p>
                    </div>

                    <div className="mt-8 flex items-center justify-between border-t border-[#0d0d0c]/10 pt-5">
                      <span className="text-xs text-[#737373]">
                        Live execution inside Command Center
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenAuth("login")}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0d0d0c] transition-opacity hover:opacity-70"
                      >
                        Open Console <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Section 4: Selected Architecture Proof Grid */}
        <section
          id="architecture"
          aria-label="Operational architecture"
          className="bg-[#f5f5f5] py-20 text-[#0d0d0c] md:py-32"
        >
          <div className="elq-container">
            <Reveal>
              <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="elq-eyebrow">System architecture</p>
                  <h2 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#0d0d0c] sm:text-4xl">
                    Built for real-time reliability.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAuth("login")}
                  className="elq-btn-outline"
                >
                  Inspect Live Dashboard
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="elq-field grid grid-cols-1 gap-5 sm:grid-cols-2">
                {PROOF_CARDS.map((card) => (
                  <article
                    key={card.title}
                    className="elq-tile elq-card flex flex-col justify-between p-7 sm:p-9"
                  >
                    <div className="flex items-baseline justify-between border-b border-[#0d0d0c]/10 pb-5">
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-4xl font-medium tracking-[-0.03em] text-[#0d0d0c] sm:text-5xl">
                          {card.figure}
                        </span>
                        <span className="text-sm font-medium text-[#737373]">
                          {card.unit}
                        </span>
                      </div>
                      <span className="h-2 w-2 rounded-full bg-[#0d0d0c]" aria-hidden="true" />
                    </div>
                    <div className="mt-6">
                      <h3 className="text-xl font-medium tracking-[-0.02em] text-[#0d0d0c]">
                        {card.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#525252]">
                        {card.description}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </Reveal>
          </div>
        </section>

        {/* Section 5: Dark Contrast Monolith ("Method") */}
        <section
          id="method"
          aria-label="Swarm execution method"
          className="dark-surface relative overflow-hidden bg-[#0d0d0c] py-24 text-white md:py-36"
        >
          <div
            aria-hidden="true"
            className="elq-architectural-grid pointer-events-none absolute inset-0 opacity-60"
          />

          <div className="elq-container relative z-10">
            <Reveal>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#a2a4a6]">
                Swarm Method
              </p>
              <h2 className="mt-4 max-w-4xl text-3xl font-medium leading-[1.12] tracking-[-0.03em] text-white sm:text-5xl lg:text-[3.75rem]">
                Turning live hazard telemetry into verified delivery routes.
              </h2>
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#a2a4a6] sm:text-lg">
                Every relief request passes through four deterministic and AI-assisted
                verification stages before inventory is deducted or a vehicle is dispatched.
              </p>

              <div className="mt-14 grid grid-cols-1 gap-8 border-t border-white/15 pt-10 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    step: "01",
                    title: "Sense",
                    body: "Open-Meteo weather + USGS seismic feeds + operator hazard reports.",
                  },
                  {
                    step: "02",
                    title: "Allocate",
                    body: "Rank suppliers by proximity-to-reliability ratio and available units.",
                  },
                  {
                    step: "03",
                    title: "Detour",
                    body: "Avoid active flood radii with perpendicular waypoint offsets.",
                  },
                  {
                    step: "04",
                    title: "Dispatch",
                    body: "Commit atomic stock updates, Gemini rationale, and audit logs.",
                  },
                ].map((item) => (
                  <div key={item.step}>
                    <span className="font-mono text-xs text-[#7993a0]">{item.step}</span>
                    <h3 className="mt-2 text-lg font-medium text-white">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#a2a4a6]">{item.body}</p>
                  </div>
                ))}
              </div>

              <div className="mt-12">
                <button
                  type="button"
                  onClick={() => onOpenAuth("login")}
                  className="elq-btn-light group"
                >
                  Launch Command Center
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </button>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Section 6: Two Ways to Enter ("Access") */}
        <section
          id="access"
          aria-label="Operator access options"
          className="bg-[#f5f5f5] py-20 text-[#0d0d0c] md:py-32"
        >
          <div className="elq-container">
            <Reveal>
              <div className="mb-12 max-w-2xl">
                <p className="elq-eyebrow">Operator access</p>
                <h2 className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#0d0d0c] sm:text-5xl">
                  Two ways to enter.
                </h2>
                <p className="mt-4 text-base text-[#525252]">
                  Authenticate via Supabase Email &amp; Password to unlock the tactical map,
                  live telemetry, and role-gated dispatch controls.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="elq-card flex flex-col justify-between p-8 sm:p-10">
                  <div>
                    <span className="font-mono text-xs uppercase tracking-widest text-[#737373]">
                      Existing Operator
                    </span>
                    <h3 className="mt-3 text-2xl font-medium tracking-[-0.02em] text-[#0d0d0c]">
                      Command Center Sign In
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#525252]">
                      Sign in with your Supabase operator credentials to inspect active
                      corridors, trigger swarm dispatches, and monitor regional inventory.
                    </p>
                  </div>
                  <div className="mt-8">
                    <button
                      type="button"
                      onClick={() => onOpenAuth("login")}
                      className="elq-btn-dark group"
                    >
                      Sign In
                      <ArrowRight
                        className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                <div className="elq-card flex flex-col justify-between bg-[#ebebea]/60 p-8 sm:p-10">
                  <div>
                    <span className="font-mono text-xs uppercase tracking-widest text-[#737373]">
                      New Deployment Team
                    </span>
                    <h3 className="mt-3 text-2xl font-medium tracking-[-0.02em] text-[#0d0d0c]">
                      Register Operator Account
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#525252]">
                      Create a new Supabase email/password account for instant entry into the
                      command center, with backend RBAC roles inside for write actions.
                    </p>
                  </div>
                  <div className="mt-8">
                    <button
                      type="button"
                      onClick={() => onOpenAuth("signup")}
                      className="elq-btn-outline"
                    >
                      Create Account
                    </button>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Pre-Footer Callout */}
        <section
          aria-label="Closing call to action"
          className="border-t border-[#0d0d0c]/10 bg-[#f5f5f5] py-20 text-[#0d0d0c] md:py-28"
        >
          <div className="elq-container flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="elq-eyebrow">Ready to coordinate</p>
              <h2 className="mt-3 text-3xl font-medium leading-[1.12] tracking-[-0.03em] text-[#0d0d0c] sm:text-5xl">
                Every convoy accounted for before it rolls.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="elq-btn-dark group"
            >
              Enter Command Center
              <ArrowRight
                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>
      </main>

      {/* Eloqwnt-style Editorial Dark Footer */}
      <footer className="dark-surface bg-[#0d0d0c] pb-14 pt-16 text-white md:pt-24">
        <div className="elq-container">
          <div className="grid grid-cols-1 gap-10 pb-14 md:grid-cols-12">
            <div className="md:col-span-5">
              <p className="text-2xl font-medium tracking-[-0.025em] text-white sm:text-3xl">
                ReliefSwarm AI
              </p>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#a2a4a6]">
                Autonomous Emergency Response &amp; Supply Chain Logistics Swarm built for
                PS 02 with Google Gemini 2.5 Flash, FastAPI, React, and Supabase Auth.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
              <div>
                <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-white">
                  Platform
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-[#a2a4a6]">
                  <li>
                    <a href="#mandate" className="transition-colors duration-300 hover:text-white">
                      Mandate
                    </a>
                  </li>
                  <li>
                    <a
                      href="#capabilities"
                      className="transition-colors duration-300 hover:text-white"
                    >
                      01–04 Agents
                    </a>
                  </li>
                  <li>
                    <a
                      href="#architecture"
                      className="transition-colors duration-300 hover:text-white"
                    >
                      Architecture
                    </a>
                  </li>
                  <li>
                    <a href="#method" className="transition-colors duration-300 hover:text-white">
                      Swarm Method
                    </a>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-white">
                  Access
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-[#a2a4a6]">
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenAuth("login")}
                      className="transition-colors duration-300 hover:text-white"
                    >
                      Operator Sign In
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenAuth("signup")}
                      className="transition-colors duration-300 hover:text-white"
                    >
                      Create Account
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-white">
                  Telemetry
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-[#a2a4a6]">
                  <li>Open-Meteo Live</li>
                  <li>USGS GeoJSON</li>
                  <li>SQLite + Firestore</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-[#a2a4a6]">
            <span>ReliefSwarm AI · Emergency Logistics Swarm (PS 02)</span>
            <span>Zero-Blind-Spot Corridor Coordination</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
