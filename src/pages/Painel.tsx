import { useMemo } from "react";
import type { Page } from "../types";
import { useStore } from "../lib/store";
import { money, monthLabel, monthsUntil } from "../lib/format";
import { budgetStatus, inMonth, lastMonths, spendByCategory, totals } from "../lib/summary";
import { simulateDebts } from "../lib/debt";
import { CategoryBars, MonthBars } from "../components/Charts";
import { Icon } from "../components/Icons";

export function Painel({ month, go, onAdd }: { month: string; go: (p: Page) => void; onAdd: () => void }) {
  const { data } = useStore();
  const t = useMemo(() => totals(inMonth(data.transactions, month)), [data, month]);
  const cats = useMemo(() => spendByCategory(data, month), [data, month]);
  const history = useMemo(() => lastMonths(data, month), [data, month]);
  const alerts = data.budgets
    .map((b) => {
      const spent = cats.find((c) => c.id === b.categoryId)?.value ?? 0;
      const name = data.categories.find((c) => c.id === b.categoryId)?.name ?? "";
      return { name, spent, limit: b.limit, status: budgetStatus(spent, b.limit) };
    })
    .filter((a) => a.status !== "ok");
  const debtTotal = data.debts.reduce((s, d) => s + d.balance, 0);
  const plan = data.debts.length ? simulateDebts(data.debts, data.debtExtra, data.debtStrategy) : null;
  const savingsRate = t.receitas > 0 ? t.saldo / t.receitas : null;

  if (data.transactions.length === 0 && data.goals.length === 0 && data.debts.length === 0) {
    return (
      <div className="empty-hero">
        <h2>Bem-vindo ao Aurion</h2>
        <p>Comece registrando o que entra e o que sai. Em poucos dias você já enxerga para onde vai o seu dinheiro.</p>
        <div className="actions center">
          <button className="btn primary" onClick={onAdd}>
            <Icon name="plus" size={18} /> Primeiro lançamento
          </button>
          <button className="btn ghost" onClick={() => go("importar")}>
            Importar extrato CSV
          </button>
        </div>
        <p className="muted small">Seus dados ficam salvos na sua conta e aparecem em qualquer aparelho em que você entrar.</p>
      </div>
    );
  }

  return (
    <div className="stack">
      <section className="tiles">
        <div className="tile">
          <span className="tile-label">Receitas</span>
          <strong className="tile-value">{money(t.receitas)}</strong>
        </div>
        <div className="tile">
          <span className="tile-label">Despesas</span>
          <strong className="tile-value">{money(t.despesas)}</strong>
        </div>
        <div className="tile">
          <span className="tile-label">Saldo do mês</span>
          <strong className={`tile-value ${t.saldo < 0 ? "neg" : "pos"}`}>{money(t.saldo)}</strong>
          {savingsRate !== null && (
            <span className="tile-sub">
              {t.saldo >= 0 ? `Sobrou ${Math.round(savingsRate * 100)}% da renda` : "Gastou mais do que ganhou"}
            </span>
          )}
        </div>
        <div className="tile">
          <span className="tile-label">Dívidas</span>
          <strong className="tile-value">{money(debtTotal)}</strong>
          {plan && (
            <span className="tile-sub">
              {plan.ok ? `Quitadas em ${plan.months} meses` : "Pagamento não cobre os juros"}
            </span>
          )}
        </div>
      </section>

      {alerts.length > 0 && (
        <section className="card alert-card">
          <h3>
            <Icon name="alert" size={18} /> Atenção ao orçamento
          </h3>
          <ul className="plain">
            {alerts.map((a) => (
              <li key={a.name}>
                <span className={`badge ${a.status}`}>{a.status === "over" ? "Estourou" : "Perto do limite"}</span>{" "}
                {a.name}: {money(a.spent)} de {money(a.limit)}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid2">
        <section className="card">
          <h3>Últimos 6 meses</h3>
          <MonthBars data={history} />
        </section>
        <section className="card">
          <div className="card-head">
            <h3>Gastos de {monthLabel(month, true)}</h3>
            <button className="link" onClick={() => go("lancamentos")}>
              Ver lançamentos
            </button>
          </div>
          {cats.length ? (
            <CategoryBars items={cats.slice(0, 8)} total={t.despesas} />
          ) : (
            <p className="muted">Nenhum gasto registrado neste mês.</p>
          )}
        </section>
      </div>

      {data.goals.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h3>Metas</h3>
            <button className="link" onClick={() => go("metas")}>
              Ver metas
            </button>
          </div>
          <ul className="plain goals-mini">
            {data.goals.slice(0, 4).map((g) => {
              const left = Math.max(0, g.target - g.saved);
              return (
                <li key={g.id}>
                  <strong>{g.name}</strong>
                  <span className="muted">
                    {money(g.saved)} de {money(g.target)}
                    {g.deadline && left > 0 ? ` · guardar ${money(left / monthsUntil(g.deadline))}/mês` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
