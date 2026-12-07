import type { Account, AccountKind, AppData, Transaction } from "../types";
import { today } from "./format";

export const KIND_LABEL: Record<AccountKind, string> = {
  corrente: "Conta corrente",
  poupanca: "Poupança",
  investimento: "Investimentos",
  carteira: "Dinheiro",
};

export const activeAccounts = (d: AppData) => d.accounts.filter((a) => !a.archived);

/** Conta padrão: a escolhida em Contas ou a primeira ativa */
export function defaultAccountId(d: AppData): string | undefined {
  const act = activeAccounts(d);
  if (d.defaultAccountId && act.some((a) => a.id === d.defaultAccountId)) return d.defaultAccountId;
  return act[0]?.id;
}

/** Em qual conta o lançamento cai: a dele, a que paga o cartão ou a padrão */
export function accountOf(d: AppData, t: Transaction): string | undefined {
  if (t.accountId && d.accounts.some((a) => a.id === t.accountId)) return t.accountId;
  if (t.cardId) {
    const pay = d.cards.find((c) => c.id === t.cardId)?.payAccountId;
    if (pay && d.accounts.some((a) => a.id === pay)) return pay;
  }
  return defaultAccountId(d);
}

/** Movimento da conta (entradas − saídas ± transferências) entre duas datas, inclusive */
function movement(d: AppData, accountId: string, upTo: string, from = "0000-00-00"): number {
  let total = 0;
  for (const t of d.transactions) {
    if (t.date > upTo || t.date < from) continue;
    if (accountOf(d, t) !== accountId) continue;
    total += t.type === "receita" ? t.amount : -t.amount;
  }
  for (const tr of d.transfers) {
    if (tr.date > upTo || tr.date < from) continue;
    if (tr.toId === accountId) total += tr.amount;
    if (tr.fromId === accountId) total -= tr.amount;
  }
  return Math.round(total * 100) / 100;
}

export function balance(d: AppData, accountId: string, upTo = today()): number {
  const acc = d.accounts.find((a) => a.id === accountId);
  return Math.round(((acc?.initialBalance ?? 0) + movement(d, accountId, upTo)) * 100) / 100;
}

/** Saldo inicial que faz a conta ter hoje exatamente o valor informado */
export function initialFor(d: AppData, accountId: string, currentBalance: number, upTo = today()): number {
  return Math.round((currentBalance - movement(d, accountId, upTo)) * 100) / 100;
}

export function endOfMonth(iso = today()): string {
  const [y = 1970, m = 1] = iso.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return `${iso.slice(0, 7)}-${String(last).padStart(2, "0")}`;
}

export interface AccountSummary {
  account: Account;
  now: number;
  monthEnd: number;
}

export function summaries(d: AppData): AccountSummary[] {
  const now = today();
  const end = endOfMonth(now);
  return activeAccounts(d).map((account) => ({
    account,
    now: balance(d, account.id, now),
    monthEnd: balance(d, account.id, end),
  }));
}
