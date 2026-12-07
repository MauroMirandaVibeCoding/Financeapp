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
  /** Gerado por uma conta fixa */
  recurringId?: string | undefined;
  /** Parcela de uma compra no cartão */
  cardId?: string | undefined;
  purchaseId?: string | undefined;
  installment?: number | undefined;
  installments?: number | undefined;
  /** Conta de onde sai ou para onde entra o dinheiro */
  accountId?: string | undefined;
}

/** "Se a descrição contém X, use a categoria Y" */
export interface CategoryRule {
  id: string;
  pattern: string;
  categoryId: string;
  /** Vale só para gastos ou só para receitas; vazio vale para o tipo da categoria */
  type?: TxType | undefined;
}

export type AccountKind = "corrente" | "poupanca" | "investimento" | "carteira";

export interface Account {
  id: string;
  name: string;
  kind: AccountKind;
  /** Saldo antes do primeiro lançamento registrado */
  initialBalance: number;
  archived: boolean;
  /** Banco + número da conta no OFX, para reconhecer o extrato nas próximas importações */
  ofxKey?: string | undefined;
}

export interface Transfer {
  id: string;
  fromId: string;
  toId: string;
  amount: number;
  date: string;
  description: string;
}

/** Conta fixa: lançada sozinha todo mês */
export interface Recurring {
  id: string;
  description: string;
  amount: number;
  type: TxType;
  categoryId: string;
  /** Dia do mês (1 a 31; em meses mais curtos usa o último dia) */
  day: number;
  /** Primeiro mês, AAAA-MM */
  startMonth: string;
  /** Último mês, AAAA-MM (opcional) */
  endMonth?: string | undefined;
  /** Último mês já lançado, para não recriar o que foi apagado */
  lastMonth?: string | undefined;
  active: boolean;
  accountId?: string | undefined;
}

export interface Card {
  id: string;
  name: string;
  limit: number;
  /** Dia em que a fatura fecha */
  closingDay: number;
  /** Dia em que a fatura vence */
  dueDay: number;
  /** Conta que paga a fatura */
  payAccountId?: string | undefined;
}

export interface CardPurchase {
  id: string;
  cardId: string;
  description: string;
  categoryId: string;
  /** Valor total da compra */
  total: number;
  installments: number;
  /** Data da compra, AAAA-MM-DD */
  date: string;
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
  /** Se preenchido, o valor guardado é o saldo desta conta */
  accountId?: string | undefined;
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
  recurring: Recurring[];
  cards: Card[];
  cardPurchases: CardPurchase[];
  accounts: Account[];
  transfers: Transfer[];
  rules: CategoryRule[];
  defaultAccountId?: string | undefined;
  debtExtra: number;
  debtStrategy: DebtStrategy;
}

export type Page =
  | "painel"
  | "lancamentos"
  | "contas"
  | "previsao"
  | "cartoes"
  | "fixos"
  | "orcamento"
  | "metas"
  | "dividas"
  | "importar"
  | "ajustes"
  | "admin"
  | "ajuda"
  | "retrospectiva";
