import { useEffect, useState } from "react";
import type { AppData } from "../types";
import { supabase } from "../lib/supabase";
import { normalize } from "../lib/store";
import { fetchAll, fetchLegacy } from "../lib/sync";
import { dateLabel } from "../lib/format";

interface AdminUser {
  user_id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  data_updated_at: string | null;
  transactions: number;
  goals: number;
  debts: number;
}

export interface ViewedUser {
  userId: string;
  email: string;
  data: AppData;
}

const when = (iso: string | null) => (iso ? `${dateLabel(iso.slice(0, 10))} ${iso.slice(11, 16)}` : "—");

export function Admin({ onView }: { onView: (u: ViewedUser) => void }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState("");
  const [opening, setOpening] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    supabase.rpc("aurion_admin_users").then(({ data, error }: { data: AdminUser[] | null; error: { message: string } | null }) => {
      if (error) setError("Não foi possível carregar os usuários.");
      else setUsers(data ?? []);
    });
  }, []);

  async function open(u: AdminUser) {
    setOpening(u.user_id);
    setError("");
    try {
      const remote = await fetchAll(u.user_id);
      // Quem ainda não abriu a versão nova continua no formato antigo
      const legacy = remote.exists ? null : await fetchLegacy(u.user_id);
      onView({ userId: u.user_id, email: u.email, data: legacy ? normalize(legacy.data) : remote.data });
    } catch {
      setError("Não foi possível abrir os dados desse usuário.");
    } finally {
      setOpening("");
    }
  }

  const list = (users ?? []).filter((u) => !q.trim() || u.email.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="stack">
      <section className="tiles">
        <div className="tile">
          <span className="tile-label">Usuários</span>
          <strong className="tile-value">{users ? users.length : "…"}</strong>
        </div>
        <div className="tile">
          <span className="tile-label">Ativos nos últimos 30 dias</span>
          <strong className="tile-value">
            {users
              ? users.filter((u) => u.last_sign_in_at && Date.now() - Date.parse(u.last_sign_in_at) < 30 * 864e5).length
              : "…"}
          </strong>
        </div>
      </section>
      <section className="card">
        <div className="card-head">
          <h3>Usuários</h3>
          <input className="search" placeholder="Buscar e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <p className="muted small">Você vê os dados de cada usuário em modo somente leitura: nada pode ser alterado por aqui.</p>
        {error && <p className="error">{error}</p>}
        {!users && !error && <p className="muted">Carregando…</p>}
        {users && (
          <div className="table-wrap">
            <table className="import-table">
              <thead>
                <tr>
                  <th>E-mail</th>
                  <th>Cadastro</th>
                  <th>Último acesso</th>
                  <th className="right">Lançamentos</th>
                  <th className="right">Metas</th>
                  <th className="right">Dívidas</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((u) => (
                  <tr key={u.user_id}>
                    <td>{u.email}</td>
                    <td className="nowrap">{when(u.created_at)}</td>
                    <td className="nowrap">{when(u.last_sign_in_at)}</td>
                    <td className="right num">{u.transactions}</td>
                    <td className="right num">{u.goals}</td>
                    <td className="right num">{u.debts}</td>
                    <td className="right">
                      <button className="btn ghost sm" disabled={opening === u.user_id} onClick={() => open(u)}>
                        {opening === u.user_id ? "Abrindo…" : "Ver dados"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
