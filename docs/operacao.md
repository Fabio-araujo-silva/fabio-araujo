# Operação: quando algo sai do ar

## 1. Descobrir o quê

```bash
npm run saude            # tabela colorida
npm run saude -- --json  # pra script/LLM; sai com código 1 se algo estiver fora
```

A vitrine mostra o mesmo em tempo real (bolinhas), via `/api/status`, que a
CDN guarda por 60 s.

| Sintoma | Causa provável | O que fazer |
| --- | --- | --- |
| `HTTP 404` no subdomínio | domínio desligado do projeto, ou projeto nunca publicado | `npm run subdominio -- <slug>`; se o projeto não tem deploy, `npm run publicar-projeto <slug>` |
| `HTTP 503` em `/api/saude` | função não subiu (quase sempre banco/env) | `npx vercel logs <url> --scope fabio-410b`; conferir `DATABASE_URL` em `npx vercel env ls` |
| `lento` (> 2,5 s) | banco Neon acordando (dorme parado) | normal na primeira requisição; se persistir, olhar os logs |
| `sem resposta` | DNS/rede ou função travada | tentar de novo; `vercel inspect` do último deploy |
| endereço antigo fora, novo ok | só o alias antigo caiu | reponha o domínio antigo no projeto, se ainda for divulgado |

## 2. Voltar pra versão anterior

Cada projeto é um projeto da Vercel; a vitrine também.

```bash
npx vercel ls <projeto-vercel> --scope fabio-410b          # deploys recentes
npx vercel rollback <url-do-deploy-bom> --scope fabio-410b  # produção volta pra ele
```

Os subdomínios seguem a produção do projeto, então voltam juntos.

## 3. Republicar

```bash
npm run publicar-projeto <slug>   # um projeto (comandos do manifesto + subdomínio)
npm run publicar                  # a vitrine
```

## 4. Trocar o endereço de um projeto

1. mude `subdominio` no `projeto.json`;
2. `npm run subdominio -- <slug>` (liga o novo; o antigo continua até você tirar
   com `npx vercel domains rm <antigo> --scope fabio-410b`). Se o app guarda
   dados no navegador ou usa o login, ponha o antigo em `outrasUrls`, não tire
   o domínio antes de as pessoas levarem os dados e confira se o servidor do
   app aceita o token (`aud`) do endereço novo (docs/dominios.md);
3. `npm run publicar` (a vitrine mostra o novo).

## 5. Tirar um projeto da vitrine

Apague `projetos/<slug>/` e rode `npm run publicar`. O projeto continua no ar
no endereço dele; só some daqui.
