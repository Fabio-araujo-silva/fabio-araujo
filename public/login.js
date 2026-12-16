/*
 * Login com Google da vitrine — biblioteca pros apps (sem dependência).
 *
 *   <script src="https://fabio-araujo.vercel.app/login.js"></script>
 *
 *   FaLogin.usuario()          → { email, nome, foto, sub } ou null
 *   FaLogin.entrar()           → vai pro Google (pela vitrine) e volta pra cá
 *   FaLogin.erro               → erro da última volta: 'cancelado', 'nao-pedido' (login que esta aba não pediu) ou null
 *   FaLogin.entrar({ trocar: true })  → escolher outra conta
 *   FaLogin.sair()             → esquece o login neste app
 *   FaLogin.sair({ tudo: true })      → e também na vitrine (próximo app pede o Google de novo)
 *   FaLogin.fetch(url, init)   → fetch com "Authorization: Bearer <token>"
 *   FaLogin.token()            → o token (JWT) pra mandar pro seu servidor
 *
 * Google Drive (só apps com "drive": true no manifesto; ver docs/login.md):
 *   FaLogin.drive.conectar()     → passa pelo Google pedindo a pasta oculta do app no Drive e volta
 *   FaLogin.drive.conectado()    → true se este app tem a concessão do Drive e o login vale
 *   FaLogin.drive.token()        → Promise<access token do Drive> (guardado até 60 s antes de vencer);
 *                                  rejeita com erro.codigo = 'desconectado' | 'revogada' | 'login' | 'falhou'
 *   FaLogin.drive.token({ forcar: true }) → ignora o guardado e pede outro (ex.: depois de um 401 do Drive)
 *   FaLogin.drive.desconectar()  → Promise<void>: revoga no Google e esquece neste aparelho
 *   FaLogin.drive.erro()         → da última volta: 'negado' (não marcou o Drive ou cancelou), 'falhou'
 *                                  ou 'nao-pedido' (concessão que esta aba não pediu: descartada); ou null
 *
 * Cada ida (entrar/conectar) leva um nonce desta aba (n, guardado no sessionStorage por 15 min) e a
 * volta só vale com ele (fa_n): um link com o login/Drive de outra pessoa não é aceito.
 *
 * O servidor do app confere o token com a chave pública da vitrine
 * (/.well-known/jwks.json) e o público (aud) = origem do app. Ver docs/login.md.
 */
;(function () {
  var HUB = 'https://fabio-araujo.vercel.app'
  var CHAVE = 'fa_login:' + location.origin
  // concessão do Drive (cifrada pela vitrine; o localStorage já é separado por origem)
  var CHAVE_DRIVE = 'fa_drive'
  // pedido em aberto desta aba: { n, ate } no sessionStorage (que é por aba e por origem)
  var CHAVE_PEDIDO = 'fa_pedido'
  var VALIDADE_DO_PEDIDO = 15 * 60 * 1000

  function decodificar(token) {
    try {
      var corpo = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
      var json = decodeURIComponent(
        atob(corpo)
          .split('')
          .map(function (c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
          })
          .join(''),
      )
      return JSON.parse(json)
    } catch (e) {
      return null
    }
  }

  function ler(chave) {
    try {
      return localStorage.getItem(chave)
    } catch (e) {
      return null
    }
  }

  function gravar(chave, valor) {
    try {
      if (valor == null) localStorage.removeItem(chave)
      else localStorage.setItem(chave, valor)
    } catch (e) {}
  }

  function guardado() {
    var t = ler(CHAVE)
    var d = t && decodificar(t)
    if (!d || d.exp * 1000 <= Date.now()) return null
    return { token: t, dados: d }
  }

  // ---------- pedido desta aba (nonce) ----------

  /** Sorteia o nonce da ida (192 bits, base64url) e o guarda nesta aba; null se não deu pra guardar. */
  function novoPedido() {
    try {
      var b = new Uint8Array(24)
      crypto.getRandomValues(b)
      var n = btoa(String.fromCharCode.apply(null, b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
      sessionStorage.setItem(CHAVE_PEDIDO, JSON.stringify({ n: n, ate: Date.now() + VALIDADE_DO_PEDIDO }))
      return n
    } catch (e) {
      return null
    }
  }

  /** O nonce do pedido em aberto (se ainda vale) — e o apaga: cada pedido vale uma volta só. */
  function consumirPedido() {
    var p = null
    try {
      p = JSON.parse(sessionStorage.getItem(CHAVE_PEDIDO) || 'null')
      sessionStorage.removeItem(CHAVE_PEDIDO)
    } catch (e) {}
    return p && typeof p.n === 'string' && typeof p.ate === 'number' && p.ate > Date.now() ? p.n : null
  }

  // volta do login: #fa_login=<token>[&fa_n=<nonce>][&fa_drive=<concessão> | &fa_drive_erro=...]
  // (ou #fa_login_erro=...[&fa_n=...]) — confere o nonce, guarda e limpa a URL.
  //   fa_n igual ao desta aba → aceita o login e a concessão (e o nonce some);
  //   fa_n diferente/vencido   → link forjado (ou velho): nada dele vale;
  //   sem fa_n                 → login.js antigo na ida: aceita o login, NUNCA a concessão.
  var erro = null
  var erroDrive = null
  var entrou = false
  var hash = location.hash.slice(1)
  if (hash.indexOf('fa_login') === 0) {
    var params = new URLSearchParams(hash)
    var novo = params.get('fa_login')
    var dadosNovos = novo && decodificar(novo)
    var nVeio = params.get('fa_n')
    var pedido = nVeio ? consumirPedido() : null
    var desta = !!nVeio && pedido === nVeio
    erro = params.get('fa_login_erro')
    erroDrive = params.get('fa_drive_erro')
    if (dadosNovos && nVeio && !desta) {
      erro = 'nao-pedido'
      if (params.get('fa_drive') || erroDrive) erroDrive = 'nao-pedido'
    } else if (dadosNovos) {
      // entrou outra pessoa (ou não havia login guardado): a concessão do Drive que estava aqui não vale pra ela
      var anterior = decodificar(ler(CHAVE) || '')
      if (!anterior || anterior.sub !== dadosNovos.sub) gravar(CHAVE_DRIVE, null)
      gravar(CHAVE, novo)
      entrou = true
      if (params.get('fa_drive')) {
        if (desta) gravar(CHAVE_DRIVE, params.get('fa_drive'))
        else erroDrive = 'nao-pedido'
      }
    }
    history.replaceState(null, '', location.pathname + location.search)
  }

  // ---------- Google Drive ----------

  var tokenDrive = null // { token, vence (ms) }, só na memória
  var pedindo = null
  var geracao = 0

  function falha(codigo, mensagem) {
    var e = new Error(mensagem)
    e.codigo = codigo
    return e
  }

  function esquecerDrive() {
    gravar(CHAVE_DRIVE, null)
    tokenDrive = null
    pedindo = null
    geracao++
  }

  function postarNaVitrine(caminho) {
    var concessao = ler(CHAVE_DRIVE)
    if (!concessao) return Promise.reject(falha('desconectado', 'O Google Drive não está conectado neste app.'))
    var g = guardado()
    if (!g) return Promise.reject(falha('login', 'Entre de novo pra usar o Google Drive.'))
    return fetch(HUB + caminho, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + g.token, 'content-type': 'application/json' },
      body: JSON.stringify({ concessao: concessao }),
    })
  }

  function pedirTokenDrive() {
    var minha = geracao
    return postarNaVitrine('/api/drive/token').then(
      function (r) {
        return r
          .json()
          .catch(function () {
            return {}
          })
          .then(function (j) {
            if (r.ok && j.access_token) {
              if (minha === geracao) tokenDrive = { token: j.access_token, vence: Date.now() + (j.expires_in || 0) * 1000 }
              return j.access_token
            }
            if (r.status === 409) {
              esquecerDrive()
              throw falha('revogada', 'O acesso ao Google Drive foi retirado. Conecte de novo.')
            }
            if (r.status === 403 && j.erro === 'concessao') {
              esquecerDrive()
              throw falha('desconectado', 'O Google Drive não está conectado nesta conta.')
            }
            if (r.status === 401) throw falha('login', 'Entre de novo pra usar o Google Drive.')
            throw falha('falhou', 'Não deu pra falar com o Google Drive agora.')
          })
      },
      function (e) {
        throw e && e.codigo ? e : falha('falhou', 'Não deu pra falar com o Google Drive agora.')
      },
    )
  }

  /** /api/entrar com o nonce desta aba (sem ele, se o sessionStorage não deixar: a volta não traz concessão). */
  function irPraVitrine(extra) {
    var volta = location.href.split('#')[0]
    var n = novoPedido()
    location.href = HUB + '/api/entrar?' + extra + (n ? 'n=' + n + '&' : '') + 'volta=' + encodeURIComponent(volta)
  }

  var drive = {
    conectar: function () {
      irPraVitrine('drive=1&')
    },
    conectado: function () {
      return !!ler(CHAVE_DRIVE) && !!guardado()
    },
    /** op.forcar: ignora o access token guardado (o Drive respondeu 401) e pede outro à vitrine */
    token: function (op) {
      if (op && op.forcar) tokenDrive = null
      if (tokenDrive && tokenDrive.vence - 60000 > Date.now()) return Promise.resolve(tokenDrive.token)
      if (pedindo) return pedindo
      var p = pedirTokenDrive()
      var limpar = function () {
        if (pedindo === p) pedindo = null
      }
      pedindo = p
      p.then(limpar, limpar)
      return p
    },
    desconectar: function () {
      var ida = ler(CHAVE_DRIVE) && guardado() ? postarNaVitrine('/api/drive/desconectar') : Promise.resolve()
      return ida.then(esquecerDrive, esquecerDrive).then(function () {})
    },
    erro: function () {
      return erroDrive
    },
  }

  window.FaLogin = {
    hub: HUB,
    /** erro da última volta ("cancelado"; "nao-pedido" = login com nonce que esta aba não pediu, descartado), ou null */
    erro: erro,
    /** acabou de voltar do login nesta carga da página? */
    acabouDeEntrar: entrou && !!guardado(),
    token: function () {
      var g = guardado()
      return g ? g.token : null
    },
    usuario: function () {
      var g = guardado()
      if (!g) return null
      return { email: g.dados.email, nome: g.dados.nome, foto: g.dados.foto, sub: g.dados.sub, como: g.dados.amr }
    },
    entrar: function (op) {
      irPraVitrine(op && op.trocar ? 'trocar=1&' : '')
    },
    sair: function (op) {
      gravar(CHAVE, null)
      esquecerDrive()
      if (op && op.tudo) location.href = HUB + '/api/sair?volta=' + encodeURIComponent(location.href.split('#')[0])
    },
    fetch: function (url, init) {
      init = init || {}
      var h = new Headers(init.headers || {})
      var t = this.token()
      if (t) h.set('authorization', 'Bearer ' + t)
      init.headers = h
      return fetch(url, init)
    },
    drive: drive,
  }
})()
