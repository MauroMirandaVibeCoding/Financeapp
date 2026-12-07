import { useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { capitalize, dateLabel, money, monthLabel, pct } from "../lib/format";
import { totals } from "../lib/summary";
import { CategoryBars, MonthBars } from "../components/Charts";
import { Guilloche } from "../components/Guilloche";

export function Retrospectiva() {
  const { data } = useStore();
  const years = useMemo(() => {
    const set = new Set(data.transactions.map((t) => t.date.slice(0, 4)));
    set.add(String(new Date().getFullYear()));
    return [...set].sort().reverse();
  }, [data]);
  const [year, setYear] = useState(years[0] ?? String(new Date().getFullYear()));

  const r = useMemo(() => {
    const txs = data.transactions.filter((t) => t.date.startsWith(year));
    const t = totals(txs);
    const months = Array.from({ length: 12 }, (_, i) => {
      const m = `${year}-${String(i + 1).padStart(2, "0")}`;
      return { month: m, ...totals(txs.filter((x) => x.date.startsWith(m))) };
    });
    const active = months.filter((m) => m.receitas || m.despesas);
    const priciest = [...active].sort((a, b) => b.despesas - a.despesas)[0];
    const bestSave = [...active].sort((a, b) => b.saldo - a.saldo)[0];
    const byCat = new Map<string, number>();
    for (const x of txs) if (x.type === "despesa") byCat.set(x.categoryId, (byCat.get(x.categoryId) ?? 0) + x.amount);
    const cats = [...byCat.entries()]
      .map(([id, value]) => ({ name: data.categories.find((c) => c.id === id)?.name ?? "Sem categoria", value }))
      .sort((a, b) => b.value - a.value);
    const biggest = txs
      // Contas fixas ficam de fora: aqui interessam as compras do ano
      .filter((x) => x.type === "despesa" && !x.recurringId)
      .reduce<Map<string, { title: string; value: number; date: string }>>((map, x) => {
        // Parcelas de uma mesma compra contam como uma compra só
        const key = x.purchaseId ?? x.id;
        const title = x.purchaseId ? (data.cardPurchases.find((p) => p.id === x.purchaseId)?.description ?? x.description) : x.description;
        const prev = map.get(key);
        map.set(key, { title, value: (prev?.value ?? 0) + x.amount, date: prev && prev.date < x.date ? prev.date : x.date });
        return map;
      }, new Map());
    const top = [...biggest.values()].sort((a, b) => b.value - a.value).slice(0, 5);
    const interest = byCat.get("dividas") ?? 0;
    const onCard = txs.filter((x) => x.cardId).reduce((s, x) => s + x.amount, 0);
    const fixed = txs.filter((x) => x.recurringId && x.type === "despesa").reduce((s, x) => s + x.amount, 0);
    return { t, months, active, priciest, bestSave, cats, top, interest, onCard, fixed };
  }, [data, year]);

  const rate = r.t.receitas > 0 ? r.t.saldo / r.t.receitas : null;
  const avg = r.active.length ? r.t.despesas / r.active.length : 0;
  const empty = !r.active.length;

  return (
    <div className="stack">
      <div className="filters">
        <p className="muted grow">O seu ano em números, do primeiro ao último lançamento.</p>
        {years.length > 1 && (
          <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Ano">
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        )}
      </div>

      <section className="hero retro-hero">
        <Guilloche className="hero-guilloche" />
        <div className="hero-frame" />
        <div>
          <p className="hero-label">{empty ? `Seu ${year} ainda está começando` : `Em ${year}, você ${r.t.saldo >= 0 ? "guardou" : "gastou além do que entrou"}`}</p>
          <div className={`hero-figure ${r.t.saldo < 0 ? "neg-figure" : ""}`}>{money(Math.abs(r.t.saldo))}</div>
          {rate !== null && r.t.saldo > 0 && <p className="hero-note">{pct(rate)} de tudo o que entrou ficou com você</p>}
        </div>
        <div className="hero-stats">
          <div>
            <span>Entrou</span>
            <strong>{money(r.t.receitas)}</strong>
          </div>
          <div>
            <span>Saiu</span>
            <strong>{money(r.t.despesas)}</strong>
          </div>
          <div>
            <span>Gasto médio por mês</span>
            <strong>{money(avg)}</strong>
          </div>
        </div>
      </section>

      {!empty && (
        <>
          <section className="retro-facts">
            {r.priciest && r.priciest.despesas > 0 && (
              <div className="card">
                <span className="tile-label">Mês mais caro</span>
                <strong className="tile-value">{capitalize(monthLabel(r.priciest.month, true).replace(/ de \d+$/, ""))}</strong>
                <span className="tile-sub">{money(r.priciest.despesas)} em gastos</span>
              </div>
            )}
            {r.bestSave && r.bestSave.saldo > 0 && (
              <div className="card">
                <span className="tile-label">Mês em que mais guardou</span>
                <strong className="tile-value">{capitalize(monthLabel(r.bestSave.month, true).replace(/ de \d+$/, ""))}</strong>
                <span className="tile-sub">sobraram {money(r.bestSave.saldo)}</span>
              </div>
            )}
            {r.cats[0] && (
              <div className="card">
                <span className="tile-label">Onde mais gastou</span>
                <strong className="tile-value">{r.cats[0].name}</strong>
                <span className="tile-sub">
                  {money(r.cats[0].value)}, {pct(r.cats[0].value / (r.t.despesas || 1))} dos gastos
                </span>
              </div>
            )}
            <div className="card">
              <span className="tile-label">Juros e tarifas</span>
              <strong className={`tile-value ${r.interest > 0 ? "neg" : ""}`}>{money(r.interest)}</strong>
              <span className="tile-sub">{r.interest > 0 ? "dinheiro que foi embora sem comprar nada" : "nenhum juro registrado"}</span>
            </div>
            {r.onCard > 0 && (
              <div className="card">
                <span className="tile-label">No cartão de crédito</span>
                <strong className="tile-value">{money(r.onCard)}</strong>
                <span className="tile-sub">{pct(r.onCard / (r.t.despesas || 1))} dos gastos</span>
              </div>
            )}
            {r.fixed > 0 && (
              <div className="card">
                <span className="tile-label">Contas fixas</span>
                <strong className="tile-value">{money(r.fixed)}</strong>
                <span className="tile-sub">{pct(r.fixed / (r.t.despesas || 1))} dos gastos</span>
              </div>
            )}
          </section>

          <section className="card">
            <h3>Mês a mês</h3>
            <MonthBars data={r.months} />
          </section>

          <div className="grid2">
            <section className="card">
              <h3>Para onde foi o dinheiro</h3>
              <CategoryBars items={r.cats.slice(0, 8)} total={r.t.despesas} />
            </section>
            <section className="card">
              <h3>Maiores gastos</h3>
              <ol className="retro-top">
                {r.top.map((x, i) => (
                  <li key={`${x.title}-${i}`}>
                    <span className="debt-rank">{i + 1}</span>
                    <span className="tx-main">
                      <span className="tx-desc">{x.title}</span>
                      <span className="muted small">{dateLabel(x.date)}</span>
                    </span>
                    <strong className="num">{money(x.value)}</strong>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
