import type { AppData, Recurring, Transaction } from "../types";
import { addMonths, currentMonth } from "./format";

/** Data do lançamento no mês, respeitando meses mais curtos (dia 31 em fevereiro vira 28/29) */
export function dateInMonth(month: string, day: number): string {
  const [y = 1970, m = 1] = month.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  const d = Math.min(Math.max(1, Math.round(day)), last);
  return `${month}-${String(d).padStart(2, "0")}`;
}

function occurrence(r: Recurring, month: string): Transaction {
  return {
    id: `rec-${r.id}-${month}`,
    date: dateInMonth(month, r.day),
    description: r.description,
    amount: r.amount,
    type: r.type,
    categoryId: r.categoryId,
    recurringId: r.id,
    ...(r.accountId ? { accountId: r.accountId } : {}),
  };
}

/**
 * Lança as contas fixas até o mês atual. Cada mês é lançado uma única vez
 * (fica registrado em `lastMonth`), então apagar um lançamento não faz ele voltar.
 * Devolve o mesmo objeto quando não há nada a fazer.
 */
export function applyRecurring(data: AppData, upTo = currentMonth()): AppData {
  const created: Transaction[] = [];
  let changed = false;
  const recurring = data.recurring.map((r) => {
    if (!r.active) return r;
    const limit = r.endMonth && r.endMonth < upTo ? r.endMonth : upTo;
    let month = r.lastMonth ? addMonths(r.lastMonth, 1) : r.startMonth;
    if (month > limit) return r;
    const existing = new Set(data.transactions.filter((t) => t.recurringId === r.id).map((t) => t.date.slice(0, 7)));
    let last = r.lastMonth;
    for (let guard = 0; month <= limit && guard < 240; guard++) {
      if (!existing.has(month)) created.push(occurrence(r, month));
      last = month;
      month = addMonths(month, 1);
    }
    changed = true;
    return { ...r, lastMonth: last };
  });
  if (!changed) return data;
  return { ...data, recurring, transactions: [...created, ...data.transactions] };
}

/** Próxima data em que a conta fixa será lançada */
export function nextDate(r: Recurring, today = currentMonth()): string | null {
  if (!r.active) return null;
  let month = r.lastMonth ? addMonths(r.lastMonth, 1) : r.startMonth;
  if (month < today) month = today;
  if (r.endMonth && month > r.endMonth) return null;
  return dateInMonth(month, r.day);
}
