/*
 * Bloqueio do app com a biometria do aparelho (digital, rosto ou PIN do celular), via WebAuthn.
 * Funciona como a tela de bloqueio dos apps de banco: protege quem pega o celular desbloqueado.
 * A credencial fica só neste aparelho; os dados continuam protegidos pelo login no servidor.
 */

const key = (userId: string) => `aurion:bloqueio:${userId}`;
const LOCK_AFTER_MS = 2 * 60 * 1000;

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export async function lockAvailable(): Promise<boolean> {
  try {
    if (typeof window === "undefined" || !window.PublicKeyCredential || window.self !== window.top) return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function lockEnabled(userId: string): boolean {
  try {
    return !!localStorage.getItem(key(userId));
  } catch {
    return false;
  }
}

export async function enableLock(userId: string, email: string): Promise<{ ok: boolean; message?: string }> {
  try {
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge: random(32),
        rp: { name: "Aurion", id: location.hostname },
        user: { id: new TextEncoder().encode(userId).slice(0, 64), name: email || "Aurion", displayName: email || "Aurion" },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
        timeout: 60000,
        attestation: "none",
      },
    })) as PublicKeyCredential | null;
    if (!cred) return { ok: false, message: "O aparelho não criou a chave de desbloqueio." };
    localStorage.setItem(key(userId), b64url(cred.rawId));
    return { ok: true };
  } catch (err) {
    const name = (err as { name?: string }).name;
    return { ok: false, message: name === "NotAllowedError" ? "Cancelado." : "Este aparelho não permitiu o bloqueio com biometria." };
  }
}

export function disableLock(userId: string) {
  try {
    localStorage.removeItem(key(userId));
  } catch {
    /* ignora */
  }
}

/** Pede a digital/rosto do aparelho; true se confirmou */
export async function unlockWithBiometrics(userId: string): Promise<boolean> {
  const id = (() => {
    try {
      return localStorage.getItem(key(userId));
    } catch {
      return null;
    }
  })();
  if (!id) return true;
  try {
    const res = await navigator.credentials.get({
      publicKey: {
        challenge: random(32),
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: fromB64url(id) }],
        userVerification: "required",
        timeout: 60000,
      },
    });
    return !!res;
  } catch {
    return false;
  }
}

/** Quanto tempo fora do app faz ele bloquear de novo */
export const lockAfterMs = LOCK_AFTER_MS;
