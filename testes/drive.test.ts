import { describe, expect, it } from 'vitest'
import { abrirConcessao, ESCOPO_DRIVE, selarConcessao, type Concessao } from '../nucleo/drive.ts'
import { assinarToken, b64url, deB64url, gerarChave, lerChave, verificarToken } from '../nucleo/login.ts'
import { origensDoLogin } from '../nucleo/resolver.ts'
import { desconectarDrive, tokenDoDrive, type PedidoDrive } from '../nucleo/servico-drive.ts'
import { entrar, voltaDoGoogle, type ConfigLogin, type Resposta } from '../nucleo/servico-login.ts'

const HUB = 'https://fabio-araujo.vercel.app'
const SARAU = 'https://sarau-fabio-araujo.vercel.app'
const OFENSIVA = 'https://ofensiva-fabio-araujo.vercel.app'
const LOCAL = 'http://localhost:4646'
const c: ConfigLogin = {
  hub: HUB,
  clientId: 'cliente.apps.googleusercontent.com',
  clientSecret: 'segredo',
  chave: lerChave(gerarChave().pem),
  origens: new Set([SARAU, OFENSIVA]),
  origensDrive: new Set([SARAU]),
}
const MS = 1_800_000_000_000
const SEG = MS / 1000
const agora = () => MS

const concessao = (extra: Partial<Concessao> = {}): Concessao => ({ v: 1, sub: 'google:777', aud: SARAU, rt: '1//refresh-secreto', em: MS, ...extra })
const jwt = (aud = SARAU, sub = 'google:777', exp = SEG + 3600) =>
  assinarToken({ sub, email: 'a@b.c', nome: 'A', foto: null, iss: HUB, aud, iat: SEG, exp, amr: 'google' }, c.chave)

const cookiesDe = (r: Resposta) => ([] as string[]).concat(r.headers['set-cookie'] ?? [])
const valorDoCookie = (r: Resposta, nome: string) => {
  const linha = cookiesDe(r).find((x) => x.startsWith(`${nome}=`))!
  return decodeURIComponent(linha.split(';')[0]!.slice(nome.length + 1))
}
const fragmento = (r: Resposta) => new URLSearchParams(new URL(String(r.headers.location)).hash.slice(1))

// ---------- concessão ----------

describe('concessão (AES-256-GCM)', () => {
  it('sela e abre de volta, sem o refresh token aparecer no texto', () => {
    const s = selarConcessao(concessao(), c.chave)
    expect(s).toMatch(/^[\w-]+$/)
    expect(s).not.toContain('refresh')
    expect(deB64url(s).toString('latin1')).not.toContain('refresh-secreto')
    expect(abrirConcessao(s, c.chave)).toEqual(concessao())
  })

  it('cada selo é diferente (iv aleatório)', () => {
    expect(selarConcessao(concessao(), c.chave)).not.toBe(selarConcessao(concessao(), c.chave))
  })

  it('adulterada, de outra chave, truncada ou lixo: null', () => {
    const s = selarConcessao(concessao(), c.chave)
    const bytes = deB64url(s)
    bytes[20] = bytes[20]! ^ 1
    expect(abrirConcessao(b64url(bytes), c.chave)).toBeNull()
    expect(abrirConcessao(s, lerChave(gerarChave().pem))).toBeNull()
    expect(abrirConcessao(s.slice(0, 30), c.chave)).toBeNull()
    expect(abrirConcessao('nada', c.chave)).toBeNull()
    expect(abrirConcessao('a.b', c.chave)).toBeNull()
    expect(abrirConcessao(123, c.chave)).toBeNull()
    expect(abrirConcessao('A'.repeat(5000), c.chave)).toBeNull()
  })

  it('a mesma chave lida de novo (PEM em base64) abre a concessão', () => {
    const pem = gerarChave().pem
    const s = selarConcessao(concessao(), lerChave(pem))
    expect(abrirConcessao(s, lerChave(Buffer.from(pem).toString('base64')))).toEqual(concessao())
  })
})

// ---------- registro ----------

describe('origensDoLogin', () => {
  it('origensDrive só com login e drive, em todos os endereços', () => {
    const r = origensDoLogin([
      { login: true, drive: true, urlFinal: `${SARAU}/`, outrasUrls: ['https://sarau.vercel.app/x'] },
      { login: true, urlFinal: OFENSIVA },
      { drive: true, urlFinal: 'https://sem-login.vercel.app' },
    ])
    expect(r.origens).toEqual([SARAU, 'https://sarau.vercel.app', OFENSIVA])
    expect(r.origensDrive).toEqual([SARAU, 'https://sarau.vercel.app'])
  })
})

// ---------- /api/entrar?drive=1 e a volta ----------

function googleFalso(resposta: Record<string, unknown>) {
  const pedidos: URLSearchParams[] = []
  const f = (async (_url: string, init: RequestInit) => {
    pedidos.push(new URLSearchParams(String(init.body)))
    const id = `x.${b64url(JSON.stringify({ iss: 'https://accounts.google.com', aud: c.clientId, sub: '777', email: 'a@b.c', email_verified: true, exp: SEG + 300 }))}.y`
    return new Response(JSON.stringify({ id_token: id, ...resposta }), { status: 200 })
  }) as unknown as typeof fetch
  return { f, pedidos }
}

async function voltaComDrive(resposta: Record<string, unknown>, volta = `${SARAU}/livro`, n?: string) {
  const ida = entrar({ url: `${HUB}/api/entrar?drive=1&${n ? `n=${n}&` : ''}volta=${encodeURIComponent(volta)}` }, c, { agora })
  const state = new URL(String(ida.headers.location)).searchParams.get('state')
  return voltaDoGoogle(
    { url: `${HUB}/api/entrar/google?code=abc&state=${state}`, cookie: `fa_oauth=${encodeURIComponent(valorDoCookie(ida, 'fa_oauth'))}` },
    c,
    { agora, fetch: googleFalso(resposta).f },
  )
}

describe('entrar com drive=1', () => {
  it('pede o escopo do Drive, offline, consentimento e escopos já concedidos', () => {
    const r = entrar({ url: `${HUB}/api/entrar?drive=1&volta=${SARAU}/` }, c, { agora })
    const u = new URL(String(r.headers.location))
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(u.searchParams.get('scope')).toBe(`openid email profile ${ESCOPO_DRIVE}`)
    expect(u.searchParams.get('access_type')).toBe('offline')
    expect(u.searchParams.get('prompt')).toBe('select_account consent')
    expect(u.searchParams.get('include_granted_scopes')).toBe('true')
    expect(u.searchParams.get('code_challenge_method')).toBe('S256')
  })

  it('sem drive=1 o pedido ao Google continua igual ao de sempre', () => {
    const u = new URL(String(entrar({ url: `${HUB}/api/entrar?volta=${SARAU}/` }, c, { agora }).headers.location))
    expect(u.searchParams.get('scope')).toBe('openid email profile')
    expect(u.searchParams.get('prompt')).toBe('select_account')
    expect(u.searchParams.has('access_type')).toBe(false)
    expect(u.searchParams.has('include_granted_scopes')).toBe(false)
  })

  it('ignora a sessão da vitrine e passa pelo Google', async () => {
    const volta = await voltaComDrive({ refresh_token: 'rt', scope: `openid ${ESCOPO_DRIVE}` })
    const sessao = valorDoCookie(volta, 'fa_sessao')
    const comSessao = (q: string) => entrar({ url: `${HUB}/api/entrar?${q}volta=${SARAU}/`, cookie: `fa_sessao=${encodeURIComponent(sessao)}` }, c, { agora })
    expect(String(comSessao('').headers.location)).toMatch(new RegExp(`^${SARAU}/#fa_login=`))
    expect(String(comSessao('drive=1&').headers.location)).toMatch(/^https:\/\/accounts\.google\.com/)
  })

  it('recusa app com login mas sem drive, e site de fora; localhost pode', () => {
    expect(entrar({ url: `${HUB}/api/entrar?drive=1&volta=${OFENSIVA}/` }, c, { agora }).status).toBe(400)
    expect(entrar({ url: `${HUB}/api/entrar?drive=1&volta=https://malvado.com/` }, c, { agora }).status).toBe(400)
    expect(entrar({ url: `${HUB}/api/entrar?drive=1&volta=${LOCAL}/` }, c, { agora }).status).toBe(302)
    expect(entrar({ url: `${HUB}/api/entrar?drive=1&volta=${SARAU}/` }, { ...c, origensDrive: undefined }, { agora }).status).toBe(400)
  })
})

describe('volta do Google com drive', () => {
  it('login normal + concessão com sub, aud = origem do app e o refresh token', async () => {
    const r = await voltaComDrive({ refresh_token: '1//rt-de-verdade', scope: `openid email profile ${ESCOPO_DRIVE}` })
    const f = fragmento(r)
    expect(String(r.headers.location).startsWith(`${SARAU}/livro#fa_login=`)).toBe(true)
    expect(verificarToken(f.get('fa_login')!, c.chave.publica, { iss: HUB, aud: SARAU, agora: SEG + 10 }).sub).toBe('google:777')
    expect(abrirConcessao(f.get('fa_drive'), c.chave)).toEqual({ v: 1, sub: 'google:777', aud: SARAU, rt: '1//rt-de-verdade', em: MS })
    expect(f.has('fa_drive_erro')).toBe(false)
    expect(String(r.headers.location)).not.toContain('rt-de-verdade')
    expect(cookiesDe(r).some((x) => x.startsWith('fa_sessao='))).toBe(true)
  })

  it('com o nonce da aba (n): #fa_login, fa_n e fa_drive, nessa ordem', async () => {
    const n = 'nonce_da_aba-0123456789abcdefABCD'
    const r = await voltaComDrive({ refresh_token: '1//rt', scope: `openid ${ESCOPO_DRIVE}` }, `${SARAU}/livro`, n)
    const f = fragmento(r)
    expect([...f.keys()]).toEqual(['fa_login', 'fa_n', 'fa_drive'])
    expect(f.get('fa_n')).toBe(n)
    expect(abrirConcessao(f.get('fa_drive'), c.chave)?.rt).toBe('1//rt')
    const negado = fragmento(await voltaComDrive({ refresh_token: 'rt', scope: 'openid' }, `${SARAU}/livro`, n))
    expect([...negado.entries()]).toEqual([
      ['fa_login', negado.get('fa_login')],
      ['fa_n', n],
      ['fa_drive_erro', 'negado'],
    ])
  })

  it('n inválido com drive=1 → 400 antes do Google', () => {
    expect(entrar({ url: `${HUB}/api/entrar?drive=1&n=curto&volta=${SARAU}/` }, c, { agora }).status).toBe(400)
  })

  it('sem o escopo do Drive (a pessoa desmarcou): entra, mas fa_drive_erro=negado', async () => {
    const f = fragmento(await voltaComDrive({ refresh_token: 'rt', scope: 'openid email profile' }))
    expect(f.get('fa_login')).toBeTruthy()
    expect(f.get('fa_drive_erro')).toBe('negado')
    expect(f.has('fa_drive')).toBe(false)
  })

  it('sem refresh token: entra, mas sem concessão', async () => {
    const f = fragmento(await voltaComDrive({ scope: `openid ${ESCOPO_DRIVE}` }))
    expect(f.get('fa_login')).toBeTruthy()
    expect(f.get('fa_drive_erro')).toBe('falhou')
    expect(f.has('fa_drive')).toBe(false)
  })

  it('sem drive=1 nunca sai concessão, mesmo que o Google mande refresh token', async () => {
    const ida = entrar({ url: `${HUB}/api/entrar?volta=${SARAU}/` }, c, { agora })
    const state = new URL(String(ida.headers.location)).searchParams.get('state')
    const r = await voltaDoGoogle(
      { url: `${HUB}/api/entrar/google?code=abc&state=${state}`, cookie: `fa_oauth=${encodeURIComponent(valorDoCookie(ida, 'fa_oauth'))}` },
      c,
      { agora, fetch: googleFalso({ refresh_token: 'rt', scope: ESCOPO_DRIVE }).f },
    )
    expect([...fragmento(r).keys()]).toEqual(['fa_login'])
  })

  it('cancelou na tela do Google: com drive=1 avisa fa_drive_erro=negado; sem drive=1 fica como antes', async () => {
    const cancelar = async (q: string) => {
      const ida = entrar({ url: `${HUB}/api/entrar?${q}volta=${SARAU}/` }, c, { agora })
      const state = new URL(String(ida.headers.location)).searchParams.get('state')
      const r = await voltaDoGoogle(
        { url: `${HUB}/api/entrar/google?error=access_denied&state=${state}`, cookie: `fa_oauth=${encodeURIComponent(valorDoCookie(ida, 'fa_oauth'))}` },
        c,
        { agora },
      )
      return String(r.headers.location)
    }
    expect(await cancelar('drive=1&')).toBe(`${SARAU}/#fa_login_erro=cancelado&fa_drive_erro=negado`)
    expect(await cancelar('')).toBe(`${SARAU}/#fa_login_erro=cancelado`)
    const n = 'nonce_da_aba-0123456789abcdefABCD'
    expect(await cancelar(`drive=1&n=${n}&`)).toBe(`${SARAU}/#fa_login_erro=cancelado&fa_n=${n}&fa_drive_erro=negado`)
  })
})

// ---------- /api/drive/token e /api/drive/desconectar ----------

function googleDoDrive(status: number, corpo: Record<string, unknown>) {
  const pedidos: Array<{ url: string; corpo: URLSearchParams }> = []
  const f = (async (url: string, init: RequestInit) => {
    pedidos.push({ url, corpo: new URLSearchParams(String(init.body)) })
    return new Response(JSON.stringify(corpo), { status })
  }) as unknown as typeof fetch
  return { f, pedidos }
}

const pedido = (extra: Partial<PedidoDrive> = {}): PedidoDrive => ({
  metodo: 'POST',
  origem: SARAU,
  autorizacao: `Bearer ${jwt()}`,
  corpo: JSON.stringify({ concessao: selarConcessao(concessao(), c.chave) }),
  ...extra,
})
const corpo = (r: Resposta) => JSON.parse(r.corpo!)
const OK = { access_token: 'ya29.curto', expires_in: 3599, scope: `openid ${ESCOPO_DRIVE}`, token_type: 'Bearer' }

describe('POST /api/drive/token', () => {
  it('200 com o access token; troca o refresh token com o cliente da vitrine', async () => {
    const g = googleDoDrive(200, OK)
    const r = await tokenDoDrive(pedido(), c, { agora, fetch: g.f })
    expect(r.status).toBe(200)
    expect(corpo(r)).toEqual({ access_token: 'ya29.curto', expires_in: 3599, scope: `openid ${ESCOPO_DRIVE}` })
    expect(r.headers).toMatchObject({ 'access-control-allow-origin': SARAU, 'cache-control': 'no-store', vary: 'Origin' })
    expect(g.pedidos[0]!.url).toBe('https://oauth2.googleapis.com/token')
    expect(Object.fromEntries(g.pedidos[0]!.corpo)).toEqual({
      grant_type: 'refresh_token',
      refresh_token: '1//refresh-secreto',
      client_id: c.clientId,
      client_secret: 'segredo',
    })
  })

  it('invalid_grant do Google → 409 revogada', async () => {
    const r = await tokenDoDrive(pedido(), c, { agora, fetch: googleDoDrive(400, { error: 'invalid_grant' }).f })
    expect(r.status).toBe(409)
    expect(corpo(r)).toEqual({ erro: 'revogada' })
  })

  it('Google sem o escopo do Drive na resposta → 409 revogada', async () => {
    const r = await tokenDoDrive(pedido(), c, { agora, fetch: googleDoDrive(200, { ...OK, scope: 'openid' }).f })
    expect(r.status).toBe(409)
  })

  it('Google fora do ar ou estranho → 502 google, sem detalhe', async () => {
    const caiu = (async () => {
      throw new Error('ECONNRESET com detalhe interno')
    }) as unknown as typeof fetch
    for (const f of [caiu, googleDoDrive(500, { error: 'internal' }).f, googleDoDrive(200, { nada: 1 }).f]) {
      const r = await tokenDoDrive(pedido(), c, { agora, fetch: f })
      expect(r.status).toBe(502)
      expect(r.corpo).toBe('{"erro":"google"}')
    }
  })

  it('origem fora da lista (mesmo com login) → 403 origem, sem CORS e sem falar com o Google', async () => {
    const g = googleDoDrive(200, OK)
    for (const origem of [OFENSIVA, 'https://malvado.com', undefined, `${SARAU}/caminho`, 'null']) {
      const r = await tokenDoDrive(pedido({ origem, autorizacao: `Bearer ${jwt(origem ?? SARAU)}` }), c, { agora, fetch: g.f })
      expect(r.status).toBe(403)
      expect(corpo(r)).toEqual({ erro: 'origem' })
      expect(r.headers['access-control-allow-origin']).toBeUndefined()
    }
    expect(g.pedidos).toHaveLength(0)
  })

  it('token do login de outra origem, vencido, adulterado ou ausente → 401 login', async () => {
    const g = googleDoDrive(200, OK)
    const adulterado = jwt().slice(0, -3) + 'AAA'
    for (const autorizacao of [`Bearer ${jwt(OFENSIVA)}`, `Bearer ${jwt(SARAU, 'google:777', SEG - 1)}`, `Bearer ${adulterado}`, undefined, jwt()]) {
      const r = await tokenDoDrive(pedido({ autorizacao }), c, { agora, fetch: g.f })
      expect(r.status).toBe(401)
      expect(corpo(r)).toEqual({ erro: 'login' })
    }
    expect(g.pedidos).toHaveLength(0)
  })

  it('concessão de outra pessoa, de outro app, adulterada ou de outra chave → 403 concessao', async () => {
    const g = googleDoDrive(200, OK)
    const casos = [
      selarConcessao(concessao({ sub: 'google:outro' }), c.chave),
      selarConcessao(concessao({ aud: OFENSIVA }), c.chave),
      selarConcessao(concessao(), lerChave(gerarChave().pem)),
      selarConcessao(concessao(), c.chave).slice(0, -4) + 'AAAA',
    ]
    for (const s of casos) {
      const r = await tokenDoDrive(pedido({ corpo: JSON.stringify({ concessao: s }) }), c, { agora, fetch: g.f })
      expect(r.status).toBe(403)
      expect(corpo(r)).toEqual({ erro: 'concessao' })
    }
    expect(g.pedidos).toHaveLength(0)
  })

  it('corpo torto → 400; grande demais → 413; GET → 405', async () => {
    expect((await tokenDoDrive(pedido({ corpo: 'não é json' }), c, { agora })).status).toBe(400)
    expect((await tokenDoDrive(pedido({ corpo: '{}' }), c, { agora })).status).toBe(400)
    expect((await tokenDoDrive(pedido({ corpo: 'null' }), c, { agora })).status).toBe(400)
    expect((await tokenDoDrive(pedido({ corpo: null }), c, { agora })).status).toBe(413)
    const get = await tokenDoDrive(pedido({ metodo: 'GET' }), c, { agora })
    expect(get.status).toBe(405)
    expect(get.headers.allow).toBe('POST, OPTIONS')
  })

  it('localhost também pode (desenvolvimento)', async () => {
    const r = await tokenDoDrive(
      pedido({ origem: LOCAL, autorizacao: `Bearer ${jwt(LOCAL)}`, corpo: JSON.stringify({ concessao: selarConcessao(concessao({ aud: LOCAL }), c.chave) }) }),
      c,
      { agora, fetch: googleDoDrive(200, OK).f },
    )
    expect(r.status).toBe(200)
    expect(r.headers['access-control-allow-origin']).toBe(LOCAL)
  })
})

describe('CORS (preflight)', () => {
  it('OPTIONS de app com Drive → 204 com os cabeçalhos certos', async () => {
    const r = await tokenDoDrive({ metodo: 'OPTIONS', origem: SARAU }, c)
    expect(r.status).toBe(204)
    expect(r.headers).toMatchObject({
      'access-control-allow-origin': SARAU,
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'authorization, content-type',
      vary: 'Origin',
    })
    expect(r.corpo).toBeUndefined()
  })

  it('OPTIONS de outra origem → 403 sem liberar nada', async () => {
    for (const origem of [OFENSIVA, 'https://malvado.com', undefined]) {
      const r = await desconectarDrive({ metodo: 'OPTIONS', origem }, c)
      expect(r.status).toBe(403)
      expect(r.headers['access-control-allow-origin']).toBeUndefined()
      expect(r.headers['access-control-allow-methods']).toBeUndefined()
    }
  })
})

describe('POST /api/drive/desconectar', () => {
  it('revoga o refresh token no Google e responde 204', async () => {
    const g = googleDoDrive(200, {})
    const r = await desconectarDrive(pedido(), c, { agora, fetch: g.f })
    expect(r.status).toBe(204)
    expect(r.headers['access-control-allow-origin']).toBe(SARAU)
    expect(g.pedidos[0]!.url).toBe('https://oauth2.googleapis.com/revoke')
    expect(Object.fromEntries(g.pedidos[0]!.corpo)).toEqual({ token: '1//refresh-secreto' })
  })

  it('já revogado (invalid_token) também é 204; erro do Google é 502', async () => {
    expect((await desconectarDrive(pedido(), c, { agora, fetch: googleDoDrive(400, { error: 'invalid_token' }).f })).status).toBe(204)
    expect((await desconectarDrive(pedido(), c, { agora, fetch: googleDoDrive(503, {}).f })).status).toBe(502)
  })

  it('confere login e concessão como o token', async () => {
    const g = googleDoDrive(200, {})
    expect((await desconectarDrive(pedido({ autorizacao: `Bearer ${jwt(OFENSIVA)}` }), c, { agora, fetch: g.f })).status).toBe(401)
    const outra = JSON.stringify({ concessao: selarConcessao(concessao({ sub: 'google:outro' }), c.chave) })
    expect((await desconectarDrive(pedido({ corpo: outra }), c, { agora, fetch: g.f })).status).toBe(403)
    expect(g.pedidos).toHaveLength(0)
  })
})
