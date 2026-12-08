import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";

/** Dual-SVG sliding arrow swap matching Eloqwnt's link/CTA signature. */
export function ArrowSwap({ className = "" }: { className?: string }) {
  return (
    <span className={`elq-arrow-box ${className}`} aria-hidden="true">
      <ArrowRight className="elq-arrow-primary h-4 w-4" />
      <ArrowRight className="elq-arrow-secondary h-4 w-4" />
    </span>
  );
}

/** Vertical slot-roll text hover matching Eloqwnt's nav and back-to-top links. */
export function SlotRollText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <span className={`elq-slot-wrap ${className}`}>
      <span className="elq-slot-top">{text}</span>
      <span className="elq-slot-bottom" aria-hidden="true">
        {text}
      </span>
    </span>
  );
}

/** Subtle pointer-following magnetic micro-pull wrapper for primary CTAs. */
export function MagneticWrap({
  children,
  strength = 8,
  className = "",
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0, held: false });
  const ref = useRef<HTMLDivElement | null>(null);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    setOffset((prev) => ({ ...prev, x: relX * strength, y: relY * strength }));
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0, held: false })}
      onPointerDown={() => setOffset((prev) => ({ ...prev, held: true }))}
      onPointerUp={() => setOffset((prev) => ({ ...prev, held: false }))}
      className={`inline-block transition-transform duration-300 ease-editorial ${className}`}
      style={{
        transform: `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0) scale(${
          offset.held ? 0.96 : 1
        })`,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Interactive 3D tilt + cursor-spotlight + press-and-hold kinetic wrapper.
 * Moves smoothly as cursor hovers/tracks and responds when cursor holds down.
 */
export function CursorTiltCard({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 50,
    hover: false,
    held: false,
  });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 7;
    const rx = (0.5 - py) * 7;
    setState((prev) => ({
      ...prev,
      rx,
      ry,
      gx: px * 100,
      gy: py * 100,
      hover: true,
    }));
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerEnter={() => setState((prev) => ({ ...prev, hover: true }))}
      onPointerLeave={() =>
        setState({ rx: 0, ry: 0, gx: 50, gy: 50, hover: false, held: false })
      }
      onPointerDown={() => setState((prev) => ({ ...prev, held: true }))}
      onPointerUp={() => setState((prev) => ({ ...prev, held: false }))}
      className={`relative transition-transform duration-300 ease-editorial ${className}`}
      style={{
        transform: `perspective(900px) rotateX(${state.rx.toFixed(2)}deg) rotateY(${state.ry.toFixed(
          2
        )}deg) scale(${state.held ? 0.975 : state.hover ? 1.012 : 1})`,
      }}
    >
      {children}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
        style={{
          opacity: state.hover ? 1 : 0,
          background: `radial-gradient(320px circle at ${state.gx}% ${state.gy}%, rgba(121, 147, 160, 0.14), transparent 70%)`,
        }}
      />
    </div>
  );
}

/**
 * Scroll-scrubbed word-by-word rise & opacity reveal tied directly to scroll position.
 */
export function ScrubbedHeading({
  text,
  as = "h2",
  className = "",
  dark = false,
}: {
  text: string;
  as?: "h2" | "h3";
  className?: string;
  dark?: boolean;
}) {
  const containerRef = useRef<HTMLHeadingElement | null>(null);
  const [progress, setProgress] = useState(0.4);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return;
    }

    let raf = 0;
    const update = () => {
      raf = 0;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const raw = (vh * 0.96 - rect.top) / (vh * 0.52);
      setProgress(Math.max(0.05, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const words = text.split(" ");
  const Tag = as;

  return (
    <Tag ref={containerRef} className={className} aria-label={text}>
      {words.map((word, idx) => {
        const threshold = (idx / Math.max(1, words.length)) * 0.65;
        const wordProg = Math.max(0, Math.min(1, (progress - threshold) / 0.35));
        const wordOpacity = Math.max(dark ? 0.22 : 0.18, wordProg);
        const shiftY = (1 - wordProg) * 14;
        return (
          <span
            key={`${word}-${idx}`}
            aria-hidden="true"
            className="inline-block"
            style={{
              opacity: wordOpacity,
              transform: `translate3d(0, ${shiftY.toFixed(1)}px, 0)`,
              marginRight: "0.26em",
              willChange: "opacity, transform",
            }}
          >
            {word}
          </span>
        );
      })}
    </Tag>
  );
}

/**
 * True pixel-by-pixel scroll-scrubbed slide transition (mirrors Eloqwnt's vw/vh scroll glides).
 * Elements physically glide horizontally/vertically and scale smoothly as you scroll!
 */
export function ScrollScrub({
  children,
  fromX = 0,
  fromY = 48,
  fromScale = 0.97,
  fromRotate = 0,
  className = "",
}: {
  children: ReactNode;
  fromX?: number;
  fromY?: number;
  fromScale?: number;
  fromRotate?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [p, setP] = useState(1);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setP(1);
      return;
    }

    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      // Start sliding when top enters 98% viewport, settle at 52% viewport
      const raw = (vh * 0.98 - rect.top) / (vh * 0.46);
      const clamped = Math.max(0, Math.min(1, raw));
      // Smooth ease-out curve
      const eased = 1 - Math.pow(1 - clamped, 2.2);
      setP(eased);
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  const inv = 1 - p;
  const tx = fromX * inv;
  const ty = fromY * inv;
  const sc = fromScale + (1 - fromScale) * p;
  const rot = fromRotate * inv;
  const op = 0.15 + 0.85 * p;

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: op,
        transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${sc.toFixed(
          4
        )}) rotate(${rot.toFixed(2)}deg)`,
        willChange: "opacity, transform",
      }}
    >
      {children}
    </div>
  );
}

/** Thin top scroll-progress indicator bar reacting smoothly to vertical scroll. */
export function ScrollProgressBar({ dark = false }: { dark?: boolean }) {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setPct(max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0);
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] bg-transparent"
    >
      <div
        className={`h-full transition-[width] duration-75 ease-out ${
          dark ? "bg-white/85" : "bg-[#0d0d0c]"
        }`}
        style={{ width: `${pct.toFixed(1)}%` }}
      />
    </div>
  );
}

/** Directional scroll-triggered slide entrance for cards and sections. */
export function SlideIn({
  children,
  direction = "up",
  delayMs = 0,
  once = false,
  className = "",
}: {
  children: ReactNode;
  direction?: "up" | "left" | "right" | "scale";
  delayMs?: number;
  once?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (
      !el ||
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.disconnect();
          } else if (!once) {
            setVisible(false);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [once]);

  const hiddenTransform =
    direction === "left"
      ? "translate3d(-54px, 0, 0)"
      : direction === "right"
      ? "translate3d(54px, 0, 0)"
      : direction === "scale"
      ? "translate3d(0, 36px, 0) scale(0.94)"
      : "translate3d(0, 48px, 0)";

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translate3d(0, 0, 0) scale(1)" : hiddenTransform,
        transition: `opacity 760ms cubic-bezier(0.16, 1, 0.3, 1) ${
          visible ? delayMs : 0
        }ms, transform 760ms cubic-bezier(0.16, 1, 0.3, 1) ${visible ? delayMs : 0}ms`,
        willChange: "opacity, transform",
      }}
    >
      {children}
    </div>
  );
}

/** Scroll-scrubbed horizontal/vertical slide offset relative to viewport scroll. */
export function ScrollParallax({
  children,
  speedY = 24,
  speedX = 0,
  className = "",
}: {
  children: ReactNode;
  speedY?: number;
  speedX?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [delta, setDelta] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const centered = ((vh * 0.5 - (rect.top + rect.height * 0.5)) / vh) * 1.4;
      const clamped = Math.max(-1, Math.min(1, centered));
      setDelta({ x: clamped * speedX, y: clamped * speedY });
    };

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [speedX, speedY]);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        transform: `translate3d(${delta.x.toFixed(1)}px, ${delta.y.toFixed(1)}px, 0)`,
      }}
    >
      {children}
    </div>
  );
}

/** Backwards-compatible alias for SlideIn up. */
export function Reveal({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <SlideIn direction="up" className={className}>
      {children}
    </SlideIn>
  );
}
