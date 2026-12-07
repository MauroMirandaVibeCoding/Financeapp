import { Modal } from "./Modal";

/** Mude a versão sempre que o texto mudar: todos precisam aceitar de novo. */
export const TERMS_VERSION = "2026-12-07";
const CONTACT = "maurojosemiranda@hotmail.com";

export function TermsText() {
  return (
    <div className="terms">
      <p className="muted small">Versão de 7 de dezembro de 2026</p>

      <h3>O que é o Aurion</h3>
      <p>
        Um aplicativo para organizar finanças pessoais: lançamentos, orçamento, metas, dívidas e cartões. As informações
        que você registra servem para você mesmo acompanhar a sua vida financeira.
      </p>

      <h3>Quais dados guardamos</h3>
      <p>
        Seu e-mail e senha (a senha fica protegida e ninguém consegue lê-la) e tudo o que você cadastra no app:
        lançamentos, categorias, orçamentos, metas, dívidas, cartões e extratos importados. Não pedimos CPF, número de
        conta nem senha de banco.
      </p>

      <h3>Onde ficam</h3>
      <p>
        No Supabase, um serviço de banco de dados com servidores nos Estados Unidos. A conexão é criptografada, e cada
        usuário só consegue acessar os próprios dados.
      </p>

      <h3>Quem pode ver</h3>
      <p>
        Você. Além disso, <strong>o administrador do Aurion pode visualizar os dados de qualquer usuário</strong>, sem
        poder alterá-los, para dar suporte, corrigir problemas e melhorar o app. Seus dados não são vendidos nem
        compartilhados com terceiros para publicidade.
      </p>

      <h3>Seus direitos (LGPD)</h3>
      <p>
        Você pode, a qualquer momento: baixar uma cópia de tudo em Ajustes → Baixar backup; corrigir qualquer informação
        no próprio app; e excluir sua conta em Ajustes → Excluir minha conta, o que apaga definitivamente seus dados.
        Para qualquer outra solicitação, escreva para <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </p>

      <h3>Responsabilidade</h3>
      <p>
        O Aurion ajuda a organizar e simular, mas não é consultoria financeira. Decisões sobre investimentos, empréstimos
        e contratos são suas.
      </p>

      <h3>Mudanças</h3>
      <p>Se estes termos mudarem, o app vai pedir que você leia e aceite a nova versão antes de continuar.</p>
    </div>
  );
}

export function TermsModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Termos de uso e privacidade" onClose={onClose}>
      <TermsText />
      <div className="actions">
        <button className="btn primary" onClick={onClose}>
          Fechar
        </button>
      </div>
    </Modal>
  );
}
