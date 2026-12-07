// Aurion — lembretes de vencimento por notificação (Web Push).
// Chamada todo dia pelo agendador (cabeçalho x-cron-secret) ou pelo app, com o login do usuário, para um teste.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CONTACT = "mailto:maurojosemiranda@hotmail.com";
const TZ = "America/Sao_Paulo";

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

async function getConfig(key: string): Promise<string | null> {
  const { data } = await admin.from("aurion_config").select("value").eq("key", key).maybeSingle();
  return data?.value ?? null;
}

const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Chaves VAPID: criadas aqui na primeira vez e guardadas só no banco */
async function vapid(): Promise<{ publicKey: string; privateKey: string }> {
  const pub = await getConfig("vapid_public");
  const priv = await getConfig("vapid_private");
  if (pub && priv) return { publicKey: pub, privateKey: priv };
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  const raw = new Uint8Array(65);
  raw[0] = 4;
  raw.set(fromB64url(jwk.x!), 1);
  raw.set(fromB64url(jwk.y!), 33);
  const keys = { publicKey: b64url(raw), privateKey: jwk.d! };
  await admin.from("aurion_config").upsert([
    { key: "vapid_public", value: keys.publicKey },
    { key: "vapid_private", value: keys.privateKey },
  ]);
  return keys;
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function todayIn(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function clampDay(month: string, day: number): string {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

interface Item {
  when: string;
  text: string;
}

/** O que vence hoje e daqui a `days` dias para um usuário */
async function dueItems(userId: string, days: number, today: string): Promise<Item[]> {
  const dates = [...new Set([today, addDays(today, days)])];
  const label = (d: string) => (d === today ? "Hoje" : days === 1 ? "Amanhã" : `Em ${days} dias`);
  const items: Item[] = [];

  const [{ data: cardTx }, { data: cards }, { data: rules }] = await Promise.all([
    admin.from("aurion_transactions").select("card_id, date, amount").eq("user_id", userId).not("card_id", "is", null).in("date", dates),
    admin.from("aurion_cards").select("id, name").eq("user_id", userId),
    admin.from("aurion_recurring").select("description, amount, type, day, start_month, end_month, active").eq("user_id", userId).eq("active", true).eq("type", "despesa"),
  ]);

  const invoices = new Map<string, number>();
  for (const t of cardTx ?? []) {
    const k = `${t.date}|${t.card_id}`;
    invoices.set(k, (invoices.get(k) ?? 0) + Number(t.amount));
  }
  for (const [k, total] of invoices) {
    const [date, cardId] = k.split("|");
    const name = cards?.find((c) => c.id === cardId)?.name ?? "cartão";
    items.push({ when: date, text: `${label(date)}: fatura ${name}, ${brl(total)}` });
  }

  for (const d of dates) {
    const month = d.slice(0, 7);
    for (const r of rules ?? []) {
      if (r.start_month > month || (r.end_month && r.end_month < month)) continue;
      if (clampDay(month, r.day) !== d) continue;
      items.push({ when: d, text: `${label(d)}: ${r.description}, ${brl(Number(r.amount))}` });
    }
  }
  return items.sort((a, b) => a.when.localeCompare(b.when));
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Resumo do mês anterior: entradas, saídas, sobra e a categoria que mais pesou */
async function monthSummary(userId: string, today: string): Promise<Record<string, string> | null> {
  const [y, m] = today.split("-").map(Number);
  const prev = new Date(Date.UTC(y, m - 2, 1));
  const month = prev.toISOString().slice(0, 7);
  const last = new Date(Date.UTC(prev.getUTCFullYear(), prev.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
  const { data: txs } = await admin
    .from("aurion_transactions")
    .select("amount, type, category_id")
    .eq("user_id", userId)
    .gte("date", `${month}-01`)
    .lte("date", last);
  if (!txs?.length) return null;
  let inc = 0;
  let out = 0;
  const byCat = new Map<string, number>();
  for (const t of txs) {
    const v = Number(t.amount);
    if (t.type === "receita") inc += v;
    else {
      out += v;
      byCat.set(t.category_id, (byCat.get(t.category_id) ?? 0) + v);
    }
  }
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0];
  let topName = "";
  if (top) {
    const { data: cat } = await admin.from("aurion_categories").select("name").eq("user_id", userId).eq("id", top[0]).maybeSingle();
    topName = cat?.name ?? top[0];
  }
  const net = inc - out;
  const name = MONTHS[prev.getUTCMonth()];
  const lines = [
    `Entrou ${brl(inc)}, saiu ${brl(out)}.`,
    net >= 0 ? `Sobraram ${brl(net)}${inc > 0 ? ` (${Math.round((net / inc) * 100)}% da renda)` : ""}.` : `Faltaram ${brl(-net)}.`,
  ];
  if (top) lines.push(`Onde mais gastou: ${topName}, ${brl(top[1])}.`);
  return { title: `Seu ${name} no Aurion`, body: lines.join("\n"), tag: `aurion-resumo-${month}`, url: "/" };
}

interface Sub {
  endpoint: string;
  user_id: string;
  p256dh: string;
  auth: string;
}

async function send(sub: Sub, payload: Record<string, string>): Promise<boolean> {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), {
      TTL: 60 * 60 * 20,
    });
    await admin.from("aurion_push_subscriptions").update({ last_sent_at: new Date().toISOString() }).eq("endpoint", sub.endpoint);
    return true;
  } catch (err) {
    const code = (err as { statusCode?: number }).statusCode;
    // Inscrição expirada ou removida pelo aparelho
    if (code === 404 || code === 410) await admin.from("aurion_push_subscriptions").delete().eq("endpoint", sub.endpoint);
    console.error("push falhou", code, String(err).slice(0, 200));
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "use POST" }, 405);

  let body: { mode?: string } = {};
  try {
    body = await req.json();
  } catch {
    /* corpo vazio */
  }

  const keys = await vapid();
  webpush.setVapidDetails(CONTACT, keys.publicKey, keys.privateKey);
  const today = todayIn(TZ);

  // Agendador diário
  const cronSecret = req.headers.get("x-cron-secret");
  if (cronSecret) {
    if (cronSecret !== (await getConfig("cron_secret"))) return json({ error: "não autorizado" }, 401);
    const { data: subs } = await admin.from("aurion_push_subscriptions").select("endpoint, user_id, p256dh, auth");
    const { data: prefs } = await admin.from("aurion_settings").select("user_id, reminders_enabled, reminder_days, monthly_summary");
    const firstOfMonth = today.endsWith("-01");
    const byUser = new Map<string, Sub[]>();
    for (const s of subs ?? []) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);
    let sent = 0;
    for (const [userId, list] of byUser) {
      const p = prefs?.find((x) => x.user_id === userId);
      if (firstOfMonth && p?.monthly_summary !== false) {
        const summary = await monthSummary(userId, today);
        if (summary) for (const s of list) if (await send(s, summary)) sent++;
      }
      if (p && p.reminders_enabled === false) continue;
      const items = await dueItems(userId, p?.reminder_days ?? 2, today);
      if (!items.length) continue;
      const payload = {
        title: items.length === 1 ? "Conta a vencer" : `${items.length} contas a vencer`,
        body: items.map((i) => i.text).join("\n"),
        tag: `aurion-${today}`,
        url: "/",
      };
      for (const s of list) if (await send(s, payload)) sent++;
    }
    return json({ ok: true, today, users: byUser.size, sent });
  }

  // Chamadas do app: exigem o login do usuário
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  const { data: userData } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const user = userData?.user;
  if (!user) return json({ error: "não autenticado" }, 401);

  if (body.mode === "preview") {
    const { data: p } = await admin.from("aurion_settings").select("reminder_days").eq("user_id", user.id).maybeSingle();
    return json({ today, items: await dueItems(user.id, p?.reminder_days ?? 2, today) });
  }

  if (body.mode === "summary-preview") {
    return json({ summary: await monthSummary(user.id, today) });
  }

  if (body.mode === "test") {
    const { data: subs } = await admin.from("aurion_push_subscriptions").select("endpoint, user_id, p256dh, auth").eq("user_id", user.id);
    let sent = 0;
    for (const s of subs ?? []) {
      if (await send(s, { title: "Aurion", body: "Lembretes ativados. Você será avisado das contas e faturas antes do vencimento.", tag: "aurion-teste" }))
        sent++;
    }
    return json({ ok: true, devices: subs?.length ?? 0, sent });
  }

  return json({ publicKey: keys.publicKey });
});
