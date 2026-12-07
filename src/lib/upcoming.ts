import type { AppData } from "../types";
import { addMonths, today } from "./format";
import { dateInMonth } from "./recurring";

export interface DueItem {
  date: string;
  title: string;
  amount: number;
  kind: "fatura" | "fixa";
}

function plusDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Faturas e contas fixas que vencem de hoje até `days` dias */
export function upcoming(data: AppData, days = 7, now = today()): DueItem[] {
  const end = plusDays(now, days);
  const items: DueItem[] = [];
  const invoices = new Map<string, number>();
  for (const t of data.transactions) {
    if (!t.cardId || t.date < now || t.date > end) continue;
    const k = `${t.date}|${t.cardId}`;
    invoices.set(k, (invoices.get(k) ?? 0) + t.amount);
  }
  for (const [k, amount] of invoices) {
    const [date = now, cardId] = k.split("|");
    const name = data.cards.find((c) => c.id === cardId)?.name ?? "cartão";
    items.push({ date, title: `Fatura ${name}`, amount, kind: "fatura" });
  }
  const months = [now.slice(0, 7), addMonths(now.slice(0, 7), 1)];
  for (const r of data.recurring) {
    if (!r.active || r.type !== "despesa") continue;
    for (const m of months) {
      if (r.startMonth > m || (r.endMonth && r.endMonth < m)) continue;
      const d = dateInMonth(m, r.day);
      if (d >= now && d <= end) items.push({ date: d, title: r.description, amount: r.amount, kind: "fixa" });
    }
  }
  return items.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
}

export function whenLabel(date: string, now = today()): string {
  if (date === now) return "Hoje";
  if (date === plusDays(now, 1)) return "Amanhã";
  const diff = Math.round((Date.parse(`${date}T12:00:00`) - Date.parse(`${now}T12:00:00`)) / 864e5);
  return `Em ${diff} dias`;
}
