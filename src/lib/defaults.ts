import type { AppData, Category } from "../types";

export const DEFAULT_CATEGORIES: Category[] = [
  { id: "moradia", name: "Moradia", type: "despesa" },
  { id: "alimentacao", name: "Alimentação", type: "despesa" },
  { id: "mercado", name: "Mercado", type: "despesa" },
  { id: "transporte", name: "Transporte", type: "despesa" },
  { id: "saude", name: "Saúde", type: "despesa" },
  { id: "educacao", name: "Educação", type: "despesa" },
  { id: "lazer", name: "Lazer", type: "despesa" },
  { id: "compras", name: "Compras", type: "despesa" },
  { id: "assinaturas", name: "Assinaturas", type: "despesa" },
  { id: "contas", name: "Contas da casa", type: "despesa" },
  { id: "dividas", name: "Dívidas e juros", type: "despesa" },
  { id: "outros", name: "Outros gastos", type: "despesa" },
  { id: "salario", name: "Salário", type: "receita" },
  { id: "renda-extra", name: "Renda extra", type: "receita" },
  { id: "rendimentos", name: "Rendimentos", type: "receita" },
  { id: "outras-receitas", name: "Outras receitas", type: "receita" },
];

/** Palavras-chave para sugerir categoria ao importar extratos */
export const KEYWORDS: Record<string, string[]> = {
  moradia: ["aluguel", "condominio", "condomínio", "iptu", "imobiliaria"],
  alimentacao: ["ifood", "restaurante", "lanchonete", "padaria", "rappi", "burger", "pizza", "bar ", "cafe", "café", "mcdonald", "subway"],
  mercado: ["mercado", "supermercado", "carrefour", "assai", "assaí", "atacadao", "atacadão", "pao de acucar", "extra ", "hortifruti", "sacolao"],
  transporte: ["uber", "99app", "99 pop", "posto", "combustivel", "combustível", "shell", "ipiranga", "estacionamento", "metro", "metrô", "bilhete", "pedagio", "pedágio", "sem parar"],
  saude: ["farmacia", "farmácia", "drogaria", "droga raia", "drogasil", "pague menos", "hospital", "clinica", "clínica", "laboratorio", "unimed", "amil", "dentista"],
  educacao: ["escola", "faculdade", "curso", "udemy", "alura", "livraria"],
  lazer: ["cinema", "ingresso", "show", "teatro", "viagem", "hotel", "airbnb", "booking"],
  compras: ["amazon", "mercadolivre", "mercado livre", "shopee", "magalu", "magazine", "americanas", "shein", "renner", "c&a", "riachuelo"],
  assinaturas: ["netflix", "spotify", "disney", "prime video", "hbo", "max.com", "youtube", "apple.com", "google one", "icloud", "deezer", "globoplay"],
  contas: ["energia", "enel", "cemig", "copel", "light", "sabesp", "agua", "água", "internet", "vivo", "claro", "tim ", "oi ", "net ", "gas", "gás"],
  dividas: ["juros", "iof", "emprestimo", "empréstimo", "financiamento", "parcela", "tarifa", "anuidade"],
  salario: ["salario", "salário", "folha", "pagamento empresa", "proventos"],
  rendimentos: ["rendimento", "dividendo", "cdb", "tesouro", "resgate"],
};

export function suggestCategory(description: string, type: "receita" | "despesa"): string {
  const d = ` ${description.toLowerCase()} `;
  for (const [cat, words] of Object.entries(KEYWORDS)) {
    const catType = DEFAULT_CATEGORIES.find((c) => c.id === cat)?.type;
    if (catType !== type) continue;
    if (words.some((w) => d.includes(w))) return cat;
  }
  return type === "despesa" ? "outros" : "outras-receitas";
}

export function emptyData(): AppData {
  return {
    version: 1,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    transactions: [],
    budgets: [],
    goals: [],
    debts: [],
    recurring: [],
    cards: [],
    cardPurchases: [],
    accounts: [],
    transfers: [],
    rules: [],
    debtExtra: 0,
    debtStrategy: "avalanche",
  };
}
