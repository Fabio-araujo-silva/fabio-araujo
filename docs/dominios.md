# Endereços e domínios

## Hoje (sem domínio próprio)

| O quê | Endereço |
| --- | --- |
| vitrine | `fabio-araujo.vercel.app` |
| cada projeto | `<subdominio>-fabio-araujo.vercel.app` |
| link curto | `fabio-araujo.vercel.app/ir/<slug>` → endereço do projeto |
| página de um projeto | `fabio-araujo.vercel.app/<slug>` (vitrine com a folha aberta) |

`fabioaraujo.vercel.app` (sem hífen) já era de outra pessoa; por isso o hífen.

### Por que não `danfe.fabio-araujo.vercel.app`

`vercel.app` é um domínio da Vercel em que cada nome é solto: dá pra ter
`qualquer-coisa.vercel.app`, mas não `a.b.vercel.app`. Subdomínio de verdade
exige um domínio seu. O padrão `<sub>-fabio-araujo.vercel.app` é o mais perto
disso e já deixa claro de quem é.

### Como o endereço é ligado

`npm run subdominio` roda, pra cada projeto do tipo `subdominio`:

```bash
npx vercel domains add <sub>-fabio-araujo.vercel.app <projeto-vercel> --scope fabio-410b
```

O domínio fica no projeto e segue sozinho cada publicação de produção. Os
endereços antigos (`saideira-chi.vercel.app`, `saideira-fabio-araujo.vercel.app`, `amgsecreto-fabio-araujo.vercel.app`, `mybandecopal.vercel.app`, `sarau-fabio-araujo.vercel.app`)
continuam funcionando; estão em `outrasUrls` e o `npm run saude` confere.

**App que guarda dados no navegador** (IndexedDB, localStorage) perde tudo de
vista quando troca de endereço: o navegador separa os dados por origem. Antes
de trocar, o app precisa levar os dados pro endereço novo, e o antigo fica no
ar e em `outrasUrls` (o login e o Drive aceitam as `outrasUrls`) até todo mundo
mudar. Foi o caso do Audiobook: `sarau-fabio-araujo.vercel.app` →
`audiobook-fabio-araujo.vercel.app`, com a tela "Levar minha biblioteca" no
endereço antigo.

**App que confere o login no próprio servidor** (`kit/verificar-login.mjs`): o
token sai com `aud` = a origem em que a pessoa entrou. Quem entra pelo endereço
novo traz um token com o `aud` novo, então o servidor do app precisa aceitar o
endereço novo e, enquanto o antigo estiver no ar, o antigo também. Se ele
compara com um endereço fixo (constante ou variável de ambiente), ajuste isso e
publique o app antes da vitrine. Senão, quem entra pelo endereço novo recebe
401 em todas as chamadas.

## Com domínio próprio (quando comprar)

1. Compre o domínio (ex.: `fabioaraujo.dev`) e aponte os nameservers pra
   Vercel, ou crie os registros que ela pedir.
2. Em `hub.config.json`: `"dominioProprio": "fabioaraujo.dev"` e troque
   `"url"` pra `https://fabioaraujo.dev`.
3. `npx vercel domains add fabioaraujo.dev fabio-araujo --scope fabio-410b`
4. `npm run subdominio` → cada projeto ganha `<sub>.fabioaraujo.dev`.
5. `npm run publicar` (a vitrine passa a mostrar os endereços novos).

Os `*-fabio-araujo.vercel.app` continuam valendo; dá pra deixar redirecionando.
