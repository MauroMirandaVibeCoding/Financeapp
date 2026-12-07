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

/** Linha do saldo previsto, com o menor ponto marcado e régua ao passar o dedo/mouse */
export function BalanceLine({ days, minDate }: { days: { date: string; balance: number }[]; minDate: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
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
  if (days.length < 2) return null;
  const H = 230;
  const pad = { l: W < 400 ? 52 : 64, r: 10, t: 14, b: 26 };
  const vals = days.map((d) => d.balance);
  let lo = Math.min(0, ...vals);
  let hi = Math.max(...vals);
  if (hi === lo) hi = lo + 1;
  const span = hi - lo;
  const negative = Math.min(...vals) < 0;
  // Com saldo sempre positivo o eixo começa no zero; com saldo negativo, ganha folga embaixo
  if (negative) lo -= span * 0.06;
  hi += span * 0.06;
  const x = (i: number) => pad.l + (i / (days.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const path = days.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.balance).toFixed(1)}`).join("");
  const area = `${path}L${x(days.length - 1).toFixed(1)},${y(Math.max(lo, 0)).toFixed(1)}L${x(0).toFixed(1)},${y(Math.max(lo, 0)).toFixed(1)}Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => lo + f * (hi - lo));
  const minIdx = days.findIndex((d) => d.date === minDate);
  const labelIdx = [0, Math.round((days.length - 1) / 3), Math.round(((days.length - 1) * 2) / 3), days.length - 1];
  const h = hover !== null ? days[hover] : null;
  const short = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

  function onMove(clientX: number, rect: DOMRect) {
    const px = ((clientX - rect.left) / rect.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (days.length - 1));
    setHover(Math.max(0, Math.min(days.length - 1, i)));
  }

  return (
    <div className="chart">
      <div className="chart-wrap" ref={ref}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label="Saldo previsto dia a dia"
          onMouseMove={(e) => onMove(e.clientX, e.currentTarget.getBoundingClientRect())}
          onTouchMove={(e) => e.touches[0] && onMove(e.touches[0].clientX, e.currentTarget.getBoundingClientRect())}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t, i) => (
            <g key={i}>
              <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="grid" />
              <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="tick">
                {moneyShort(t)}
              </text>
            </g>
          ))}
          {negative && <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} className="zero-line" />}
          <path d={area} className="line-area" />
          <path d={path} className="line" />
          {labelIdx.map((i) => (
            <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"} className="tick">
              {short(days[i]!.date)}
            </text>
          ))}
          {minIdx >= 0 && (
            <g>
              <circle cx={x(minIdx)} cy={y(days[minIdx]!.balance)} r={5} className="min-dot" />
            </g>
          )}
          {h && hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} className="crosshair" />
              <circle cx={x(hover)} cy={y(h.balance)} r={4.5} className="hover-dot" />
            </g>
          )}
        </svg>
        {h && hover !== null && (
          <div className="tooltip" style={{ left: `${Math.min(84, Math.max(16, (x(hover) / W) * 100))}%` }}>
            <strong>{dateLabelBR(h.date)}</strong>
            <span>Saldo {money(h.balance)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

const dateLabelBR = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
