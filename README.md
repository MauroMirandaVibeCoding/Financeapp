# Aurion

App de finanças pessoais: lançamentos, orçamento por categoria, metas, plano de quitação de dívidas e importação de extratos em CSV.

Cada pessoa entra com e-mail e senha, e os dados ficam salvos no **Supabase**, sincronizados entre celular e computador. Uma cópia também fica no navegador para abrir rápido e aguentar quedas de conexão.

## Funções

- **Painel**: receitas, despesas e saldo do mês, gráfico dos últimos 6 meses, gastos por categoria e alertas de orçamento.
- **Lançamentos**: cadastro, edição, busca e filtros por tipo e categoria.
- **Orçamento**: limite mensal por categoria, com aviso quando passa de 80% e quando estoura.
- **Metas**: valor, prazo e quanto guardar por mês para chegar lá.
- **Dívidas**: estratégias avalanche (maior juro primeiro) e bola de neve (menor saldo primeiro), com data prevista de quitação e total de juros.
- **Importar extrato**: lê CSV de bancos e cartões (separador `;` ou `,`, datas `dd/mm/aaaa`, valores `1.234,56`), sugere categorias e marca lançamentos duplicados.
- **Ajustes**: conta, categorias próprias, backup, exportação em CSV e limpeza de dados.

## Supabase

- Tabela `public.aurion_data`: uma linha por usuário (`user_id`), com todos os dados do app em `data` (jsonb).
- RLS ativa: cada usuário só lê e grava a própria linha. O papel `anon` não tem acesso.
- O endereço do projeto e a chave publicável estão em `src/lib/supabase.ts`. Para usar outro projeto, defina `VITE_AURION_SUPABASE_URL` e `VITE_AURION_SUPABASE_KEY`.
- Depois de publicar, em **Authentication → URL Configuration**, coloque o endereço do site em **Site URL** e em **Redirect URLs**, para os links de confirmação e de nova senha voltarem ao app.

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

React 19, TypeScript, Vite e Supabase. Sem bibliotecas de interface ou de gráficos: tudo está em `src/`.

```
src/
  lib/        dados, formatação, leitura de CSV, simulação de dívidas
  components/ ícones, gráficos, modal, formulário de lançamento
  pages/      uma tela por arquivo
```
