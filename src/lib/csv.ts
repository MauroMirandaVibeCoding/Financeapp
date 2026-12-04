import { parseMoney } from "./format";

/** Lê CSV com aspas, detectando o separador (; , ou tab) */
export function parseCSV(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/).find((l) => l.trim()) ?? "";
  const counts = { ";": 0, ",": 0, "\t": 0 } as Record<string, number>;
  let inQ = false;
  for (const ch of firstLine) {
    if (ch === '"') inQ = !inQ;
    else if (!inQ && ch in counts) counts[ch] = (counts[ch] ?? 0) + 1;
  }
  const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const sep = best && best[1] > 0 ? best[0] : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  inQ = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQ) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else inQ = false;
      } else field += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === sep) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row.map((c) => c.trim()));
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim() !== "")) rows.push(row.map((c) => c.trim()));
  return rows;
}

/** Converte datas comuns de extratos para AAAA-MM-DD */
export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    return iso(y, Number(m[2]), Number(m[1]));
  }
  return null;
}

function iso(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export interface ColumnGuess {
  date: number;
  description: number;
  amount: number;
}

/** Tenta adivinhar as colunas pelo cabeçalho ou pelo conteúdo */
export function guessColumns(header: string[], sample: string[][]): ColumnGuess {
  const h = header.map((x) => x.toLowerCase());
  const find = (words: string[]) => h.findIndex((x) => words.some((w) => x.includes(w)));
  let date = find(["data", "date", "dt"]);
  let description = find(["descri", "hist", "lançamento", "lancamento", "title", "estabelecimento", "detalhe", "memo"]);
  let amount = find(["valor", "amount", "value", "quantia", "montante"]);

  const cols = header.length;
  const score = (fn: (v: string) => boolean) =>
    Array.from({ length: cols }, (_, c) => sample.filter((r) => r[c] !== undefined && fn(r[c])).length);
  if (date < 0) {
    const s = score((v) => parseDate(v) !== null);
    date = s.indexOf(Math.max(...s));
  }
  if (amount < 0) {
    const s = score((v) => /\d/.test(v) && !Number.isNaN(parseMoney(v)) && parseDate(v) === null);
    amount = s.indexOf(Math.max(...s));
  }
  if (description < 0) {
    const s = score((v) => /[a-zA-ZÀ-ú]{3,}/.test(v));
    description = s.findIndex((v, i) => i !== date && i !== amount && v === Math.max(...s));
    if (description < 0) description = [0, 1, 2].find((i) => i !== date && i !== amount) ?? 0;
  }
  return { date, description, amount };
}

/** Indica se a primeira linha parece um cabeçalho (sem data nem valor) */
export function looksLikeHeader(row: string[]): boolean {
  return !row.some((c) => parseDate(c) !== null);
}
