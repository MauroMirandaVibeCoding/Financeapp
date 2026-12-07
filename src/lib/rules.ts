import type { AppData, CategoryRule, Transaction, TxType } from "../types";
import { suggestCategory } from "./defaults";

/** Minúsculas e sem acento, para comparar "Farmácia" com "FARMACIA" */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Regra que vale para a descrição (as mais específicas, com texto maior, vencem) */
export function matchRule(data: AppData, description: string, type: TxType): CategoryRule | undefined {
  const d = norm(description);
  return [...data.rules]
    .sort((a, b) => b.pattern.length - a.pattern.length)
    .find((r) => {
      const cat = data.categories.find((c) => c.id === r.categoryId);
      if (!cat || cat.type !== type) return false;
      if (r.type && r.type !== type) return false;
      const p = norm(r.pattern);
      return p.length > 0 && d.includes(p);
    });
}

/** Categoria para uma descrição: suas regras primeiro, depois as palavras conhecidas */
export function categorize(data: AppData, description: string, type: TxType): string {
  const rule = matchRule(data, description, type);
  if (rule) return rule.categoryId;
  const guess = suggestCategory(description, type);
  return data.categories.some((c) => c.id === guess) ? guess : (data.categories.find((c) => c.type === type)?.id ?? guess);
}

const NOISE = new Set([
  "compra", "no", "na", "debito", "credito", "cartao", "pix", "enviado", "enviada", "recebido", "recebida", "pagamento",
  "pagto", "pag", "ted", "doc", "transferencia", "de", "da", "do", "em", "para", "com", "elo", "visa", "master", "mastercard",
  "parcela", "parc", "loja", "lj", "br", "sao", "paulo", "sp", "rj", "bh", "ltda", "me", "sa", "s/a",
]);

/** Sugere o texto da regra a partir de uma descrição de extrato ("COMPRA DEBITO IFOOD *RESTAUR 12/05" → "ifood") */
export function patternFrom(description: string): string {
  const words = norm(description)
    .replace(/[0-9]+/g, " ")
    .replace(/[*\/\\\-_.,:;#()[\]]+/g, " ")
    .split(" ")
    .filter((w) => w.length > 1 && !NOISE.has(w));
  return words.slice(0, 2).join(" ");
}

/** Reaplica as regras nos lançamentos existentes; devolve os dados e quantos mudaram */
export function applyRulesToAll(data: AppData): { data: AppData; changed: number } {
  let changed = 0;
  const transactions: Transaction[] = data.transactions.map((t) => {
    const r = matchRule(data, t.description, t.type);
    if (!r || r.categoryId === t.categoryId) return t;
    changed++;
    return { ...t, categoryId: r.categoryId };
  });
  return { data: changed ? { ...data, transactions } : data, changed };
}
