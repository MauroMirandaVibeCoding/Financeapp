import type { AppData } from "../types";
import { addMonths } from "./format";

/** Gasto por categoria em cada um dos meses informados */
function spendByMonth(data: AppData, months: string[]): Map<string, number[]> {
  const idx = new Map(months.map((m, i) => [m, i]));
  const out = new Map<string, number[]>();
  for (const t of data.transactions) {
    if (t.type !== "despesa") continue;
    const i = idx.get(t.date.slice(0, 7));
    if (i === undefined) continue;
    const arr = out.get(t.categoryId) ?? months.map(() => 0);
    arr[i] = (arr[i] ?? 0) + t.amount;
    out.set(t.categoryId, arr);
  }
  return out;
}

const lastMonths = (month: string, n: number) => Array.from({ length: n }, (_, i) => addMonths(month, -(i + 1)));

export interface BudgetSuggestion {
  categoryId: string;
  name: string;
  average: number;
  suggested: number;
  current?: number | undefined;
}

/** Limites sugeridos: média dos últimos 3 meses fechados, arredondada para cima de 10 em 10 */
export function suggestBudgets(data: AppData, month: string): BudgetSuggestion[] {
  const months = lastMonths(month, 3);
  const spend = spendByMonth(data, months);
  const monthsWithData = months.filter((m) => data.transactions.some((t) => t.date.startsWith(m)));
  const n = Math.max(1, monthsWithData.length);
  return data.categories
    .filter((c) => c.type === "despesa")
    .map((c) => {
      const total = (spend.get(c.id) ?? []).reduce((s, v) => s + v, 0);
      const average = total / n;
      return {
        categoryId: c.id,
        name: c.name,
        average,
        suggested: Math.ceil(average / 10) * 10,
        current: data.budgets.find((b) => b.categoryId === c.id)?.limit,
      };
    })
    .filter((s) => s.average >= 1)
    .sort((a, b) => b.average - a.average);
}

export interface Anomaly {
  categoryId: string;
  name: string;
  current: number;
  average: number;
  /** 0.4 = 40% acima da média */
  above: number;
}

/**
 * Categorias em que o mês já passou bem da média dos 3 meses anteriores
 * (30% acima e pelo menos R$ 50 de diferença), maiores diferenças primeiro.
 */
export function anomalies(data: AppData, month: string): Anomaly[] {
  const months = lastMonths(month, 3);
  const hist = spendByMonth(data, months);
  const now = spendByMonth(data, [month]);
  const out: Anomaly[] = [];
  for (const [cat, arr] of now) {
    const current = arr[0] ?? 0;
    const past = hist.get(cat) ?? [];
    const filled = past.filter((v) => v > 0).length;
    if (filled < 2) continue; // pouca história para comparar
    const average = past.reduce((s, v) => s + v, 0) / past.length;
    if (average <= 0) continue;
    const above = current / average - 1;
    if (above >= 0.3 && current - average >= 50) {
      out.push({ categoryId: cat, name: data.categories.find((c) => c.id === cat)?.name ?? "Sem categoria", current, average, above });
    }
  }
  return out.sort((a, b) => b.current - b.average - (a.current - a.average));
}
