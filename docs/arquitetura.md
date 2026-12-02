# Arquitetura

```
                 projetos/<slug>/projeto.json   (fonte única)
                              │
        ┌─────────────────────┼──────────────────────────┐
        ▼                     ▼                          ▼
  nucleo/validar.ts     scripts/gerar.ts           scripts/subdominio.ts
  (formato, regras)     src/gerado/vitrine.json    scripts/publicar-projeto.ts
                        src/gerado/alvos.json      (CLI da Vercel, time fabio-410b)
                        src/gerado/cores.css
                        public/capas/*
                              │
               ┌──────────────┴───────────────┐
               ▼                              ▼
        vite build + scripts/prerender.ts   funcoes/status.ts (esbuild)
        dist/index.html, dist/<slug>/…      checa os endereços, cache 60 s
               └──────────────┬───────────────┘
                              ▼
               scripts/publicar.ts → .vercel/output → fabio-araujo.vercel.app
```

## Decisões

- **Manifesto por projeto, não um JSON gigante.** Projeto novo = pasta nova;
  apagar = apagar a pasta; conflito de merge quase impossível.
- **Validação própria (`nucleo/validar.ts`) + JSON Schema.** O schema é pro
  editor autocompletar; a validação de verdade aponta TODOS os problemas de uma
  vez, com o caminho do campo, pra quem estiver editando consertar numa passada.
- **Recorte pro navegador (`scripts/lib/vitrine.ts`).** O que é operação
  (pasta local, comandos, banco, envs) nunca vai pro bundle — tem teste.
- **Sem proxy.** O subdomínio aponta direto pro projeto na Vercel. Proxy por
  caminho (`/danfe/...`) quebraria apps que usam caminhos absolutos, service
  worker e cookies; e cada projeto continua publicável sozinho.
- **Sem framework na vitrine.** Render em template string (`src/render.ts`),
  as mesmas funções no Node (pré-render) e no navegador (troca de língua).
  24 KB de JS (≈10 KB gzip).
- **Pré-render.** `/` e `/<slug>` saem prontos (título, descrição, imagem de
  compartilhamento, JSON-LD). O link de um projeto abre com a folha dele.
  Junto saem `sitemap.xml`, `robots.txt` e `llms.txt` (o site em Markdown,
  pra LLMs que chegarem pela web).
- **CSP fechada.** `script-src 'self'`, `style-src 'self'`, nada inline: até a
  cor de cada projeto vem de um CSS gerado, não de `style=""`.
- **Status ao vivo barato.** `/api/status` checa todos em paralelo e a CDN
  guarda 60 s: no máximo uma rodada por minuto, por mais gente que abra.
- **Publicação pela Build Output API.** Tudo é montado localmente e sobe pronto
  (`--prebuilt`): o que foi testado é o que vai pro ar.

## Testes

`npm test` (Vitest): endereços, validação, registro, saúde, plano de
publicação, CLI da Vercel (interpretação de saída), recorte pro navegador,
HTML com escape, rotas, status, governador de desempenho, pré-render, saída da
Vercel e o `npm run novo`.
