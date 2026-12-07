import { useMemo, useState } from "react";
import type { Page } from "../types";
import { useStore } from "../lib/store";
import { dateLabel, money, monthLabel, monthsUntil, today } from "../lib/format";
import { budgetStatus, inMonth, lastMonths, spendByCategory, totals } from "../lib/summary";
import { simulateDebts } from "../lib/debt";
import { invoices } from "../lib/cards";
import { upcoming, whenLabel } from "../lib/upcoming";
import { KIND_LABEL, summaries } from "../lib/accounts";
import { goalSaved } from "../lib/goals";
import { anomalies } from "../lib/insights";
import { isMobile, useInstall } from "../lib/pwa";
import { CategoryBars, MonthBars } from "../components/Charts";
import { Icon } from "../components/Icons";
import { Guilloche } from "../components/Guilloche";

export function Painel({ month, go, onAdd }: { month: string; go: (p: Page) => void; onAdd: () => void }) {
  const { data, readOnly } = useStore();
  const t = useMemo(() => totals(inMonth(data.transactions, month)), [data, month]);
  const cats = useMemo(() => spendByCategory(data, month), [data, month]);
  const history = useMemo(() => lastMonths(data, month), [data, month]);
  const alerts = data.budgets
    .map((b) => {
      const spent = cats.find((c) => c.id === b.categoryId)?.value ?? 0;
      const name = data.categories.find((c) => c.id === b.categoryId)?.name ?? "";
      return { name, spent, limit: b.limit, status: budgetStatus(spent, b.limit) };
    })
    .filter((a) => a.status !== "ok");
  const debtTotal = data.debts.reduce((s, d) => s + d.balance, 0);
  const plan = data.debts.length ? simulateDebts(data.debts, data.debtExtra, data.debtStrategy) : null;
  const savingsRate = t.receitas > 0 ? t.saldo / t.receitas : null;
  const now = today();
  const due = upcoming(data, 7, now);
  const accs = summaries(data);
  const unusual = anomalies(data, month);
  const worth = accs.reduce((sum, a) => sum + a.now, 0);
  const inst = useInstall();
  const [hideInstall, setHideInstall] = useState(() => {
    try {
      return localStorage.getItem("aurion:ocultar-instalar") === "1";
    } catch {
      return false;
    }
  });
  const showInstall = !readOnly && !hideInstall && isMobile() && !inst.installed && (inst.canPrompt || inst.needsIOSSteps);
  function dismissInstall() {
    setHideInstall(true);
    try {
      localStorage.setItem("aurion:ocultar-instalar", "1");
    } catch {
      /* ignora */
    }
  }
  const nextInvoices = data.cards
    .map((c) => ({ card: c, inv: invoices(data, c.id).find((i) => i.due >= now) }))
    .filter((x) => x.inv);

  if (data.transactions.length === 0 && data.goals.length === 0 && data.debts.length === 0 && data.cards.length === 0) {
    return (
      <div className="empty-hero">
        <Guilloche className="hero-guilloche" />
        <img src="/favicon.svg" alt="" width={64} height={64} className="mark" />
        <h2>Seu dinheiro, sob controle</h2>
        <p>Comece registrando o que entra e o que sai. Em poucos dias você já enxerga para onde vai o seu dinheiro.</p>
        <div className="actions center">
          <button className="btn primary" onClick={onAdd}>
            <Icon name="plus" size={18} /> Primeiro lançamento
          </button>
          <button className="btn ghost" onClick={() => go("importar")}>
            Importar extrato
          </button>
        </div>
        <button className="link" onClick={() => go("ajuda")}>
          Ver como o Aurion funciona
        </button>
        <p className="muted small">Seus dados ficam salvos na sua conta e aparecem em qualquer aparelho em que você entrar.</p>
      </div>
    );
  }

  return (
    <div className="stack">
      <section className="hero" aria-label={`Resumo de ${monthLabel(month, true)}`}>
        <Guilloche className="hero-guilloche" />
        <div className="hero-frame" />
        <div>
          <p className="hero-label">Saldo de {monthLabel(month, true)}</p>
          <div className={`hero-figure ${t.saldo < 0 ? "neg-figure" : ""}`}>{money(t.saldo)}</div>
          {savingsRate !== null && (
            <p className="hero-note">
              {t.saldo >= 0
                ? `Você guardou ${Math.round(savingsRate * 100)}% do que entrou`
                : "Saiu mais dinheiro do que entrou neste mês"}
            </p>
          )}
        </div>
        <div className="hero-stats">
          <div>
            <span>Entradas</span>
            <strong>{money(t.receitas)}</strong>
          </div>
          <div>
            <span>Saídas</span>
            <strong>{money(t.despesas)}</strong>
          </div>
          <div>
            <span>{plan ? (plan.ok ? `Dívidas, livre em ${plan.months} meses` : "Dívidas, juros acima do pagamento") : "Dívidas"}</span>
            <strong>{money(debtTotal)}</strong>
          </div>
        </div>
      </section>

      {alerts.length > 0 && (
        <section className="card alert-card">
          <h3>
            <Icon name="alert" size={18} /> Atenção ao orçamento
          </h3>
          <ul className="plain">
            {alerts.map((a) => (
              <li key={a.name}>
                <span className={`badge ${a.status}`}>{a.status === "over" ? "Estourou" : "Perto do limite"}</span>{" "}
                {a.name}: {money(a.spent)} de {money(a.limit)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {showInstall && (
        <section className="install-banner">
          <img src="/icon-192.png" alt="" width={44} height={44} className="mark" />
          <div>
            <strong>Tenha o Aurion na tela de início</strong>
            <p className="small">
              {inst.canPrompt
                ? "Abre em tela cheia, como um aplicativo, e pode te avisar dos vencimentos."
                : "Toque em Compartilhar e depois em \"Adicionar à Tela de Início\"."}
            </p>
          </div>
          <div className="install-actions">
            {inst.canPrompt && (
              <button className="btn primary sm" onClick={() => inst.install()}>
                Instalar
              </button>
            )}
            <button className="icon-btn" onClick={dismissInstall} aria-label="Dispensar">
              <Icon name="close" size={18} />
            </button>
          </div>
        </section>
      )}

      {unusual.length > 0 && (
        <section className="card">
          <h3>Fora do normal em {monthLabel(month, true).replace(/ de \d+$/, "")}</h3>
          <ul className="plain unusual">
            {unusual.slice(0, 4).map((u) => (
              <li key={u.categoryId}>
                <span className="unusual-pct">+{Math.round(u.above * 100)}%</span>
                <span className="tx-main">
                  <span className="tx-desc">{u.name}</span>
                  <span className="muted small">
                    {money(u.current)} neste mês, a média dos últimos 3 meses é {money(u.average)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {accs.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h3>Suas contas</h3>
            <button className="link" onClick={() => go("contas")}>
              Ver contas
            </button>
          </div>
          <div className="acc-strip">
            {accs.map(({ account, now: bal }) => (
              <div key={account.id}>
                <span className="muted small">{account.name}</span>
                <strong className={`num ${bal < 0 ? "neg" : ""}`}>{money(bal)}</strong>
                <span className="muted small">{KIND_LABEL[account.kind]}</span>
              </div>
            ))}
            {accs.length > 1 && (
              <div className="acc-total">
                <span className="small">Patrimônio</span>
                <strong className="num">{money(worth)}</strong>
                <span className="small">em {accs.length} contas</span>
              </div>
            )}
          </div>
        </section>
      )}

      {due.length > 0 && (
        <section className="card">
          <h3>Vence nos próximos 7 dias</h3>
          <ul className="due-list">
            {due.map((d) => (
              <li key={`${d.date}-${d.title}`} className={d.date === now ? "today" : ""}>
                <span className="due-when">{whenLabel(d.date, now)}</span>
                <span className="tx-main">
                  <span className="tx-desc">{d.title}</span>
                  <span className="muted small">{d.kind === "fatura" ? "Fatura do cartão" : "Conta fixa"}, {dateLabel(d.date)}</span>
                </span>
                <strong className="num">{money(d.amount)}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      {nextInvoices.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h3>Próximas faturas</h3>
            <button className="link" onClick={() => go("cartoes")}>
              Ver cartões
            </button>
          </div>
          <ul className="plain goals-mini">
            {nextInvoices.map(({ card, inv }) => (
              <li key={card.id}>
                <strong>{card.name}</strong>
                <span>
                  <strong className="num">{money(inv!.total)}</strong>
                  <span className="muted"> vence em {dateLabel(inv!.due)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid2">
        <section className="card">
          <h3>Últimos 6 meses</h3>
          <MonthBars data={history} />
        </section>
        <section className="card">
          <div className="card-head">
            <h3>Gastos de {monthLabel(month, true)}</h3>
            <button className="link" onClick={() => go("lancamentos")}>
              Ver lançamentos
            </button>
          </div>
          {cats.length ? (
            <CategoryBars items={cats.slice(0, 8)} total={t.despesas} />
          ) : (
            <p className="muted">Nenhum gasto registrado neste mês.</p>
          )}
        </section>
      </div>

      {data.goals.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h3>Metas</h3>
            <button className="link" onClick={() => go("metas")}>
              Ver metas
            </button>
          </div>
          <ul className="plain goals-mini">
            {data.goals.slice(0, 4).map((g) => {
              const saved = goalSaved(data, g);
              const left = Math.max(0, g.target - saved);
              return (
                <li key={g.id}>
                  <strong>{g.name}</strong>
                  <span className="muted">
                    {money(saved)} de {money(g.target)}
                    {g.deadline && left > 0 ? ` · guardar ${money(left / monthsUntil(g.deadline))}/mês` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
