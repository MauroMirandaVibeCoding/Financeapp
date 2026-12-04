import type { Debt, DebtStrategy } from "../types";

export interface DebtPlanItem {
  id: string;
  name: string;
  /** Mês (1 = próximo mês) em que a dívida termina */
  payoffMonth: number;
  interest: number;
}

export interface DebtPlan {
  ok: boolean;
  months: number;
  totalInterest: number;
  totalPaid: number;
  order: DebtPlanItem[];
  monthlyBudget: number;
}

const MAX_MONTHS = 600;

/** Ordem de ataque: avalanche = maior juro primeiro; bola de neve = menor saldo primeiro */
export function sortDebts(debts: Debt[], strategy: DebtStrategy): Debt[] {
  return [...debts].sort((a, b) =>
    strategy === "avalanche" ? b.rate - a.rate || a.balance - b.balance : a.balance - b.balance || b.rate - a.rate,
  );
}

/**
 * Simula o pagamento mês a mês. O orçamento mensal é fixo (soma dos mínimos + extra);
 * quando uma dívida acaba, o valor dela passa a reforçar a próxima da fila.
 */
export function simulateDebts(debts: Debt[], extra: number, strategy: DebtStrategy): DebtPlan {
  const active = sortDebts(
    debts.filter((d) => d.balance > 0),
    strategy,
  ).map((d) => ({ ...d, interest: 0, payoff: 0 }));
  const monthlyBudget = active.reduce((s, d) => s + d.minPayment, 0) + Math.max(0, extra);
  let totalInterest = 0;
  let totalPaid = 0;
  let month = 0;

  while (active.some((d) => d.balance > 0.005) && month < MAX_MONTHS) {
    month++;
    for (const d of active) {
      if (d.balance <= 0.005) continue;
      const j = d.balance * (d.rate / 100);
      d.balance += j;
      d.interest += j;
      totalInterest += j;
    }
    let available = monthlyBudget;
    for (const d of active) {
      if (d.balance <= 0.005) continue;
      const pay = Math.min(d.minPayment, d.balance, available);
      d.balance -= pay;
      available -= pay;
      totalPaid += pay;
    }
    for (const d of active) {
      if (available <= 0.005) break;
      if (d.balance <= 0.005) continue;
      const pay = Math.min(d.balance, available);
      d.balance -= pay;
      available -= pay;
      totalPaid += pay;
    }
    for (const d of active) {
      if (d.balance <= 0.005 && d.payoff === 0) d.payoff = month;
    }
  }

  const ok = active.every((d) => d.balance <= 0.005);
  return {
    ok,
    months: ok ? month : Infinity,
    totalInterest,
    totalPaid,
    monthlyBudget,
    order: active
      .map((d) => ({ id: d.id, name: d.name, payoffMonth: d.payoff || Infinity, interest: d.interest }))
      .sort((a, b) => a.payoffMonth - b.payoffMonth),
  };
}
