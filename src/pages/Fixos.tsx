import { useState, type FormEvent } from "react";
import type { Recurring, TxType } from "../types";
import { useCategoryName, useStore } from "../lib/store";
import { currentMonth, dateLabel, money, monthLabel, parseMoney, uid } from "../lib/format";
import { nextDate } from "../lib/recurring";
import { Icon } from "../components/Icons";
import { Modal } from "../components/Modal";
import { AccountSelect } from "../components/AccountSelect";

export function Fixos() {
  const { data, update } = useStore();
  const catName = useCategoryName();
  const [editing, setEditing] = useState<Recurring | "new" | null>(null);
  const list = [...data.recurring].sort((a, b) => Number(b.active) - Number(a.active) || a.day - b.day);
  const monthlyOut = data.recurring.filter((r) => r.active && r.type === "despesa").reduce((s, r) => s + r.amount, 0);
  const monthlyIn = data.recurring.filter((r) => r.active && r.type === "receita").reduce((s, r) => s + r.amount, 0);

  function toggle(r: Recurring) {
    update((d) => ({ ...d, recurring: d.recurring.map((x) => (x.id === r.id ? { ...x, active: !x.active } : x)) }));
  }
  function remove(r: Recurring) {
    if (!confirm(`Excluir "${r.description}"? Os meses já lançados continuam nos seus lançamentos.`)) return;
    update((d) => ({ ...d, recurring: d.recurring.filter((x) => x.id !== r.id) }));
  }

  return (
    <div className="stack">
      <div className="filters">
        <p className="muted grow">Salário, aluguel, internet, academia: cadastre uma vez e o Aurion lança todo mês.</p>
        <button className="btn primary" onClick={() => setEditing("new")}>
          <Icon name="plus" size={18} /> Nova conta fixa
        </button>
      </div>

      {data.recurring.length > 0 && (
        <section className="tiles">
          <div className="tile">
            <span className="tile-label">Entradas fixas por mês</span>
            <strong className="tile-value">{money(monthlyIn)}</strong>
          </div>
          <div className="tile">
            <span className="tile-label">Saídas fixas por mês</span>
            <strong className="tile-value">{money(monthlyOut)}</strong>
            {monthlyIn > 0 && <span className="tile-sub">{Math.round((monthlyOut / monthlyIn) * 100)}% das entradas fixas</span>}
          </div>
        </section>
      )}

      <section className="card">
        {list.length === 0 ? (
          <p className="muted">Nenhuma conta fixa ainda. Comece pelo salário e pelo aluguel.</p>
        ) : (
          <ul className="tx-list">
            {list.map((r) => {
              const next = nextDate(r);
              return (
                <li key={r.id} className={r.active ? "" : "paused"}>
                  <span className="day-badge" aria-label={`Dia ${r.day}`}>
                    {r.day}
                  </span>
                  <div className="tx-main">
                    <span className="tx-desc">{r.description}</span>
                    <span className="muted small">
                      {catName(r.categoryId)}
                      {r.active
                        ? next
                          ? `, próximo lançamento em ${dateLabel(next)}`
                          : ", encerrada"
                        : ", pausada"}
                      {r.endMonth ? ` (até ${monthLabel(r.endMonth, true)})` : ""}
                    </span>
                  </div>
                  <span className={`num ${r.type === "receita" ? "pos" : ""}`}>
                    {r.type === "receita" ? "+" : "−"} {money(r.amount)}
                  </span>
                  <div className="tx-actions">
                    <button className="btn ghost sm" onClick={() => toggle(r)}>
                      {r.active ? "Pausar" : "Retomar"}
                    </button>
                    <button className="icon-btn" onClick={() => setEditing(r)} aria-label="Editar">
                      <Icon name="edit" size={18} />
                    </button>
                    <button className="icon-btn" onClick={() => remove(r)} aria-label="Excluir">
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {editing && <RecurringForm initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function RecurringForm({ initial, onClose }: { initial?: Recurring | undefined; onClose: () => void }) {
  const { data, update } = useStore();
  const [type, setType] = useState<TxType>(initial?.type ?? "despesa");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [amount, setAmount] = useState(initial ? initial.amount.toFixed(2).replace(".", ",") : "");
  const [day, setDay] = useState(String(initial?.day ?? 5));
  const [startMonth, setStartMonth] = useState(initial?.startMonth ?? currentMonth());
  const [endMonth, setEndMonth] = useState(initial?.endMonth ?? "");
  const cats = data.categories.filter((c) => c.type === type);
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? cats[0]?.id ?? "");
  const [accountId, setAccountId] = useState(initial?.accountId ?? "");
  const [error, setError] = useState("");

  function changeType(t: TxType) {
    setType(t);
    setCategoryId(data.categories.find((c) => c.type === t)?.id ?? "");
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = Math.abs(parseMoney(amount));
    const d = Number(day);
    if (!description.trim()) return setError("Descreva a conta.");
    if (!v || Number.isNaN(v)) return setError("Informe o valor.");
    if (!Number.isInteger(d) || d < 1 || d > 31) return setError("O dia vai de 1 a 31.");
    if (!/^\d{4}-\d{2}$/.test(startMonth)) return setError("Informe o mês de início.");
    if (endMonth && endMonth < startMonth) return setError("O mês final precisa ser depois do início.");
    const startChanged = initial && startMonth !== initial.startMonth;
    const r: Recurring = {
      id: initial?.id ?? uid(),
      description: description.trim(),
      amount: Math.round(v * 100) / 100,
      type,
      categoryId,
      day: d,
      startMonth,
      endMonth: endMonth || undefined,
      // Mudou o início para trás: volta a lançar a partir dele (sem duplicar meses existentes)
      lastMonth: startChanged && initial?.lastMonth && startMonth <= initial.lastMonth ? undefined : initial?.lastMonth,
      active: initial?.active ?? true,
      accountId: accountId || undefined,
    };
    update((dd) => ({
      ...dd,
      recurring: initial ? dd.recurring.map((x) => (x.id === r.id ? r : x)) : [...dd.recurring, r],
    }));
    onClose();
  }

  return (
    <Modal title={initial ? "Editar conta fixa" : "Nova conta fixa"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="segmented" role="radiogroup" aria-label="Tipo">
          <button type="button" className={type === "despesa" ? "on" : ""} onClick={() => changeType("despesa")}>
            Saída
          </button>
          <button type="button" className={type === "receita" ? "on" : ""} onClick={() => changeType("receita")}>
            Entrada
          </button>
        </div>
        <label>
          Descrição
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: Aluguel" autoFocus />
        </label>
        <div className="row2">
          <label>
            Valor (R$)
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" />
          </label>
          <label>
            Dia do mês
            <input inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} />
          </label>
        </div>
        <label>
          Categoria
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <AccountSelect value={accountId} onChange={setAccountId} allowEmpty />
        <div className="row2">
          <label>
            Começa em
            <input type="month" value={startMonth} onChange={(e) => setStartMonth(e.target.value)} />
          </label>
          <label>
            Termina em (opcional)
            <input type="month" value={endMonth} onChange={(e) => setEndMonth(e.target.value)} />
          </label>
        </div>
        <p className="small muted">
          Os meses até hoje são lançados na hora; os próximos, quando o mês chegar. Mudar o valor vale daqui para a frente.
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
