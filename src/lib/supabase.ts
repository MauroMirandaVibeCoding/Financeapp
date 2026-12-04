import { createClient } from "@supabase/supabase-js";

// A chave publicável é pública por natureza: a segurança dos dados vem das regras (RLS) do banco.
// Para usar outro projeto, defina VITE_SUPABASE_URL e VITE_SUPABASE_KEY nas variáveis de ambiente.
const url = import.meta.env.VITE_SUPABASE_URL || "https://fapasaonrgyjuguvmnoc.supabase.co";
const key = import.meta.env.VITE_SUPABASE_KEY || "sb_publishable_mWNKl1VAfpPHj16QHVBdBQ__vFJdx-2";

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

const ERRORS: [RegExp, string][] = [
  [/invalid login credentials/i, "E-mail ou senha incorretos."],
  [/email not confirmed/i, "Confirme seu e-mail antes de entrar. Procure a mensagem do Supabase na sua caixa de entrada."],
  [/already registered|already exists/i, "Esse e-mail já tem conta. Use \"Entrar\"."],
  [/password should be at least/i, "A senha precisa ter pelo menos 6 caracteres."],
  [/rate limit|too many/i, "Muitas tentativas. Espere alguns minutos e tente de novo."],
  [/invalid email|unable to validate email/i, "E-mail inválido."],
  [/failed to fetch|network/i, "Sem conexão com o servidor. Verifique sua internet."],
  [/same.*password|different from the old/i, "A nova senha precisa ser diferente da anterior."],
];

export function translateError(message: string): string {
  for (const [re, pt] of ERRORS) if (re.test(message)) return pt;
  return message;
}
