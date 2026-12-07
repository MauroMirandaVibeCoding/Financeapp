import type { AppData } from "../types";
import { addMonths, today } from "./format";
import { accountOf, activeAccounts, balance, defaultAccountId } from "./accounts";
import { dateInMonth } from "./recurring";

export interface ForecastEvent {
  date: string;
  title: string;
  /** Com sinal: negativo sai, positivo entra */
  amount: number;
  kind: "lancamento" | "fixa" | "fatura" | "transferencia";
}

export interface ForecastDay {
  date: string;
  balance: number;
}

export interface Forecast {
  start: number;
  days: ForecastDay[];
  events: ForecastEvent[];
  min: ForecastDay;
  end: ForecastDay;
  firstNegative?: ForecastDay | undefined;
  /** true quando não há contas e o saldo de hoje foi estimado pelos lançamentos */
  estimated: boolean;
}

export function plusDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Saldo dia a dia daqui para a frente: lançamentos já agendados (parcelas, datas futuras),
 * contas fixas dos meses que ainda não foram lançados e transferências (quando se olha uma conta só).
 */
export function forecast(data: AppData, horizon = 90, accountId?: string, now = today()): Forecast {
  const end = plusDays(now, horizon);
  const accounts = activeAccounts(data);
  // Sem contas cadastradas, a previsão usa todos os lançamentos e estima o saldo pelo que já entrou e saiu
  const estimated = accounts.length === 0;
  const inScope = (id: string | undefined) =>
    estimated ? true : accountId ? id === accountId : !!id && accounts.some((a) => a.id === id);
  const start = Math.round(
    (estimated
      ? data.transactions.filter((t) => t.date <= now).reduce((s, t) => s + (t.type === "receita" ? t.amount : -t.amount), 0)
      : accountId
        ? balance(data, accountId, now)
        : accounts.reduce((s, a) => s + balance(data, a.id, now), 0)) * 100,
  ) / 100;
  const events: ForecastEvent[] = [];

  for (const t of data.transactions) {
    if (t.date <= now || t.date > end) continue;
    if (!inScope(accountOf(data, t))) continue;
    events.push({
      date: t.date,
      title: t.description,
      amount: t.type === "receita" ? t.amount : -t.amount,
      kind: t.cardId ? "fatura" : t.recurringId ? "fixa" : "lancamento",
    });
  }

  // Contas fixas dos meses que ainda não viraram lançamento
  const def = defaultAccountId(data);
  for (const r of data.recurring) {
    if (!r.active || !inScope(r.accountId ?? def)) continue;
    const launched = new Set(data.transactions.filter((t) => t.recurringId === r.id).map((t) => t.date.slice(0, 7)));
    let month = r.lastMonth ? addMonths(r.lastMonth, 1) : r.startMonth;
    if (month < now.slice(0, 7)) month = now.slice(0, 7);
    for (let guard = 0; guard < 24 && month <= end.slice(0, 7); guard++, month = addMonths(month, 1)) {
      if (r.endMonth && month > r.endMonth) break;
      if (launched.has(month)) continue;
      const date = dateInMonth(month, r.day);
      if (date <= now || date > end) continue;
      events.push({ date, title: r.description, amount: r.type === "receita" ? r.amount : -r.amount, kind: "fixa" });
    }
  }

  if (accountId) {
    for (const tr of data.transfers) {
      if (tr.date <= now || tr.date > end) continue;
      const name = (id: string) => data.accounts.find((a) => a.id === id)?.name ?? "outra conta";
      if (tr.toId === accountId) events.push({ date: tr.date, title: `Transferência de ${name(tr.fromId)}`, amount: tr.amount, kind: "transferencia" });
      if (tr.fromId === accountId) events.push({ date: tr.date, title: `Transferência para ${name(tr.toId)}`, amount: -tr.amount, kind: "transferencia" });
    }
  }

  events.sort((a, b) => a.date.localeCompare(b.date) || a.amount - b.amount);

  const byDay = new Map<string, number>();
  for (const e of events) byDay.set(e.date, (byDay.get(e.date) ?? 0) + e.amount);
  const days: ForecastDay[] = [];
  let bal = start;
  for (let i = 0; i <= horizon; i++) {
    const date = plusDays(now, i);
    bal = Math.round((bal + (byDay.get(date) ?? 0)) * 100) / 100;
    days.push({ date, balance: bal });
  }
  const first = days[0] ?? { date: now, balance: start };
  const min = days.reduce((m, d) => (d.balance < m.balance ? d : m), first);
  return {
    start,
    days,
    events,
    min,
    end: days[days.length - 1] ?? first,
    firstNegative: days.find((d) => d.balance < 0),
    estimated,
  };
}
