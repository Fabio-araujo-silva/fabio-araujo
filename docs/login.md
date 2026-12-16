# Login com Google em qualquer projeto

A vitrine (`fabio-araujo.vercel.app`) é o **único** lugar que fala com o
Google. Os apps só mandam a pessoa pra lá e recebem de volta um token assinado.
Um cliente OAuth do Google pra tudo; cada app novo é ligar um campo e colar
duas linhas.

```
app ──► fabio-araujo.vercel.app/api/entrar?n=<nonce>&volta=<app> ──► Google
                                                                       │
app ◄── <app>#fa_login=<token>&fa_n=<nonce>  ◄── /api/entrar/google ◄──┘
 │
 └── servidor do app confere o token com /.well-known/jwks.json
```

- **Token:** JWT assinado com Ed25519 pela vitrine. Traz `sub` (`google:<id>`,
  estável), `email` (sempre verificado pelo Google), `nome`, `foto`,
  `aud` = origem do app, `exp` = 30 dias, `amr` = `google` (passou pelo Google
  agora) ou `sessao` (já tinha entrado na vitrine).
- **Sessão da vitrine:** cookie de 30 dias em `fabio-araujo.vercel.app`. Quem
  já entrou num app entra no próximo sem ver o Google de novo.
- **Por que não um cookie só pra tudo:** cada `*.vercel.app` é um site
  separado pro navegador; cookie não passa de um pro outro. O token vai no
  fragmento da URL (`#`), que não chega em log de servidor nem no Referer.
- **Segurança:** só volta pra endereços de projetos com `"login": true` no
  manifesto (ou `http://localhost`, pra desenvolver); estado do OAuth num
  cookie selado (contra CSRF); PKCE S256; e-mail não verificado não entra.
- **Nonce por aba (`n` → `fa_n`):** quem não pediu não recebe. O `login.js`
  sorteia um nonce a cada ida (`FaLogin.entrar()` e `FaLogin.drive.conectar()`),
  guarda na aba e manda como `n`; a vitrine devolve igual como `fa_n`. Sem
  isso, qualquer um poderia mandar pra outra pessoa um link do app com o
  próprio `#fa_login=…&fa_drive=…`, e o navegador dela passaria a usar a conta
  e o Drive de quem mandou (os livros dela iriam pro Drive dele). Detalhes em
  [Pedido por aba](#pedido-por-aba-nonce).

## Ligar num projeto (3 passos)

### 1. Manifesto

Em `projetos/<slug>/projeto.json`:

```json
"login": true
```

Depois `npm run publicar` (a vitrine passa a aceitar os endereços dele).

### 2. No navegador do app

```html
<script src="https://fabio-araujo.vercel.app/login.js"></script>
<script>
  const eu = FaLogin.usuario()          // { email, nome, foto, sub } ou null
  if (!eu) mostrarBotao(() => FaLogin.entrar())
  // FaLogin.erro: 'cancelado' (cancelou no Google) · 'nao-pedido' (volta que esta aba não pediu, descartada) · null
  // chamadas pro seu servidor levam o token:
  const r = await FaLogin.fetch('/api/minhas-coisas')
  // FaLogin.sair()  ·  FaLogin.sair({ tudo: true })  ·  FaLogin.entrar({ trocar: true })
</script>
```

### 3. No servidor do app

Copie [`kit/verificar-login.mjs`](../kit/verificar-login.mjs) (Node 18+, sem
dependência):

```js
import { usuarioDoPedido } from './verificar-login.mjs'

const eu = await usuarioDoPedido(req.headers.authorization, 'https://<sub>-fabio-araujo.vercel.app')
// eu = { sub, email, nome, foto, amr } — ou lança (responda 401)
```

Use **`sub`** como identificador da pessoa (o e-mail pode mudar). Pra dados que
já existiam antes do login (ex.: importar o estado de alguém), dá pra ligar
pelo e-mail no primeiro login, como a ofensiva faz.

## Configurar a vitrine (uma vez só)

Variáveis no projeto `fabio-araujo` da Vercel:

| Variável | O que é |
| --- | --- |
| `FA_LOGIN_CHAVE` | chave Ed25519 que assina os tokens: `npm run login:chave -- --vercel` |
| `GOOGLE_CLIENT_ID` | ID do cliente OAuth (Google Cloud) |
| `GOOGLE_CLIENT_SECRET` | segredo desse cliente |

Criar o cliente OAuth no [Google Cloud Console](https://console.cloud.google.com/apis/credentials):

1. **APIs e serviços → Tela de consentimento OAuth**: tipo *Externo*, nome
   "Fabio Araujo", e-mail de suporte, escopos `openid`, `email`, `profile`
   (os básicos, sem verificação do Google). Publicar o app ("Em produção").
2. **Credenciais → Criar credenciais → ID do cliente OAuth → Aplicativo da Web**.
   - Origens JavaScript autorizadas: `https://fabio-araujo.vercel.app`
   - URIs de redirecionamento autorizados: `https://fabio-araujo.vercel.app/api/entrar/google`
3. Gravar o ID e o segredo:

```bash
npx vercel env add GOOGLE_CLIENT_ID production --scope fabio-410b
npx vercel env add GOOGLE_CLIENT_SECRET production --scope fabio-410b
npm run publicar
```

Teste: abrir `https://fabio-araujo.vercel.app/api/entrar?volta=http://localhost:5230/`
deve levar pro Google e voltar com `#fa_login=…`.

Sem essas variáveis as rotas respondem 503 com o que falta; nada quebra no
resto da vitrine.

## Pedido por aba (nonce)

O fragmento da volta só vale na aba que fez o pedido. O app não precisa fazer
nada: o `login.js` cuida de tudo.

1. **Ida.** `FaLogin.entrar()` e `FaLogin.drive.conectar()` sorteiam um nonce
   (`crypto.getRandomValues`, 192 bits, base64url), guardam em
   `sessionStorage["fa_pedido"]` = `{ n, ate }` (vale **15 min**; o
   sessionStorage é por aba e por origem) e vão para
   `/api/entrar?[trocar=1&|drive=1&]n=<nonce>&volta=<app>`.
2. **Vitrine.** Confere o formato de `n` (`^[A-Za-z0-9_-]{22,128}$`, ou seja,
   base64url de pelo menos 128 bits; fora disso, **400** sem ir ao Google), guarda
   no estado selado do OAuth (ou usa direto no atalho da sessão) e devolve
   `#fa_login=<token>&fa_n=<nonce>[&fa_drive=<concessão> | &fa_drive_erro=…]`
   (cancelou no Google: `#fa_login_erro=cancelado&fa_n=<nonce>[&fa_drive_erro=negado]`).
   O `n` não vai para o Google.
3. **Volta.** O `login.js` lê o pedido da aba e o apaga (cada nonce vale uma
   volta só), depois:

| O fragmento traz | Login | Concessão do Drive | `FaLogin.erro` / `FaLogin.drive.erro()` |
| --- | --- | --- | --- |
| `fa_n` igual ao da aba, dentro dos 15 min | aceito | aceita | `null` / `null` (ou o `fa_drive_erro` que veio) |
| `fa_n` diferente, vencido ou sem pedido na aba | **descartado** (nada muda) | **descartada** | `'nao-pedido'` / `'nao-pedido'` se veio Drive, senão `null` |
| sem `fa_n` (ida feita por um `login.js` antigo) | aceito, como antes | **descartada sempre** | `null` / `'nao-pedido'` se veio `fa_drive` |

Em todos os casos o fragmento sai da URL. Quando entra outro `sub` (ou não havia
login guardado), a concessão que estava no aparelho é apagada. `fa_n` vazio
(`&fa_n=`) conta como sem `fa_n`. A volta de cancelamento
(`#fa_login_erro=…`) não traz login nem concessão: com qualquer `fa_n`, nada
muda no aparelho (o pedido em aberto é consumido) e `FaLogin.erro` /
`FaLogin.drive.erro()` só repetem o aviso que veio (`'cancelado'` / `'negado'`).

Sem `n` a vitrine segue exatamente como antes (o fragmento traz só `fa_login`),
pra não quebrar abas abertas antes da atualização. Se o navegador não deixar
usar o sessionStorage, o `login.js` vai sem `n`: o login funciona, o Drive não
conecta (`'nao-pedido'`).

## Trocar a chave

`npm run login:chave -- --vercel` e `npm run publicar`. Todo mundo é deslogado
de todos os apps (tokens antigos param de bater); os apps pegam a chave nova
sozinhos (o kit busca o jwks de novo quando vê um `kid` desconhecido). As
concessões do Google Drive também deixam de abrir (a chave delas sai da mesma
`FA_LOGIN_CHAVE`): quem usava o Drive precisa conectar de novo.

## Google Drive (pasta oculta do app)

Um app pode guardar os dados de cada pessoa **no Google Drive dela**, numa
pasta oculta (`appDataFolder`, escopo `drive.appdata`): fica fora da lista de
arquivos, e o app não enxerga nenhum outro arquivo do Drive. A vitrine
continua sendo a única que fala com o Google em nome do cliente OAuth; ela
não guarda nada: o refresh token sai cifrado, numa **concessão** que o app
guarda no navegador e que só a vitrine consegue abrir.

```
app ─ FaLogin.drive.conectar() ─► /api/entrar?drive=1&n=<nonce>&volta=<app> ─► Google (consentimento + Drive)
                                                                                  │
app ◄─ <app>#fa_login=<token>&fa_n=<nonce>&fa_drive=<concessão> ◄─ /api/entrar/google
 │      (a concessão só é aceita se fa_n = o nonce que ESTA aba guardou)
 │
 └─ FaLogin.drive.token() ─► POST /api/drive/token { concessao } + Bearer <token>
                              ◄─ { access_token, expires_in, scope }  (~1 h)
    e com o access token o app fala direto com a API do Drive.
```

### Ligar num app

1. No manifesto, junto do login: `"login": true, "drive": true` (o
   `npm run validar` recusa `drive` sem `login`). Publicar a vitrine (push na
   `main`): o registro gera `origensDrive` em `src/gerado/login.json`.
2. No navegador, o mesmo `login.js`:

```js
if (window.FaLogin && FaLogin.drive) {          // vitrine antiga: sem Drive, esconda a opção
  if (!FaLogin.drive.conectado()) mostrarBotao(() => FaLogin.drive.conectar())
  if (FaLogin.drive.erro() === 'negado') avisar('Faltou marcar o Google Drive na tela do Google.')
  if (FaLogin.drive.erro() === 'nao-pedido') avisar('Conexão com o Drive não reconhecida. Conecte de novo.')
  try {
    const at = await FaLogin.drive.token()      // guardado na memória até 60 s antes de vencer
    let r = await fetch('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder', {
      headers: { authorization: `Bearer ${at}` },
    })
    if (r.status === 401) {                     // o Drive não aceitou mais esse: pede outro, ignorando o guardado
      const novo = await FaLogin.drive.token({ forcar: true })
      r = await fetch('…', { headers: { authorization: `Bearer ${novo}` } })
    }
  } catch (e) {
    // e.codigo: 'desconectado' (sem concessão) · 'revogada' (a pessoa tirou o acesso;
    // a concessão já foi apagada, peça pra conectar de novo) · 'login' · 'falhou'
  }
  // FaLogin.drive.desconectar()  → revoga no Google e apaga aqui
  // FaLogin.sair()               → também apaga a concessão (sem revogar)
}
```

- `FaLogin.drive.erro()`: `'negado'` quando a pessoa desmarcou o Drive na tela
  do Google (o login vale assim mesmo) ou cancelou essa tela (o login de antes
  continua, e `FaLogin.erro` vem `'cancelado'`), `'falhou'` quando o Google
  não devolveu o refresh token, ou `'nao-pedido'` quando a volta trouxe uma
  concessão que esta aba não pediu (sem `fa_n`, com outro `fa_n` ou com o
  nonce vencido; ver [Pedido por aba](#pedido-por-aba-nonce)): ela é
  descartada e o app deve pedir pra conectar de novo. `null` se deu certo.
- `FaLogin.drive.token(opcoes?)`: sem argumento (ou `{}`), devolve o access
  token guardado na memória enquanto faltar mais de 60 s pra vencer, senão pede
  outro. Com `{ forcar: true }`, ignora o guardado e pede outro à vitrine (use
  depois de um **401 da API do Drive**); pedidos ao mesmo tempo dividem uma
  chamada só. A chamada antiga, `token()`, continua igual.
- A concessão fica em `localStorage["fa_drive"]` (o localStorage já é por
  origem); o fragmento é limpo da URL junto com o `fa_login`. Se entrar outra
  pessoa no mesmo navegador (ou não houver login guardado), a concessão que
  estava ali é apagada.
- **A pasta oculta é do cliente OAuth, não de cada app.** Todos os apps com
  Drive usam o mesmo cliente da vitrine, então enxergam a mesma pasta:
  **prefixe os arquivos com o slug do app** (ex.: `<slug>/biblioteca.json`) e
  nunca liste nem apague o que não é seu.

### Contrato

| Rota | Pedido | Respostas |
| --- | --- | --- |
| `GET /api/entrar?drive=1&n=<nonce>&volta=<app>` | só origem com `"drive": true` (ou `http://localhost:*`); sempre passa pelo Google, mesmo com a sessão da vitrine; `n` opcional (o `login.js` sempre manda), mas se vier tem de casar com `^[A-Za-z0-9_-]{22,128}$` | Google com `scope=openid email profile https://www.googleapis.com/auth/drive.appdata`, `access_type=offline`, `prompt=consent`, `include_granted_scopes=true`, PKCE e estado selado (com o `n`); origem fora da lista ou `n` inválido: 400 |
| volta (`/api/entrar/google`) | — | `<volta>#fa_login=<token>&fa_n=<nonce>&fa_drive=<concessão>`; sem o escopo marcado: `#fa_login=<token>&fa_n=<nonce>&fa_drive_erro=negado`; cancelou a tela do Google: `#fa_login_erro=cancelado&fa_n=<nonce>&fa_drive_erro=negado`; sem refresh token: `…&fa_drive_erro=falhou`. Sem `n` na ida, igual sem o `&fa_n=…` (e o `login.js` recusa a concessão) |
| `POST /api/drive/token` | JSON `{"concessao":"…"}` (até 4 KB) + `Authorization: Bearer <token do login>` | 200 `{"access_token","expires_in","scope"}` · 401 `{"erro":"login"}` · 403 `{"erro":"origem"}` / `{"erro":"concessao"}` · 409 `{"erro":"revogada"}` (o Google respondeu `invalid_grant`, ou o Drive não está mais no escopo) · 502 `{"erro":"google"}` · 400 `pedido`, 405 `metodo`, 413 `grande` |
| `POST /api/drive/desconectar` | o mesmo | 204 (revoga o refresh token em `oauth2.googleapis.com/revoke`; já revogado também é 204) · os mesmos erros |

As duas rotas `POST` respondem com `Cache-Control: no-store` e CORS só para
`origensDrive` e `http://localhost:*` (preflight `OPTIONS` 204, `Allow-Headers:
authorization, content-type`, `Allow-Methods: POST, OPTIONS`).

**Concessão:** `{ v: 1, sub, aud: <origem do app>, rt: <refresh token>, em: <ms> }`
cifrado com AES-256-GCM; chave = HKDF-SHA256 dos bytes (DER PKCS#8) da chave
privada `FA_LOGIN_CHAVE`, salt `fa-drive`, info `concessao-v1`; formato
`base64url(iv[12] ‖ cifrado ‖ etiqueta[16])`. Código em `nucleo/drive.ts` e
`nucleo/servico-drive.ts`.

**O que é conferido em cada pedido:** origem na lista; token do login
(assinatura, validade, `aud` = cabeçalho `Origin`); concessão intacta e com o
mesmo `sub` e `aud` do token. Uma concessão vazada sozinha não serve: precisa
também do token do login da mesma pessoa, no mesmo app. Nada de refresh token
em log nem em resposta; erros saem só com o código.

### No Google Cloud (uma vez)

No projeto do cliente OAuth (o número do projeto é o começo do `client_id`,
antes do primeiro `-`; ele aparece no redirect de `/api/entrar`):

1. **Ativar a Google Drive API**: APIs e serviços → Biblioteca → "Google
   Drive API" → Ativar. Sem isso o token sai, mas a API do Drive responde 403.
2. **Tela de consentimento → Acesso a dados**: adicionar o escopo
   `.../auth/drive.appdata`. Ele é **não sensível** (não precisa de
   verificação do Google).
3. **Status de publicação**: se a tela de consentimento estiver em **Teste**,
   o Google faz o refresh token vencer em **7 dias** (o app recebe
   `revogada` e pede pra conectar de novo) e só os usuários de teste entram.
   Em **produção** ele não vence sozinho (só se a pessoa revogar ou ficar
   6 meses sem usar).

Bom saber: revogar (`desconectar`) tira o acesso do cliente OAuth inteiro
naquela conta, então se a mesma pessoa tiver o Drive em dois apps, o outro
também recebe `revogada` e pede pra conectar de novo. O Google guarda até 100
refresh tokens por conta e cliente; conectar mais vezes que isso invalida o
mais antigo.
