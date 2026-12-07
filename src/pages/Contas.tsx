import { useMemo, useState, type FormEvent } from "react";
import type { Account, AccountKind, Transfer } from "../types";
import { useStore } from "../lib/store";
import { dateLabel, money, parseMoney, today, uid } from "../lib/format";
import { KIND_LABEL, balance, defaultAccountId, initialFor, summaries } from "../lib/accounts";
import { Icon } from "../components/Icons";
import { Modal } from "../components/Modal";

export function Contas() {
  const { data, update } = useStore();
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const [transfer, setTransfer] = useState(false);
  const list = useMemo(() => summaries(data), [data]);
  const total = list.reduce((s, x) => s + x.now, 0);
  const totalEnd = list.reduce((s, x) => s + x.monthEnd, 0);
  const def = defaultAccountId(data);
  const name = (id: string) => data.accounts.find((a) => a.id === id)?.name ?? "Conta excluída";
  const recentTransfers = [...data.transfers].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);

  function remove(a: Account) {
    const used = data.transactions.some((t) => t.accountId === a.id) || data.transfers.some((t) => t.fromId === a.id || t.toId === a.id);
    if (used) {
      if (!confirm(`A conta ${a.name} tem movimentações. Arquivar? Ela some das listas, mas o histórico fica.`)) return;
      update((d) => ({ ...d, accounts: d.accounts.map((x) => (x.id === a.id ? { ...x, archived: true } : x)) }));
      return;
    }
    if (!confirm(`Excluir a conta ${a.name}?`)) return;
    update((d) => ({ ...d, accounts: d.accounts.filter((x) => x.id !== a.id) }));
  }

  function removeTransfer(t: Transfer) {
    if (!confirm("Excluir esta transferência?")) return;
    update((d) => ({ ...d, transfers: d.transfers.filter((x) => x.id !== t.id) }));
  }

  return (
    <div className="stack">
      <div className="filters">
        <p className="muted grow">Cadastre onde seu dinheiro está e veja o saldo real de cada conta.</p>
        {list.length > 1 && (
          <button className="btn ghost" onClick={() => setTransfer(true)}>
            Transferir
          </button>
        )}
        <button className="btn primary" onClick={() => setEditing("new")}>
          <Icon name="plus" size={18} /> Nova conta
        </button>
      </div>

      {list.length === 0 ? (
        <div className="card">
          <p className="muted">
            Comece pela sua conta principal, informando o saldo de hoje. A partir daí, cada lançamento entra ou sai dela,
            e o painel mostra quanto você tem de verdade.
          </p>
        </div>
      ) : (
        <>
          <section className="tiles">
            <div className="tile">
              <span className="tile-label">Patrimônio hoje</span>
              <strong className={`tile-value ${total < 0 ? "neg" : ""}`}>{money(total)}</strong>
              <span className="tile-sub">soma de todas as contas</span>
            </div>
            <div className="tile">
              <span className="tile-label">Previsto para o fim do mês</span>
              <strong className={`tile-value ${totalEnd < 0 ? "neg" : ""}`}>{money(totalEnd)}</strong>
              <span className="tile-sub">com os lançamentos já agendados</span>
            </div>
          </section>
          <section className="card">
            <ul className="tx-list">
              {list.map(({ account: a, now, monthEnd }) => (
                <li key={a.id}>
                  <span className={`acc-icon acc-${a.kind}`} aria-hidden="true" />
                  <div className="tx-main">
                    <span className="tx-desc">
                      {a.name}
                      {a.id === def && <span className="tag">Padrão</span>}
                    </span>
                    <span className="muted small">
                      {KIND_LABEL[a.kind]}, fim do mês: {money(monthEnd)}
                    </span>
                  </div>
                  <strong className={`num ${now < 0 ? "neg" : ""}`}>{money(now)}</strong>
                  <div className="tx-actions">
                    {a.id !== def && (
                      <button className="btn ghost sm" onClick={() => update((d) => ({ ...d, defaultAccountId: a.id }))}>
                        Tornar padrão
                      </button>
                    )}
                    <button className="icon-btn" onClick={() => setEditing(a)} aria-label={`Editar ${a.name}`}>
                      <Icon name="edit" size={18} />
                    </button>
                    <button className="icon-btn" onClick={() => remove(a)} aria-label={`Excluir ${a.name}`}>
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <p className="small muted">
              A conta padrão recebe os lançamentos sem conta escolhida. Faturas de cartão saem da conta definida no cartão.
            </p>
          </section>
        </>
      )}

      {recentTransfers.length > 0 && (
        <section className="card">
          <h3>Transferências</h3>
          <ul className="tx-list">
            {recentTransfers.map((t) => (
              <li key={t.id}>
                <div className="tx-main">
                  <span className="tx-desc">
                    {name(t.fromId)} para {name(t.toId)}
                  </span>
                  <span className="muted small">
                    {dateLabel(t.date)}
                    {t.description ? `, ${t.description}` : ""}
                  </span>
                </div>
                <span className="num">{money(t.amount)}</span>
                <div className="tx-actions">
                  <button className="icon-btn" onClick={() => removeTransfer(t)} aria-label="Excluir transferência">
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && <AccountForm initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {transfer && <TransferForm onClose={() => setTransfer(false)} />}
    </div>
  );
}

function AccountForm({ initial, onClose }: { initial?: Account | undefined; onClose: () => void }) {
  const { data, update } = useStore();
  const current = initial ? balance(data, initial.id) : 0;
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState<AccountKind>(initial?.kind ?? "corrente");
  const [bal, setBal] = useState(initial ? current.toFixed(2).replace(".", ",") : "");
  const [error, setError] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = bal.trim() ? parseMoney(bal) : 0;
    if (!name.trim()) return setError("Dê um nome à conta.");
    if (Number.isNaN(v)) return setError("Saldo inválido.");
    const id = initial?.id ?? uid();
    update((d) => {
      const first = !d.accounts.some((a) => !a.archived);
      const base: Account = { id, name: name.trim(), kind, initialBalance: 0, archived: false };
      const withAcc = { ...d, accounts: initial ? d.accounts.map((a) => (a.id === id ? { ...a, ...base, initialBalance: a.initialBalance } : a)) : [...d.accounts, base] };
      const initialBalance = initialFor(withAcc, id, v);
      return {
        ...withAcc,
        accounts: withAcc.accounts.map((a) => (a.id === id ? { ...a, initialBalance } : a)),
        defaultAccountId: first ? id : withAcc.defaultAccountId,
      };
    });
    onClose();
  }

  return (
    <Modal title={initial ? "Editar conta" : "Nova conta"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          Nome
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Itaú, Nubank, Carteira" autoFocus />
        </label>
        <label>
          Tipo
          <select value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
            {(Object.keys(KIND_LABEL) as AccountKind[]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Saldo de hoje (R$)
          <input inputMode="decimal" value={bal} onChange={(e) => setBal(e.target.value)} placeholder="0,00" />
        </label>
        <p className="small muted">
          {initial
            ? "Se o saldo do banco estiver diferente, corrija aqui: o Aurion ajusta a conta para bater com o valor de hoje."
            : "Informe o saldo que aparece hoje no banco. Os próximos lançamentos partem dele."}
        </p>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary">Salvar conta</button>
        </div>
      </form>
    </Modal>
  );
}

function TransferForm({ onClose }: { onClose: () => void }) {
  const { data, update } = useStore();
  const acc = data.accounts.filter((a) => !a.archived);
  const [fromId, setFrom] = useState(acc[0]?.id ?? "");
  const [toId, setTo] = useState(acc[1]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = Math.abs(parseMoney(amount));
    if (fromId === toId) return setError("Escolha contas diferentes.");
    if (!v || Number.isNaN(v)) return setError("Informe o valor.");
    const t: Transfer = { id: uid(), fromId, toId, amount: Math.round(v * 100) / 100, date, description: description.trim() };
    update((d) => ({ ...d, transfers: [...d.transfers, t] }));
    onClose();
  }

  return (
    <Modal title="Transferir entre contas" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <div className="row2">
          <label>
            De
            <select value={fromId} onChange={(e) => setFrom(e.target.value)}>
              {acc.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Para
            <select value={toId} onChange={(e) => setTo(e.target.value)}>
              {acc.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row2">
          <label>
            Valor (R$)
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" autoFocus />
          </label>
          <label>
            Data
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <label>
          Descrição (opcional)
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: guardar na poupança" />
        </label>
        <p className="small muted">Transferências mudam o saldo das contas, mas não contam como gasto nem como receita.</p>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary">Transferir</button>
        </div>
      </form>
    </Modal>
  );
}
