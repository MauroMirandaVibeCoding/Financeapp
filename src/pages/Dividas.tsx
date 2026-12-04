import { useMemo, useState, type FormEvent } from "react";
import type { Debt } from "../types";
import { useStore } from "../lib/store";
import { addMonths, currentMonth, money, monthLabel, parseMoney, uid } from "../lib/format";
import { simulateDebts, sortDebts } from "../lib/debt";
import { Icon } from "../components/Icons";
import { Modal } from "../components/Modal";

export function Dividas() {
  const { data, update } = useStore();
  const [editing, setEditing] = useState<Debt | "new" | null>(null);
  const [paying, setPaying] = useState<Debt | null>(null);
  const [extraDraft, setExtraDraft] = useState<string | null>(null);

  const plan = useMemo(
    () => (data.debts.length ? simulateDebts(data.debts, data.debtExtra, data.debtStrategy) : null),
    [data.debts, data.debtExtra, data.debtStrategy],
  );
  const other = useMemo(
    () =>
      data.debts.length
        ? simulateDebts(data.debts, data.debtExtra, data.debtStrategy === "avalanche" ? "bola-de-neve" : "avalanche")
        : null,
    [data.debts, data.debtExtra, data.debtStrategy],
  );
  const ordered = sortDebts(data.debts, data.debtStrategy);
  const total = data.debts.reduce((s, d) => s + d.balance, 0);
  const minTotal = data.debts.reduce((s, d) => s + d.minPayment, 0);
  const startMonth = currentMonth();

  function remove(id: string) {
    if (!confirm("Excluir esta dívida?")) return;
    update((d) => ({ ...d, debts: d.debts.filter((x) => x.id !== id) }));
  }

  function saveExtra(raw: string) {
    const v = raw.trim() ? Math.abs(parseMoney(raw)) : 0;
    update((d) => ({ ...d, debtExtra: Number.isNaN(v) ? 0 : v }));
    setExtraDraft(null);
  }

  return (
    <div className="stack">
      <div className="filters">
        <p className="muted grow">Cadastre cartão, empréstimos e financiamentos para ver em quanto tempo você fica livre.</p>
        <button className="btn primary" onClick={() => setEditing("new")}>
          <Icon name="plus" size={18} /> Nova dívida
        </button>
      </div>

      {data.debts.length === 0 ? (
        <div className="card">
          <p className="muted">Nenhuma dívida cadastrada. Se não tem dívidas, ótimo: foque nas metas.</p>
        </div>
      ) : (
        <>
          <section className="tiles">
            <div className="tile">
              <span className="tile-label">Total devido</span>
              <strong className="tile-value">{money(total)}</strong>
            </div>
            <div className="tile">
              <span className="tile-label">Pagamento mensal</span>
              <strong className="tile-value">{money(minTotal + data.debtExtra)}</strong>
              <span className="tile-sub">
                mínimos {money(minTotal)} + extra {money(data.debtExtra)}
              </span>
            </div>
            <div className="tile">
              <span className="tile-label">Livre das dívidas</span>
              <strong className="tile-value">
                {plan?.ok ? monthLabel(addMonths(startMonth, plan.months), true) : "—"}
              </strong>
              <span className="tile-sub">
                {plan?.ok ? `${plan.months} meses · juros ${money(plan.totalInterest)}` : "Pagamento não cobre os juros"}
              </span>
            </div>
          </section>

          <section className="card">
            <h3>Estratégia</h3>
            <div className="segmented wide" role="radiogroup" aria-label="Estratégia">
              <button
                className={data.debtStrategy === "avalanche" ? "on" : ""}
                onClick={() => update((d) => ({ ...d, debtStrategy: "avalanche" }))}
              >
                Avalanche
                <small>maior juro primeiro</small>
              </button>
              <button
                className={data.debtStrategy === "bola-de-neve" ? "on" : ""}
                onClick={() => update((d) => ({ ...d, debtStrategy: "bola-de-neve" }))}
              >
                Bola de neve
                <small>menor saldo primeiro</small>
              </button>
            </div>
            <label className="extra-input">
              Valor extra por mês para as dívidas (R$)
              <input
                inputMode="decimal"
                value={extraDraft ?? (data.debtExtra ? data.debtExtra.toFixed(2).replace(".", ",") : "")}
                placeholder="0,00"
                onChange={(e) => setExtraDraft(e.target.value)}
                onBlur={(e) => saveExtra(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              />
            </label>
            {plan?.ok && other?.ok && Math.abs(other.totalInterest - plan.totalInterest) > 1 && (
              <p className="small muted">
                Com a {data.debtStrategy === "avalanche" ? "bola de neve" : "avalanche"} você pagaria{" "}
                {money(other.totalInterest)} de juros em {other.months} meses (
                {other.totalInterest > plan.totalInterest ? "mais caro" : "mais barato"}).
              </p>
            )}
            {plan && !plan.ok && (
              <p className="error">
                Com esses pagamentos a dívida não termina: os juros crescem mais rápido. Aumente o valor extra ou
                renegocie as taxas.
              </p>
            )}
          </section>

          <section className="card">
            <h3>Ordem de pagamento</h3>
            <ol className="debt-list">
              {ordered.map((d, i) => {
                const p = plan?.order.find((o) => o.id === d.id);
                return (
                  <li key={d.id}>
                    <span className="debt-rank">{i + 1}</span>
                    <div className="tx-main">
                      <strong>{d.name}</strong>
                      <span className="muted small">
                        {money(d.balance)} · {d.rate.toLocaleString("pt-BR")}% a.m. · mínimo {money(d.minPayment)}
                      </span>
                      {p && Number.isFinite(p.payoffMonth) && (
                        <span className="small">
                          Quitada em {monthLabel(addMonths(startMonth, p.payoffMonth), true)}
                        </span>
                      )}
                    </div>
                    <div className="tx-actions">
                      <button className="btn ghost sm" onClick={() => setPaying(d)}>
                        Pagar
                      </button>
                      <button className="icon-btn" onClick={() => setEditing(d)} aria-label="Editar">
                        <Icon name="edit" size={18} />
                      </button>
                      <button className="icon-btn" onClick={() => remove(d.id)} aria-label="Excluir">
                        <Icon name="trash" size={18} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="small muted">
              Pague o mínimo de todas e coloque todo o valor extra na primeira da lista. Quando ela acabar, o valor dela
              passa para a próxima.
            </p>
          </section>
        </>
      )}
      {editing && <DebtForm initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {paying && <PayForm debt={paying} onClose={() => setPaying(null)} />}
    </div>
  );
}

function DebtForm({ initial, onClose }: { initial?: Debt | undefined; onClose: () => void }) {
  const { update } = useStore();
  const fmt = (n?: number) => (n === undefined ? "" : String(n).replace(".", ","));
  const [name, setName] = useState(initial?.name ?? "");
  const [balance, setBalance] = useState(fmt(initial?.balance));
  const [rate, setRate] = useState(fmt(initial?.rate));
  const [minPayment, setMin] = useState(fmt(initial?.minPayment));
  const [error, setError] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const b = Math.abs(parseMoney(balance));
    const r = rate.trim() ? Math.abs(parseMoney(rate)) : 0;
    const m = Math.abs(parseMoney(minPayment));
    if (!name.trim()) return setError("Dê um nome para a dívida.");
    if (Number.isNaN(b) || !b) return setError("Informe o saldo devedor.");
    if (Number.isNaN(r)) return setError("Taxa de juros inválida.");
    if (Number.isNaN(m) || !m) return setError("Informe a parcela ou pagamento mínimo.");
    const debt: Debt = { id: initial?.id ?? uid(), name: name.trim(), balance: b, rate: r, minPayment: m };
    update((d) => ({ ...d, debts: initial ? d.debts.map((x) => (x.id === debt.id ? debt : x)) : [...d.debts, debt] }));
    onClose();
  }

  return (
    <Modal title={initial ? "Editar dívida" : "Nova dívida"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          Nome
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Cartão Nubank" autoFocus />
        </label>
        <label>
          Saldo devedor hoje (R$)
          <input inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0,00" />
        </label>
        <div className="row2">
          <label>
            Juros ao mês (%)
            <input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="Ex.: 2,5" />
          </label>
          <label>
            Parcela / mínimo (R$)
            <input inputMode="decimal" value={minPayment} onChange={(e) => setMin(e.target.value)} placeholder="0,00" />
          </label>
        </div>
        <p className="small muted">
          A taxa mensal aparece no contrato ou na fatura (CET). Rotativo do cartão costuma passar de 10% ao mês.
        </p>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary">Salvar</button>
        </div>
      </form>
    </Modal>
  );
}

function PayForm({ debt, onClose }: { debt: Debt; onClose: () => void }) {
  const { update } = useStore();
  const [value, setValue] = useState(debt.minPayment.toFixed(2).replace(".", ","));
  function submit(e: FormEvent) {
    e.preventDefault();
    const v = Math.abs(parseMoney(value));
    if (!v || Number.isNaN(v)) return;
    update((d) => ({
      ...d,
      debts: d.debts.map((x) => (x.id === debt.id ? { ...x, balance: Math.max(0, Math.round((x.balance - v) * 100) / 100) } : x)),
    }));
    onClose();
  }
  return (
    <Modal title={`Pagamento: ${debt.name}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          Valor pago (R$)
          <input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
        </label>
        <p className="small muted">Abate do saldo devedor. Se preferir, edite a dívida e informe o saldo atualizado do banco.</p>
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary">Registrar</button>
        </div>
      </form>
    </Modal>
  );
}
