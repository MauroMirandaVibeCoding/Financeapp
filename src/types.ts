export type TxType = "receita" | "despesa";

export interface Category {
  id: string;
  name: string;
  type: TxType;
}

export interface Transaction {
  id: string;
  /** Data no formato AAAA-MM-DD */
  date: string;
  description: string;
  /** Sempre positivo; o sinal vem de `type` */
  amount: number;
  type: TxType;
  categoryId: string;
}

export interface Budget {
  categoryId: string;
  /** Limite mensal em reais */
  limit: number;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  /** Prazo opcional, AAAA-MM-DD */
  deadline?: string | undefined;
}

export interface Debt {
  id: string;
  name: string;
  balance: number;
  /** Juros ao mês, em % (ex.: 2.5) */
  rate: number;
  minPayment: number;
}

export type DebtStrategy = "avalanche" | "bola-de-neve";

export interface AppData {
  version: 1;
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: Goal[];
  debts: Debt[];
  debtExtra: number;
  debtStrategy: DebtStrategy;
}

export type Page =
  | "painel"
  | "lancamentos"
  | "orcamento"
  | "metas"
  | "dividas"
  | "importar"
  | "ajustes"
  | "admin";
