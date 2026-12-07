import { useEffect, useState } from "react";
import { supabase } from "./supabase";

/* Instalação no celular e notificações (Web Push). */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

/** Dentro do editor do Lovable (iframe) o service worker não é registrado */
const inIframe = () => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

export function registerServiceWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator) || inIframe()) return;
  navigator.serviceWorker.register("/sw.js").catch(() => {
    /* sem service worker o app funciona normalmente, só sem modo offline e lembretes */
  });
}

export const isStandalone = () =>
  typeof window !== "undefined" &&
  (window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);

export const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const isMobile = () => typeof navigator !== "undefined" && (/android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || isIOS());

/** Estado da instalação: pode instalar com um toque, precisa de instruções (iPhone) ou já está instalado */
export function useInstall() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  const installed = isStandalone();
  return {
    installed,
    canPrompt: !installed && !!deferred,
    needsIOSSteps: !installed && !deferred && isIOS(),
    async install() {
      if (!deferred) return false;
      await deferred.prompt();
      const choice = await deferred.userChoice;
      deferred = null;
      notify();
      return choice.outcome === "accepted";
    },
  };
}

// ---------- Notificações ----------

export type PushState = "indisponivel" | "precisa-instalar" | "bloqueado" | "desligado" | "ligado";

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !inIframe();

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function pushState(): Promise<PushState> {
  if (!pushSupported()) return isIOS() && !isStandalone() ? "precisa-instalar" : "indisponivel";
  if (Notification.permission === "denied") return "bloqueado";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "ligado" : "desligado";
}

export async function enablePush(userId: string): Promise<{ ok: boolean; message?: string }> {
  if (!pushSupported()) return { ok: false, message: "Este navegador não recebe notificações." };
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, message: "As notificações foram bloqueadas. Libere nas configurações do navegador." };
  registerServiceWorker();
  const reg = await navigator.serviceWorker.ready;
  let key = (await supabase.rpc("aurion_vapid_public_key")).data as string | null;
  if (!key) {
    // Primeira vez no projeto: a função cria as chaves
    const r = await supabase.functions.invoke("aurion-reminders", { body: {} });
    key = (r.data as { publicKey?: string } | null)?.publicKey ?? null;
  }
  if (!key) return { ok: false, message: "Não foi possível preparar as notificações agora." };
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
  const j = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!j.endpoint || !j.keys?.p256dh || !j.keys.auth) return { ok: false, message: "O navegador não entregou a inscrição." };
  // Se o aparelho estava inscrito em outra conta, começa do zero
  await supabase.from("aurion_push_subscriptions").delete().eq("endpoint", j.endpoint);
  const { error } = await supabase.from("aurion_push_subscriptions").insert({
    endpoint: j.endpoint,
    user_id: userId,
    p256dh: j.keys.p256dh,
    auth: j.keys.auth,
    user_agent: navigator.userAgent.slice(0, 300),
  });
  if (error) {
    await sub.unsubscribe();
    return { ok: false, message: "Não foi possível salvar a inscrição deste aparelho." };
  }
  return { ok: true };
}

/** Desliga as notificações neste aparelho (também usado ao sair da conta) */
export async function disablePush(): Promise<void> {
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await supabase.from("aurion_push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}

export async function sendTestPush(): Promise<{ ok: boolean; message: string }> {
  const { data, error } = await supabase.functions.invoke("aurion-reminders", { body: { mode: "test" } });
  if (error) return { ok: false, message: "Não foi possível enviar o teste agora." };
  const r = data as { sent?: number; devices?: number };
  if (!r.devices) return { ok: false, message: "Nenhum aparelho com lembretes ligados." };
  return r.sent
    ? { ok: true, message: `Notificação enviada para ${r.sent} ${r.sent === 1 ? "aparelho" : "aparelhos"}.` }
    : { ok: false, message: "O envio falhou. Desligue e ligue os lembretes de novo." };
}
