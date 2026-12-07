import type { AppData, Card, CardPurchase, Transaction } from "../types";
import { addMonths, today } from "./format";
import { dateInMonth } from "./recurring";

/** Mês (AAAA-MM) da fatura em que a compra entra: depois do fechamento, vai para a seguinte */
export function firstInvoiceMonth(card: Card, purchaseDate: string): string {
  const month = purchaseDate.slice(0, 7);
  const day = Number(purchaseDate.slice(8, 10));
  return day >= card.closingDay ? addMonths(month, 1) : month;
}

/** Data de vencimento da fatura que fecha no mês informado */
export function dueDate(card: Card, invoiceMonth: string): string {
  const dueMonth = card.dueDay > card.closingDay ? invoiceMonth : addMonths(invoiceMonth, 1);
  return dateInMonth(dueMonth, card.dueDay);
}

/** Divide o total em parcelas com centavos exatos (a diferença vai na última) */
export function splitInstallments(total: number, n: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? cents - base * (n - 1) : base) / 100);
}

/** Lançamentos (um por parcela) de uma compra, datados no vencimento de cada fatura */
export function purchaseTransactions(card: Card, p: CardPurchase): Transaction[] {
  const first = firstInvoiceMonth(card, p.date);
  const values = splitInstallments(p.total, p.installments);
  return values.map((amount, i) => ({
    id: `card-${p.id}-${i + 1}`,
    date: dueDate(card, addMonths(first, i)),
    description: p.installments > 1 ? `${p.description} (${i + 1}/${p.installments})` : p.description,
    amount,
    type: "despesa",
    categoryId: p.categoryId,
    cardId: card.id,
    purchaseId: p.id,
    installment: i + 1,
    installments: p.installments,
  }));
}

/** Salva (ou substitui) uma compra e refaz as parcelas dela */
export function upsertPurchase(data: AppData, p: CardPurchase): AppData {
  const card = data.cards.find((c) => c.id === p.cardId);
  if (!card) return data;
  return {
    ...data,
    cardPurchases: [...data.cardPurchases.filter((x) => x.id !== p.id), p],
    transactions: [...purchaseTransactions(card, p), ...data.transactions.filter((t) => t.purchaseId !== p.id)],
  };
}

export function removePurchase(data: AppData, id: string): AppData {
  return {
    ...data,
    cardPurchases: data.cardPurchases.filter((x) => x.id !== id),
    transactions: data.transactions.filter((t) => t.purchaseId !== id),
  };
}

/** Ao mudar fechamento/vencimento do cartão, recalcula as datas de todas as parcelas */
export function upsertCard(data: AppData, card: Card): AppData {
  let next: AppData = { ...data, cards: [...data.cards.filter((c) => c.id !== card.id), card] };
  for (const p of data.cardPurchases.filter((x) => x.cardId === card.id)) next = upsertPurchase(next, p);
  return next;
}

export function removeCard(data: AppData, id: string): AppData {
  return {
    ...data,
    cards: data.cards.filter((c) => c.id !== id),
    cardPurchases: data.cardPurchases.filter((p) => p.cardId !== id),
    transactions: data.transactions.filter((t) => t.cardId !== id),
  };
}

export interface Invoice {
  /** Data de vencimento */
  due: string;
  total: number;
  items: Transaction[];
}

/** Faturas do cartão agrupadas pelo vencimento, em ordem */
export function invoices(data: AppData, cardId: string): Invoice[] {
  const map = new Map<string, Transaction[]>();
  for (const t of data.transactions) {
    if (t.cardId !== cardId) continue;
    map.set(t.date, [...(map.get(t.date) ?? []), t]);
  }
  return [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([due, items]) => ({ due, items, total: items.reduce((s, t) => s + t.amount, 0) }));
}

/** Quanto do limite está comprometido: parcelas com vencimento de hoje em diante */
export function usedLimit(data: AppData, cardId: string, now = today()): number {
  return data.transactions
    .filter((t) => t.cardId === cardId && t.date >= now)
    .reduce((s, t) => s + t.amount, 0);
}
