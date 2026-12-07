import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { AppData } from "../types";
import { emptyData } from "./defaults";
import { supabase } from "./supabase";
import { applyRecurring } from "./recurring";
import { fetchAll, fetchLegacy, pushDiff, type Remote } from "./sync";
import { disablePush } from "./pwa";

/** Dados da versão antiga (antes do login), guardados só no navegador */
const LEGACY_KEY = "aurion:dados:v1";
const SAVE_DELAY = 700;

export type SyncStatus = "carregando" | "salvando" | "salvo" | "erro";

function readLocal(key: string): AppData | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? normalize(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeLocal(key: string, d: AppData) {
  try {
    localStorage.setItem(key, JSON.stringify(d));
  } catch {
    /* armazenamento indisponível: segue só com a nuvem */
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
    recurring: Array.isArray(d.recurring) ? d.recurring : [],
    cards: Array.isArray(d.cards) ? d.cards : [],
    cardPurchases: Array.isArray(d.cardPurchases) ? d.cardPurchases : [],
    accounts: Array.isArray(d.accounts) ? d.accounts : [],
    transfers: Array.isArray(d.transfers) ? d.transfers : [],
    rules: Array.isArray(d.rules) ? d.rules : [],
    defaultAccountId: typeof d.defaultAccountId === "string" ? d.defaultAccountId : undefined,
    debtExtra: typeof d.debtExtra === "number" ? d.debtExtra : 0,
    debtStrategy: d.debtStrategy === "bola-de-neve" ? "bola-de-neve" : "avalanche",
  };
}

interface Store {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  replace: (d: AppData) => void;
  sync: SyncStatus;
  email: string;
  userId: string;
  signOut: () => Promise<void>;
  /** Visualização de outro usuário pelo administrador: nada é salvo */
  readOnly?: boolean;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ userId, email, children }: { userId: string; email: string; children: ReactNode }) {
  const cacheKey = `aurion:cache:${userId}`;
  const [data, setData] = useState<AppData>(() => readLocal(cacheKey) ?? emptyData());
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<SyncStatus>("carregando");

  const latest = useRef(data);
  const dirty = useRef(false);
  const skipSave = useRef(true);
  const saving = useRef(false);
  /** Última versão que está igual à da nuvem: a base para calcular o que mudou */
  const synced = useRef<AppData | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const lastPull = useRef(0);

  latest.current = data;

  const push = useCallback(
    (d: AppData) => {
      const run = async () => {
        saving.current = true;
        setSync("salvando");
        try {
          await pushDiff(userId, synced.current, d);
          synced.current = d;
          // Só marca como salvo se nada mudou enquanto enviava
          if (latest.current === d) {
            dirty.current = false;
            setSync("salvo");
          }
          return true;
        } catch {
          setSync("erro");
          return false;
        } finally {
          saving.current = false;
        }
      };
      const p = queue.current.then(run, run);
      queue.current = p;
      return p;
    },
    [userId],
  );

  /** Coloca na tela uma versão vinda da nuvem, sem disparar um novo envio */
  const showRemote = useCallback((d: AppData) => {
    synced.current = d;
    skipSave.current = true;
    setData(d);
  }, []);

  const pull = useCallback(
    async (initial: boolean) => {
      lastPull.current = Date.now();
      let remote: Remote;
      try {
        remote = await fetchAll(userId);
      } catch {
        setSync("erro");
        if (initial) setReady(true);
        return;
      }
      if (initial) {
        const legacy = await fetchLegacy(userId);
        const legacyNewer =
          legacy && remote.settingsUpdatedAt && Date.parse(legacy.updatedAt) > Date.parse(remote.settingsUpdatedAt) + 1000;
        if (!remote.exists || legacyNewer) {
          // Migração para as tabelas: usa a versão mais recente do formato antigo (nuvem ou este navegador)
          const local = readLocal(LEGACY_KEY);
          const source = legacy ? normalize(legacy.data) : (local ?? readLocal(cacheKey) ?? emptyData());
          synced.current = remote.exists ? remote.data : null;
          skipSave.current = true;
          setData(source);
          if (await push(source)) {
            try {
              localStorage.removeItem(LEGACY_KEY);
            } catch {
              /* ignora */
            }
          }
          setReady(true);
          return;
        }
        showRemote(remote.data);
        setSync("salvo");
        setReady(true);
        return;
      }
      // Volta à aba: só troca se outro aparelho mudou algo e não há nada pendente aqui
      if (!dirty.current && !saving.current && JSON.stringify(remote.data) !== JSON.stringify(synced.current)) {
        showRemote(remote.data);
      }
      if (!dirty.current) setSync("salvo");
    },
    [userId, cacheKey, push, showRemote],
  );

  useEffect(() => {
    pull(true);
  }, [pull]);

  // Lança as contas fixas que venceram (só no próprio usuário, nunca na visualização do admin)
  useEffect(() => {
    if (!ready) return;
    const next = applyRecurring(data);
    if (next !== data) setData(next);
  }, [ready, data]);

  // Salva na nuvem (com atraso curto) sempre que os dados mudam
  useEffect(() => {
    if (!ready) return;
    writeLocal(cacheKey, data);
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    dirty.current = true;
    setSync("salvando");
    const t = setTimeout(() => push(data), SAVE_DELAY);
    return () => clearTimeout(t);
  }, [data, ready, cacheKey, push]);

  // Ao voltar para a aba: envia o que ficou pendente ou busca mudanças de outro aparelho
  useEffect(() => {
    const onWake = () => {
      if (document.visibilityState === "hidden" || saving.current) return;
      if (dirty.current) push(latest.current);
      else if (Date.now() - lastPull.current > 20_000) pull(false);
    };
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onWake);
    document.addEventListener("visibilitychange", onWake);
    return () => {
      window.removeEventListener("focus", onWake);
      window.removeEventListener("online", onWake);
      document.removeEventListener("visibilitychange", onWake);
    };
  }, [push, pull]);

  // Avisa antes de fechar a página com alterações ainda não salvas
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);

  const update = useCallback((fn: (d: AppData) => AppData) => setData((d) => fn(d)), []);
  const replace = useCallback((d: AppData) => setData(normalize(d)), []);
  const signOut = useCallback(async () => {
    if (dirty.current) await push(latest.current);
    // Este aparelho deixa de receber lembretes da conta que saiu
    await disablePush().catch(() => {});
    await supabase.auth.signOut();
  }, [push]);

  if (!ready && sync === "carregando" && !readLocal(cacheKey)) {
    return (
      <div className="splash">
        <img src="/favicon.svg" alt="" width={64} height={64} className="mark" />
        <p>Abrindo o cofre…</p>
      </div>
    );
  }

  return <Ctx.Provider value={{ data, update, replace, sync, email, userId, signOut }}>{children}</Ctx.Provider>;
}

/** Mostra os dados de outro usuário sem permitir salvar (modo administrador) */
export function ReadOnlyStoreProvider({ data, children }: { data: AppData; children: ReactNode }) {
  const parent = useStore();
  const noop = useCallback(() => {}, []);
  return (
    <Ctx.Provider value={{ ...parent, data, update: noop, replace: noop, readOnly: true }}>{children}</Ctx.Provider>
  );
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
