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
  strength = 6,
  className = "",
}: {
  children: ReactNode;
  strength?: number;
  className?: string;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const ref = useRef<HTMLDivElement | null>(null);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    setOffset({ x: relX * strength, y: relY * strength });
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      className={`inline-block transition-transform duration-300 ease-editorial ${className}`}
      style={{
        transform: `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0)`,
      }}
    >
      {children}
    </div>
  );
}

/** Scroll-scrubbed word-by-word opacity reveal matching Eloqwnt's editorial headings. */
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
  const [progress, setProgress] = useState(0.35);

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
      const raw = (vh * 0.92 - rect.top) / (vh * 0.45);
      setProgress(Math.max(0.18, Math.min(1, raw)));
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
        const threshold = (idx / Math.max(1, words.length)) * 0.72;
        const wordOpacity = Math.max(
          dark ? 0.26 : 0.22,
          Math.min(1, (progress - threshold) / 0.28)
        );
        return (
          <span
            key={`${word}-${idx}`}
            aria-hidden="true"
            className="inline-block transition-opacity duration-150"
            style={{ opacity: wordOpacity, marginRight: "0.26em" }}
          >
            {word}
          </span>
        );
      })}
    </Tag>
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
        className={`h-full transition-[width] duration-100 ease-out ${
          dark ? "bg-white/80" : "bg-[#0d0d0c]"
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
      ? "translate3d(-48px, 0, 0)"
      : direction === "right"
      ? "translate3d(48px, 0, 0)"
      : direction === "scale"
      ? "translate3d(0, 32px, 0) scale(0.95)"
      : "translate3d(0, 44px, 0)";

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
      // -1 when below viewport, 0 at center, +1 above viewport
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
