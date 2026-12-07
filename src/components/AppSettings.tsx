import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { disablePush, enablePush, pushState, sendTestPush, useInstall, type PushState } from "../lib/pwa";
import { disableLock, enableLock, lockAvailable, lockEnabled } from "../lib/lock";

const PUSH_TEXT: Record<PushState, string> = {
  indisponivel: "Este navegador não recebe notificações. No celular, use o app instalado.",
  "precisa-instalar": "No iPhone, os lembretes funcionam com o Aurion instalado na tela de início. Instale e abra por lá.",
  bloqueado: "As notificações estão bloqueadas para o Aurion. Libere nas configurações do navegador ou do celular.",
  desligado: "Receba um aviso às 8h quando uma fatura ou conta fixa estiver para vencer.",
  ligado: "Lembretes ligados neste aparelho. O aviso chega às 8h, antes de cada vencimento.",
};

export function AppSettings({ userId, email }: { userId: string; email: string }) {
  const inst = useInstall();
  const [state, setState] = useState<PushState | null>(null);
  const [days, setDays] = useState(2);
  const [summary, setSummary] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [canLock, setCanLock] = useState(false);
  const [lockOn, setLockOn] = useState(() => lockEnabled(userId));

  useEffect(() => {
    pushState().then(setState);
    lockAvailable().then(setCanLock);
    supabase
      .from("aurion_settings")
      .select("reminder_days, monthly_summary")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }: { data: { reminder_days?: number; monthly_summary?: boolean } | null }) => {
        if (typeof data?.reminder_days === "number") setDays(data.reminder_days);
        if (typeof data?.monthly_summary === "boolean") setSummary(data.monthly_summary);
      });
  }, [userId]);

  async function toggle() {
    setBusy(true);
    setMsg(null);
    if (state === "ligado") {
      await disablePush();
      setMsg({ ok: true, text: "Lembretes desligados neste aparelho." });
    } else {
      const r = await enablePush(userId);
      if (r.ok) {
        await supabase.from("aurion_settings").update({ reminders_enabled: true }).eq("user_id", userId);
        const t = await sendTestPush();
        setMsg({ ok: t.ok, text: t.ok ? "Lembretes ligados. Enviamos uma notificação de teste." : t.message });
      } else setMsg({ ok: false, text: r.message ?? "Não foi possível ligar os lembretes." });
    }
    setState(await pushState());
    setBusy(false);
  }

  async function toggleLock() {
    setMsg(null);
    if (lockOn) {
      disableLock(userId);
      setLockOn(false);
      setMsg({ ok: true, text: "Bloqueio desligado neste aparelho." });
      return;
    }
    const r = await enableLock(userId, email);
    if (r.ok) {
      setLockOn(true);
      setMsg({ ok: true, text: "Bloqueio ligado. O Aurion vai pedir a biometria ao abrir e depois de 2 minutos fora do app." });
    } else setMsg({ ok: false, text: r.message ?? "Não foi possível ligar o bloqueio." });
  }

  async function changeDays(v: number) {
    setDays(v);
    await supabase.from("aurion_settings").update({ reminder_days: v }).eq("user_id", userId);
  }

  async function changeSummary(v: boolean) {
    setSummary(v);
    await supabase.from("aurion_settings").update({ monthly_summary: v }).eq("user_id", userId);
  }

  async function test() {
    setBusy(true);
    const t = await sendTestPush();
    setMsg({ ok: t.ok, text: t.message });
    setBusy(false);
  }

  return (
    <section className="card">
      <h3>Aplicativo e lembretes</h3>

      <div className="danger-row">
        <div>
          <strong>Instalar no celular</strong>
          <p className="muted small">
            {inst.installed
              ? "O Aurion já está instalado neste aparelho."
              : inst.needsIOSSteps
                ? "No Safari, toque em Compartilhar e depois em \"Adicionar à Tela de Início\"."
                : inst.canPrompt
                  ? "Ganhe um ícone na tela de início e abra o Aurion em tela cheia, como um aplicativo."
                  : "No menu do navegador, escolha \"Instalar app\" ou \"Adicionar à tela inicial\"."}
          </p>
        </div>
        {inst.canPrompt && (
          <button className="btn primary" onClick={() => inst.install()}>
            Instalar o Aurion
          </button>
        )}
      </div>

      <div className="danger-row">
        <div>
          <strong>Bloqueio com digital ou rosto</strong>
          <p className="muted small">
            {canLock
              ? lockOn
                ? "Ligado neste aparelho: o Aurion pede a biometria ao abrir e depois de 2 minutos fora do app."
                : "Ao abrir o Aurion, ele pede a digital, o rosto ou o PIN do aparelho, como um app de banco."
              : "Disponível no app instalado em celulares e computadores com digital, rosto ou PIN."}
          </p>
        </div>
        {canLock && (
          <button className={`btn ${lockOn ? "ghost" : "primary"}`} onClick={toggleLock}>
            {lockOn ? "Desligar" : "Ligar bloqueio"}
          </button>
        )}
      </div>

      <div className="danger-row">
        <div>
          <strong>Lembretes de vencimento</strong>
          <p className="muted small">{state ? PUSH_TEXT[state] : "Verificando…"}</p>
        </div>
        {(state === "desligado" || state === "ligado") && (
          <button className={`btn ${state === "ligado" ? "ghost" : "primary"}`} disabled={busy} onClick={toggle}>
            {busy ? "Aguarde…" : state === "ligado" ? "Desligar" : "Ligar lembretes"}
          </button>
        )}
      </div>

      {state === "ligado" && (
        <div className="danger-row">
          <label className="inline-input">
            Avisar
            <select value={days} onChange={(e) => changeDays(Number(e.target.value))}>
              <option value={0}>só no dia</option>
              <option value={1}>1 dia antes</option>
              <option value={2}>2 dias antes</option>
              <option value={3}>3 dias antes</option>
              <option value={5}>5 dias antes</option>
              <option value={7}>7 dias antes</option>
            </select>
            e no dia do vencimento
          </label>
          <button className="btn ghost sm" disabled={busy} onClick={test}>
            Enviar teste
          </button>
        </div>
      )}
      {state === "ligado" && (
        <label className="check">
          <input type="checkbox" checked={summary} onChange={(e) => changeSummary(e.target.checked)} />
          Receber no dia 1 o resumo do mês que passou (quanto entrou, saiu e sobrou)
        </label>
      )}
      {msg && <p className={msg.ok ? "ok-msg" : "error"}>{msg.text}</p>}
    </section>
  );
}
