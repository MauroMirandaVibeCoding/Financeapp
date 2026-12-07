import { useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { money, parseMoney } from "../lib/format";
import { budgetStatus, inMonth, spendByCategory, totals } from "../lib/summary";
import { Progress } from "../components/Charts";
import { Modal } from "../components/Modal";
import { suggestBudgets, type BudgetSuggestion } from "../lib/insights";

const STATUS_LABEL = { ok: "Dentro", warn: "Perto do limite", over: "Estourou" } as const;

export function Orcamento({ month }: { month: string }) {
  const { data, update, readOnly } = useStore();
  const spent = useMemo(() => spendByCategory(data, month), [data, month]);
  const income = useMemo(() => totals(inMonth(data.transactions, month)).receitas, [data, month]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [suggesting, setSuggesting] = useState(false);
  const suggestions = useMemo(() => suggestBudgets(data, month), [data, month]);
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
        <div className="card-head">
          <h3>Limite mensal por categoria</h3>
          {!readOnly && suggestions.length > 0 && (
            <button className="btn ghost sm" onClick={() => setSuggesting(true)}>
              Sugerir limites
            </button>
          )}
        </div>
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
      {suggesting && <SuggestModal items={suggestions} onClose={() => setSuggesting(false)} />}
    </div>
  );
}

function SuggestModal({ items, onClose }: { items: BudgetSuggestion[]; onClose: () => void }) {
  const { update } = useStore();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((i) => [i.categoryId, String(i.suggested)])),
  );
  const [chosen, setChosen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((i) => [i.categoryId, i.current === undefined])),
  );
  const count = items.filter((i) => chosen[i.categoryId]).length;

  function apply() {
    update((d) => {
      const next = [...d.budgets];
      for (const i of items) {
        if (!chosen[i.categoryId]) continue;
        const v = Math.abs(parseMoney(values[i.categoryId] ?? ""));
        if (!v || Number.isNaN(v)) continue;
        const idx = next.findIndex((b) => b.categoryId === i.categoryId);
        if (idx >= 0) next[idx] = { categoryId: i.categoryId, limit: v };
        else next.push({ categoryId: i.categoryId, limit: v });
      }
      return { ...d, budgets: next };
    });
    onClose();
  }

  return (
    <Modal title="Limites sugeridos" onClose={onClose}>
      <p className="small muted">
        Baseados na média do que você gastou nos últimos 3 meses. Ajuste os valores e marque os que quer usar; quem já
        tem limite vem desmarcado.
      </p>
      <ul className="suggest-list">
        {items.map((i) => (
          <li key={i.categoryId}>
            <label className="check">
              <input
                type="checkbox"
                checked={!!chosen[i.categoryId]}
                onChange={(e) => setChosen((c) => ({ ...c, [i.categoryId]: e.target.checked }))}
              />
              <span className="tx-main">
                <span className="tx-desc">{i.name}</span>
                <span className="muted small">
                  média {money(i.average)}
                  {i.current !== undefined ? `, limite atual ${money(i.current)}` : ""}
                </span>
              </span>
            </label>
            <label className="inline-input">
              R$
              <input
                inputMode="decimal"
                value={values[i.categoryId] ?? ""}
                onChange={(e) => setValues((v) => ({ ...v, [i.categoryId]: e.target.value }))}
                aria-label={`Limite sugerido para ${i.name}`}
              />
            </label>
          </li>
        ))}
      </ul>
      <div className="actions">
        <button className="btn ghost" onClick={onClose}>
          Cancelar
        </button>
        <button className="btn primary" disabled={!count} onClick={apply}>
          Usar {count} {count === 1 ? "limite" : "limites"}
        </button>
      </div>
    </Modal>
  );
}
