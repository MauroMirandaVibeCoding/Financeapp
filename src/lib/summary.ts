import type { AppData, Transaction } from "../types";
import { addMonths, monthOf } from "./format";

export function inMonth(txs: Transaction[], month: string) {
  return txs.filter((t) => monthOf(t.date) === month);
}

export function totals(txs: Transaction[]) {
  let receitas = 0;
  let despesas = 0;
  for (const t of txs) {
    if (t.type === "receita") receitas += t.amount;
    else despesas += t.amount;
  }
  return { receitas, despesas, saldo: receitas - despesas };
}

/** Gasto por categoria no mês, maior primeiro */
export function spendByCategory(data: AppData, month: string) {
  const map = new Map<string, number>();
  for (const t of inMonth(data.transactions, month)) {
    if (t.type !== "despesa") continue;
    map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + t.amount);
  }
  return [...map.entries()]
    .map(([id, value]) => ({ id, name: data.categories.find((c) => c.id === id)?.name ?? "Sem categoria", value }))
    .sort((a, b) => b.value - a.value);
}

export function lastMonths(data: AppData, month: string, n = 6) {
  return Array.from({ length: n }, (_, i) => {
    const m = addMonths(month, i - n + 1);
    return { month: m, ...totals(inMonth(data.transactions, m)) };
  });
}

export function budgetStatus(spent: number, limit: number): "ok" | "warn" | "over" {
  if (limit <= 0) return "ok";
  if (spent > limit) return "over";
  if (spent >= limit * 0.8) return "warn";
  return "ok";
}
