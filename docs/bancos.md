# Bancos

## Regra geral

1. **Um banco por projeto.** Nada de dois projetos dividindo banco: apagar ou
   migrar um não pode derrubar o outro.
2. **Criado pela integração da Vercel no projeto dono.** A integração já põe a
   variável de conexão nas envs de produção, preview e desenvolvimento.
3. **Conexão só por variável de ambiente.** No manifesto vai o NOME da variável
   e pra que serve; o valor fica na Vercel (e no `.env` local, fora do git).
4. **Recurso novo na nuvem só com o Fabio autorizando** (mesmo grátis).

## Qual escolher

| Precisa de… | Use | Por quê |
| --- | --- | --- |
| dados relacionais, transações, várias funções escrevendo ao mesmo tempo | **Postgres no Neon** | padrão da casa (DANFE, amigo secreto 2); grátis, acorda sozinho, driver `pg` comum |
| login com Google pronto + banco + storage | Supabase | já usado no hsk-simulados |
| contador, cache, ranking, chave-valor simples | Redis no Upstash | já usado no mybandecopal; REST, sem conexão aberta |
| dado só da pessoa, sem servidor | IndexedDB/localStorage | passinho: nada sai do aparelho |

## Postgres no Neon, passo a passo

```bash
cd ../<pasta-do-projeto>
npx vercel link --yes --project <projeto-vercel> --scope fabio-410b
npx vercel integration add neon --name <slug>-db --scope fabio-410b   # pergunte antes
npx vercel env pull .env.local                                         # DATABASE_URL local (fora do git)
```

No código:

- driver `pg` com `ssl: { rejectUnauthorized: true }` e pool pequeno (2–3
  conexões por função: cada função da Vercel tem o próprio pool);
- migrações rodando na primeira requisição, com `pg_advisory_lock` pra duas
  funções não migrarem juntas (ver `packages/api/src/armazem-postgres.ts` do
  repo `ninguem-sabe`);
- toda leitura-e-depois-escrita dentro de transação com `SELECT … FOR UPDATE`
  na linha "dona" (ex.: o grupo);
- nada de estado em memória entre requisições (cada função é um processo).

Pra testar sem a nuvem: PGlite (Postgres em WebAssembly) servido por socket com
`@electric-sql/pglite-socket`, e o driver `pg` de verdade apontando pra ele
(ver `test/postgres.test.ts` do repo `ninguem-sabe`).

## Onde está cada um hoje

| Projeto | Banco | Recurso | Variável |
| --- | --- | --- | --- |
| DANFE (repo `saideira`) | Postgres | Neon `saideira-db` | `DATABASE_URL` |
| amigo secreto 2 (repo `ninguem-sabe`) | Postgres | Neon `ninguem-sabe-db` | `DATABASE_URL` |
| Pontusca (repo `pontusca`) | Postgres | Neon `pontusca-db` | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` |
| hsk-simulados | Supabase | projeto `hsk-simulados` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` |
| mybandecopal | Redis | Upstash (integração) | `KV_REST_API_URL`, `KV_REST_API_TOKEN` |
| passinho | navegador | IndexedDB | — |

Conferir o que existe: `npx vercel integration list --scope fabio-410b`.
