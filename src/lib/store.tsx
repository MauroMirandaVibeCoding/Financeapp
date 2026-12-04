import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { AppData } from "../types";
import { emptyData } from "./defaults";

const KEY = "aurion:dados:v1";

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyData();
    return normalize(JSON.parse(raw));
  } catch {
    return emptyData();
  }
}

/** Garante que dados antigos ou importados tenham todos os campos */
export function normalize(input: unknown): AppData {
  const base = emptyData();
  if (!input || typeof input !== "object") return base;
  const d = input as Partial<AppData>;
  return {
    version: 1,
    categories: Array.isArray(d.categories) && d.categories.length ? d.categories : base.categories,
    transactions: Array.isArray(d.transactions) ? d.transactions : [],
    budgets: Array.isArray(d.budgets) ? d.budgets : [],
    goals: Array.isArray(d.goals) ? d.goals : [],
    debts: Array.isArray(d.debts) ? d.debts : [],
    debtExtra: typeof d.debtExtra === "number" ? d.debtExtra : 0,
    debtStrategy: d.debtStrategy === "bola-de-neve" ? "bola-de-neve" : "avalanche",
  };
}

interface Store {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  replace: (d: AppData) => void;
  saveError: boolean;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(load);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      setSaveError(false);
    } catch {
      setSaveError(true);
    }
  }, [data]);

  const update = useCallback((fn: (d: AppData) => AppData) => setData((d) => fn(d)), []);
  const replace = useCallback((d: AppData) => setData(normalize(d)), []);

  return <Ctx.Provider value={{ data, update, replace, saveError }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore fora do StoreProvider");
  return s;
}

export function useCategoryName() {
  const { data } = useStore();
  return (id: string) => data.categories.find((c) => c.id === id)?.name ?? "Sem categoria";
}
