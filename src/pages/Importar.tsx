import { useMemo, useState } from "react";
import type { AppData, Transaction, TxType } from "../types";
import { useStore } from "../lib/store";
import { dateLabel, money, parseMoney, uid } from "../lib/format";
import { guessColumns, looksLikeHeader, parseCSV, parseDate, type ColumnGuess } from "../lib/csv";
import { categorize, norm, patternFrom } from "../lib/rules";
import { looksLikeOfx, ofxId, ofxKey, parseOfx } from "../lib/ofx";
import { activeAccounts, defaultAccountId, initialFor } from "../lib/accounts";
import { Icon } from "../components/Icons";
import { AccountSelect } from "../components/AccountSelect";

type Patch = { [K in keyof Row]?: Row[K] | undefined };

/** Valor do seletor para "criar uma conta nova com o nome do banco" */
const NEW = "__nova__";

interface Row {
  key: number;
  date: string;
  description: string;
  amount: number;
  type: TxType;
  categoryId: string;
  include: boolean;
  duplicate: boolean;
  /** Id vindo do banco (OFX), para não duplicar ao importar de novo */
  externalId?: string;
  /** Categoria escolhida à mão nesta importação */
  manual?: boolean;
}

export function Importar({ onDone }: { onDone: () => void }) {
  const { data, update } = useStore();
  const [fileName, setFileName] = useState("");
  const [raw, setRaw] = useState<string[][]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [cols, setCols] = useState<ColumnGuess>({ date: 0, description: 1, amount: 2 });
  const [positiveIsExpense, setPositiveIsExpense] = useState(false);
  const [overrides, setOverrides] = useState<Record<number, Patch>>({});
  const [message, setMessage] = useState("");
  const [ofx, setOfx] = useState<{
    bank: string;
    isCard: boolean;
    key: string;
    ledger?: { balance: number; date: string } | undefined;
  } | null>(null);
  const [syncBalance, setSyncBalance] = useState(true);
  const [accountId, setAccountId] = useState(() => defaultAccountId(data) ?? "");

  async function onFile(file: File) {
    const buf = await file.arrayBuffer();
    let text = new TextDecoder("utf-8").decode(buf);
    if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf);
    if (looksLikeOfx(file.name, text)) {
      const st = parseOfx(text);
      if (!st.entries.length) {
        setMessage("Não encontrei lançamentos nesse arquivo OFX.");
        return;
      }
      // O OFX vira uma tabela com colunas fixas: data, descrição, valor (com sinal) e id do banco
      setRaw([["Data", "Descrição", "Valor", "Id"], ...st.entries.map((e) => [e.date, e.description, String(e.amount), ofxId(st, e)])]);
      setHasHeader(true);
      setCols({ date: 0, description: 1, amount: 2 });
      setPositiveIsExpense(false);
      const key = ofxKey(st);
      setOfx({ bank: st.bank, isCard: st.isCard, key, ledger: st.ledger });
      setSyncBalance(true);
      // Reconhece a conta: pelo extrato importado antes, pelo nome do banco ou cria uma nova
      const accs = activeAccounts(data);
      const byKey = accs.find((a) => a.ofxKey === key);
      const bankWord = norm(st.bank).split(" ").find((w) => w.length > 2 && w !== "banco") ?? "";
      const byName = bankWord ? accs.find((a) => norm(a.name).includes(bankWord)) : undefined;
      setAccountId(byKey?.id ?? byName?.id ?? (st.isCard ? (defaultAccountId(data) ?? NEW) : NEW));
      setFileName(file.name);
      setOverrides({});
      setMessage("");
      return;
    }
    setOfx(null);
    const rows = parseCSV(text);
    const first = rows[0];
    if (!first) {
      setMessage("Não encontrei linhas nesse arquivo.");
      return;
    }
    const header = looksLikeHeader(first);
    setHasHeader(header);
    setCols(guessColumns(header ? first : first.map((_, i) => `Coluna ${i + 1}`), rows.slice(header ? 1 : 0, 21)));
    setRaw(rows);
    setFileName(file.name);
    setOverrides({});
    setMessage("");
    const lower = file.name.toLowerCase();
    setPositiveIsExpense(lower.includes("fatura") || lower.includes("cartao") || lower.includes("cartão"));
  }

  const header: string[] = (hasHeader ? raw[0] : raw[0]?.map((_, i) => `Coluna ${i + 1}`)) ?? [];
  const body = useMemo(() => (hasHeader ? raw.slice(1) : raw), [raw, hasHeader]);

  const rows: Row[] = useMemo(() => {
    const existing = new Set(data.transactions.map((t) => `${t.date}|${t.amount.toFixed(2)}|${t.description.toLowerCase()}`));
    const ids = new Set(data.transactions.map((t) => t.id));
    const out: Row[] = [];
    body.forEach((r, i) => {
      const date = parseDate(r[cols.date] ?? "");
      const n = parseMoney(r[cols.amount] ?? "");
      if (!date || Number.isNaN(n) || n === 0) return;
      const description = (r[cols.description] ?? "").replace(/\s+/g, " ").trim() || "Sem descrição";
      const isExpense = positiveIsExpense ? n > 0 : n < 0;
      const type: TxType = isExpense ? "despesa" : "receita";
      const amount = Math.round(Math.abs(n) * 100) / 100;
      const externalId = ofx ? r[3] : undefined;
      const duplicate =
        (externalId !== undefined && ids.has(externalId)) || existing.has(`${date}|${amount.toFixed(2)}|${description.toLowerCase()}`);
      const base: Row = {
        key: i,
        date,
        description,
        amount,
        type,
        categoryId: categorize(data, description, type),
        include: !duplicate,
        duplicate,
        ...(externalId ? { externalId } : {}),
      };
      const o = overrides[i] ?? {};
      const finalType = o.type ?? type;
      out.push({
        ...base,
        include: o.include ?? base.include,
        type: finalType,
        categoryId: o.categoryId ?? (finalType === type ? base.categoryId : categorize(data, description, finalType)),
        manual: !!o.categoryId,
      });
    });
    return out;
  }, [body, cols, positiveIsExpense, overrides, data, ofx]);

  const selected = rows.filter((r) => r.include);
  const skipped = body.length - rows.length;

  function addRule(description: string, categoryId: string, key: number) {
    const pattern = patternFrom(description);
    update((d) => ({ ...d, rules: [...d.rules, { id: uid(), pattern, categoryId }] }));
    // A linha volta a seguir a regra (que agora dá a mesma categoria) e as parecidas acompanham
    setOverrides((o) => {
      const n = { ...o };
      const cur = n[key];
      if (cur) {
        const rest = { ...cur };
        delete rest.categoryId;
        n[key] = rest;
      }
      return n;
    });
    setMessage(`Regra criada: "${pattern}" vai sempre para a categoria escolhida.`);
  }

  function set(key: number, patch: Patch) {
    setOverrides((o) => ({ ...o, [key]: { ...o[key], ...patch } }));
  }

  function doImport() {
    const newId = uid();
    const target = accountId === NEW ? newId : accountId;
    const txs: Transaction[] = selected.map((r) => ({
      id: r.externalId ?? uid(),
      date: r.date,
      description: r.description,
      amount: r.amount,
      type: r.type,
      categoryId: r.categoryId,
      ...(target ? { accountId: target } : {}),
    }));
    const willSync = !!(ofx?.ledger && !ofx.isCard && syncBalance && target);
    const balanceMsg = willSync ? ` Saldo da conta acertado com o do banco: ${money(ofx!.ledger!.balance)}.` : "";
    update((d) => {
      let next: AppData = { ...d, transactions: [...txs, ...d.transactions] };
      if (ofx && accountId === NEW) {
        const first = !d.accounts.some((a) => !a.archived);
        next = {
          ...next,
          accounts: [
            ...next.accounts,
            { id: newId, name: ofx.bank || "Conta do banco", kind: "corrente", initialBalance: 0, archived: false, ofxKey: ofx.key },
          ],
          defaultAccountId: first ? newId : next.defaultAccountId,
        };
      } else if (ofx && !ofx.isCard && target) {
        next = { ...next, accounts: next.accounts.map((a) => (a.id === target && !a.ofxKey ? { ...a, ofxKey: ofx.key } : a)) };
      }
      // O saldo da conta passa a bater com o que o banco informou no extrato
      if (willSync && ofx?.ledger) {
        const initialBalance = initialFor(next, target, ofx.ledger.balance, ofx.ledger.date);
        next = { ...next, accounts: next.accounts.map((a) => (a.id === target ? { ...a, initialBalance } : a)) };
      }
      return next;
    });
    setRaw([]);
    setOfx(null);
    setFileName("");
    setMessage(`${txs.length} lançamentos importados.${balanceMsg}`);
    onDone();
  }

  return (
    <div className="stack">
      <section className="card">
        <h3>Escolha o arquivo</h3>
        <p className="muted small">
          No app ou site do banco, exporte o extrato em <strong>OFX</strong> (o formato mais confiável, aceito por quase todos
          os bancos) ou em <strong>CSV</strong>. O arquivo é lido aqui no seu aparelho, e só os lançamentos que você
          confirmar são salvos.
        </p>
        <label className="dropzone">
          <Icon name="importar" size={28} />
          <span>{fileName || "Escolher arquivo OFX ou CSV"}</span>
          <input
            type="file"
            accept=".csv,.ofx,.qfx,text/csv,text/plain,application/x-ofx"
            onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
          />
        </label>
        {message && <p className="ok-msg">{message}</p>}
      </section>

      {raw.length > 0 && (
        <>
          {ofx ? (
            <section className="card">
              <h3>Extrato OFX{ofx.bank ? ` de ${ofx.bank}` : ""}</h3>
              <p className="muted small">
                Datas, valores e descrições vieram direto do banco. Lançamentos que você já importou antes aparecem
                desmarcados.
                {ofx.isCard ? " Este arquivo é de cartão: se você já lança as compras na tela Cartões, desmarque-as aqui para não contar duas vezes." : ""}
              </p>
              <div className="form">
                <label>
                  Importar para a conta
                  <select value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                    {activeAccounts(data).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                    <option value={NEW}>Nova conta: {ofx.bank || "Conta do banco"}</option>
                  </select>
                </label>
              </div>
              {ofx.ledger && !ofx.isCard && (
                <label className="check">
                  <input type="checkbox" checked={syncBalance} onChange={(e) => setSyncBalance(e.target.checked)} />
                  Usar o saldo informado pelo banco: <strong>{money(ofx.ledger.balance)}</strong> em {dateLabel(ofx.ledger.date)}
                </label>
              )}
            </section>
          ) : (
          <section className="card">
            <h3>Colunas</h3>
            <div className="mapping">
              {(["date", "description", "amount"] as const).map((k) => (
                <label key={k}>
                  {k === "date" ? "Data" : k === "description" ? "Descrição" : "Valor"}
                  <select value={cols[k]} onChange={(e) => setCols({ ...cols, [k]: Number(e.target.value) })}>
                    {header.map((h, i) => (
                      <option key={i} value={i}>
                        {h || `Coluna ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="form">
              <AccountSelect value={accountId} onChange={setAccountId} label="Importar para a conta" />
            </div>
            <label className="check">
              <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} />
              A primeira linha é o cabeçalho
            </label>
            <label className="check">
              <input type="checkbox" checked={positiveIsExpense} onChange={(e) => setPositiveIsExpense(e.target.checked)} />
              Valores positivos são gastos (comum em fatura de cartão)
            </label>
          </section>
          )}

          <section className="card">
            <div className="card-head">
              <h3>
                {selected.length} de {rows.length} para importar
              </h3>
              <button className="btn primary" disabled={!selected.length} onClick={doImport}>
                Importar {selected.length}
              </button>
            </div>
            {skipped > 0 && <p className="small muted">{skipped === 1 ? "1 linha ignorada" : `${skipped} linhas ignoradas`} por não ter data ou valor.</p>}
            {rows.some((r) => r.duplicate) && (
              <p className="small muted">Lançamentos que já existem vêm desmarcados para não duplicar.</p>
            )}
            <div className="table-wrap">
              <table className="import-table">
                <thead>
                  <tr>
                    <th />
                    <th>Data</th>
                    <th>Descrição</th>
                    <th>Tipo</th>
                    <th>Categoria</th>
                    <th className="right">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key} className={r.include ? "" : "off"}>
                      <td>
                        <input
                          type="checkbox"
                          checked={r.include}
                          onChange={(e) => set(r.key, { include: e.target.checked })}
                          aria-label="Incluir"
                        />
                      </td>
                      <td className="nowrap">{dateLabel(r.date)}</td>
                      <td>
                        {r.description}
                        {r.duplicate && <span className="badge warn">já existe</span>}
                      </td>
                      <td>
                        <select
                          value={r.type}
                          onChange={(e) => set(r.key, { type: e.target.value as TxType, categoryId: undefined })}
                        >
                          <option value="despesa">Gasto</option>
                          <option value="receita">Receita</option>
                        </select>
                      </td>
                      <td>
                        <select value={r.categoryId} onChange={(e) => set(r.key, { categoryId: e.target.value })} aria-label="Categoria">
                          {data.categories
                            .filter((c) => c.type === r.type)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
                        {r.manual && patternFrom(r.description) && !data.rules.some((x) => x.pattern === patternFrom(r.description)) && (
                          <button
                            type="button"
                            className="link rule-link"
                            title={`Sempre usar esta categoria quando a descrição tiver "${patternFrom(r.description)}"`}
                            onClick={() => addRule(r.description, r.categoryId, r.key)}
                          >
                            Criar regra
                          </button>
                        )}
                      </td>
                      <td className={`right nowrap num ${r.type === "receita" ? "pos" : ""}`}>{money(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
