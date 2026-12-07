import { useMemo, useState } from "react";
import type { Page, Transaction } from "../types";
import { removePurchase } from "../lib/cards";
import { accountOf, activeAccounts } from "../lib/accounts";
import { useCategoryName, useStore } from "../lib/store";
import { dateLabel, money } from "../lib/format";
import { inMonth, totals } from "../lib/summary";
import { Icon } from "../components/Icons";
import { TransactionForm } from "../components/TransactionForm";

export function Lancamentos({ month, onAdd, go }: { month: string; onAdd: () => void; go: (p: Page) => void }) {
  const { data, update } = useStore();
  const catName = useCategoryName();
  const [type, setType] = useState<"todos" | "receita" | "despesa">("todos");
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [acc, setAcc] = useState("");
  const accounts = activeAccounts(data);
  const [editing, setEditing] = useState<Transaction | null>(null);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return inMonth(data.transactions, month)
      .filter((t) => type === "todos" || t.type === type)
      .filter((t) => !cat || t.categoryId === cat)
      .filter((t) => !acc || accountOf(data, t) === acc)
      .filter((t) => !query || t.description.toLowerCase().includes(query))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data, month, type, cat, q, acc]);

  const t = totals(list);
  const groups = new Map<string, Transaction[]>();
  for (const tx of list) groups.set(tx.date, [...(groups.get(tx.date) ?? []), tx]);

  function remove(tx: Transaction) {
    if (tx.purchaseId) {
      if (!confirm("Esta é uma parcela de compra no cartão. Excluir a compra inteira, com todas as parcelas?")) return;
      const pid = tx.purchaseId;
      update((d) => removePurchase(d, pid));
      return;
    }
    if (!confirm(tx.recurringId ? "Excluir só o lançamento deste mês? A conta fixa continua nos próximos." : "Excluir este lançamento?")) return;
    update((d) => ({ ...d, transactions: d.transactions.filter((x) => x.id !== tx.id) }));
  }

  function edit(tx: Transaction) {
    if (tx.purchaseId) go("cartoes");
    else setEditing(tx);
  }

  const cardName = (id?: string) => data.cards.find((c) => c.id === id)?.name ?? "Cartão";

  return (
    <div className="stack">
      <div className="filters">
        <input className="search" placeholder="Buscar descrição" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={type} onChange={(e) => setType(e.target.value as typeof type)} aria-label="Tipo">
          <option value="todos">Todos</option>
          <option value="despesa">Gastos</option>
          <option value="receita">Receitas</option>
        </select>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoria">
          <option value="">Todas as categorias</option>
          {data.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {accounts.length > 1 && (
          <select value={acc} onChange={(e) => setAcc(e.target.value)} aria-label="Conta">
            <option value="">Todas as contas</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}
        <button className="btn primary" onClick={onAdd}>
          <Icon name="plus" size={18} /> Novo
        </button>
      </div>

      <div className="summary-line">
        <span>{list.length} lançamentos</span>
        <span>Entradas <strong className="pos">{money(t.receitas)}</strong></span>
        <span>Saídas <strong className="neg">{money(t.despesas)}</strong></span>
      </div>

      {list.length === 0 ? (
        <div className="card">
          <p className="muted">Nada por aqui neste mês.</p>
        </div>
      ) : (
        [...groups.entries()].map(([date, txs]) => (
          <section key={date} className="card tx-group">
            <h4>{dateLabel(date)}</h4>
            <ul className="tx-list">
              {txs.map((tx) => (
                <li key={tx.id}>
                  <div className="tx-main">
                    <span className="tx-desc">{tx.description}</span>
                    <span className="muted small">
                      {catName(tx.categoryId)}
                      {tx.cardId && <span className="tag">{cardName(tx.cardId)}</span>}
                      {tx.recurringId && <span className="tag">Fixa</span>}
                      {accounts.length > 1 && !tx.cardId && (
                        <span className="tag">{data.accounts.find((a) => a.id === accountOf(data, tx))?.name}</span>
                      )}
                    </span>
                  </div>
                  <span className={`num ${tx.type === "receita" ? "pos" : ""}`}>
                    {tx.type === "receita" ? "+" : "−"} {money(tx.amount)}
                  </span>
                  <div className="tx-actions">
                    <button className="icon-btn" onClick={() => edit(tx)} aria-label={tx.purchaseId ? "Editar no cartão" : "Editar"}>
                      <Icon name="edit" size={18} />
                    </button>
                    <button className="icon-btn" onClick={() => remove(tx)} aria-label="Excluir">
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      {editing && <TransactionForm initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
