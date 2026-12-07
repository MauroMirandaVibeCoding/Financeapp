import { useState, type FormEvent } from "react";
import { useStore } from "../lib/store";
import { uid } from "../lib/format";
import { applyRulesToAll, norm } from "../lib/rules";
import { Icon } from "./Icons";

export function RulesSettings() {
  const { data, update } = useStore();
  const [pattern, setPattern] = useState("");
  const [categoryId, setCategoryId] = useState(data.categories.find((c) => c.type === "despesa")?.id ?? "");
  const [msg, setMsg] = useState("");
  const catName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? "Categoria excluída";
  const rules = [...data.rules].sort((a, b) => a.pattern.localeCompare(b.pattern));

  function add(e: FormEvent) {
    e.preventDefault();
    const p = pattern.trim();
    if (!p) return;
    if (data.rules.some((r) => norm(r.pattern) === norm(p))) {
      setMsg(`Já existe uma regra para "${p}".`);
      return;
    }
    update((d) => ({ ...d, rules: [...d.rules, { id: uid(), pattern: p, categoryId }] }));
    setPattern("");
    setMsg("");
  }

  function applyAll() {
    const { changed } = applyRulesToAll(data);
    if (!changed) {
      setMsg("Todos os lançamentos já seguem as regras.");
      return;
    }
    if (!confirm(`${changed} ${changed === 1 ? "lançamento vai mudar" : "lançamentos vão mudar"} de categoria. Continuar?`)) return;
    update((d) => applyRulesToAll(d).data);
    setMsg(`${changed} ${changed === 1 ? "lançamento recategorizado" : "lançamentos recategorizados"}.`);
  }

  return (
    <section className="card">
      <h3>Regras de categoria</h3>
      <p className="muted small">
        Quando a descrição contém o texto, o lançamento já entra na categoria escolhida: na importação de extrato e no
        lançamento manual. Maiúsculas e acentos não importam.
      </p>
      <form className="filters" onSubmit={add}>
        <input className="grow" placeholder='Se a descrição contém… (ex.: "ifood")' value={pattern} onChange={(e) => setPattern(e.target.value)} />
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Categoria">
          <optgroup label="Gastos">
            {data.categories
              .filter((c) => c.type === "despesa")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </optgroup>
          <optgroup label="Receitas">
            {data.categories
              .filter((c) => c.type === "receita")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </optgroup>
        </select>
        <button className="btn primary">
          <Icon name="plus" size={18} /> Criar regra
        </button>
      </form>
      {rules.length > 0 && (
        <>
          <ul className="cat-list">
            {rules.map((r) => (
              <li key={r.id}>
                <span>
                  contém <strong>"{r.pattern}"</strong> → {catName(r.categoryId)}
                </span>
                <button
                  className="icon-btn"
                  onClick={() => update((d) => ({ ...d, rules: d.rules.filter((x) => x.id !== r.id) }))}
                  aria-label={`Excluir regra ${r.pattern}`}
                >
                  <Icon name="trash" size={16} />
                </button>
              </li>
            ))}
          </ul>
          <button className="btn ghost sm start-self" onClick={applyAll}>
            Aplicar aos lançamentos que já existem
          </button>
        </>
      )}
      {msg && <p className="ok-msg">{msg}</p>}
    </section>
  );
}
