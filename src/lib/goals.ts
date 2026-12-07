import type { AppData, Goal } from "../types";
import { balance } from "./accounts";

/** Quanto a meta já tem: o saldo da conta ligada ou o valor informado à mão */
export function goalSaved(data: AppData, g: Goal): number {
  if (g.accountId && data.accounts.some((a) => a.id === g.accountId && !a.archived)) return Math.max(0, balance(data, g.accountId));
  return g.saved;
}

export const goalLinkedName = (data: AppData, g: Goal) =>
  g.accountId ? data.accounts.find((a) => a.id === g.accountId && !a.archived)?.name : undefined;
