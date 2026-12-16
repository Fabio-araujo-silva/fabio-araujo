# AGENTS.md — leia antes de mexer

Você (pessoa ou LLM) está no repositório da **vitrine do Fabio Araujo**:
https://fabio-araujo.vercel.app. Ela mostra os projetos dele que estão no ar,
cada um no **seu próprio endereço** (`<sub>-fabio-araujo.vercel.app`).

Este arquivo responde, em ordem: o que é isto, onde fica cada coisa, como pôr
um projeto novo no ar, qual banco cada projeto usa e o que NUNCA fazer.

---

## 1. Modelo mental em 30 segundos

```
projetos/<slug>/projeto.json   ← A ÚNICA FONTE DE VERDADE de cada projeto
        │
        ├── npm run validar          confere todos os manifestos
        ├── npm run gerar            → src/gerado/*.json/css + public/capas (a vitrine lê isso)
        ├── npm run subdominio       liga <sub>-fabio-araujo.vercel.app ao projeto na Vercel
        ├── npm run publicar-projeto publica UM projeto (comandos dele ou site estático)
        ├── npm run capturas         tira a capa (tela de celular) de cada projeto
        ├── npm run saude            pergunta se cada endereço está de pé
        └── npm run publicar         publica a VITRINE em fabio-araujo.vercel.app
```

- **Cada projeto continua no repositório dele** (DANFE no repo `saideira`, amigo secreto 2 no `ninguem-sabe`…). Aqui
  só fica o manifesto: como se chama, onde está, como publica, que banco usa.
- **Cada projeto é um projeto separado na Vercel** (time `fabio-410b`). O
  "subdomínio" é só mais um domínio `*.vercel.app` apontado pra ele. Nada de
  proxy: o tráfego vai direto pro projeto.
- **A vitrine** é Vite + TypeScript sem framework, pré-renderizada, com uma
  função só (`/api/status`).
- **A ordem dos cartões** é `projetos/ordem.json` (lista de slugs). O Fabio
  muda pelo painel da vitrine, que grava esse arquivo na `main` (um commit
  dele; o push publica). Por isso a `main` do GitHub pode estar à frente da
  cópia local: `git pull --rebase` antes de commitar. Tudo em
  [docs/ordem.md](docs/ordem.md).

### Por que `danfe-fabio-araujo.vercel.app` e não `danfe.fabio-araujo.vercel.app`?

A Vercel só dá UM nível de nome em `vercel.app`: `a.b.vercel.app` não existe.
O mais perto disso sem pagar domínio é `danfe-fabio-araujo.vercel.app`. Com
domínio próprio, troque `subdominios.dominioProprio` em `hub.config.json` (ex.:
`"fabioaraujo.dev"`) e rode `npm run subdominio`: todo mundo vira
`danfe.fabioaraujo.dev`. Detalhes em [docs/dominios.md](docs/dominios.md).

---

## 2. Mapa do repositório

| Caminho | O que é |
| --- | --- |
| `hub.config.json` | nome, endereço da vitrine, time/projeto da Vercel, modelo de subdomínio, contatos |
| `projetos/<slug>/projeto.json` | manifesto de cada projeto (formato: `esquema/projeto.schema.json`) |
| `projetos/<slug>/capa.webp` | tela de celular 780×1400 (gerada por `npm run capturas`) |
| `projetos/_modelo/` | modelo copiado pelo `npm run novo` (pastas com `_` são ignoradas) |
| `projetos/ordem.json` | a ordem da vitrine; quem não está nela entra no fim, pelo campo `ordem` ([docs/ordem.md](docs/ordem.md)) |
| `admin.html` | o painel do dono (ordem dos projetos): `src/admin.ts` + `funcoes/admin-ordem.ts` |
| `nucleo/` | regras puras e testadas: tipos, validação, endereços, saúde |
| `scripts/` | tudo que roda no terminal (ver tabela da seção 1) |
| `src/` | a vitrine (render em texto, estilos, governador de desempenho) |
| `funcoes/` | funções `/api/*` (status, login); fora de `api/` de propósito: a Vercel compilaria `api/*.ts` por cima das nossas |
| `testes/` | Vitest; `npm test` |
| `docs/` | arquitetura, novo projeto, bancos, domínios, design, operação (algo caiu?) |

---

## 3. Pôr um projeto novo no ar (receita)

> Passo a passo longo, com exemplos: [docs/novo-projeto.md](docs/novo-projeto.md).

1. `npm run novo -- <slug> --nome "Nome" --sub <rotulo> --pasta ../<pasta-do-codigo>`
   cria `projetos/<slug>/projeto.json` a partir do modelo.
2. Preencha **frase**, **descricao**, **destaques**, **stack**, **cor**, **status**.
   Textos (o **nome** também) aceitam `"…"` ou `{ "pt": "…", "en": "…" }` (a vitrine é bilíngue).
3. **Push na main publica sozinho (regra universal pra projeto novo).** Ligue
   o projeto da Vercel ao repo do GitHub (`npx vercel git connect …`; antes, o
   Fabio libera o repo no app da Vercel do GitHub), ponha o build no
   `vercel.json` do repo e no manifesto `"deploy": { "comandos": ["git push origin main"], "automatico": true }`.
   Receita completa, com os tropeços (`--include=dev` com `NODE_ENV=production`):
   [docs/novo-projeto.md](docs/novo-projeto.md), passo 3. Todos os projetos
   (e a própria vitrine) já publicam assim; `pastaEstatica` e deploy pelo CLI
   ficam só como plano B.
4. Diga **qual banco** em `banco` (ver seção 4) e liste as **envs** (só nomes e
   pra que servem, NUNCA valores).
5. `npm run validar` → `npm run publicar-projeto <slug>` (publica + liga o subdomínio)
   → `npm run capturas -- <slug>` → `npm run saude`.
6. `npm run publicar` pra vitrine mostrar o projeto novo.
7. Commits pequenos, em português, `tipo(escopo): o que mudou`.

---

## 4. Bancos: em qual conectar

Regra: **cada projeto tem o próprio banco**, criado pela integração da Vercel
no projeto dele, e a conexão chega por variável de ambiente (nunca no código).

| Projeto | Banco | Onde | Variável |
| --- | --- | --- | --- |
| DANFE (repo `saideira`) | Postgres | Neon `saideira-db` (integração Vercel) | `DATABASE_URL` |
| amigo secreto 2 (repo `ninguem-sabe`) | Postgres | Neon `ninguem-sabe-db` (integração Vercel) | `DATABASE_URL` |
| hsk-simulados | Supabase | projeto `hsk-simulados` | `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` |
| mybandecopal | Redis | Upstash (integração Vercel) | `KV_REST_API_URL` + `KV_REST_API_TOKEN` |
| passinho | — | IndexedDB no navegador | — |

Projeto novo que precisa de banco: **Postgres no Neon** pela integração
(`npx vercel integration add neon --name <slug>-db` com o projeto linkado),
porque já é o padrão de dois projetos e o plano grátis aguenta. Guia completo em
[docs/bancos.md](docs/bancos.md). **Criar recurso pago ou novo na nuvem: pergunte
ao Fabio antes.**

---

## 4b. Login com Google

Todo projeto pode ter "entrar com Google" sem configurar nada no Google: a
vitrine é o provedor. No manifesto `"login": true`; no navegador
`<script src="https://fabio-araujo.vercel.app/login.js">` e `FaLogin.entrar()`;
no servidor, copie `kit/verificar-login.mjs` e use `usuarioDoPedido()`. O
identificador da pessoa é o `sub`. Tudo em [docs/login.md](docs/login.md).

Pra guardar dados no Google Drive da pessoa (pasta oculta do app), some
`"drive": true` ao manifesto e use `FaLogin.drive` (seção Google Drive do
mesmo doc). A pasta oculta é dividida por todos os apps com Drive: prefixe os
arquivos com o slug.

## 5. Regras (do dono, não negociáveis)

- **Commits só em nome do Fabio.** Nunca `Co-Authored-By`, "Generated with",
  nem qualquer marca de IA em commit ou PR. Um commit por mudança, em
  português, direto na `main`, nada de rajada de commits no mesmo segundo.
- **hsk-simulados mora em `hsk-fabio-araujo.vercel.app`** (desde 13/12/2026;
  o antigo `hsk-simulados.vercel.app` foi removido a pedido do Fabio). O login
  é do Supabase: trocar esse endereço exige trocar a Site URL e as Redirect
  URLs lá, senão o "Entrar com Google" quebra.
- **Nunca valores de segredo** aqui: só nomes de variáveis. Nem caminhos de
  painel de admin, nem refs internas.
- Na tela da vitrine, **não usar as palavras "portfólio" nem "deploy"**.
- Projetos em outros repositórios: mexer só se o Fabio pedir naquele repo.
- **Nomes:** o que se lê (telas, docs, vitrine) usa o nome atual — DANFE, amigo
  secreto 2, Audiobook. Identificadores antigos ficam: repo/pasta `saideira`,
  `ninguem-sabe` e `sarau`, pacotes `@saideira/*`, variáveis `SAIDEIRA_*` e
  `SARAU_*`, bancos `saideira-db`/`ninguem-sabe-db`, projetos da Vercel
  `saideira`/`ninguem-sabe`/`sarau`.
  Trocar esses quebra produção e links; não troque sem o Fabio pedir.
- **Todo projeto novo publica a cada push na `main`** (Vercel ligada ao GitHub,
  `deploy.automatico: true`). Não entregar projeto novo com deploy à mão.
- **Chaves universais de IA e voz.** Claude (`ANTHROPIC_API_KEY`) e ElevenLabs
  (`ELEVENLABS_API_KEY`) são UMA chave de cada para todos os projetos. Os valores
  ficam só no PC, em `.env.chaves` (raiz, fora do git). Projeto que precisa de
  IA ou de voz lista o nome em `envs` e roda `npm run chaves -- --aplicar <slug>`
  (grava na Vercel e no `.env` local). Nunca criar ou pedir chave própria por projeto.
- Nada de recurso pago/novo na nuvem (banco, GPU, domínio) sem ele autorizar.
- Responder o Fabio sempre em **português do Brasil**.

---

## 6. Verificar antes de dizer que terminou

```bash
npm run verificar      # validar + typecheck + testes + build, de uma vez
npm run saude          # todos os endereços de pé?
```

Pra ver a vitrine: `npm run dev` (http://localhost:5230). Pra conferir o modo
leve (computador sem placa de vídeo): `?modo=leve`; o pleno: `?modo=pleno`.
