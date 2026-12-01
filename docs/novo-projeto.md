# Pôr um projeto novo no ar

Exemplo completo, do zero, com um projeto imaginário `placar` (código em
`../pontusca`, app web com API e banco).

## 0. O projeto precisa rodar na Vercel

A vitrine não hospeda nada: cada projeto é um projeto da Vercel no time
`fabio-410b`. Três formatos já testados aqui:

| Formato | Exemplo | Como publica |
| --- | --- | --- |
| Site estático (HTML/JS, sem servidor) | passinho | `deploy.pastaEstatica` — o hub copia e publica |
| App com API própria (Hono, Express…) | DANFE, amigo secreto 2 | Build Output API: um script `build:vercel` monta `.vercel/output` (estático + API numa função) |
| Framework que a Vercel já entende (Vite/Next + `api/`) | mybandecopal | `npx vercel --prod` dentro da pasta |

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
- `destaque: true` deixa o cartão grande (use em no máximo 2);
- `ordem`: menor aparece primeiro;
- `saude.url`: um endereço que responda 2xx quando está tudo bem (ideal: `/api/saude`).

## 3. Dizer como publica

```jsonc
"deploy": {
  "comandos": ["npm run build:vercel", "npx vercel deploy --prebuilt --prod --yes"],
  "automatico": false,
  "notas": "o que alguém precisa saber pra publicar sem quebrar"
}
```

ou, pra site estático:

```jsonc
"deploy": { "pastaEstatica": "web", "ignorar": ["teste"] }
```

## 4. Banco e variáveis

Veja [bancos.md](bancos.md). No manifesto vai só a descrição:

```jsonc
"banco": { "tipo": "postgres", "provedor": "neon", "recurso": "placar-db", "env": "DATABASE_URL" },
"envs": [
  { "nome": "DATABASE_URL", "segredo": true, "obrigatoria": true, "descricao": "Postgres (Neon), posto pela integração." }
]
```

Nunca escreva o VALOR de uma variável aqui.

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
