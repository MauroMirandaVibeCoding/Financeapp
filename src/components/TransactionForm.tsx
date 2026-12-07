import { useState, type FormEvent } from "react";
import type { Transaction, TxType } from "../types";
import { useStore } from "../lib/store";
import { parseMoney, today, uid } from "../lib/format";
import { Modal } from "./Modal";
import { AccountSelect } from "./AccountSelect";
import { defaultAccountId } from "../lib/accounts";
import { categorize } from "../lib/rules";

export function TransactionForm({ initial, onClose }: { initial?: Transaction | undefined; onClose: () => void }) {
  const { data, update } = useStore();
  const [type, setType] = useState<TxType>(initial?.type ?? "despesa");
  const [amount, setAmount] = useState(initial ? initial.amount.toFixed(2).replace(".", ",") : "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [date, setDate] = useState(initial?.date ?? today());
  const cats = data.categories.filter((c) => c.type === type);
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? cats[0]?.id ?? "");
  const [catTouched, setCatTouched] = useState(!!initial);
  const [accountId, setAccountId] = useState(initial?.accountId ?? defaultAccountId(data) ?? "");
  const [error, setError] = useState("");

  function changeType(t: TxType) {
    setType(t);
    const first = data.categories.find((c) => c.type === t);
    setCategoryId(first?.id ?? "");
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = Math.abs(parseMoney(amount));
    if (!v || Number.isNaN(v)) return setError("Informe um valor válido.");
    if (!date) return setError("Informe a data.");
    const tx: Transaction = {
      id: initial?.id ?? uid(),
      type,
      amount: Math.round(v * 100) / 100,
      description: description.trim() || (cats.find((c) => c.id === categoryId)?.name ?? ""),
      date,
      categoryId,
      ...(initial?.recurringId ? { recurringId: initial.recurringId } : {}),
      ...(accountId ? { accountId } : {}),
    };
    update((d) => ({
      ...d,
      transactions: initial
        ? d.transactions.map((t) => (t.id === tx.id ? tx : t))
        : [tx, ...d.transactions],
    }));
    onClose();
  }

  return (
    <Modal title={initial ? "Editar lançamento" : "Novo lançamento"} onClose={onClose}>
      <form onSubmit={submit} className="form">
        <div className="segmented" role="radiogroup" aria-label="Tipo">
          <button type="button" className={type === "despesa" ? "on" : ""} onClick={() => changeType("despesa")}>
            Gasto
          </button>
          <button type="button" className={type === "receita" ? "on" : ""} onClick={() => changeType("receita")}>
            Receita
          </button>
        </div>
        <label>
          Valor (R$)
          <input
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
          />
        </label>
        <label>
          Descrição
          <input
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (!catTouched && e.target.value.trim().length >= 3) setCategoryId(categorize(data, e.target.value, type));
            }}
            placeholder="Ex.: mercado do mês"
          />
        </label>
        <div className="row2">
          <label>
            Categoria
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setCatTouched(true);
              }}
            >
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Data
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <AccountSelect value={accountId} onChange={setAccountId} />
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn primary">
            Salvar
          </button>
        </div>
      </form>
    </Modal>
  );
}
