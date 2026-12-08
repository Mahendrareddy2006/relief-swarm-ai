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
      // 0 when top enters 92% of viewport, 1 when top reaches 45% of viewport
      const raw = (vh * 0.92 - rect.top) / (vh * 0.47);
      setProgress(Math.max(0.15, Math.min(1, raw)));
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

/** IntersectionObserver reveal wrapper for section blocks. */
export function Reveal({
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
      { threshold: 0.08 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`elq-reveal ${
        visible ? "translate-y-0 opacity-100" : "translate-y-7 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}
