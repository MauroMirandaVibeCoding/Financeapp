import { useState, type FormEvent } from "react";
import type { TxType } from "../types";
import { useStore } from "../lib/store";
import { emptyData } from "../lib/defaults";
import { today, uid } from "../lib/format";
import { Icon } from "../components/Icons";
import { Modal } from "../components/Modal";
import { TermsModal } from "../components/Terms";
import { supabase } from "../lib/supabase";
import { AppSettings } from "../components/AppSettings";

export function Ajustes() {
  const { data, update, replace, email, userId, signOut, readOnly } = useStore();
  const [name, setName] = useState("");
  const [type, setType] = useState<TxType>("despesa");
  const [msg, setMsg] = useState("");
  const [showTerms, setShowTerms] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function addCategory(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (data.categories.some((c) => c.name.toLowerCase() === n.toLowerCase() && c.type === type)) {
      setMsg("Essa categoria já existe.");
      return;
    }
    update((d) => ({ ...d, categories: [...d.categories, { id: uid(), name: n, type }] }));
    setName("");
    setMsg("");
  }

  function removeCategory(id: string) {
    const used = data.transactions.some((t) => t.categoryId === id);
    const cat = data.categories.find((c) => c.id === id);
    if (!cat) return;
    const sameType = data.categories.filter((c) => c.type === cat.type);
    if (sameType.length <= 1) {
      setMsg("Mantenha pelo menos uma categoria de cada tipo.");
      return;
    }
    const fallback = sameType.find((c) => c.id !== id)!;
    const ask = used
      ? `Os lançamentos de "${cat.name}" vão para "${fallback.name}". Continuar?`
      : `Excluir a categoria "${cat.name}"?`;
    if (!confirm(ask)) return;
    update((d) => ({
      ...d,
      categories: d.categories.filter((c) => c.id !== id),
      budgets: d.budgets.filter((b) => b.categoryId !== id),
      transactions: d.transactions.map((t) => (t.categoryId === id ? { ...t, categoryId: fallback.id } : t)),
    }));
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `aurion-backup-${today()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importBackup(file: File) {
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || !Array.isArray(parsed.transactions)) throw new Error();
      if (!confirm("Isso substitui todos os dados atuais pelos do backup. Continuar?")) return;
      replace(parsed);
      setMsg("Backup restaurado.");
    } catch {
      setMsg("Arquivo de backup inválido.");
    }
  }

  function exportCSV() {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const name = (id: string) => data.categories.find((c) => c.id === id)?.name ?? "";
    const lines = [
      "Data;Descrição;Tipo;Categoria;Valor",
      ...[...data.transactions]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((t) =>
          [t.date, esc(t.description), t.type, esc(name(t.categoryId)), (t.type === "despesa" ? -t.amount : t.amount).toFixed(2).replace(".", ",")].join(";"),
        ),
    ];
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `aurion-lancamentos-${today()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function wipe() {
    if (!confirm("Apagar TODOS os seus dados do Aurion, em todos os aparelhos? Faça um backup antes.")) return;
    if (!confirm("Tem certeza? Não dá para desfazer.")) return;
    replace(emptyData());
    setMsg("Dados apagados.");
  }

  return (
    <div className="stack">
      {msg && <p className="ok-msg">{msg}</p>}
      <section className="card">
        <h3>Conta</h3>
        <div className="card-head">
          <span>
            Conectado como <strong>{email}</strong>
          </span>
          <button className="btn ghost" onClick={() => signOut()}>
            Sair
          </button>
        </div>
        <button className="link start" onClick={() => setShowTerms(true)}>
          Termos de uso e privacidade
        </button>
      </section>
      {!readOnly && <AppSettings userId={userId} />}
      <section className="card">
        <h3>Backup</h3>
        <p className="muted small">
          Seus dados são salvos automaticamente na sua conta. Se quiser uma cópia guardada com você, baixe o backup; ele
          também serve para restaurar tudo depois.
        </p>
        <div className="actions start">
          <button className="btn primary" onClick={exportBackup}>
            Baixar backup
          </button>
          <label className="btn ghost file-btn">
            Restaurar backup
            <input type="file" accept="application/json,.json" onChange={(e) => e.target.files?.[0] && importBackup(e.target.files[0])} />
          </label>
          <button className="btn ghost" onClick={exportCSV}>
            Exportar lançamentos (CSV)
          </button>
        </div>
      </section>

      <section className="card">
        <h3>Categorias</h3>
        <form className="filters" onSubmit={addCategory}>
          <input className="grow" placeholder="Nova categoria" value={name} onChange={(e) => setName(e.target.value)} />
          <select value={type} onChange={(e) => setType(e.target.value as TxType)} aria-label="Tipo">
            <option value="despesa">Gasto</option>
            <option value="receita">Receita</option>
          </select>
          <button className="btn primary">
            <Icon name="plus" size={18} /> Adicionar
          </button>
        </form>
        <div className="grid2">
          {(["despesa", "receita"] as const).map((t) => (
            <div key={t}>
              <h4>{t === "despesa" ? "Gastos" : "Receitas"}</h4>
              <ul className="cat-list">
                {data.categories
                  .filter((c) => c.type === t)
                  .map((c) => (
                    <li key={c.id}>
                      <span>{c.name}</span>
                      <button className="icon-btn" onClick={() => removeCategory(c.id)} aria-label={`Excluir ${c.name}`}>
                        <Icon name="trash" size={16} />
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="card danger">
        <h3>Zona de perigo</h3>
        <div className="danger-row">
          <div>
            <strong>Apagar todos os dados</strong>
            <p className="muted small">Zera lançamentos, metas, dívidas e cartões, mas mantém sua conta.</p>
          </div>
          <button className="btn ghost" onClick={wipe}>
            Apagar dados
          </button>
        </div>
        <div className="danger-row">
          <div>
            <strong>Excluir minha conta</strong>
            <p className="muted small">Apaga sua conta e todos os seus dados de forma definitiva. Não dá para desfazer.</p>
          </div>
          <button className="btn danger" onClick={() => setDeleting(true)}>
            Excluir conta
          </button>
        </div>
      </section>
      {showTerms && <TermsModal onClose={() => setShowTerms(false)} />}
      {deleting && <DeleteAccount email={email} onClose={() => setDeleting(false)} />}
    </div>
  );
}

function DeleteAccount({ email, onClose }: { email: string; onClose: () => void }) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ok = typed.trim().toUpperCase() === "EXCLUIR";

  async function confirmDelete() {
    if (!ok) return;
    setBusy(true);
    const { error } = await supabase.rpc("aurion_delete_my_account");
    if (error) {
      setBusy(false);
      setError("Não foi possível excluir a conta agora. Tente de novo em instantes.");
      return;
    }
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith("aurion:"))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignora */
    }
    await supabase.auth.signOut({ scope: "local" });
  }

  return (
    <Modal title="Excluir minha conta" onClose={onClose}>
      <div className="form">
        <p>
          A conta <strong>{email}</strong> e todos os dados dela serão apagados para sempre. Se quiser guardar uma cópia,
          baixe o backup antes.
        </p>
        <label>
          Para confirmar, digite EXCLUIR
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus autoComplete="off" />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn danger" disabled={!ok || busy} onClick={confirmDelete}>
            {busy ? "Excluindo…" : "Excluir definitivamente"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
