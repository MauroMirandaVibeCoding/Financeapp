import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, translateError } from "./lib/supabase";
import { StoreProvider } from "./lib/store";
import App from "./App";
import { Guilloche } from "./components/Guilloche";
import { TERMS_VERSION, TermsModal, TermsText } from "./components/Terms";
import { registerServiceWorker } from "./lib/pwa";

export default function Root() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(false);

  useEffect(() => {
    registerServiceWorker();
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
      setSession(s);
      setLoading(false);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="splash">
        <img src="/favicon.svg" alt="" width={64} height={64} className="mark" />
      </div>
    );
  }
  if (recovery && session) return <NewPassword onDone={() => setRecovery(false)} />;
  if (!session) return <AuthScreen />;
  if (session.user.user_metadata?.["terms_version"] !== TERMS_VERSION) return <ConsentScreen />;

  return (
    <StoreProvider key={session.user.id} userId={session.user.id} email={session.user.email ?? ""}>
      <App />
    </StoreProvider>
  );
}

type Mode = "entrar" | "criar" | "esqueci";

function AuthScreen() {
  const [mode, setMode] = useState<Mode>("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  function switchTo(m: Mode) {
    setMode(m);
    setError("");
    setInfo("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (!email.trim()) return setError("Informe seu e-mail.");
    if (mode !== "esqueci" && password.length < 6) return setError("A senha precisa ter pelo menos 6 caracteres.");
    if (mode === "criar" && !accepted) return setError("Para criar a conta, leia e aceite os termos de uso e privacidade.");
    setBusy(true);
    const redirect = window.location.origin;
    try {
      if (mode === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setError(translateError(error.message));
      } else if (mode === "criar") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: redirect,
            data: { terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() },
          },
        });
        if (error) setError(translateError(error.message));
        else if (!data.session) {
          setInfo("Conta criada. Enviamos um link de confirmação para o seu e-mail: clique nele e depois entre aqui.");
          setMode("entrar");
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirect });
        if (error) setError(translateError(error.message));
        else setInfo("Se existir uma conta com esse e-mail, você vai receber um link para criar uma nova senha.");
      }
    } catch (err) {
      setError(translateError(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  const title = mode === "entrar" ? "Entrar" : mode === "criar" ? "Criar conta" : "Recuperar senha";

  return (
    <div className="auth">
      <Guilloche className="hero-guilloche" />
      <div className="auth-card">
        <div className="auth-brand">
          <img src="/favicon.svg" alt="" width={76} height={76} className="mark" />
          <span>Aurion</span>
        </div>
        <p className="muted center-text">Cada real no lugar certo, no celular e no computador.</p>
        <div className="auth-panel">
        <h2>{title}</h2>
        <form className="form" onSubmit={submit}>
          <label>
            E-mail
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
          </label>
          {mode !== "esqueci" && (
            <label>
              Senha
              <input
                type="password"
                autoComplete={mode === "criar" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
          )}
          {mode === "criar" && (
            <label className="check consent">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span>
                Li e aceito os{" "}
                <button type="button" className="link" onClick={() => setShowTerms(true)}>
                  termos de uso e privacidade
                </button>
                , inclusive que o administrador pode visualizar meus dados.
              </span>
            </label>
          )}
          {error && <p className="error">{error}</p>}
          {info && <p className="ok-msg">{info}</p>}
          <button className="btn primary full" disabled={busy}>
            {busy ? "Aguarde…" : mode === "entrar" ? "Entrar" : mode === "criar" ? "Criar conta" : "Enviar link"}
          </button>
        </form>
        </div>
        <div className="auth-links">
          {mode !== "entrar" && (
            <button className="link" onClick={() => switchTo("entrar")}>
              Já tenho conta
            </button>
          )}
          {mode !== "criar" && (
            <button className="link" onClick={() => switchTo("criar")}>
              Criar conta
            </button>
          )}
          {mode === "entrar" && (
            <button className="link" onClick={() => switchTo("esqueci")}>
              Esqueci a senha
            </button>
          )}
          <button className="link" onClick={() => setShowTerms(true)}>
            Termos e privacidade
          </button>
        </div>
      </div>
      {showTerms && <TermsModal onClose={() => setShowTerms(false)} />}
    </div>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 6) return setError("A senha precisa ter pelo menos 6 caracteres.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(translateError(error.message));
    else onDone();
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
        <h2>Nova senha</h2>
        <form className="form" onSubmit={submit}>
          <label>
            Nova senha
            <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="btn primary full" disabled={busy}>
            {busy ? "Salvando…" : "Salvar nova senha"}
          </button>
        </form>
        </div>
      </div>
    </div>
  );
}

/** Quem já tinha conta (ou quando os termos mudam) precisa aceitar antes de continuar */
function ConsentScreen() {
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    if (!accepted) return setError("Marque a caixa para continuar.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({
      data: { terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() },
    });
    setBusy(false);
    if (error) setError(translateError(error.message));
  }

  return (
    <div className="auth">
      <Guilloche className="hero-guilloche" />
      <div className="auth-card wide">
        <div className="auth-panel">
          <h2>Termos de uso e privacidade</h2>
          <div className="terms-scroll">
            <TermsText />
          </div>
          <label className="check consent">
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            <span>Li e aceito os termos, inclusive que o administrador pode visualizar meus dados.</span>
          </label>
          {error && <p className="error">{error}</p>}
          <div className="actions">
            <button className="btn ghost" onClick={() => supabase.auth.signOut()}>
              Sair
            </button>
            <button className="btn primary" disabled={busy} onClick={accept}>
              {busy ? "Salvando…" : "Aceitar e continuar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
