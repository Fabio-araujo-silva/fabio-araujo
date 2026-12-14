# Pôr um projeto novo no ar

Exemplo completo, do zero, com um projeto imaginário `placar` (código em
`../pontusca`, app web com API e banco).

## 0. O projeto precisa rodar na Vercel

A vitrine não hospeda nada: cada projeto é um projeto da Vercel no time
`fabio-410b`. Três formatos já testados aqui (em todos, **push na main publica**, ver passo 3):

| Formato | Exemplo | Como publica |
| --- | --- | --- |
| Site estático (HTML/JS, sem servidor) | — (novo) | `vercel.json` com `outputDirectory` e push na main (passo 3) |
| App com API própria (Hono, Express…) | DANFE | Build Output API: um script `build:vercel` monta `.vercel/output` (estático + API numa função); a Vercel roda ele a cada push |
| Framework que a Vercel já entende (Vite/Next + `api/`) | — (novo) | a Vercel detecta o build; push na main publica |

Servidor Node com estado em memória (WebSocket, SQLite em arquivo, relógio
de fundo) **não roda como está** em função da Vercel: precisa de banco de
verdade e de trocar espera em memória por consulta ao banco. O amigo secreto 2 (repo `ninguem-sabe`) é
o exemplo de como adaptar (`docs/vercel.md` no repo dele).

## 1. Criar o manifesto

```bash
npm run novo -- placar --nome "Pontusca" --sub placar --pasta ../pontusca \
  --repo https://github.com/Fabio-araujo-silva/pontusca
```

Isso cria `projetos/placar/projeto.json` a partir de `projetos/_modelo/`.

Projeto que já tem endereço e NÃO deve ganhar outro (como o HSK):

```bash
npm run novo -- algo --nome "Algo" --link https://algo.vercel.app
```

## 2. Preencher

Abra o `projeto.json` (o editor autocompleta pelo `$schema`). O que importa:

- `frase` (uma linha) e `descricao` (um parágrafo), em `{ "pt", "en" }`;
- `destaques`: 2 a 4 coisas concretas e verificáveis (número, técnica, escolha);
- `stack`, `cor` (hex, puxa a cor do app), `status` (`no-ar`, `beta`, `pausado`);
- o tamanho do cartão sai da posição (`ordem`): a grade escolhe sozinha quais ficam grandes pra toda linha fechar cheia (ver DESIGN.md › Layout); `destaque` não muda mais o tamanho;
- `ordem`: menor aparece primeiro;
- `saude.url`: um endereço que responda 2xx quando está tudo bem (ideal: `/api/saude`).

## 3. Push na main publica sozinho (regra de todo projeto novo)

**Regra universal:** todo projeto novo com subdomínio nasce com o projeto da
Vercel **ligado ao repositório do GitHub**. Um `git push origin main` publica em
produção, sem ninguém rodar comando de deploy. Não há exceção para projeto novo:
site estático, app com API e framework, todos seguem a regra. (Desde 01/12/2026
todos os projetos da vitrine, inclusive a própria vitrine, já seguem a regra.)

O build mora **no repo do projeto**, num `vercel.json`, não no hub:

```jsonc
// app com API própria (Build Output API: o script monta .vercel/output)
{
  "framework": null,
  "installCommand": "npm ci --include=dev",
  "buildCommand": "npm run build:vercel"
}
```

```jsonc
// site estático (HTML/JS na pasta web/, sem build)
{ "framework": null, "buildCommand": "", "outputDirectory": "web" }
```

Framework que a Vercel entende sozinha (Vite, Next) não precisa de `vercel.json`
para o build.

`--include=dev` é obrigatório quando as envs de produção têm
`NODE_ENV=production`: sem ele o `npm ci` pula as devDependencies (esbuild,
vite…) e o build quebra com `Cannot find package`.

Pra ligar (uma vez por projeto):

1. **Dar acesso do app da Vercel ao repo:** github.com/settings/installations →
   Vercel → Configure → *Only select repositories* → adicionar o repo → Save.
   O GitHub pede confirmação (sudo mode, celular/autenticador): **quem confirma é
   o Fabio**. Sem esse passo o `git connect` falha com "Failed to connect".
2. Na pasta do projeto, já linkada (`npx vercel link --project <projeto>`):
   `npx vercel git connect https://github.com/Fabio-araujo-silva/<repo>.git --yes`
3. Commitar o `vercel.json`, dar push e esperar o deploy: `npx vercel ls <projeto>`
   até `Ready` (se der `Error`: `npx vercel inspect <url> --logs`).
4. `npm run saude` pra confirmar que o endereço respondeu.

No manifesto:

```jsonc
"deploy": {
  "comandos": ["git push origin main"],
  "automatico": true,
  "notas": "o que alguém precisa saber pra publicar sem quebrar"
}
```

`npm run publicar-projeto <slug>` continua valendo pra ligar o subdomínio na
primeira vez (ele roda o `git push` e chama o `subdominio`).

## 4. Banco e variáveis

Veja [bancos.md](bancos.md). No manifesto vai só a descrição:

```jsonc
"banco": { "tipo": "postgres", "provedor": "neon", "recurso": "placar-db", "env": "DATABASE_URL" },
"envs": [
  { "nome": "DATABASE_URL", "segredo": true, "obrigatoria": true, "descricao": "Postgres (Neon), posto pela integração." }
]
```

Nunca escreva o VALOR de uma variável aqui.

### Chaves universais (Claude e ElevenLabs)

Projeto que usa IA ou voz **não ganha chave própria**: existem duas chaves universais, uma do Claude
(`ANTHROPIC_API_KEY`) e uma da ElevenLabs (`ELEVENLABS_API_KEY`), guardadas só no PC em `.env.chaves`
(raiz deste repositório, fora do git). Para usar:

1. liste o nome em `envs` no manifesto (`"segredo": true`);
2. `npm run chaves -- --aplicar <slug>`: grava na Vercel (produção e preview, como segredo) e no `.env` da pasta local;
3. um push na main faz o deploy já com a chave.

`npm run chaves` sozinho mostra quais projetos usam cada uma. Trocar uma chave = editar `.env.chaves`
e rodar `npm run chaves -- --aplicar` (sem slug, aplica em todos os que a listam).

## 5. Publicar e ligar o endereço

```bash
npm run validar
npm run publicar-projeto placar      # roda o deploy e liga placar-fabio-araujo.vercel.app
npm run capturas -- placar           # tira a capa (tela de celular)
npm run saude                        # confere
npm run publicar                     # a vitrine passa a mostrar o projeto
```

Se `placar-fabio-araujo.vercel.app` já for de outra conta, o script avisa:
troque `subdominio` e rode `npm run subdominio -- placar`.

## 6. Commits

Um por mudança, em português, `feat(projetos): placar no subdomínio placar`,
só em nome do Fabio (sem co-autoria de IA).
