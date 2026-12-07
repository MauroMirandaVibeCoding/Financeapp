import { useEffect, useState } from "react";
import type { Page } from "./types";
import { ReadOnlyStoreProvider, useStore } from "./lib/store";
import { supabase } from "./lib/supabase";
import { currentMonth } from "./lib/format";
import { Icon } from "./components/Icons";
import { SyncBadge } from "./components/SyncBadge";
import { MonthPicker } from "./components/MonthPicker";
import { TransactionForm } from "./components/TransactionForm";
import { Painel } from "./pages/Painel";
import { Lancamentos } from "./pages/Lancamentos";
import { Orcamento } from "./pages/Orcamento";
import { Metas } from "./pages/Metas";
import { Dividas } from "./pages/Dividas";
import { Importar } from "./pages/Importar";
import { Ajustes } from "./pages/Ajustes";
import { Cartoes } from "./pages/Cartoes";
import { Contas } from "./pages/Contas";
import { Previsao } from "./pages/Previsao";
import { Retrospectiva } from "./pages/Retrospectiva";
import { Ajuda } from "./pages/Ajuda";
import { Fixos } from "./pages/Fixos";
import { Admin, type ViewedUser } from "./pages/Admin";

const NAV: { id: Page; label: string; short: string }[] = [
  { id: "painel", label: "Painel", short: "Painel" },
  { id: "lancamentos", label: "Lançamentos", short: "Lançam." },
  { id: "contas", label: "Contas", short: "Contas" },
  { id: "previsao", label: "Previsão", short: "Previsão" },
  { id: "cartoes", label: "Cartões", short: "Cartões" },
  { id: "fixos", label: "Contas fixas", short: "Fixas" },
  { id: "orcamento", label: "Orçamento", short: "Orçam." },
  { id: "metas", label: "Metas", short: "Metas" },
  { id: "dividas", label: "Dívidas", short: "Dívidas" },
  { id: "retrospectiva", label: "Retrospectiva", short: "Ano" },
  { id: "importar", label: "Importar extrato", short: "Importar" },
  { id: "ajustes", label: "Ajustes", short: "Ajustes" },
  { id: "ajuda", label: "Como funciona", short: "Ajuda" },
  { id: "admin", label: "Administração", short: "Admin" },
];

/** Telas disponíveis ao ver os dados de outro usuário */
const VIEW_PAGES: Page[] = ["painel", "lancamentos", "contas", "previsao", "cartoes", "fixos", "orcamento", "metas", "dividas", "retrospectiva"];

const WITH_MONTH: Page[] = ["painel", "lancamentos", "orcamento"];

/** Celular: quatro atalhos fixos na barra e o resto na gaveta "Mais", em grupos */
const MOBILE_BAR: Page[] = ["painel", "lancamentos", "cartoes", "previsao"];
const DRAWER_GROUPS: { title: string; pages: Page[] }[] = [
  { title: "Dinheiro", pages: ["contas", "fixos", "importar"] },
  { title: "Planejamento", pages: ["orcamento", "metas", "dividas"] },
  { title: "Análises", pages: ["retrospectiva"] },
  { title: "App", pages: ["ajustes", "ajuda", "admin"] },
];

export default function App() {
  const { sync } = useStore();
  const [page, setPage] = useState<Page>("painel");
  const [month, setMonth] = useState(currentMonth());
  const [adding, setAdding] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [viewing, setViewing] = useState<ViewedUser | null>(null);
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem("aurion:ocultar-valores") === "1";
    } catch {
      return false;
    }
  });
  function toggleHidden() {
    setHidden((h) => {
      try {
        localStorage.setItem("aurion:ocultar-valores", h ? "0" : "1");
      } catch {
        /* ignora */
      }
      return !h;
    });
  }
  const title = NAV.find((n) => n.id === page)?.label ?? "";

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  useEffect(() => {
    supabase.rpc("aurion_is_admin").then(({ data }: { data: boolean | null }) => setIsAdmin(data === true));
  }, []);

  const nav = NAV.filter((n) => (viewing ? VIEW_PAGES.includes(n.id) : n.id !== "admin" || isAdmin));

  function view(u: ViewedUser) {
    setViewing(u);
    setAdding(false);
    go("painel");
  }

  function stopViewing() {
    setViewing(null);
    go("admin");
  }

  function go(p: Page) {
    setPage(p);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className={hidden ? "app hide-values" : "app"}>
      <aside className="sidebar">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={40} height={40} className="mark" />
          <span>Aurion</span>
        </div>
        <nav className="nav-desktop">
          {nav.map((n) => (
            <button key={n.id} className={page === n.id ? "nav-item on" : "nav-item"} onClick={() => go(n.id)}>
              <Icon name={n.id} />
              <span className="nav-label">{n.label}</span>
            </button>
          ))}
        </nav>
        <nav className="nav-mobile" aria-label="Navegação">
          {MOBILE_BAR.filter((id) => nav.some((n) => n.id === id)).map((id) => {
            const n = NAV.find((x) => x.id === id)!;
            return (
              <button key={id} className={page === id && !drawer ? "nav-item on" : "nav-item"} onClick={() => go(id)}>
                <Icon name={id} />
                <span>{n.short}</span>
              </button>
            );
          })}
          <button
            className={drawer || !MOBILE_BAR.includes(page) ? "nav-item on" : "nav-item"}
            onClick={() => setDrawer(!drawer)}
            aria-expanded={drawer}
          >
            <Icon name="mais" />
            <span>{!drawer && !MOBILE_BAR.includes(page) ? NAV.find((n) => n.id === page)?.short : "Mais"}</span>
          </button>
        </nav>
      </aside>

      {drawer && (
        <div className="drawer-backdrop" onClick={(e) => e.target === e.currentTarget && setDrawer(false)}>
          <div className="drawer" role="dialog" aria-modal="true" aria-label="Mais telas">
            <div className="drawer-handle" aria-hidden="true" />
            {DRAWER_GROUPS.map((g) => {
              const items = g.pages.filter((id) => nav.some((n) => n.id === id));
              if (!items.length) return null;
              return (
                <section key={g.title}>
                  <h4>{g.title}</h4>
                  <div className="drawer-grid">
                    {items.map((id) => (
                      <button
                        key={id}
                        className={page === id ? "drawer-item on" : "drawer-item"}
                        onClick={() => {
                          setDrawer(false);
                          go(id);
                        }}
                      >
                        <Icon name={id} size={22} />
                        <span>{NAV.find((n) => n.id === id)?.label}</span>
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      <main className="main">
        <header className="topbar">
          <div className="topbar-title">
            <img className="mobile-logo" src="/favicon.svg" alt="" width={28} height={28} />
            <h1>{title}</h1>
          </div>
          <div className="topbar-right">
            <SyncBadge status={sync} />
            <button
              className="icon-btn eye-btn"
              onClick={toggleHidden}
              aria-pressed={hidden}
              aria-label={hidden ? "Mostrar valores" : "Ocultar valores"}
              title={hidden ? "Mostrar valores" : "Ocultar valores"}
            >
              <Icon name={hidden ? "eyeOff" : "eye"} size={20} />
            </button>
            {WITH_MONTH.includes(page) && <MonthPicker value={month} onChange={setMonth} />}
          </div>
        </header>
        {sync === "erro" && (
          <p className="error banner">
            Não consegui salvar na nuvem. Suas alterações estão guardadas neste aparelho e serão enviadas quando a conexão
            voltar.
          </p>
        )}
        {viewing && (
          <div className="viewing-banner" role="status">
            <span>
              Vendo os dados de <strong>{viewing.email}</strong> · somente leitura, nada do que mudar aqui é salvo
            </span>
            <button className="btn ghost sm" onClick={stopViewing}>
              Voltar aos meus dados
            </button>
          </div>
        )}
        <div className="content">
          {viewing ? (
            <ReadOnlyStoreProvider data={viewing.data}>
              <div className="readonly">
                <Pages page={page} month={month} go={go} onAdd={() => {}} />
              </div>
            </ReadOnlyStoreProvider>
          ) : page === "admin" && isAdmin ? (
            <Admin onView={view} />
          ) : page === "ajuda" ? (
            <Ajuda go={go} isAdmin={isAdmin} />
          ) : (
            <Pages page={page} month={month} go={go} onAdd={() => setAdding(true)} />
          )}
        </div>
      </main>

      {!viewing && ["painel", "lancamentos", "orcamento"].includes(page) && (
        <button className="fab" onClick={() => setAdding(true)} aria-label="Novo lançamento">
          <Icon name="plus" size={26} />
        </button>
      )}
      {adding && <TransactionForm onClose={() => setAdding(false)} />}
    </div>
  );
}

function Pages({ page, month, go, onAdd }: { page: Page; month: string; go: (p: Page) => void; onAdd: () => void }) {
  return (
    <>
      {page === "painel" && <Painel month={month} go={go} onAdd={onAdd} />}
      {page === "lancamentos" && <Lancamentos month={month} onAdd={onAdd} go={go} />}
      {page === "contas" && <Contas />}
      {page === "previsao" && <Previsao go={go} />}
      {page === "cartoes" && <Cartoes />}
      {page === "retrospectiva" && <Retrospectiva />}
      {page === "fixos" && <Fixos />}
      {page === "orcamento" && <Orcamento month={month} />}
      {page === "metas" && <Metas />}
      {page === "dividas" && <Dividas />}
      {page === "importar" && <Importar onDone={() => go("lancamentos")} />}
      {page === "ajustes" && <Ajustes />}
    </>
  );
}
