import { useEffect, useRef, useState, type FormEvent } from "react";
import { supabase, translateError } from "../lib/supabase";
import { unlockWithBiometrics } from "../lib/lock";
import { Guilloche } from "./Guilloche";

export function LockScreen({ userId, email, onUnlock }: { userId: string; email: string; onUnlock: () => void }) {
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const tried = useRef(false);

  async function biometrics() {
    setError("");
    setBusy(true);
    const ok = await unlockWithBiometrics(userId);
    setBusy(false);
    if (ok) onUnlock();
    else setError("Não foi possível confirmar. Tente de novo ou use a senha.");
  }

  useEffect(() => {
    // Tenta sozinho ao abrir; alguns navegadores exigem um toque, aí o botão resolve
    if (tried.current) return;
    tried.current = true;
    unlockWithBiometrics(userId).then((ok) => ok && onUnlock());
  }, [userId, onUnlock]);

  async function withPassword(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setError(translateError(error.message));
    else onUnlock();
  }

  return (
    <div className="auth">
      <Guilloche className="hero-guilloche" />
      <div className="auth-card">
        <div className="auth-brand">
          <img src="/favicon.svg" alt="" width={76} height={76} className="mark" />
          <span>Aurion</span>
        </div>
        <div className="auth-panel">
          <h2>Bloqueado</h2>
          {usePassword ? (
            <form className="form" onSubmit={withPassword}>
              <label>
                Senha de {email}
                <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
              </label>
              {error && <p className="error">{error}</p>}
              <button className="btn primary full" disabled={busy}>
                {busy ? "Aguarde…" : "Desbloquear"}
              </button>
            </form>
          ) : (
            <>
              <p className="muted">Use a digital, o rosto ou o PIN do aparelho para abrir.</p>
              {error && <p className="error">{error}</p>}
              <button className="btn primary full" disabled={busy} onClick={biometrics}>
                {busy ? "Aguarde…" : "Desbloquear"}
              </button>
            </>
          )}
        </div>
        <div className="auth-links">
          <button className="link" onClick={() => setUsePassword(!usePassword)}>
            {usePassword ? "Usar biometria" : "Usar a senha"}
          </button>
          <button className="link" onClick={() => supabase.auth.signOut()}>
            Sair da conta
          </button>
        </div>
      </div>
    </div>
  );
}
