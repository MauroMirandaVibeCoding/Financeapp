import type { Account, AppData, CategoryRule, Budget, Card, CardPurchase, Category, Debt, Goal, Recurring, Transaction, Transfer } from "../types";
import { emptyData } from "./defaults";
import { supabase } from "./supabase";

/*
 * Cada tipo de dado mora numa tabela própria (uma linha por item).
 * O app continua trabalhando com o objeto AppData inteiro na memória; ao salvar,
 * compara com a última versão sincronizada e envia só o que mudou.
 */

type Row = Record<string, unknown>;

interface Collection<T> {
  table: string;
  /** Coluna(s) que identificam a linha, além de user_id */
  conflict: string;
  keyCol: string;
  key: (item: T) => string;
  get: (d: AppData) => T[];
  toRow: (item: T) => Row;
  fromRow: (row: Row) => T;
}

const num = (v: unknown) => Number(v ?? 0);
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const opt = (v: unknown) => (v === null || v === undefined || v === "" ? undefined : String(v));
const optNum = (v: unknown) => (v === null || v === undefined ? undefined : Number(v));

function col<T>(c: Collection<T>): Collection<T> {
  return c;
}

const categories = col<Category>({
  table: "aurion_categories",
  conflict: "user_id,id",
  keyCol: "id",
  key: (c) => c.id,
  get: (d) => d.categories,
  toRow: (c) => ({ id: c.id, name: c.name, type: c.type }),
  fromRow: (r) => ({ id: str(r["id"]), name: str(r["name"]), type: r["type"] === "receita" ? "receita" : "despesa" }),
});

const transactions = col<Transaction>({
  table: "aurion_transactions",
  conflict: "user_id,id",
  keyCol: "id",
  key: (t) => t.id,
  get: (d) => d.transactions,
  toRow: (t) => ({
    id: t.id,
    date: t.date,
    description: t.description,
    amount: t.amount,
    type: t.type,
    category_id: t.categoryId,
    recurring_id: t.recurringId ?? null,
    card_id: t.cardId ?? null,
    purchase_id: t.purchaseId ?? null,
    installment: t.installment ?? null,
    installments: t.installments ?? null,
    account_id: t.accountId ?? null,
  }),
  fromRow: (r) => {
    const t: Transaction = {
      id: str(r["id"]),
      date: str(r["date"]),
      description: str(r["description"]),
      amount: num(r["amount"]),
      type: r["type"] === "receita" ? "receita" : "despesa",
      categoryId: str(r["category_id"]),
    };
    if (opt(r["recurring_id"])) t.recurringId = opt(r["recurring_id"]);
    if (opt(r["card_id"])) t.cardId = opt(r["card_id"]);
    if (opt(r["purchase_id"])) t.purchaseId = opt(r["purchase_id"]);
    if (optNum(r["installment"]) !== undefined) t.installment = optNum(r["installment"]);
    if (optNum(r["installments"]) !== undefined) t.installments = optNum(r["installments"]);
    if (opt(r["account_id"])) t.accountId = opt(r["account_id"]);
    return t;
  },
});

const budgets = col<Budget>({
  table: "aurion_budgets",
  conflict: "user_id,category_id",
  keyCol: "category_id",
  key: (b) => b.categoryId,
  get: (d) => d.budgets,
  toRow: (b) => ({ category_id: b.categoryId, limit_amount: b.limit }),
  fromRow: (r) => ({ categoryId: str(r["category_id"]), limit: num(r["limit_amount"]) }),
});

const goals = col<Goal>({
  table: "aurion_goals",
  conflict: "user_id,id",
  keyCol: "id",
  key: (g) => g.id,
  get: (d) => d.goals,
  toRow: (g) => ({ id: g.id, name: g.name, target: g.target, saved: g.saved, deadline: g.deadline ?? null, account_id: g.accountId ?? null }),
  fromRow: (r) => {
    const g: Goal = { id: str(r["id"]), name: str(r["name"]), target: num(r["target"]), saved: num(r["saved"]) };
    if (opt(r["deadline"])) g.deadline = opt(r["deadline"]);
    if (opt(r["account_id"])) g.accountId = opt(r["account_id"]);
    return g;
  },
});

const debts = col<Debt>({
  table: "aurion_debts",
  conflict: "user_id,id",
  keyCol: "id",
  key: (x) => x.id,
  get: (d) => d.debts,
  toRow: (x) => ({ id: x.id, name: x.name, balance: x.balance, rate: x.rate, min_payment: x.minPayment }),
  fromRow: (r) => ({
    id: str(r["id"]),
    name: str(r["name"]),
    balance: num(r["balance"]),
    rate: num(r["rate"]),
    minPayment: num(r["min_payment"]),
  }),
});

const recurring = col<Recurring>({
  table: "aurion_recurring",
  conflict: "user_id,id",
  keyCol: "id",
  key: (r) => r.id,
  get: (d) => d.recurring,
  toRow: (r) => ({
    id: r.id,
    description: r.description,
    amount: r.amount,
    type: r.type,
    category_id: r.categoryId,
    day: r.day,
    start_month: r.startMonth,
    end_month: r.endMonth ?? null,
    last_month: r.lastMonth ?? null,
    active: r.active,
    account_id: r.accountId ?? null,
  }),
  fromRow: (r) => {
    const x: Recurring = {
      id: str(r["id"]),
      description: str(r["description"]),
      amount: num(r["amount"]),
      type: r["type"] === "receita" ? "receita" : "despesa",
      categoryId: str(r["category_id"]),
      day: num(r["day"]),
      startMonth: str(r["start_month"]),
      active: r["active"] !== false,
    };
    if (opt(r["end_month"])) x.endMonth = opt(r["end_month"]);
    if (opt(r["last_month"])) x.lastMonth = opt(r["last_month"]);
    if (opt(r["account_id"])) x.accountId = opt(r["account_id"]);
    return x;
  },
});

const cards = col<Card>({
  table: "aurion_cards",
  conflict: "user_id,id",
  keyCol: "id",
  key: (c) => c.id,
  get: (d) => d.cards,
  toRow: (c) => ({
    id: c.id,
    name: c.name,
    limit_amount: c.limit,
    closing_day: c.closingDay,
    due_day: c.dueDay,
    pay_account_id: c.payAccountId ?? null,
  }),
  fromRow: (r) => {
    const c: Card = {
      id: str(r["id"]),
      name: str(r["name"]),
      limit: num(r["limit_amount"]),
      closingDay: num(r["closing_day"]),
      dueDay: num(r["due_day"]),
    };
    if (opt(r["pay_account_id"])) c.payAccountId = opt(r["pay_account_id"]);
    return c;
  },
});

const cardPurchases = col<CardPurchase>({
  table: "aurion_card_purchases",
  conflict: "user_id,id",
  keyCol: "id",
  key: (p) => p.id,
  get: (d) => d.cardPurchases,
  toRow: (p) => ({
    id: p.id,
    card_id: p.cardId,
    description: p.description,
    category_id: p.categoryId,
    total: p.total,
    installments: p.installments,
    date: p.date,
  }),
  fromRow: (r) => ({
    id: str(r["id"]),
    cardId: str(r["card_id"]),
    description: str(r["description"]),
    categoryId: str(r["category_id"]),
    total: num(r["total"]),
    installments: num(r["installments"]),
    date: str(r["date"]),
  }),
});

const accounts = col<Account>({
  table: "aurion_accounts",
  conflict: "user_id,id",
  keyCol: "id",
  key: (a) => a.id,
  get: (d) => d.accounts,
  toRow: (a) => ({
    id: a.id,
    name: a.name,
    kind: a.kind,
    initial_balance: a.initialBalance,
    archived: a.archived,
    ofx_key: a.ofxKey ?? null,
  }),
  fromRow: (r) => {
    const a: Account = {
      id: str(r["id"]),
      name: str(r["name"]),
      kind: (["corrente", "poupanca", "investimento", "carteira"].includes(str(r["kind"])) ? str(r["kind"]) : "corrente") as Account["kind"],
      initialBalance: num(r["initial_balance"]),
      archived: r["archived"] === true,
    };
    if (opt(r["ofx_key"])) a.ofxKey = opt(r["ofx_key"]);
    return a;
  },
});

const transfers = col<Transfer>({
  table: "aurion_transfers",
  conflict: "user_id,id",
  keyCol: "id",
  key: (t) => t.id,
  get: (d) => d.transfers,
  toRow: (t) => ({ id: t.id, from_id: t.fromId, to_id: t.toId, amount: t.amount, date: t.date, description: t.description }),
  fromRow: (r) => ({
    id: str(r["id"]),
    fromId: str(r["from_id"]),
    toId: str(r["to_id"]),
    amount: num(r["amount"]),
    date: str(r["date"]),
    description: str(r["description"]),
  }),
});

const rules = col<CategoryRule>({
  table: "aurion_category_rules",
  conflict: "user_id,id",
  keyCol: "id",
  key: (r) => r.id,
  get: (d) => d.rules,
  toRow: (r) => ({ id: r.id, pattern: r.pattern, category_id: r.categoryId, type: r.type ?? null }),
  fromRow: (r) => {
    const x: CategoryRule = { id: str(r["id"]), pattern: str(r["pattern"]), categoryId: str(r["category_id"]) };
    const t = opt(r["type"]);
    if (t === "receita" || t === "despesa") x.type = t;
    return x;
  },
});

// Ordem de envio e leitura
const COLLECTIONS = [
  categories,
  rules,
  accounts,
  cards,
  recurring,
  cardPurchases,
  transactions,
  transfers,
  budgets,
  goals,
  debts,
] as Collection<unknown>[];

const PAGE = 1000;
const CHUNK = 400;

async function fetchTable(table: string, orderCol: string, userId: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .eq("user_id", userId)
      .order(orderCol, { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as Row[]));
    if (!data || data.length < PAGE) return rows;
  }
}

export interface Remote {
  data: AppData;
  /** false quando o usuário ainda não foi migrado para as tabelas */
  exists: boolean;
  settingsUpdatedAt: string | null;
}

/** Lê tudo do usuário nas tabelas */
export async function fetchAll(userId: string): Promise<Remote> {
  const { data: settings, error } = await supabase
    .from("aurion_settings")
    .select("debt_extra, debt_strategy, default_account_id, updated_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  const base = emptyData();
  const lists = await Promise.all(COLLECTIONS.map((c) => fetchTable(c.table, c.keyCol, userId)));
  const out: AppData = { ...base };
  COLLECTIONS.forEach((c, i) => {
    const items = (lists[i] ?? []).map((r) => c.fromRow(r));
    assign(out, c, items);
  });
  if (!out.categories.length) out.categories = base.categories;
  const s = settings as Row | null;
  out.debtExtra = s ? num(s["debt_extra"]) : 0;
  out.debtStrategy = s?.["debt_strategy"] === "bola-de-neve" ? "bola-de-neve" : "avalanche";
  if (s && opt(s["default_account_id"])) out.defaultAccountId = opt(s["default_account_id"]);
  return { data: out, exists: !!s, settingsUpdatedAt: s ? str(s["updated_at"]) : null };
}

function assign(out: AppData, c: Collection<unknown>, items: unknown[]) {
  if (c === (categories as Collection<unknown>)) out.categories = items as Category[];
  else if (c === (transactions as Collection<unknown>)) out.transactions = items as Transaction[];
  else if (c === (budgets as Collection<unknown>)) out.budgets = items as Budget[];
  else if (c === (goals as Collection<unknown>)) out.goals = items as Goal[];
  else if (c === (debts as Collection<unknown>)) out.debts = items as Debt[];
  else if (c === (recurring as Collection<unknown>)) out.recurring = items as Recurring[];
  else if (c === (cards as Collection<unknown>)) out.cards = items as Card[];
  else if (c === (cardPurchases as Collection<unknown>)) out.cardPurchases = items as CardPurchase[];
  else if (c === (accounts as Collection<unknown>)) out.accounts = items as Account[];
  else if (c === (transfers as Collection<unknown>)) out.transfers = items as Transfer[];
  else if (c === (rules as Collection<unknown>)) out.rules = items as CategoryRule[];
}

/** Envia só as diferenças entre `prev` (já salvo) e `next`. Com prev nulo, envia tudo. */
export async function pushDiff(userId: string, prev: AppData | null, next: AppData): Promise<void> {
  // Configurações primeiro: a linha delas marca que o usuário já está nas tabelas
  if (
    !prev ||
    prev.debtExtra !== next.debtExtra ||
    prev.debtStrategy !== next.debtStrategy ||
    prev.defaultAccountId !== next.defaultAccountId
  ) {
    const { error } = await supabase.from("aurion_settings").upsert({
      user_id: userId,
      debt_extra: next.debtExtra,
      debt_strategy: next.debtStrategy,
      default_account_id: next.defaultAccountId ?? null,
    });
    if (error) throw error;
  }
  for (const c of COLLECTIONS) {
    const before = new Map((prev ? c.get(prev) : []).map((x) => [c.key(x), JSON.stringify(c.toRow(x))]));
    const nowItems = c.get(next);
    const nowKeys = new Set<string>();
    const upserts: Row[] = [];
    for (const item of nowItems) {
      const k = c.key(item);
      nowKeys.add(k);
      const row = c.toRow(item);
      if (before.get(k) !== JSON.stringify(row)) upserts.push({ ...row, user_id: userId });
    }
    const deletes = [...before.keys()].filter((k) => !nowKeys.has(k));
    for (let i = 0; i < upserts.length; i += CHUNK) {
      const { error } = await supabase.from(c.table).upsert(upserts.slice(i, i + CHUNK), { onConflict: c.conflict });
      if (error) throw error;
    }
    for (let i = 0; i < deletes.length; i += CHUNK) {
      const { error } = await supabase
        .from(c.table)
        .delete()
        .eq("user_id", userId)
        .in(c.keyCol, deletes.slice(i, i + CHUNK));
      if (error) throw error;
    }
  }
}

/** Formato antigo (um JSON por usuário), usado só para migrar quem ainda não passou para as tabelas */
export async function fetchLegacy(userId: string): Promise<{ data: unknown; updatedAt: string } | null> {
  const { data, error } = await supabase.from("aurion_data").select("data, updated_at").eq("user_id", userId).maybeSingle();
  if (error || !data) return null;
  const r = data as Row;
  return { data: r["data"], updatedAt: str(r["updated_at"]) };
}
