import { useMemo, useState } from "react";
import type { Transaction, TxType } from "../types";
import { useStore } from "../lib/store";
import { dateLabel, money, parseMoney, uid } from "../lib/format";
import { guessColumns, looksLikeHeader, parseCSV, parseDate, type ColumnGuess } from "../lib/csv";
import { suggestCategory } from "../lib/defaults";
import { Icon } from "../components/Icons";
import { AccountSelect } from "../components/AccountSelect";
import { defaultAccountId } from "../lib/accounts";

type Patch = { [K in keyof Row]?: Row[K] | undefined };

interface Row {
  key: number;
  date: string;
  description: string;
  amount: number;
  type: TxType;
  categoryId: string;
  include: boolean;
  duplicate: boolean;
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
  const [accountId, setAccountId] = useState(() => defaultAccountId(data) ?? "");

  async function onFile(file: File) {
    const buf = await file.arrayBuffer();
    let text = new TextDecoder("utf-8").decode(buf);
    if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf);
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
    const out: Row[] = [];
    body.forEach((r, i) => {
      const date = parseDate(r[cols.date] ?? "");
      const n = parseMoney(r[cols.amount] ?? "");
      if (!date || Number.isNaN(n) || n === 0) return;
      const description = (r[cols.description] ?? "").replace(/\s+/g, " ").trim() || "Sem descrição";
      const isExpense = positiveIsExpense ? n > 0 : n < 0;
      const type: TxType = isExpense ? "despesa" : "receita";
      const amount = Math.round(Math.abs(n) * 100) / 100;
      const duplicate = existing.has(`${date}|${amount.toFixed(2)}|${description.toLowerCase()}`);
      const base: Row = {
        key: i,
        date,
        description,
        amount,
        type,
        categoryId: suggestCategory(description, type),
        include: !duplicate,
        duplicate,
      };
      const o = overrides[i] ?? {};
      const finalType = o.type ?? type;
      out.push({
        ...base,
        include: o.include ?? base.include,
        type: finalType,
        categoryId: o.categoryId ?? (finalType === type ? base.categoryId : suggestCategory(description, finalType)),
      });
    });
    return out;
  }, [body, cols, positiveIsExpense, overrides, data.transactions]);

  const selected = rows.filter((r) => r.include);
  const skipped = body.length - rows.length;

  function set(key: number, patch: Patch) {
    setOverrides((o) => ({ ...o, [key]: { ...o[key], ...patch } }));
  }

  function doImport() {
    const txs: Transaction[] = selected.map((r) => ({
      id: uid(),
      date: r.date,
      description: r.description,
      amount: r.amount,
      type: r.type,
      categoryId: r.categoryId,
      ...(accountId ? { accountId } : {}),
    }));
    update((d) => ({ ...d, transactions: [...txs, ...d.transactions] }));
    setRaw([]);
    setFileName("");
    setMessage(`${txs.length} lançamentos importados.`);
    onDone();
  }

  return (
    <div className="stack">
      <section className="card">
        <h3>Escolha o arquivo</h3>
        <p className="muted small">
          Baixe o extrato da conta ou a fatura do cartão em <strong>CSV</strong> no app ou site do banco e escolha o
          arquivo abaixo. O arquivo é lido só aqui no seu navegador; nada é enviado para lugar nenhum.
        </p>
        <label className="dropzone">
          <Icon name="importar" size={28} />
          <span>{fileName || "Escolher arquivo CSV"}</span>
          <input
            type="file"
            accept=".csv,text/csv,text/plain"
            onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
          />
        </label>
        {message && <p className="ok-msg">{message}</p>}
      </section>

      {raw.length > 0 && (
        <>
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
                        <select value={r.categoryId} onChange={(e) => set(r.key, { categoryId: e.target.value })}>
                          {data.categories
                            .filter((c) => c.type === r.type)
                            .map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                        </select>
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
