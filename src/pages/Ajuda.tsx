import { useMemo, useState, type ReactNode } from "react";
import type { Page } from "../types";
import { norm } from "../lib/rules";

interface Topic {
  id: string;
  title: string;
  /** Tela relacionada, para o botão "Abrir" */
  page?: Page | undefined;
  /** Texto usado na busca (sem marcação) */
  text: string;
  body: ReactNode;
}

const TOPICS: Topic[] = [
  {
    id: "comecar",
    title: "Por onde começar",
    text: "primeiros passos ordem contas saldo extrato contas fixas cartões orçamento metas",
    body: (
      <ol>
        <li>
          <strong>Contas:</strong> cadastre suas contas (corrente, poupança, investimentos) com o saldo que aparece hoje no
          banco.
        </li>
        <li>
          <strong>Importar extrato:</strong> traga os últimos meses em OFX para o Aurion conhecer seus gastos.
        </li>
        <li>
          <strong>Contas fixas:</strong> salário, aluguel, internet e tudo o que se repete todo mês.
        </li>
        <li>
          <strong>Cartões:</strong> cadastre os cartões e lance as compras parceladas que ainda estão rodando.
        </li>
        <li>
          <strong>Orçamento e metas:</strong> use "Sugerir limites" e crie sua reserva de emergência.
        </li>
        <li>
          <strong>Celular:</strong> instale o app e ligue os lembretes em Ajustes.
        </li>
      </ol>
    ),
  },
  {
    id: "painel",
    title: "Painel",
    page: "painel",
    text: "painel saldo do mês entradas saídas gráfico últimos 6 meses gastos por categoria vence próximos 7 dias suas contas patrimônio fora do normal",
    body: (
      <>
        <p>
          O quadro escuro mostra o <strong>saldo do mês</strong> (o que entrou menos o que saiu) e quanto da renda você
          guardou. As setas no topo trocam o mês.
        </p>
        <p>Abaixo aparecem, quando houver:</p>
        <ul>
          <li>
            <strong>Fora do normal:</strong> categorias em que você já gastou bem mais que a sua média.
          </li>
          <li>
            <strong>Suas contas:</strong> saldo de cada conta e o patrimônio total.
          </li>
          <li>
            <strong>Vence nos próximos 7 dias:</strong> faturas e contas fixas que estão chegando.
          </li>
          <li>
            <strong>Atenção ao orçamento:</strong> categorias perto do limite ou que estouraram.
          </li>
          <li>Gráfico dos últimos 6 meses e o ranking de gastos por categoria.</li>
        </ul>
      </>
    ),
  },
  {
    id: "lancamentos",
    title: "Lançamentos",
    page: "lancamentos",
    text: "lançamentos novo gasto receita editar excluir buscar filtro categoria conta botão mais",
    body: (
      <>
        <p>
          Use o botão <strong>+</strong> (no canto da tela) para lançar um gasto ou uma receita. Ao digitar a descrição, a
          categoria se ajusta sozinha pelas suas regras.
        </p>
        <p>
          Na tela Lançamentos você busca, filtra por tipo, categoria e conta, edita e exclui. As etiquetas mostram de onde
          veio cada item: <em>Fixa</em> (conta fixa) ou o nome do cartão (parcela).
        </p>
        <p>
          Parcelas de cartão são editadas na tela Cartões. Excluir o lançamento de uma conta fixa apaga só aquele mês.
        </p>
      </>
    ),
  },
  {
    id: "contas",
    title: "Contas e saldo",
    page: "contas",
    text: "contas saldo corrente poupança investimentos dinheiro conta padrão transferir transferência ajustar saldo patrimônio",
    body: (
      <>
        <p>
          Cada conta começa com o <strong>saldo de hoje</strong> e, a partir daí, cada lançamento entra ou sai dela. Se o
          banco mostrar outro valor, edite a conta e informe o saldo certo: o Aurion se ajusta.
        </p>
        <p>
          A <strong>conta padrão</strong> recebe os lançamentos em que você não escolheu conta. Faturas de cartão saem da
          conta escolhida no cartão.
        </p>
        <p>
          <strong>Transferir</strong> move dinheiro entre contas (por exemplo, para a poupança). Isso muda os saldos, mas
          não conta como gasto nem como receita.
        </p>
      </>
    ),
  },
  {
    id: "previsao",
    title: "Previsão",
    page: "previsao",
    text: "previsão saldo futuro 30 60 90 dias menor saldo negativo gráfico agendado automático estimado",
    body: (
      <>
        <p>
          Mostra como o saldo vai ficar dia a dia nos próximos 30, 60 ou 90 dias, contando parcelas do cartão, contas fixas
          e lançamentos com data futura.
        </p>
        <p>
          O ponto dourado no gráfico marca o <strong>menor saldo</strong> do período. Se em algum dia o saldo ficar
          negativo, aparece um aviso com a data, para você se antecipar.
        </p>
        <p>
          Funciona sozinha: sem contas cadastradas, o saldo de hoje é estimado por tudo o que você já lançou. Ao importar um
          extrato OFX, o Aurion cria a conta do banco e passa a usar o saldo real informado por ele.
        </p>
      </>
    ),
  },
  {
    id: "cartoes",
    title: "Cartões de crédito",
    page: "cartoes",
    text: "cartão crédito fatura fechamento vencimento parcelado parcelas limite comprometido disponível compra",
    body: (
      <>
        <p>
          Cadastre o cartão com limite, <strong>dia de fechamento</strong> e <strong>dia de vencimento</strong>. Depois,
          lance as compras com o valor total e o número de parcelas.
        </p>
        <p>
          O Aurion coloca cada parcela na fatura certa: compras feitas a partir do dia do fechamento vão para a fatura do
          mês seguinte. As parcelas aparecem nos lançamentos na data de vencimento da fatura.
        </p>
        <p>
          O cartão mostra a próxima fatura, as dos próximos meses e o <strong>limite comprometido</strong> (tudo o que ainda
          vai vencer).
        </p>
      </>
    ),
  },
  {
    id: "fixas",
    title: "Contas fixas",
    page: "fixos",
    text: "contas fixas recorrente salário aluguel internet todo mês pausar retomar dia",
    body: (
      <>
        <p>
          Cadastre uma vez e o Aurion lança sozinho todo mês, no dia escolhido. Se o dia não existir no mês (como 31 em
          fevereiro), usa o último dia.
        </p>
        <p>
          Dá para <strong>pausar</strong> e retomar, e definir um mês final. Mudar o valor vale daqui para a frente; os
          meses já lançados não mudam.
        </p>
      </>
    ),
  },
  {
    id: "importar",
    title: "Importar extrato",
    page: "importar",
    text: "importar extrato ofx csv banco arquivo duplicado repetido criar regra categoria fatura saldo automático conta",
    body: (
      <>
        <p>
          No app ou site do banco, exporte o extrato em <strong>OFX</strong> (o mais confiável) ou CSV e escolha o arquivo.
          Você revê tudo antes de importar: tipo, categoria e quais linhas entram.
        </p>
        <p>
          Lançamentos que já existem vêm <strong>desmarcados</strong>, então importar o mesmo arquivo de novo não duplica.
        </p>
        <p>
          No OFX da conta, o Aurion reconhece o banco: na primeira vez cria a conta sozinho, nas próximas usa a mesma. Ele
          também acerta o saldo da conta com o valor que o banco informa no extrato, então você não precisa digitar saldo.
        </p>
        <p>
          Se você trocar a categoria de uma linha, aparece <strong>Criar regra</strong>: a partir daí, descrições parecidas
          já chegam na categoria certa.
        </p>
      </>
    ),
  },
  {
    id: "regras",
    title: "Regras de categoria",
    page: "ajustes",
    text: "regras categoria automática contém ifood uber aplicar existentes",
    body: (
      <>
        <p>
          Em Ajustes, crie regras do tipo "se a descrição contém <em>ifood</em>, use Alimentação". Maiúsculas e acentos não
          importam, e a regra com o texto mais longo vence.
        </p>
        <p>
          Valem na importação e no lançamento manual. O botão <strong>Aplicar aos lançamentos que já existem</strong>
          recategoriza o histórico.
        </p>
      </>
    ),
  },
  {
    id: "orcamento",
    title: "Orçamento",
    page: "orcamento",
    text: "orçamento limite categoria estourou perto do limite sugerir limites média",
    body: (
      <>
        <p>
          Defina quanto quer gastar por mês em cada categoria. A barra fica amarela a partir de 80% do limite e vermelha
          quando estoura, e o painel avisa.
        </p>
        <p>
          <strong>Sugerir limites</strong> propõe valores pela média dos seus últimos 3 meses; você revisa antes de usar.
        </p>
      </>
    ),
  },
  {
    id: "anormal",
    title: "Gastos fora do normal",
    page: "painel",
    text: "fora do normal alerta acima da média gasto alto",
    body: (
      <p>
        No painel, uma categoria aparece em "Fora do normal" quando o mês já passou 30% (e pelo menos R$ 50) da média dos 3
        meses anteriores. Só funciona com pelo menos 2 meses de histórico.
      </p>
    ),
  },
  {
    id: "metas",
    title: "Metas",
    page: "metas",
    text: "metas reserva de emergência viagem prazo guardar retirar por mês acompanhar saldo conta",
    body: (
      <>
        <p>
          Informe o valor e, se quiser, o prazo: o Aurion calcula quanto guardar por mês. Use <strong>Guardar</strong> e{" "}
          <strong>Retirar</strong> para atualizar.
        </p>
        <p>
          Ou ligue a meta a uma conta (por exemplo, a poupança): ela passa a acompanhar o saldo da conta sozinha.
        </p>
      </>
    ),
  },
  {
    id: "dividas",
    title: "Dívidas",
    page: "dividas",
    text: "dívidas empréstimo financiamento juros avalanche bola de neve quitação valor extra pagar",
    body: (
      <>
        <p>Cadastre saldo devedor, juros ao mês e parcela mínima. O Aurion mostra quando você fica livre e quanto paga de juros.</p>
        <ul>
          <li>
            <strong>Avalanche:</strong> ataca primeiro a dívida de juros mais altos. Gasta menos com juros.
          </li>
          <li>
            <strong>Bola de neve:</strong> ataca primeiro a de menor saldo. Dá vitórias rápidas.
          </li>
        </ul>
        <p>
          Pague o mínimo de todas e coloque o <strong>valor extra</strong> na primeira da lista. Use "Pagar" para abater do
          saldo.
        </p>
      </>
    ),
  },
  {
    id: "retrospectiva",
    title: "Retrospectiva",
    page: "retrospectiva",
    text: "retrospectiva ano anual quanto guardei mês mais caro maiores gastos juros",
    body: (
      <p>
        O ano em números: quanto entrou, saiu e ficou com você, o mês mais caro, onde mais gastou, juros pagos e os maiores
        gastos (compras parceladas contam como uma só).
      </p>
    ),
  },
  {
    id: "celular",
    title: "Instalar no celular",
    page: "ajustes",
    text: "instalar celular aplicativo tela de início iphone android safari",
    body: (
      <>
        <p>
          <strong>Android:</strong> toque em "Instalar" no aviso do painel ou em Ajustes.
        </p>
        <p>
          <strong>iPhone:</strong> no Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".
        </p>
        <p>Instalado, o Aurion abre em tela cheia e funciona mesmo sem internet, com a última versão vista.</p>
      </>
    ),
  },
  {
    id: "lembretes",
    title: "Lembretes e resumo mensal",
    page: "ajustes",
    text: "lembretes notificação vencimento 8h resumo mensal dia 1 teste",
    body: (
      <>
        <p>
          Em Ajustes, toque em <strong>Ligar lembretes</strong>. Todo dia às 8h chega um aviso das faturas e contas fixas
          que vencem hoje e daqui a alguns dias (você escolhe quantos).
        </p>
        <p>No dia 1 de cada mês chega o resumo do mês anterior: quanto entrou, saiu, sobrou e onde mais gastou.</p>
        <p>No iPhone, os lembretes só funcionam com o app instalado na tela de início.</p>
      </>
    ),
  },
  {
    id: "privacidade",
    title: "Ocultar valores e bloqueio",
    page: "ajustes",
    text: "ocultar valores olho esconder bloqueio biometria digital rosto pin senha",
    body: (
      <>
        <p>
          O <strong>olho</strong> no topo da tela embaça todos os valores, para abrir o app em público. Toque de novo para
          mostrar.
        </p>
        <p>
          Em Ajustes, o <strong>bloqueio com digital ou rosto</strong> faz o Aurion pedir a biometria ao abrir e depois de 2
          minutos fora do app. Se não der, use a senha da conta.
        </p>
      </>
    ),
  },
  {
    id: "nuvem",
    title: "Onde ficam os dados e backup",
    page: "ajustes",
    text: "salvo na nuvem sincronizar salvando não salvo offline sem internet backup exportar csv restaurar celular computador",
    body: (
      <>
        <p>
          Tudo é salvo na sua conta e aparece no celular e no computador. No topo, <em>Salvo na nuvem</em> confirma; sem
          internet, as alterações ficam no aparelho e são enviadas quando a conexão volta.
        </p>
        <p>
          Em Ajustes você baixa um <strong>backup</strong> completo, restaura a partir dele e exporta os lançamentos em CSV
          (abre no Excel).
        </p>
      </>
    ),
  },
  {
    id: "admin",
    title: "Administração",
    page: "admin",
    text: "administração administrador usuários ver dados somente leitura",
    body: (
      <p>
        Só para a conta administradora: lista os usuários e permite ver os dados de cada um, sem poder alterar nada. Uma
        faixa no topo mostra de quem são os dados; "Voltar aos meus dados" encerra.
      </p>
    ),
  },
  {
    id: "excluir",
    title: "Apagar dados ou excluir a conta",
    page: "ajustes",
    text: "apagar dados excluir conta zona de perigo",
    body: (
      <p>
        Em Ajustes, na zona de perigo: <strong>Apagar dados</strong> zera tudo e mantém a conta; <strong>Excluir conta</strong>{" "}
        apaga a conta e todos os dados para sempre (é preciso digitar EXCLUIR). Baixe um backup antes.
      </p>
    ),
  },
];

export function Ajuda({ go, isAdmin }: { go: (p: Page) => void; isAdmin: boolean }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const term = norm(q);
    return TOPICS.filter((t) => (t.id !== "admin" || isAdmin) && (!term || norm(`${t.title} ${t.text}`).includes(term)));
  }, [q, isAdmin]);

  return (
    <div className="stack help">
      <div className="filters">
        <input className="search grow" placeholder="O que você quer saber? (ex.: fatura, lembrete, backup)" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {list.length === 0 && (
        <div className="card">
          <p className="muted">Nada encontrado para "{q}". Tente outra palavra.</p>
        </div>
      )}
      <section className="card help-list">
        {list.map((t, i) => (
          <details key={t.id} open={!!q || (i === 0 && !q)}>
            <summary>{t.title}</summary>
            <div className="help-body">
              {t.body}
              {t.page && (
                <button className="link" onClick={() => go(t.page!)}>
                  Abrir a tela
                </button>
              )}
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
