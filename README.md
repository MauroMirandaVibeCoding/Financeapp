# Aurion

App de finanças pessoais: lançamentos, orçamento por categoria, metas, plano de quitação de dívidas e importação de extratos em CSV.

Os dados ficam **só no navegador** de quem usa (localStorage). Não há servidor nem login. Para levar os dados a outro aparelho, use **Ajustes → Baixar backup** e depois **Restaurar backup** no outro aparelho.

## Funções

- **Painel**: receitas, despesas e saldo do mês, gráfico dos últimos 6 meses, gastos por categoria e alertas de orçamento.
- **Lançamentos**: cadastro, edição, busca e filtros por tipo e categoria.
- **Orçamento**: limite mensal por categoria, com aviso quando passa de 80% e quando estoura.
- **Metas**: valor, prazo e quanto guardar por mês para chegar lá.
- **Dívidas**: estratégias avalanche (maior juro primeiro) e bola de neve (menor saldo primeiro), com data prevista de quitação e total de juros.
- **Importar extrato**: lê CSV de bancos e cartões (separador `;` ou `,`, datas `dd/mm/aaaa`, valores `1.234,56`), sugere categorias e marca lançamentos duplicados.
- **Ajustes**: categorias próprias, backup, exportação em CSV e limpeza de dados.

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 18 ou mais novo.

```bash
npm install
npm run dev
```

Abra o endereço que aparecer (normalmente http://localhost:5173).

## Publicar de graça na Vercel

1. Entre em [vercel.com](https://vercel.com) com a sua conta do GitHub.
2. Clique em **Add New → Project** e escolha o repositório `aurion`.
3. A Vercel reconhece o Vite sozinha. Clique em **Deploy**.

A cada novo envio para o GitHub, a Vercel publica a versão nova automaticamente.

## Tecnologia

React 19, TypeScript e Vite. Sem bibliotecas de interface ou de gráficos: tudo está em `src/`.

```
src/
  lib/        dados, formatação, leitura de CSV, simulação de dívidas
  components/ ícones, gráficos, modal, formulário de lançamento
  pages/      uma tela por arquivo
```
