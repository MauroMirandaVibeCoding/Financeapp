import { useState } from "react";
import type { Page } from "./types";
import { useStore } from "./lib/store";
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

const NAV: { id: Page; label: string; short: string }[] = [
  { id: "painel", label: "Painel", short: "Painel" },
  { id: "lancamentos", label: "Lançamentos", short: "Lançam." },
  { id: "orcamento", label: "Orçamento", short: "Orçam." },
  { id: "metas", label: "Metas", short: "Metas" },
  { id: "dividas", label: "Dívidas", short: "Dívidas" },
  { id: "importar", label: "Importar extrato", short: "Importar" },
  { id: "ajustes", label: "Ajustes", short: "Ajustes" },
];

const WITH_MONTH: Page[] = ["painel", "lancamentos", "orcamento"];

export default function App() {
  const { sync } = useStore();
  const [page, setPage] = useState<Page>("painel");
  const [month, setMonth] = useState(currentMonth());
  const [adding, setAdding] = useState(false);
  const title = NAV.find((n) => n.id === page)!.label;

  function go(p: Page) {
    setPage(p);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <img src="/favicon.svg" alt="" width={32} height={32} />
          <span>Aurion</span>
        </div>
        <nav>
          {NAV.map((n) => (
            <button key={n.id} className={page === n.id ? "nav-item on" : "nav-item"} onClick={() => go(n.id)}>
              <Icon name={n.id} />
              <span className="nav-label">{n.label}</span>
              <span className="nav-short">{n.short}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-title">
            <img className="mobile-logo" src="/favicon.svg" alt="" width={28} height={28} />
            <h1>{title}</h1>
          </div>
          <div className="topbar-right">
            <SyncBadge status={sync} />
            {WITH_MONTH.includes(page) && <MonthPicker value={month} onChange={setMonth} />}
          </div>
        </header>
        {sync === "erro" && (
          <p className="error banner">
            Não consegui salvar na nuvem. Suas alterações estão guardadas neste aparelho e serão enviadas quando a conexão
            voltar.
          </p>
        )}
        <div className="content">
          {page === "painel" && <Painel month={month} go={go} onAdd={() => setAdding(true)} />}
          {page === "lancamentos" && <Lancamentos month={month} onAdd={() => setAdding(true)} />}
          {page === "orcamento" && <Orcamento month={month} />}
          {page === "metas" && <Metas />}
          {page === "dividas" && <Dividas />}
          {page === "importar" && <Importar onDone={() => go("lancamentos")} />}
          {page === "ajustes" && <Ajustes />}
        </div>
      </main>

      {page !== "importar" && page !== "ajustes" && (
        <button className="fab" onClick={() => setAdding(true)} aria-label="Novo lançamento">
          <Icon name="plus" size={26} />
        </button>
      )}
      {adding && <TransactionForm onClose={() => setAdding(false)} />}
    </div>
  );
}
