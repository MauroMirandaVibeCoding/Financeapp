import { useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { money, parseMoney } from "../lib/format";
import { budgetStatus, inMonth, spendByCategory, totals } from "../lib/summary";
import { Progress } from "../components/Charts";

const STATUS_LABEL = { ok: "Dentro", warn: "Perto do limite", over: "Estourou" } as const;

export function Orcamento({ month }: { month: string }) {
  const { data, update } = useStore();
  const spent = useMemo(() => spendByCategory(data, month), [data, month]);
  const income = useMemo(() => totals(inMonth(data.transactions, month)).receitas, [data, month]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const expenseCats = data.categories.filter((c) => c.type === "despesa");
  const totalLimit = data.budgets.reduce((s, b) => s + b.limit, 0);
  const totalSpent = spent.reduce((s, c) => s + c.value, 0);

  function setLimit(categoryId: string, raw: string) {
    const v = Math.abs(parseMoney(raw));
    update((d) => {
      const others = d.budgets.filter((b) => b.categoryId !== categoryId);
      return { ...d, budgets: !raw.trim() || !v || Number.isNaN(v) ? others : [...others, { categoryId, limit: v }] };
    });
    setDrafts((s) => {
      const n = { ...s };
      delete n[categoryId];
      return n;
    });
  }

  return (
    <div className="stack">
      <section className="tiles">
        <div className="tile">
          <span className="tile-label">Orçado no mês</span>
          <strong className="tile-value">{money(totalLimit)}</strong>
          {income > 0 && <span className="tile-sub">{Math.round((totalLimit / income) * 100)}% da renda do mês</span>}
        </div>
        <div className="tile">
          <span className="tile-label">Gasto até agora</span>
          <strong className="tile-value">{money(totalSpent)}</strong>
        </div>
      </section>
      <section className="card">
        <h3>Limite mensal por categoria</h3>
        <p className="muted small">
          Defina quanto quer gastar por mês em cada categoria. O limite vale para todos os meses. Deixe em branco para não
          acompanhar.
        </p>
        <ul className="budget-list">
          {expenseCats.map((c) => {
            const b = data.budgets.find((x) => x.categoryId === c.id);
            const s = spent.find((x) => x.id === c.id)?.value ?? 0;
            const status = b ? budgetStatus(s, b.limit) : "ok";
            const draft = drafts[c.id] ?? (b ? b.limit.toFixed(2).replace(".", ",") : "");
            return (
              <li key={c.id}>
                <div className="budget-top">
                  <strong>{c.name}</strong>
                  <label className="inline-input">
                    R$
                    <input
                      inputMode="decimal"
                      placeholder="sem limite"
                      value={draft}
                      onChange={(e) => setDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
                      onBlur={(e) => setLimit(c.id, e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                      aria-label={`Limite de ${c.name}`}
                    />
                  </label>
                </div>
                {b ? (
                  <>
                    <Progress value={s} max={b.limit} status={status} />
                    <div className="budget-meta small">
                      <span>
                        {money(s)} de {money(b.limit)}
                      </span>
                      <span className={`badge ${status}`}>
                        {STATUS_LABEL[status]}
                        {status !== "over" ? ` · resta ${money(b.limit - s)}` : ` · +${money(s - b.limit)}`}
                      </span>
                    </div>
                  </>
                ) : (
                  s > 0 && <div className="budget-meta small muted">Gasto no mês: {money(s)}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
