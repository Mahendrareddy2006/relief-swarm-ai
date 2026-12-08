import { useMemo, useState, type CSSProperties } from "react";

const COLS = 20;
const ROWS = 7;

interface CellDef {
  id: number;
  r: number;
  c: number;
  isCore: boolean;
  isTwinkle: boolean;
  dur: string;
  delay: string;
}

/**
 * Pointer-reactive tactical matrix inspired by Eloqwnt's Method grid.
 * Center cells form an illuminated swarm diamond; outer cells twinkle gently and react to hover proximity.
 */
export function InteractiveMatrix() {
  const [hotCoord, setHotCoord] = useState<[number, number] | null>(null);

  const cells = useMemo<CellDef[]>(() => {
    const out: CellDef[] = [];
    const midR = (ROWS - 1) / 2;
    const midC = (COLS - 1) / 2;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const dist = Math.abs(r - midR) + Math.abs(c - midC) * 0.55;
        const isCore = dist <= 2.4;
        const hash = (r * 31 + c * 17) % 11;
        out.push({
          id: r * COLS + c,
          r,
          c,
          isCore,
          isTwinkle: !isCore && hash < 4,
          dur: `${(4.2 + (hash % 5) * 0.85).toFixed(2)}s`,
          delay: `-${((r * 0.7 + c * 0.43) % 4.5).toFixed(2)}s`,
        });
      }
    }
    return out;
  }, []);

  return (
    <div
      aria-hidden="true"
      onMouseLeave={() => setHotCoord(null)}
      className="grid grid-cols-10 gap-1.5 sm:grid-cols-20 sm:gap-2"
      style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}
    >
      {cells.map((cell) => {
        const dRow = hotCoord ? Math.abs(hotCoord[0] - cell.r) : 99;
        const dCol = hotCoord ? Math.abs(hotCoord[1] - cell.c) : 99;
        const isHot = dRow === 0 && dCol === 0;
        const isWarm = !isHot && dRow <= 1 && dCol <= 1;

        const style: CSSProperties = {
          "--tw-dur": cell.dur,
          "--tw-delay": cell.delay,
        } as CSSProperties;

        let visualClass = "bg-white/10 opacity-20";
        if (isHot) {
          visualClass =
            "scale-125 bg-[#e0f07d] opacity-100 shadow-[0_0_0_2px_rgba(224,240,125,0.45)]";
        } else if (isWarm) {
          visualClass = "scale-105 bg-[#7993a0] opacity-75";
        } else if (cell.isCore) {
          visualClass = "elq-matrix-core bg-[#7993a0] opacity-80";
        } else if (cell.isTwinkle) {
          visualClass = "elq-matrix-twinkle bg-[#d4d4d4]";
        }

        return (
          <div
            key={cell.id}
            onMouseEnter={() => setHotCoord([cell.r, cell.c])}
            style={style}
            className={`elq-matrix-cell aspect-[4/3] w-full ${visualClass}`}
          />
        );
      })}
    </div>
  );
}
