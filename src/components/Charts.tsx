import { useEffect, useRef, useState } from "react";
import { capitalize, money, moneyShort, monthLabel } from "../lib/format";

export interface MonthPoint {
  month: string;
  receitas: number;
  despesas: number;
}

/** Barras agrupadas: receitas x despesas por mês */
export function MonthBars({ data }: { data: MonthPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(480);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const e = entries[0];
      if (e) setW(Math.max(260, Math.round(e.contentRect.width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 220;
  const pad = { l: W < 400 ? 50 : 60, r: 4, t: 12, b: 26 };
  const max = Math.max(1, ...data.flatMap((d) => [d.receitas, d.despesas]));
  const nice = niceMax(max);
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const group = iw / data.length;
  const bw = Math.max(6, Math.min(28, (group - 14) / 2));
  const y = (v: number) => pad.t + ih - (v / nice) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * nice);
  const h = hover !== null ? data[hover] : null;

  return (
    <div className="chart">
      <div className="legend">
        <span><i className="swatch s1" /> Receitas</span>
        <span><i className="swatch s2" /> Despesas</span>
      </div>
      <div className="chart-wrap" ref={ref}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Receitas e despesas dos últimos meses">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className={t === 0 ? "axis" : "grid"} />
              <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="tick">
                {moneyShort(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = pad.l + group * i + group / 2;
            return (
              <g key={d.month} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(i)}>
                <rect x={pad.l + group * i} y={pad.t} width={group} height={ih} className={hover === i ? "hit on" : "hit"} />
                <Bar x={cx - bw - 1} w={bw} y={y(d.receitas)} base={y(0)} cls="s1" />
                <Bar x={cx + 1} w={bw} y={y(d.despesas)} base={y(0)} cls="s2" />
                <text x={cx} y={H - 8} textAnchor="middle" className="tick">
                  {monthLabel(d.month)}
                </text>
              </g>
            );
          })}
        </svg>
        {h && (
          <div className="tooltip" style={{ left: `${Math.min(82, Math.max(18, ((pad.l + group * hover! + group / 2) / W) * 100))}%` }}>
            <strong>{capitalize(monthLabel(h.month, true))}</strong>
            <span><i className="swatch s1" /> Receitas {money(h.receitas)}</span>
            <span><i className="swatch s2" /> Despesas {money(h.despesas)}</span>
            <span className="muted">Saldo {money(h.receitas - h.despesas)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/** Barra com topo arredondado (4px) ancorada na base */
function Bar({ x, w, y, base, cls }: { x: number; w: number; y: number; base: number; cls: string }) {
  const hgt = base - y;
  if (hgt <= 0.5) return null;
  const r = Math.min(4, hgt, w / 2);
  const d = `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${base} Z`;
  return <path d={d} className={`bar ${cls}`} />;
}

function niceMax(v: number): number {
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return step * exp;
}

/** Ranking horizontal de gastos por categoria (uma cor só: magnitude) */
export function CategoryBars({ items, total }: { items: { name: string; value: number }[]; total: number }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="hbars">
      {items.map((it) => (
        <li key={it.name} title={`${it.name}: ${money(it.value)}`}>
          <div className="hbar-label">
            <span>{it.name}</span>
            <span className="num">
              {money(it.value)} <small className="muted">{total ? Math.round((it.value / total) * 100) : 0}%</small>
            </span>
          </div>
          <div className="hbar-track">
            <div className="hbar-fill" style={{ width: `${(it.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Barra de progresso com estado (ok / atenção / estourado) sempre com rótulo */
export function Progress({ value, max, status }: { value: number; max: number; status?: "ok" | "warn" | "over" }) {
  const p = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`progress-fill ${status ?? "ok"}`} style={{ width: `${p * 100}%` }} />
    </div>
  );
}
