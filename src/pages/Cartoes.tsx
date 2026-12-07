import { useMemo, useState, type FormEvent } from "react";
import type { Card, CardPurchase } from "../types";
import { useCategoryName, useStore } from "../lib/store";
import { dateLabel, money, parseMoney, today, uid } from "../lib/format";
import { firstInvoiceMonth, dueDate, invoices, removeCard, removePurchase, upsertCard, upsertPurchase, usedLimit } from "../lib/cards";
import { budgetStatus } from "../lib/summary";
import { Progress } from "../components/Charts";
import { Icon } from "../components/Icons";
import { Modal } from "../components/Modal";
import { AccountSelect } from "../components/AccountSelect";

export function Cartoes() {
  const { data, update } = useStore();
  const catName = useCategoryName();
  const [editingCard, setEditingCard] = useState<Card | "new" | null>(null);
  const [editingPurchase, setEditingPurchase] = useState<CardPurchase | "new" | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const now = today();

  function deleteCard(c: Card) {
    if (!confirm(`Excluir o cartão ${c.name}? As compras e parcelas dele também serão apagadas.`)) return;
    update((d) => removeCard(d, c.id));
  }
  function deletePurchase(p: CardPurchase) {
    if (!confirm(`Excluir a compra "${p.description}" e todas as parcelas?`)) return;
    update((d) => removePurchase(d, p.id));
  }

  return (
    <div className="stack">
      <div className="filters">
        <p className="muted grow">Compras parceladas entram sozinhas em cada fatura, no mês do vencimento.</p>
        {data.cards.length > 0 && (
          <button className="btn ghost" onClick={() => setEditingCard("new")}>
            <Icon name="plus" size={18} /> Novo cartão
          </button>
        )}
        <button className="btn primary" onClick={() => (data.cards.length ? setEditingPurchase("new") : setEditingCard("new"))}>
          <Icon name="plus" size={18} /> {data.cards.length ? "Nova compra" : "Cadastrar cartão"}
        </button>
      </div>

      {data.cards.length === 0 && (
        <div className="card">
          <p className="muted">
            Cadastre seu cartão com o limite e os dias de fechamento e vencimento. Depois é só lançar as compras: o Aurion
            distribui as parcelas nas faturas certas e mostra quanto do limite já está comprometido.
          </p>
        </div>
      )}

      {data.cards.map((c) => (
        <CardSection
          key={c.id}
          card={c}
          now={now}
          expanded={open === c.id}
          onToggle={() => setOpen(open === c.id ? null : c.id)}
          onEdit={() => setEditingCard(c)}
          onDelete={() => deleteCard(c)}
          onEditPurchase={(p) => setEditingPurchase(p)}
          onDeletePurchase={deletePurchase}
          catName={catName}
        />
      ))}

      {editingCard && <CardForm initial={editingCard === "new" ? undefined : editingCard} onClose={() => setEditingCard(null)} />}
      {editingPurchase && (
        <PurchaseForm initial={editingPurchase === "new" ? undefined : editingPurchase} onClose={() => setEditingPurchase(null)} />
      )}
    </div>
  );
}

function CardSection({
  card,
  now,
  expanded,
  onToggle,
  onEdit,
  onDelete,
  onEditPurchase,
  onDeletePurchase,
  catName,
}: {
  card: Card;
  now: string;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onEditPurchase: (p: CardPurchase) => void;
  onDeletePurchase: (p: CardPurchase) => void;
  catName: (id: string) => string;
}) {
  const { data } = useStore();
  const inv = useMemo(() => invoices(data, card.id), [data, card.id]);
  const used = useMemo(() => usedLimit(data, card.id, now), [data, card.id, now]);
  const upcoming = inv.filter((i) => i.due >= now);
  const current = upcoming[0];
  const status = budgetStatus(used, card.limit);
  const purchases = data.cardPurchases
    .filter((p) => p.cardId === card.id)
    .map((p) => {
      const left = data.transactions.filter((t) => t.purchaseId === p.id && t.date >= now).length;
      return { p, left };
    })
    .filter((x) => x.left > 0 || expanded)
    .sort((a, b) => b.p.date.localeCompare(a.p.date));

  return (
    <section className="card credit-card">
      <div className="card-head">
        <div className="cc-title">
          <span className="cc-chip" aria-hidden="true" />
          <h3>{card.name}</h3>
          <span className="muted small">
            fecha dia {card.closingDay}, vence dia {card.dueDay}
          </span>
        </div>
        <div className="tx-actions">
          <button className="icon-btn" onClick={onEdit} aria-label={`Editar ${card.name}`}>
            <Icon name="edit" size={18} />
          </button>
          <button className="icon-btn" onClick={onDelete} aria-label={`Excluir ${card.name}`}>
            <Icon name="trash" size={18} />
          </button>
        </div>
      </div>

      <div className="cc-grid">
        <div>
          <span className="tile-label">Próxima fatura</span>
          <strong className="tile-value">{money(current?.total ?? 0)}</strong>
          <span className="tile-sub">{current ? `vence em ${dateLabel(current.due)}` : "nenhuma compra em aberto"}</span>
        </div>
        <div>
          <span className="tile-label">Limite comprometido</span>
          <strong className="tile-value">{money(used)}</strong>
          <span className="tile-sub">
            de {money(card.limit)}, disponível {money(Math.max(0, card.limit - used))}
          </span>
        </div>
      </div>
      <Progress value={used} max={card.limit} status={status} />

      {upcoming.length > 1 && (
        <div className="invoice-strip" aria-label="Próximas faturas">
          {upcoming.slice(0, 6).map((i) => (
            <div key={i.due}>
              <span className="muted small">{dateLabel(i.due).slice(3)}</span>
              <strong className="num">{money(i.total)}</strong>
            </div>
          ))}
        </div>
      )}

      {purchases.length > 0 && (
        <>
          <div className="card-head">
            <h4>{expanded ? "Todas as compras" : "Compras com parcelas em aberto"}</h4>
            <button className="link" onClick={onToggle}>
              {expanded ? "Mostrar só em aberto" : "Ver todas"}
            </button>
          </div>
          <ul className="tx-list">
            {purchases.map(({ p, left }) => (
              <li key={p.id}>
                <div className="tx-main">
                  <span className="tx-desc">{p.description}</span>
                  <span className="muted small">
                    {dateLabel(p.date)} · {catName(p.categoryId)} ·{" "}
                    {p.installments > 1 ? `${p.installments}x de ${money(p.total / p.installments)}` : "à vista"}
                    {left > 0 && p.installments > 1 ? `, faltam ${left}` : ""}
                  </span>
                </div>
                <span className="num">{money(p.total)}</span>
                <div className="tx-actions">
                  <button className="icon-btn" onClick={() => onEditPurchase(p)} aria-label="Editar compra">
                    <Icon name="edit" size={18} />
                  </button>
                  <button className="icon-btn" onClick={() => onDeletePurchase(p)} aria-label="Excluir compra">
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const dayOk = (n: number) => Number.isInteger(n) && n >= 1 && n <= 31;

function CardForm({ initial, onClose }: { initial?: Card | undefined; onClose: () => void }) {
  const { update } = useStore();
  const [name, setName] = useState(initial?.name ?? "");
  const [limit, setLimit] = useState(initial ? String(initial.limit).replace(".", ",") : "");
  const [closing, setClosing] = useState(initial ? String(initial.closingDay) : "");
  const [due, setDue] = useState(initial ? String(initial.dueDay) : "");
  const [payAccountId, setPay] = useState(initial?.payAccountId ?? "");
  const [error, setError] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const l = Math.abs(parseMoney(limit));
    const c = Number(closing);
    const d = Number(due);
    if (!name.trim()) return setError("Dê um nome ao cartão.");
    if (!l || Number.isNaN(l)) return setError("Informe o limite.");
    if (!dayOk(c) || !dayOk(d)) return setError("Os dias de fechamento e vencimento vão de 1 a 31.");
    const card: Card = {
      id: initial?.id ?? uid(),
      name: name.trim(),
      limit: l,
      closingDay: c,
      dueDay: d,
      payAccountId: payAccountId || undefined,
    };
    update((data) => upsertCard(data, card));
    onClose();
  }

  return (
    <Modal title={initial ? "Editar cartão" : "Novo cartão"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          Nome
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Nubank, Inter Black" autoFocus />
        </label>
        <label>
          Limite (R$)
          <input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="0,00" />
        </label>
        <div className="row2">
          <label>
            Dia do fechamento
            <input inputMode="numeric" value={closing} onChange={(e) => setClosing(e.target.value)} placeholder="Ex.: 3" />
          </label>
          <label>
            Dia do vencimento
            <input inputMode="numeric" value={due} onChange={(e) => setDue(e.target.value)} placeholder="Ex.: 10" />
          </label>
        </div>
        <AccountSelect value={payAccountId} onChange={setPay} label="Fatura paga pela conta" allowEmpty />
        <p className="small muted">Compras feitas a partir do dia do fechamento entram na fatura do mês seguinte.</p>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary">Salvar cartão</button>
        </div>
      </form>
    </Modal>
  );
}

function PurchaseForm({ initial, onClose }: { initial?: CardPurchase | undefined; onClose: () => void }) {
  const { data, update } = useStore();
  const cats = data.categories.filter((c) => c.type === "despesa");
  const [cardId, setCardId] = useState(initial?.cardId ?? data.cards[0]?.id ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [total, setTotal] = useState(initial ? initial.total.toFixed(2).replace(".", ",") : "");
  const [installments, setInstallments] = useState(String(initial?.installments ?? 1));
  const [date, setDate] = useState(initial?.date ?? today());
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "compras");
  const [error, setError] = useState("");

  const card = data.cards.find((c) => c.id === cardId);
  const n = Number(installments);
  const v = Math.abs(parseMoney(total));
  const preview =
    card && date && v > 0 && n >= 1 ? `Primeira parcela na fatura que vence em ${dateLabel(dueDate(card, firstInvoiceMonth(card, date)))}` : "";

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!card) return setError("Escolha o cartão.");
    if (!description.trim()) return setError("Descreva a compra.");
    if (!v || Number.isNaN(v)) return setError("Informe o valor total.");
    if (!Number.isInteger(n) || n < 1 || n > 48) return setError("As parcelas vão de 1 a 48.");
    if (!date) return setError("Informe a data da compra.");
    const p: CardPurchase = {
      id: initial?.id ?? uid(),
      cardId,
      description: description.trim(),
      categoryId,
      total: Math.round(v * 100) / 100,
      installments: n,
      date,
    };
    update((d) => upsertPurchase(d, p));
    onClose();
  }

  return (
    <Modal title={initial ? "Editar compra" : "Nova compra no cartão"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          Cartão
          <select value={cardId} onChange={(e) => setCardId(e.target.value)}>
            {data.cards.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Descrição
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex.: Notebook" autoFocus />
        </label>
        <div className="row2">
          <label>
            Valor total (R$)
            <input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="0,00" />
          </label>
          <label>
            Parcelas
            <select value={installments} onChange={(e) => setInstallments(e.target.value)}>
              {Array.from({ length: 24 }, (_, i) => i + 1).map((i) => (
                <option key={i} value={i}>
                  {i === 1 ? "À vista" : `${i}x${v > 0 ? ` de ${money(v / i)}` : ""}`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row2">
          <label>
            Data da compra
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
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
        </div>
        {preview && <p className="small muted">{preview}</p>}
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary">Salvar compra</button>
        </div>
      </form>
    </Modal>
  );
}
