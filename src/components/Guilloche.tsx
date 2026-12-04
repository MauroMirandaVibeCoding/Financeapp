import { useMemo } from "react";

/**
 * Faixa de guilhochê (o desenho entrelaçado das cédulas), gerada por curvas polares.
 * Cada fio é uma onda em volta do centro; vários fios defasados formam a trama.
 */
function strand(cx: number, cy: number, base: number, amp: number, lobes: number, phase: number, steps = 1800) {
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = base + amp * Math.sin(lobes * t + phase);
    d += `${i ? "L" : "M"}${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t)).toFixed(1)}`;
  }
  return d + "Z";
}

interface Ring {
  base: number;
  amp: number;
  lobes: number;
  strands: number;
}

const RINGS: Ring[] = [
  { base: 298, amp: 20, lobes: 64, strands: 10 },
  { base: 232, amp: 17, lobes: 48, strands: 9 },
  { base: 168, amp: 13, lobes: 36, strands: 8 },
];

export function Guilloche({ className }: { className?: string | undefined }) {
  const paths = useMemo(
    () =>
      RINGS.flatMap((ring, ri) =>
        Array.from({ length: ring.strands }, (_, k) => ({
          key: `${ri}-${k}`,
          d: strand(350, 350, ring.base, ring.amp, ring.lobes, (k * Math.PI * 2) / ring.strands),
        })),
      ),
    [],
  );
  return (
    <svg className={className} viewBox="0 0 700 700" aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth="0.55">
        {paths.map((p) => (
          <path key={p.key} d={p.d} />
        ))}
        <circle cx="350" cy="350" r="342" strokeWidth="1.2" />
        <circle cx="350" cy="350" r="334" />
      </g>
    </svg>
  );
}

/** Marca do Aurion (moeda cunhada), para usar dentro do app */
export function AurionMark({ size = 36 }: { size?: number }) {
  return <img src="/favicon.svg" alt="" width={size} height={size} className="mark" />;
}
