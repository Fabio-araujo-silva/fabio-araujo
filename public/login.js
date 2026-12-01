/*
 * Login com Google da vitrine — biblioteca pros apps (sem dependência).
 *
 *   <script src="https://fabio-araujo.vercel.app/login.js"></script>
 *
 *   FaLogin.usuario()          → { email, nome, foto, sub } ou null
 *   FaLogin.entrar()           → vai pro Google (pela vitrine) e volta pra cá
 *   FaLogin.entrar({ trocar: true })  → escolher outra conta
 *   FaLogin.sair()             → esquece o login neste app
 *   FaLogin.sair({ tudo: true })      → e também na vitrine (próximo app pede o Google de novo)
 *   FaLogin.fetch(url, init)   → fetch com "Authorization: Bearer <token>"
 *   FaLogin.token()            → o token (JWT) pra mandar pro seu servidor
 *
 * O servidor do app confere o token com a chave pública da vitrine
 * (/.well-known/jwks.json) e o público (aud) = origem do app. Ver docs/login.md.
 */
;(function () {
  var HUB = 'https://fabio-araujo.vercel.app'
  var CHAVE = 'fa_login:' + location.origin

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

  function guardado() {
    try {
      var t = localStorage.getItem(CHAVE)
      var d = t && decodificar(t)
      if (!d || d.exp * 1000 <= Date.now()) return null
      return { token: t, dados: d }
    } catch (e) {
      return null
    }
  }

  // volta do login: #fa_login=<token> (ou #fa_login_erro=...) — guarda e limpa a URL
  var erro = null
  var hash = location.hash.slice(1)
  if (hash.indexOf('fa_login') === 0) {
    var params = new URLSearchParams(hash)
    var novo = params.get('fa_login')
    erro = params.get('fa_login_erro')
    if (novo && decodificar(novo)) {
      try {
        localStorage.setItem(CHAVE, novo)
      } catch (e) {}
    }
    history.replaceState(null, '', location.pathname + location.search)
  }

  window.FaLogin = {
    hub: HUB,
    /** erro da última volta (ex.: "cancelado"), ou null */
    erro: erro,
    /** acabou de voltar do login nesta carga da página? */
    acabouDeEntrar: !!(hash.indexOf('fa_login=') === 0 && guardado()),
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
      var volta = location.href.split('#')[0]
      location.href = HUB + '/api/entrar?' + (op && op.trocar ? 'trocar=1&' : '') + 'volta=' + encodeURIComponent(volta)
    },
    sair: function (op) {
      try {
        localStorage.removeItem(CHAVE)
      } catch (e) {}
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
  }
})()
