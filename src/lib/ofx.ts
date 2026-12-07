/** Leitor de extratos OFX/QFX (formato SGML antigo e XML), de conta e de cartão */

export interface OfxEntry {
  /** Identificador do lançamento no banco: evita duplicar ao importar de novo */
  fitid: string;
  date: string;
  /** Valor com sinal: negativo é saída */
  amount: number;
  description: string;
}

export interface OfxStatement {
  bank: string;
  account: string;
  isCard: boolean;
  entries: OfxEntry[];
}

export const looksLikeOfx = (name: string, text: string) => /\.(ofx|qfx)$/i.test(name) || /<OFX>/i.test(text.slice(0, 4000));

/** Valor de uma etiqueta, com ou sem fechamento (</TAG>) */
function tag(block: string, name: string): string {
  const m = block.match(new RegExp(`<${name}>([^<\\r\\n]*)`, "i"));
  return m?.[1]?.trim() ?? "";
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

function parseAmount(raw: string): number {
  const s = raw.replace(/\s/g, "");
  // Alguns bancos brasileiros usam vírgula decimal no OFX
  if (/,\d{1,2}$/.test(s)) return Number(s.replace(/\./g, "").replace(",", "."));
  return Number(s.replace(/,/g, ""));
}

function parseDate(raw: string): string | null {
  const m = raw.match(/^(\d{4})(\d{2})(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

export function parseOfx(text: string): OfxStatement {
  const body = text.slice(Math.max(0, text.search(/<OFX>/i)));
  const isCard = /<CREDITCARDMSGSRSV1>|<CCSTMTRS>/i.test(body);
  const bank = tag(body, "ORG") || tag(body, "BANKID");
  const account = tag(body, "ACCTID");
  const entries: OfxEntry[] = [];
  const blocks = body.split(/<STMTTRN>/i).slice(1);
  blocks.forEach((raw, i) => {
    const block = raw.split(/<\/STMTTRN>/i)[0] ?? raw;
    const date = parseDate(tag(block, "DTPOSTED") || tag(block, "DTUSER"));
    const amount = parseAmount(tag(block, "TRNAMT"));
    if (!date || !Number.isFinite(amount) || amount === 0) return;
    const name = decodeEntities(tag(block, "NAME"));
    const memo = decodeEntities(tag(block, "MEMO"));
    const description = (memo && name && !memo.toLowerCase().includes(name.toLowerCase()) ? `${name} ${memo}` : memo || name || "Sem descrição")
      .replace(/\s+/g, " ")
      .trim();
    const fitid = tag(block, "FITID") || `${date}-${amount}-${i}`;
    entries.push({ fitid, date, amount, description });
  });
  return { bank, account, isCard, entries };
}

/** Id estável do lançamento importado, para reconhecer o mesmo item numa nova importação */
export function ofxId(st: OfxStatement, e: OfxEntry): string {
  const base = `${st.bank}|${st.account}|${e.fitid}`;
  let h = 0;
  for (let i = 0; i < base.length; i++) h = (Math.imul(31, h) + base.charCodeAt(i)) | 0;
  return `ofx-${(h >>> 0).toString(36)}-${e.fitid.replace(/[^\w-]/g, "").slice(-24)}`;
}
