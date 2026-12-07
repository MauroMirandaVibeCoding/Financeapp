import { useState, type FormEvent } from "react";
import type { Goal } from "../types";
import { useStore } from "../lib/store";
import { dateLabel, money, monthsUntil, parseMoney, uid } from "../lib/format";
import { Progress } from "../components/Charts";
import { Icon } from "../components/Icons";
import { Modal } from "../components/Modal";
import { AccountSelect } from "../components/AccountSelect";
import { goalLinkedName, goalSaved } from "../lib/goals";

export function Metas() {
  const { data, update } = useStore();
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const [moving, setMoving] = useState<{ goal: Goal; dir: 1 | -1 } | null>(null);

  function remove(id: string) {
    if (!confirm("Excluir esta meta?")) return;
    update((d) => ({ ...d, goals: d.goals.filter((g) => g.id !== id) }));
  }

  return (
    <div className="stack">
      <div className="filters">
        <p className="muted grow">Reserva de emergência, viagem, entrada de um imóvel: defina o valor e o prazo.</p>
        <button className="btn primary" onClick={() => setEditing("new")}>
          <Icon name="plus" size={18} /> Nova meta
        </button>
      </div>
      {data.goals.length === 0 && (
        <div className="card">
          <p className="muted">
            Nenhuma meta ainda. Uma boa primeira meta é a reserva de emergência: de 3 a 6 meses dos seus gastos
            essenciais.
          </p>
        </div>
      )}
      <div className="grid2">
        {data.goals.map((g) => {
          const saved = goalSaved(data, g);
          const linked = goalLinkedName(data, g);
          const left = Math.max(0, g.target - saved);
          const done = left === 0;
          const perMonth = g.deadline && !done ? left / monthsUntil(g.deadline) : null;
          return (
            <section key={g.id} className="card">
              <div className="card-head">
                <h3>{g.name}</h3>
                <div className="tx-actions">
                  <button className="icon-btn" onClick={() => setEditing(g)} aria-label="Editar">
                    <Icon name="edit" size={18} />
                  </button>
                  <button className="icon-btn" onClick={() => remove(g.id)} aria-label="Excluir">
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              </div>
              <div className="goal-numbers">
                <strong>{money(saved)}</strong>
                <span className="muted"> de {money(g.target)}</span>
                {linked && <span className="tag">saldo de {linked}</span>}
              </div>
              <Progress value={saved} max={g.target} status="ok" />
              <p className="small">
                {done ? (
                  <span className="badge ok">
                    <Icon name="check" size={14} /> Meta atingida
                  </span>
                ) : (
                  <>
                    Faltam <strong>{money(left)}</strong>
                    {g.deadline && (
                      <>
                        {" "}até {dateLabel(g.deadline)}, guarde <strong>{money(perMonth!)}</strong> por mês
                      </>
                    )}
                  </>
                )}
              </p>
              {!linked && (
              <div className="actions">
                <button className="btn ghost" onClick={() => setMoving({ goal: g, dir: -1 })}>
                  Retirar
                </button>
                <button className="btn primary" onClick={() => setMoving({ goal: g, dir: 1 })}>
                  Guardar
                </button>
              </div>
              )}
            </section>
          );
        })}
      </div>
      {editing && <GoalForm initial={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {moving && <MoveForm {...moving} onClose={() => setMoving(null)} />}
    </div>
  );
}

function GoalForm({ initial, onClose }: { initial?: Goal | undefined; onClose: () => void }) {
  const { update } = useStore();
  const [name, setName] = useState(initial?.name ?? "");
  const [target, setTarget] = useState(initial ? String(initial.target).replace(".", ",") : "");
  const [saved, setSaved] = useState(initial ? String(initial.saved).replace(".", ",") : "");
  const [deadline, setDeadline] = useState(initial?.deadline ?? "");
  const [accountId, setAccountId] = useState(initial?.accountId ?? "");
  const [error, setError] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    const t = Math.abs(parseMoney(target));
    const s = saved.trim() ? Math.abs(parseMoney(saved)) : 0;
    if (!name.trim()) return setError("Dê um nome para a meta.");
    if (!t || Number.isNaN(t)) return setError("Informe o valor da meta.");
    if (Number.isNaN(s)) return setError("Valor guardado inválido.");
    const goal: Goal = {
      id: initial?.id ?? uid(),
      name: name.trim(),
      target: t,
      saved: s,
      deadline: deadline || undefined,
      accountId: accountId || undefined,
    };
    update((d) => ({
      ...d,
      goals: initial ? d.goals.map((g) => (g.id === goal.id ? goal : g)) : [...d.goals, goal],
    }));
    onClose();
  }

  return (
    <Modal title={initial ? "Editar meta" : "Nova meta"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          Nome
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Reserva de emergência" autoFocus />
        </label>
        <div className="row2">
          <label>
            Valor da meta (R$)
            <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0,00" />
          </label>
          <label>
            Já guardado (R$)
            <input inputMode="decimal" value={saved} onChange={(e) => setSaved(e.target.value)} placeholder="0,00" />
          </label>
        </div>
        <AccountSelect
          value={accountId}
          onChange={setAccountId}
          label="Acompanhar o saldo de uma conta"
          allowEmpty
          emptyLabel="Não, eu informo quanto guardei"
        />
        <label>
          Prazo (opcional)
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary">Salvar</button>
        </div>
      </form>
    </Modal>
  );
}

function MoveForm({ goal, dir, onClose }: { goal: Goal; dir: 1 | -1; onClose: () => void }) {
  const { update } = useStore();
  const [value, setValue] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const v = Math.abs(parseMoney(value));
    if (!v || Number.isNaN(v)) return;
    update((d) => ({
      ...d,
      goals: d.goals.map((g) => (g.id === goal.id ? { ...g, saved: Math.max(0, g.saved + dir * v) } : g)),
    }));
    onClose();
  }
  return (
    <Modal title={`${dir === 1 ? "Guardar em" : "Retirar de"} ${goal.name}`} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          Valor (R$)
          <input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0,00" autoFocus />
        </label>
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn primary">Confirmar</button>
        </div>
      </form>
    </Modal>
  );
}
