# Login com Google em qualquer projeto

A vitrine (`fabio-araujo.vercel.app`) é o **único** lugar que fala com o
Google. Os apps só mandam a pessoa pra lá e recebem de volta um token assinado.
Um cliente OAuth do Google pra tudo; cada app novo é ligar um campo e colar
duas linhas.

```
app ──► fabio-araujo.vercel.app/api/entrar?volta=<app> ──► Google
                                                              │
app ◄── <app>#fa_login=<token>  ◄── /api/entrar/google ◄──────┘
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

## Trocar a chave

`npm run login:chave -- --vercel` e `npm run publicar`. Todo mundo é deslogado
de todos os apps (tokens antigos param de bater); os apps pegam a chave nova
sozinhos (o kit busca o jwks de novo quando vê um `kid` desconhecido).
