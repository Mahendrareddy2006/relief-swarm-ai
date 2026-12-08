import { useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Menu, X } from "lucide-react";
import { swarmApi } from "../api/client";
import { InteractiveMatrix } from "./InteractiveMatrix";
import {
  ArrowSwap,
  CursorTiltCard,
  MagneticWrap,
  Reveal,
  ScrollParallax,
  ScrollProgressBar,
  ScrollScrub,
  ScrubbedHeading,
  SlideIn,
  SlotRollText,
} from "./MotionPrimitives";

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

const MARQUEE_NODES = [
  "DECCAN AQUA HUB · SECUNDERABAD",
  "APOLLO MEDSUPPLY · BANJARA HILLS",
  "TELANGANA RATION CENTER · UPPAL",
  "GRIDSAFE POWER · MADHAPUR",
  "RAPIDSHELTER · SHAMSHABAD",
  "RESCUE-TRUCK-01 · STANDBY",
  "MED-VAN-04 · COLD CHAIN",
  "HEAVY-CARGO-07 · HIGH CLEARANCE",
  "AIR-DRONE-02 · RAPID DROP",
] as const;

const DISPATCH_STORIES = [
  {
    tag: "FLASH FLOOD AVOIDANCE",
    metric: "3.5 km Detour",
    quote:
      "Musi River Surge flagged in real time — Safe Route Agent synthesized a +1.5 km northern bypass before dispatch.",
    author: "Safe Route & Fleet Agent",
  },
  {
    tag: "COLD-CHAIN MEDICAL",
    metric: "250 Units",
    quote:
      "Apollo MedSupply paired with MED-VAN-04 for insulin cold-pack delivery into Kukatpally Community Shelter.",
    author: "Supplier & Inventory Agent",
  },
  {
    tag: "GEMINI TACTICAL BRIEF",
    metric: "14 min ETA",
    quote:
      "Every coordinated order includes an auditable AI dispatch rationale, waypoint array, and atomic stock deduction.",
    author: "Dispatch & Coordination Agent",
  },
  {
    tag: "CONTINUOUS SENSING",
    metric: "15s Polling",
    quote:
      "Open-Meteo weather and USGS seismic feeds stream continuously into the command loop with zero blind spots.",
    author: "Weather & Hazard Monitor",
  },
] as const;

export function LandingPage({ onOpenAuth, configError }: LandingPageProps) {
  const [selectedStage, setSelectedStage] = useState(0);
  const [hoveredStage, setHoveredStage] = useState<number | null>(null);
  const [peekPos, setPeekPos] = useState({ x: 0, y: 0 });
  const [activeSlide, setActiveSlide] = useState(0);
  const [slidePaused, setSlidePaused] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [ticker, setTicker] = useState<TelemetryTicker>({
    weatherText: "Hyderabad Corridor · Syncing Open-Meteo",
    seismicText: "USGS Feed · Connecting",
    live: false,
  });

  useEffect(() => {
    if (slidePaused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setActiveSlide((s) => (s + 1) % DISPATCH_STORIES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [slidePaused]);

  useEffect(() => {
    const onScroll = () => {
      setScrolledPastHero(window.scrollY > window.innerHeight * 0.55);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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
      <ScrollProgressBar dark={!scrolledPastHero} />
      {/* Eloqwnt-style adaptive floating header with scroll-triggered morph */}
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
            <span
              className={`transition-all duration-500 ease-editorial ${
                scrolledPastHero ? "max-w-0 overflow-hidden opacity-0" : "max-w-xs opacity-100"
              }`}
            >
              ReliefSwarm
            </span>
          </a>

          <nav
            aria-label="Primary navigation"
            className={`hidden items-center gap-10 text-sm font-normal tracking-[-0.015em] text-white transition-all duration-500 ease-editorial md:flex ${
              scrolledPastHero
                ? "pointer-events-none -translate-y-2 opacity-0"
                : "translate-y-0 opacity-100"
            }`}
          >
            {[
              { href: "#mandate", label: "Mandate" },
              { href: "#capabilities", label: "Agents" },
              { href: "#architecture", label: "Architecture" },
              { href: "#method", label: "Method" },
              { href: "#access", label: "Access" },
            ].map((item) => (
              <a key={item.href} href={item.href} className="group py-1">
                <SlotRollText text={item.label} />
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="group hidden items-center gap-2 rounded-full border border-white/40 px-4 py-1.5 text-sm font-medium tracking-[-0.01em] text-white transition-colors duration-300 hover:bg-white hover:text-[#0d0d0c] md:inline-flex"
            >
              <SlotRollText text={scrolledPastHero ? "Enter Console" : "Sign In"} />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              className={`inline-flex items-center gap-1.5 rounded-full border border-white/40 px-3.5 py-1.5 text-xs font-medium text-white transition-opacity ${
                scrolledPastHero ? "inline-flex" : "md:hidden"
              }`}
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

      {/* Full-Screen Editorial Menu Overlay (Mobile + Scrolled Menu Trigger) */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
          className="dark-surface fixed inset-0 z-30 flex flex-col justify-between bg-[#0d0d0c] px-6 pb-12 pt-28 text-white sm:px-12"
        >
          <nav
            aria-label="Full screen navigation"
            className="elq-container group/list flex flex-col border-t border-white/10"
          >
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
                className="border-b border-white/10 py-5 text-3xl font-medium tracking-[-0.025em] text-white transition-colors duration-300 group-hover/list:text-white/30 hover:!text-white sm:text-4xl"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="elq-container flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth("login");
              }}
              className="elq-btn-light group"
            >
              <SlotRollText text="Enter Command Center" />
              <ArrowSwap />
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth("signup");
              }}
              className="elq-btn-outline-light"
            >
              Create Operator Profile
            </button>
          </div>
        </div>
      )}

      <main id="top">
        {/* Section 1: Multi-Layer Aurora + Grain Atmospheric Hero */}
        <section
          aria-label="Hero overview"
          className="dark-surface elq-hero-stage relative flex min-h-[94vh] w-full flex-col justify-end overflow-hidden pb-14 pt-32 text-white md:pb-20"
        >
          <div aria-hidden="true" className="elq-aurora-layer-a pointer-events-none absolute inset-0" />
          <div aria-hidden="true" className="elq-aurora-layer-b pointer-events-none absolute inset-0" />
          <div
            aria-hidden="true"
            className="elq-aurora-orb pointer-events-none absolute -top-24 left-0 h-[62vmax] w-[62vmax] rounded-full"
          />
          <div aria-hidden="true" className="elq-grain-overlay pointer-events-none absolute inset-0" />

          <div className="elq-container relative z-10">
            <div className="mb-8 inline-flex max-w-full flex-wrap items-center gap-2.5 rounded-full border border-white/20 bg-[#0d0d0c]/35 px-4 py-1.5 text-xs text-white/90 backdrop-blur-md">
              <span
                className={`h-2 w-2 rounded-full ${
                  ticker.live ? "animate-pulse bg-[#e0f07d]" : "bg-white/60"
                }`}
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] uppercase tracking-wider text-white">
                Live Feed
              </span>
              <span className="text-white/40" aria-hidden="true">
                /
              </span>
              <span className="truncate">{ticker.weatherText}</span>
              <span className="hidden text-white/40 sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden truncate text-white/75 sm:inline">
                {ticker.seismicText}
              </span>
            </div>

            <p className="mb-4 text-sm font-medium tracking-[-0.01em] text-white/80">
              Autonomous emergency response &amp; supply chain swarm
            </p>

            <h1 className="max-w-4xl text-4xl font-medium leading-[1.08] tracking-[-0.035em] text-white sm:text-6xl lg:text-[5rem]">
              Autonomous relief. Zero blind spots.
            </h1>

            <div className="mt-8 flex flex-col justify-between gap-8 border-t border-white/20 pt-8 lg:flex-row lg:items-end">
              <p className="max-w-lg text-base leading-relaxed text-white/85 sm:text-lg">
                Four coordinated AI agents monitor live flood &amp; seismic hazards, rank
                regional relief stock, and route emergency vehicles safely around blocked
                corridors.
              </p>

              <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
                <MagneticWrap strength={7}>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("login")}
                    className="elq-btn-light group"
                  >
                    <SlotRollText text="Enter Command Center" />
                    <ArrowSwap />
                  </button>
                </MagneticWrap>
                <MagneticWrap strength={5}>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("signup")}
                    className="elq-btn-outline-light group"
                  >
                    <SlotRollText text="Create Profile" />
                  </button>
                </MagneticWrap>
                <a
                  href="#mandate"
                  className="group ml-2 hidden items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-white/80 hover:text-white lg:inline-flex"
                >
                  Explore
                  <ArrowDown
                    className="h-3.5 w-3.5 transition-transform duration-500 group-hover:translate-y-1"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>

            {configError && (
              <p
                role="alert"
                className="mt-5 inline-flex items-center rounded-xl border border-amber-300/30 bg-amber-500/15 px-4 py-2 text-xs text-amber-100"
              >
                {configError}
              </p>
            )}
          </div>
        </section>

        {/* Infinite Telemetry & Network Marquee */}
        <div
          aria-label="Active relief hubs and rescue fleet"
          className="elq-marquee-wrap overflow-hidden border-y border-[#0d0d0c]/10 bg-[#f5f5f5] py-4"
        >
          <div className="elq-marquee-track font-mono text-xs uppercase tracking-[0.16em] text-[#525252]">
            {[0, 1].map((dup) => (
              <ul key={dup} aria-hidden={dup === 1} className="flex items-center gap-10 pr-10">
                {MARQUEE_NODES.map((node) => (
                  <li key={`${dup}-${node}`} className="flex items-center gap-10 whitespace-nowrap">
                    <span>{node}</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0d0d0c]/30" />
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>

        {/* Section 2: Scroll-Scrubbed Editorial Thesis ("Swarm Mandate") + Drifting Agent Cursors */}
        <section
          id="mandate"
          aria-label="Swarm mandate"
          className="overflow-x-clip bg-[#f5f5f5] py-20 text-[#0d0d0c] md:py-36"
        >
          <div className="elq-container">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-12 md:gap-12">
              <ScrollScrub fromX={-90} fromY={0} className="md:col-span-4">
                <p className="elq-eyebrow">Why it matters</p>
                <p className="mt-3 text-sm text-[#525252]">
                  PS 02 · Disaster Logistics Coordination
                </p>

                {/* Floating Agent Cursor Badges (Inspired by Eloqwnt .hb__stage) */}
                <div className="mt-8 flex flex-wrap gap-2.5" aria-hidden="true">
                  <span className="elq-drift-a inline-flex items-center gap-1.5 rounded-full border border-[#0d0d0c]/15 bg-white px-3 py-1 text-xs font-medium text-[#0d0d0c] shadow-sm">
                    <span className="h-2 w-2 rounded-full bg-[#d9534f]" /> Hazard Agent
                  </span>
                  <span className="elq-drift-b inline-flex items-center gap-1.5 rounded-full border border-[#0d0d0c]/15 bg-white px-3 py-1 text-xs font-medium text-[#0d0d0c] shadow-sm">
                    <span className="h-2 w-2 rounded-full bg-[#3d8b6e]" /> Inventory Agent
                  </span>
                  <span className="elq-drift-b inline-flex items-center gap-1.5 rounded-full bg-[#0d0d0c] px-3 py-1 text-xs font-medium text-white shadow-sm">
                    <span className="h-2 w-2 rounded-full bg-[#e0f07d]" /> Safe Route
                  </span>
                  <span className="elq-drift-a inline-flex items-center gap-1.5 rounded-full border border-[#0d0d0c]/15 bg-[#7993a0]/20 px-3 py-1 text-xs font-medium text-[#0d0d0c]">
                    Gemini Dispatch
                  </span>
                </div>
              </ScrollScrub>
              <ScrollScrub fromX={90} fromY={24} className="md:col-span-8">
                <ScrubbedHeading
                  text="In active flood and storm zones, dispatch blind spots cost lives."
                  className="text-3xl font-medium leading-[1.15] tracking-[-0.03em] text-[#0d0d0c] sm:text-4xl lg:text-[3.25rem]"
                />
                <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#525252] sm:text-lg">
                  ReliefSwarm replaces fragmented spreadsheets and manual routing with one
                  auditable swarm loop: scanning real-time environmental risk, pairing
                  closest verified depots, computing safe detour corridors, and logging
                  every decision with Gemini 2.5 Flash.
                </p>
              </ScrollScrub>
            </div>
          </div>
        </section>

        {/* Section 3: Atmospheric Horizon Bridge + Cursor-Following Peek List */}
        <section
          id="capabilities"
          aria-label="Swarm agent capabilities"
          className="elq-horizon-bridge overflow-x-clip py-20 text-[#0d0d0c] md:py-32"
        >
          <div className="elq-container">
            <ScrollScrub fromY={60} fromScale={0.96}>
              <div className="mb-12 flex flex-col justify-between gap-6 md:flex-row md:items-end">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#0d0d0c]/70">
                    Across every corridor
                  </p>
                  <ScrubbedHeading
                    text="Four specialized agents."
                    className="mt-3 text-3xl font-medium leading-[1.12] tracking-[-0.03em] text-[#0d0d0c] sm:text-5xl"
                  />
                </div>
                <p className="max-w-md text-sm leading-relaxed text-[#404040] sm:text-base">
                  Hover or hold cursor over any stage to inspect live protocol telemetry.
                </p>
              </div>
            </ScrollScrub>

            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14">
              <ScrollScrub
                fromX={-100}
                fromY={20}
                className="relative lg:col-span-7"
              >
                {/* Floating Cursor-Following Peek Card (inspired by Eloqwnt _2kuTPa_peek) */}
                {hoveredStage !== null && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none fixed z-40 hidden w-56 rounded-xl border border-white/15 bg-[#0d0d0c]/95 p-3.5 text-white shadow-2xl backdrop-blur-md transition-transform duration-150 md:block"
                    style={{
                      left: peekPos.x + 22,
                      top: peekPos.y - 36,
                      transform: "rotate(1.5deg)",
                    }}
                  >
                    <p className="font-mono text-[10px] uppercase tracking-widest text-[#e0f07d]">
                      STAGE {AGENT_STAGES[hoveredStage].code} // {AGENT_STAGES[hoveredStage].tag}
                    </p>
                    <p className="mt-1 text-xs font-medium text-white">
                      {AGENT_STAGES[hoveredStage].metric}
                    </p>
                  </div>
                )}

                <div
                  className="elq-list border-b border-[#0d0d0c]/15"
                  onMouseMove={(e) => setPeekPos({ x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => setHoveredStage(null)}
                >
                  {AGENT_STAGES.map((stage, idx) => {
                    const active = idx === selectedStage;
                    return (
                      <button
                        key={stage.code}
                        type="button"
                        onClick={() => setSelectedStage(idx)}
                        onMouseEnter={() => {
                          setSelectedStage(idx);
                          setHoveredStage(idx);
                        }}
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
              </ScrollScrub>

              {/* Live Protocol Inspector Card with Scroll Parallax + Cursor Tilt */}
              <ScrollScrub fromX={100} fromY={30} className="lg:col-span-5">
                <ScrollParallax speedY={-26}>
                  <CursorTiltCard>
                    <div
                      key={activeStage.code}
                      className="elq-card elq-tab-panel flex h-full flex-col justify-between p-7 sm:p-8"
                    >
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
                          className="group inline-flex items-center gap-2 text-sm font-medium text-[#0d0d0c]"
                        >
                          <SlotRollText text="Open Console" />
                          <ArrowSwap />
                        </button>
                      </div>
                    </div>
                  </CursorTiltCard>
                </ScrollParallax>
              </ScrollScrub>
            </div>
          </div>
        </section>

        {/* Section 4: Scroll-Scrubbed Left/Right Architecture Proof Cards + Interactive Slide Deck */}
        <section
          id="architecture"
          aria-label="Operational architecture"
          className="overflow-x-clip bg-[#f5f5f5] py-20 text-[#0d0d0c] md:py-32"
        >
          <div className="elq-container">
            <ScrollScrub fromY={50}>
              <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="elq-eyebrow">System architecture</p>
                  <ScrubbedHeading
                    text="Built for real-time reliability."
                    className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#0d0d0c] sm:text-4xl"
                  />
                </div>
                <MagneticWrap strength={7}>
                  <button
                    type="button"
                    onClick={() => onOpenAuth("login")}
                    className="elq-btn-outline group"
                  >
                    <SlotRollText text="Inspect Live Dashboard" />
                    <ArrowSwap />
                  </button>
                </MagneticWrap>
              </div>
            </ScrollScrub>

            <div className="elq-field grid grid-cols-1 gap-5 sm:grid-cols-2">
              {PROOF_CARDS.map((card, idx) => (
                <ScrollScrub
                  key={card.title}
                  fromX={idx % 2 === 0 ? -110 : 110}
                  fromY={40}
                  fromRotate={idx % 2 === 0 ? -1.5 : 1.5}
                >
                  <CursorTiltCard className="h-full">
                    <article className="elq-tile elq-card flex h-full flex-col justify-between p-7 sm:p-9">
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
                  </CursorTiltCard>
                </ScrollScrub>
              ))}
            </div>

            {/* Animated Interactive Slide Deck (Field Dispatch Highlights) */}
            <ScrollScrub fromY={70} fromScale={0.94} className="mt-16">
              <CursorTiltCard>
                <div
                  onMouseEnter={() => setSlidePaused(true)}
                  onMouseLeave={() => setSlidePaused(false)}
                  className="rounded-2xl border border-[#0d0d0c]/10 bg-white p-6 sm:p-9"
                >
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#0d0d0c]/10 pb-4">
                  <div>
                    <p className="elq-eyebrow">Field Dispatch Slides</p>
                    <p className="mt-1 font-mono text-xs text-[#737373]">
                      0{activeSlide + 1} / 0{DISPATCH_STORIES.length} · Auto-advancing showcase
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSlide(
                          (s) => (s - 1 + DISPATCH_STORIES.length) % DISPATCH_STORIES.length
                        )
                      }
                      aria-label="Previous slide"
                      className="rounded-full border border-[#0d0d0c]/20 p-2 text-[#0d0d0c] transition-colors hover:border-[#0d0d0c] hover:bg-[#f5f5f5]"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSlide((s) => (s + 1) % DISPATCH_STORIES.length)
                      }
                      aria-label="Next slide"
                      className="rounded-full border border-[#0d0d0c]/20 p-2 text-[#0d0d0c] transition-colors hover:border-[#0d0d0c] hover:bg-[#f5f5f5]"
                    >
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="overflow-hidden">
                  <div
                    className="flex transition-transform duration-700 ease-editorial"
                    style={{ transform: `translate3d(-${activeSlide * 100}%, 0, 0)` }}
                  >
                    {DISPATCH_STORIES.map((story) => (
                      <article key={story.tag} className="w-full shrink-0 pr-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span className="font-mono text-xs uppercase tracking-widest text-[#737373]">
                            {story.tag}
                          </span>
                          <span className="rounded-full bg-[#0d0d0c] px-3.5 py-1 text-xs font-medium text-white">
                            {story.metric}
                          </span>
                        </div>
                        <p className="mt-5 max-w-3xl text-2xl font-medium leading-[1.25] tracking-[-0.025em] text-[#0d0d0c] sm:text-3xl">
                          &ldquo;{story.quote}&rdquo;
                        </p>
                        <p className="mt-5 text-xs font-medium uppercase tracking-wider text-[#737373]">
                          — {story.author}
                        </p>
                      </article>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex gap-2">
                  {DISPATCH_STORIES.map((story, idx) => (
                    <button
                      key={story.tag}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`Show slide ${idx + 1}: ${story.tag}`}
                      className={`h-1.5 rounded-full transition-all duration-500 ${
                        idx === activeSlide
                          ? "w-10 bg-[#0d0d0c]"
                          : "w-3 bg-[#0d0d0c]/20 hover:bg-[#0d0d0c]/45"
                      }`}
                    />
                  ))}
                </div>
              </div>
              </CursorTiltCard>
            </ScrollScrub>
          </div>
        </section>

        {/* Section 5: Dark Contrast Monolith with Pointer-Reactive Matrix Grid */}
        <section
          id="method"
          aria-label="Swarm execution method"
          className="dark-surface relative overflow-hidden bg-[#0d0d0c] py-24 text-white md:py-36"
        >
          <div className="elq-container relative z-10">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <SlideIn direction="left" className="lg:col-span-7">
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#a2a4a6]">
                  Swarm Method
                </p>
                <ScrubbedHeading
                  dark
                  text="Turning live hazard telemetry into verified delivery routes."
                  className="mt-4 text-3xl font-medium leading-[1.12] tracking-[-0.03em] text-white sm:text-5xl"
                />
                <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#a2a4a6] sm:text-lg">
                  Every relief request passes through four deterministic and AI-assisted
                  verification stages before inventory is deducted or a vehicle is dispatched.
                </p>
              </SlideIn>

              <SlideIn direction="right" delayMs={120} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 lg:col-span-5">
                <div className="mb-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider text-[#a2a4a6]">
                  <span>Corridor Sensor Grid</span>
                  <span className="text-[#e0f07d]">Hover to probe</span>
                </div>
                <InteractiveMatrix />
              </SlideIn>
            </div>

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
              ].map((item, idx) => (
                <SlideIn key={item.step} direction="up" delayMs={idx * 90}>
                  <span className="font-mono text-xs text-[#7993a0]">{item.step}</span>
                  <h3 className="mt-2 text-lg font-medium text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#a2a4a6]">{item.body}</p>
                </SlideIn>
              ))}
            </div>

            <SlideIn direction="up" delayMs={180} className="mt-12">
              <MagneticWrap strength={6}>
                <button
                  type="button"
                  onClick={() => onOpenAuth("login")}
                  className="elq-btn-light group"
                >
                  <SlotRollText text="Launch Command Center" />
                  <ArrowSwap />
                </button>
              </MagneticWrap>
            </SlideIn>
          </div>
        </section>

        {/* Section 6: Two Ways to Enter ("Access") */}
        <section
          id="access"
          aria-label="Operator access options"
          className="overflow-x-clip bg-[#f5f5f5] py-20 text-[#0d0d0c] md:py-32"
        >
          <div className="elq-container">
            <SlideIn direction="up">
              <div className="mb-12 max-w-2xl">
                <p className="elq-eyebrow">Operator access</p>
                <ScrubbedHeading
                  text="Two ways to enter."
                  className="mt-3 text-3xl font-medium tracking-[-0.03em] text-[#0d0d0c] sm:text-5xl"
                />
                <p className="mt-4 text-base text-[#525252]">
                  Authenticate via Supabase Email &amp; Password to unlock the interactive map,
                  your operator profile, live telemetry, and role-gated dispatch controls.
                </p>
              </div>
            </SlideIn>

            <div className="elq-field grid grid-cols-1 gap-6 md:grid-cols-2">
              <SlideIn direction="left" delayMs={80}>
                <div className="elq-tile elq-card flex h-full flex-col justify-between p-8 sm:p-10">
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
                    <MagneticWrap strength={5}>
                      <button
                        type="button"
                        onClick={() => onOpenAuth("login")}
                        className="elq-btn-dark group"
                      >
                        <SlotRollText text="Sign In" />
                        <ArrowSwap />
                      </button>
                    </MagneticWrap>
                  </div>
                </div>
              </SlideIn>

              <SlideIn direction="right" delayMs={160}>
                <div className="elq-tile elq-card flex h-full flex-col justify-between bg-[#ebebea]/60 p-8 sm:p-10">
                  <div>
                    <span className="font-mono text-xs uppercase tracking-widest text-[#737373]">
                      New Deployment Team
                    </span>
                    <h3 className="mt-3 text-2xl font-medium tracking-[-0.02em] text-[#0d0d0c]">
                      Create Operator Profile
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#525252]">
                      Register with your name, organization, operational title, and station so
                      your profile appears directly inside your Command Center dashboard.
                    </p>
                  </div>
                  <div className="mt-8">
                    <MagneticWrap strength={5}>
                      <button
                        type="button"
                        onClick={() => onOpenAuth("signup")}
                        className="elq-btn-outline group"
                      >
                        <SlotRollText text="Create Profile" />
                        <ArrowSwap />
                      </button>
                    </MagneticWrap>
                  </div>
                </div>
              </SlideIn>
            </div>
          </div>
        </section>

        {/* Pre-Footer Callout */}
        <section
          aria-label="Closing call to action"
          className="border-t border-[#0d0d0c]/10 bg-[#f5f5f5] py-20 text-[#0d0d0c] md:py-28"
        >
          <Reveal>
            <div className="elq-container flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="elq-eyebrow">Ready to coordinate</p>
                <ScrubbedHeading
                  text="Every convoy accounted for before it rolls."
                  className="mt-3 text-3xl font-medium leading-[1.12] tracking-[-0.03em] text-[#0d0d0c] sm:text-5xl"
                />
              </div>
              <MagneticWrap strength={6}>
                <button
                  type="button"
                  onClick={() => onOpenAuth("login")}
                  className="elq-btn-dark group"
                >
                  <SlotRollText text="Enter Command Center" />
                  <ArrowSwap />
                </button>
              </MagneticWrap>
            </div>
          </Reveal>
        </section>
      </main>

      {/* Eloqwnt-style Editorial Dark Footer with Back-to-top Slot-Roll */}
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
                      Create Profile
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
            <a
              href="#top"
              className="group inline-flex items-center gap-2 text-xs font-medium text-white"
            >
              <SlotRollText text="Back to top" />
              <ArrowUp
                className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-1"
                aria-hidden="true"
              />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
