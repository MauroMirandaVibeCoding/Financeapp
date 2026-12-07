import { useMemo, useState } from "react";
import type { Page } from "../types";
import { useStore } from "../lib/store";
import { dateLabel, money } from "../lib/format";
import { activeAccounts } from "../lib/accounts";
import { forecast } from "../lib/forecast";
import { BalanceLine } from "../components/Charts";
import { Icon } from "../components/Icons";

const KIND: Record<string, string> = {
  lancamento: "Lançamento agendado",
  fixa: "Conta fixa",
  fatura: "Fatura do cartão",
  transferencia: "Transferência",
};

export function Previsao({ go }: { go: (p: Page) => void }) {
  const { data } = useStore();
  const accounts = activeAccounts(data);
  const [accountId, setAccountId] = useState("");
  const [horizon, setHorizon] = useState(90);
  const f = useMemo(() => forecast(data, horizon, accountId || undefined), [data, horizon, accountId]);

  // Eventos agrupados por dia, com o saldo ao fim de cada dia
  const groups: { date: string; items: typeof f.events; balance: number }[] = [];
  for (const e of f.events) {
    const g = groups[groups.length - 1];
    if (g && g.date === e.date) g.items.push(e);
    else groups.push({ date: e.date, items: [e], balance: f.days.find((d) => d.date === e.date)?.balance ?? 0 });
  }

  return (
    <div className="stack">
      <div className="filters">
        <p className="muted grow">Como o saldo vai ficar, considerando tudo o que já está agendado.</p>
        {accounts.length > 1 && (
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label="Conta">
            <option value="">Todas as contas</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        )}
        <div className="segmented" role="radiogroup" aria-label="Período">
          {[30, 60, 90].map((n) => (
            <button key={n} className={horizon === n ? "on" : ""} onClick={() => setHorizon(n)}>
              {n} dias
            </button>
          ))}
        </div>
      </div>

      {f.estimated && (
        <section className="card hint-card">
          <p className="small">
            Saldo de hoje <strong>estimado</strong> pela soma de tudo o que você já lançou. Para ele bater com o banco,
            importe o extrato <strong>OFX</strong>: o Aurion cria a conta e usa o saldo que o banco informa, sem você digitar
            nada.
          </p>
          <button className="link start-self" onClick={() => go("importar")}>
            Importar extrato
          </button>
        </section>
      )}

      {f.firstNegative && (
        <section className="card alert-card">
          <h3>
            <Icon name="alert" size={18} /> O saldo fica negativo em {dateLabel(f.firstNegative.date)}
          </h3>
          <p className="small">
            Nesse dia ele chega a {money(f.firstNegative.balance)}. Antecipe uma entrada, adie um gasto ou transfira de
            outra conta antes dessa data.
          </p>
        </section>
      )}

      <section className="tiles">
        <div className="tile">
          <span className="tile-label">{f.estimated ? "Hoje (estimado)" : "Hoje"}</span>
          <strong className={`tile-value ${f.start < 0 ? "neg" : ""}`}>{money(f.start)}</strong>
        </div>
        <div className="tile">
          <span className="tile-label">Menor saldo no período</span>
          <strong className={`tile-value ${f.min.balance < 0 ? "neg" : ""}`}>{money(f.min.balance)}</strong>
          <span className="tile-sub">em {dateLabel(f.min.date)}</span>
        </div>
        <div className="tile">
          <span className="tile-label">Daqui a {horizon} dias</span>
          <strong className={`tile-value ${f.end.balance < 0 ? "neg" : ""}`}>{money(f.end.balance)}</strong>
          <span className="tile-sub">
            {f.end.balance >= f.start ? "+" : "−"} {money(Math.abs(f.end.balance - f.start))} em relação a hoje
          </span>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Saldo dia a dia</h3>
          <span className="legend">
            <span>
              <i className="swatch min-swatch" /> menor saldo
            </span>
          </span>
        </div>
        <BalanceLine days={f.days} minDate={f.min.date} />
      </section>

      <section className="card">
        <h3>O que vem por aí</h3>
        {groups.length === 0 ? (
          <p className="muted">Nada agendado no período. Contas fixas, parcelas e lançamentos futuros aparecem aqui.</p>
        ) : (
          <ul className="forecast-list">
            {groups.map((g) => (
              <li key={g.date}>
                <div className="forecast-day">
                  <strong>{dateLabel(g.date).slice(0, 5)}</strong>
                  <span className={`num small ${g.balance < 0 ? "neg" : "muted"}`}>saldo {money(g.balance)}</span>
                </div>
                <ul>
                  {g.items.map((e, i) => (
                    <li key={i}>
                      <span className="tx-main">
                        <span className="tx-desc">{e.title}</span>
                        <span className="muted small">{KIND[e.kind]}</span>
                      </span>
                      <span className={`num ${e.amount > 0 ? "pos" : ""}`}>
                        {e.amount > 0 ? "+" : "−"} {money(Math.abs(e.amount))}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
