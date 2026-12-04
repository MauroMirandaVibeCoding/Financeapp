import { useMemo, useState } from "react";
import type { Transaction } from "../types";
import { useCategoryName, useStore } from "../lib/store";
import { dateLabel, money } from "../lib/format";
import { inMonth, totals } from "../lib/summary";
import { Icon } from "../components/Icons";
import { TransactionForm } from "../components/TransactionForm";

export function Lancamentos({ month, onAdd }: { month: string; onAdd: () => void }) {
  const { data, update } = useStore();
  const catName = useCategoryName();
  const [type, setType] = useState<"todos" | "receita" | "despesa">("todos");
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Transaction | null>(null);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return inMonth(data.transactions, month)
      .filter((t) => type === "todos" || t.type === type)
      .filter((t) => !cat || t.categoryId === cat)
      .filter((t) => !query || t.description.toLowerCase().includes(query))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data, month, type, cat, q]);

  const t = totals(list);
  const groups = new Map<string, Transaction[]>();
  for (const tx of list) groups.set(tx.date, [...(groups.get(tx.date) ?? []), tx]);

  function remove(id: string) {
    if (!confirm("Excluir este lançamento?")) return;
    update((d) => ({ ...d, transactions: d.transactions.filter((x) => x.id !== id) }));
  }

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
                    <span className="muted small">{catName(tx.categoryId)}</span>
                  </div>
                  <span className={`num ${tx.type === "receita" ? "pos" : ""}`}>
                    {tx.type === "receita" ? "+" : "−"} {money(tx.amount)}
                  </span>
                  <div className="tx-actions">
                    <button className="icon-btn" onClick={() => setEditing(tx)} aria-label="Editar">
                      <Icon name="edit" size={18} />
                    </button>
                    <button className="icon-btn" onClick={() => remove(tx.id)} aria-label="Excluir">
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
