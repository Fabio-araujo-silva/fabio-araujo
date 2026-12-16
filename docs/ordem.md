# Ordem da vitrine e o painel do dono

A ordem dos cartões (de cima pra baixo) mora em **`projetos/ordem.json`**:

```json
{
  "sobre": "…",
  "ordem": ["ofensiva", "danfe", "amigo-secreto-2", "…"]
}
```

- Quem está na lista aparece nessa ordem.
- Projeto que **não** está na lista (acabou de nascer) entra no fim, pela ordem
  do campo `ordem` do manifesto. Por isso o `npm run novo` continua dando
  `ordem` = maior + 1: o projeto novo aparece por último até alguém reordenar.
- Slug que não existe mais é ignorado; JSON estragado para o build
  (`npm run validar` diz o que é).
- Lido por `scripts/lib/registro.ts` (`aplicarOrdem`, em `nucleo/ordem.ts`).

O tamanho dos cartões não depende de quem é quem: sai da **quantidade**
(`src/estilo/cartao.css`). O painel mostra quantos primeiros saem grandes.

## O painel

Página `admin.html` (código em `src/admin.ts` e `src/estilo/admin.css`), com a
função `funcoes/admin-ordem.ts` → `nucleo/servico-admin.ts`.

1. O dono abre o painel e entra com o Google pelo login da própria vitrine
   (docs/login.md). A volta pra vitrine **não** leva token no endereço: o
   cookie de sessão (`fa_sessao`, HttpOnly) basta.
2. A função confere o cookie e o e-mail: entra quem estiver em `FA_ADMINS`
   (e-mails separados por vírgula) ou, sem ela, o e-mail do `hub.config.json`
   (`araujo.fabio@usp.br`). Outra conta vê "essa conta não é a do dono".
3. Ele arrasta (mouse em qualquer parte da linha, dedo na alça), usa as setas
   ou o teclado (alça focada: ↑ ↓ Home End) e clica **Salvar ordem**.
4. A função grava `projetos/ordem.json` na `main` pela API do GitHub: **um
   commit em nome do dono do token** (`chore(vitrine): nova ordem dos projetos
   pelo painel`). O push publica a vitrine sozinho, como qualquer push.
5. O painel pergunta de 5 em 5 s qual ordem está no ar (a do último build) e
   mostra "Salvo e no ar." quando bate. Costuma levar ~1 minuto.

Segurança: o POST só vale vindo da própria vitrine (`Origin`), em JSON, de
quem é dono, e a lista tem que ser exatamente os projetos no ar. A página não
entra no sitemap e manda `noindex`.

## Configurar (uma vez)

Variáveis no projeto `fabio-araujo` da Vercel:

| Variável | O que é |
| --- | --- |
| `FA_LOGIN_CHAVE` | já existe (login) |
| `FA_GITHUB_TOKEN` | token **fine-grained** do GitHub, só no repositório `fabio-araujo`, permissão **Contents: Read and write** |
| `FA_ADMINS` | opcional: quem entra (padrão: o e-mail do hub.config.json) |
| `FA_GITHUB_REPO` | opcional: `dono/repositorio` (padrão: `Fabio-araujo-silva/fabio-araujo`) |

Criar o token: GitHub → Settings → Developer settings → Personal access tokens
→ **Fine-grained tokens** → Generate new token. Repository access: *Only
select repositories* → `fabio-araujo`. Permissions → Repository → *Contents*:
**Read and write** (o *Metadata: Read* vem junto). Gravar:

```bash
npx vercel env add FA_GITHUB_TOKEN production --value "<token>" --yes --scope fabio-410b
```

(sempre com `--value`: pelo pipe, no Windows, a variável fica vazia.) Depois
publique a vitrine (push na main). Sem o token o painel abre só pra ver e
avisa o que falta.

Token venceu ou foi apagado: o painel diz "O GitHub recusou o token". Crie
outro e troque a variável (`npx vercel env rm FA_GITHUB_TOKEN production` e o
`env add` acima), depois republique.

## No dia a dia

- **Depois de salvar pelo painel, a `main` do GitHub fica um commit à frente
  da sua cópia local.** Antes de commitar aqui: `git pull --rebase`.
- Editar `projetos/ordem.json` à mão e dar push tem o mesmo efeito.
- `npm run dev` → `http://localhost:5230/admin.html`: sem Google nem GitHub;
  entra como dono e salvar grava o `projetos/ordem.json` local. Na página,
  `?como=ninguem` e `?como=outro` mostram as telas de quem não entrou e de
  outra conta.
