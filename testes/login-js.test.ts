/**
 * public/login.js (o que os apps carregam), rodando num contexto isolado com
 * localStorage, sessionStorage, location, history e fetch de mentira. Foco no
 * FaLogin.drive e no nonce por aba (fa_pedido / n / fa_n).
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { ESCOPO_DRIVE, abrirConcessao } from '../nucleo/drive.ts'
import { assinarToken, b64url, gerarChave, lerChave } from '../nucleo/login.ts'
import { entrar, voltaDoGoogle, type ConfigLogin, type Resposta } from '../nucleo/servico-login.ts'
import { RAIZ } from '../scripts/lib/registro.ts'

const CODIGO = readFileSync(join(RAIZ, 'public', 'login.js'), 'utf8')
const HUB = 'https://fabio-araujo.vercel.app'
const APP = 'https://sarau-fabio-araujo.vercel.app'
const CHAVE_LOGIN = `fa_login:${APP}`
const par = lerChave(gerarChave().pem)

const jwt = (sub = 'google:777') => {
  const s = Math.floor(Date.now() / 1000)
  return assinarToken({ sub, email: 'a@b.c', nome: 'A', foto: null, iss: HUB, aud: APP, iat: s, exp: s + 3600, amr: 'google' }, par)
}

interface Chamada {
  url: string
  init: { method?: string; headers?: Record<string, string>; body?: string }
}

interface OpcoesCarga {
  hash?: string
  guardado?: Record<string, string>
  respostas?: Array<() => Response>
  /** sessionStorage da aba (passe o mesmo Map pra simular a mesma aba em outra carga); null = navegador que não deixa usar */
  sessao?: Map<string, string> | null
}

function carregar(op: OpcoesCarga = {}) {
  const dados = new Map(Object.entries(op.guardado ?? {}))
  const sessao = op.sessao === undefined ? new Map<string, string>() : op.sessao
  const chamadas: Chamada[] = []
  const respostas = [...(op.respostas ?? [])]
  const hash = op.hash ?? ''
  const location = { origin: APP, pathname: '/livro', search: '', hash, href: `${APP}/livro${hash}` }
  const janela: { FaLogin?: any } = {}
  const bloqueado = () => {
    throw new DOMException('negado', 'SecurityError')
  }
  const contexto = {
    window: janela,
    location,
    history: {
      replaceState: (_a: unknown, _b: unknown, url: string) => {
        location.hash = ''
        location.href = APP + url
      },
    },
    localStorage: {
      getItem: (k: string) => (dados.has(k) ? dados.get(k)! : null),
      setItem: (k: string, v: string) => void dados.set(k, String(v)),
      removeItem: (k: string) => void dados.delete(k),
    },
    sessionStorage: sessao
      ? {
          getItem: (k: string) => (sessao.has(k) ? sessao.get(k)! : null),
          setItem: (k: string, v: string) => void sessao.set(k, String(v)),
          removeItem: (k: string) => void sessao.delete(k),
        }
      : { getItem: bloqueado, setItem: bloqueado, removeItem: bloqueado },
    crypto: globalThis.crypto,
    URLSearchParams,
    Headers,
    atob,
    btoa,
    fetch: async (url: string, init: Chamada['init']) => {
      chamadas.push({ url, init })
      const r = respostas.shift()
      if (!r) throw new TypeError('rede')
      return r()
    },
  }
  runInNewContext(CODIGO, contexto)
  return { FaLogin: janela.FaLogin, dados, sessao, chamadas, location }
}

const json = (status: number, corpo: unknown) => () => new Response(JSON.stringify(corpo), { status })
const codigoDe = async (p: Promise<unknown>) => Promise.resolve(p).then(() => 'resolveu', (e: { codigo?: string }) => e.codigo)

/** Uma aba com um pedido em aberto (nonce N, vence em `ate`). */
const N = 'nonce-desta-aba_0123456789abcdef'
const abaComPedido = (n = N, ate = Date.now() + 60_000) => new Map([['fa_pedido', JSON.stringify({ n, ate })]])

describe('volta do login com Drive', () => {
  it('com o nonce desta aba: guarda a concessão em fa_drive, consome o nonce e limpa o fragmento', () => {
    const t = jwt()
    const { FaLogin, dados, sessao, location } = carregar({ hash: `#fa_login=${t}&fa_n=${N}&fa_drive=CONCESSAO-x_1`, sessao: abaComPedido() })
    expect(dados.get(CHAVE_LOGIN)).toBe(t)
    expect(dados.get('fa_drive')).toBe('CONCESSAO-x_1')
    expect(sessao!.has('fa_pedido')).toBe(false)
    expect(location.href).toBe(`${APP}/livro`)
    expect(FaLogin.drive.conectado()).toBe(true)
    expect(FaLogin.drive.erro()).toBeNull()
    expect(FaLogin.erro).toBeNull()
    expect(FaLogin.acabouDeEntrar).toBe(true)
    expect(FaLogin.usuario().sub).toBe('google:777')
  })

  it('fa_drive_erro=negado: entra, sem Drive, e conta o porquê', () => {
    const { FaLogin, dados } = carregar({ hash: `#fa_login=${jwt()}&fa_drive_erro=negado` })
    expect(FaLogin.usuario()).not.toBeNull()
    expect(dados.has('fa_drive')).toBe(false)
    expect(FaLogin.drive.conectado()).toBe(false)
    expect(FaLogin.drive.erro()).toBe('negado')
  })

  it('cancelou a tela do Google ao conectar: o login de antes continua e erro() conta o porquê', () => {
    const t = jwt()
    const { FaLogin, dados, location } = carregar({ hash: '#fa_login_erro=cancelado&fa_drive_erro=negado', guardado: { [CHAVE_LOGIN]: t } })
    expect(dados.get(CHAVE_LOGIN)).toBe(t)
    expect(location.href).toBe(`${APP}/livro`)
    expect(FaLogin.erro).toBe('cancelado')
    expect(FaLogin.drive.erro()).toBe('negado')
    expect(FaLogin.drive.conectado()).toBe(false)
  })

  it('outra pessoa entrando apaga a concessão da anterior; a mesma pessoa mantém', () => {
    const outra = carregar({ hash: `#fa_login=${jwt('google:outra')}`, guardado: { [CHAVE_LOGIN]: jwt(), fa_drive: 'C' } })
    expect(outra.dados.has('fa_drive')).toBe(false)
    const mesma = carregar({ hash: `#fa_login=${jwt()}`, guardado: { [CHAVE_LOGIN]: jwt(), fa_drive: 'C' } })
    expect(mesma.dados.get('fa_drive')).toBe('C')
  })

  it('sem login válido, conectado() é false mesmo com concessão', () => {
    expect(carregar({ guardado: { fa_drive: 'C' } }).FaLogin.drive.conectado()).toBe(false)
  })
})

describe('nonce por aba (link forjado com o login e o Drive de outra pessoa)', () => {
  const VITIMA = { [CHAVE_LOGIN]: jwt('google:vitima'), fa_drive: 'C-DA-VITIMA' }
  const ATACANTE = jwt('google:atacante')

  it('link sem fa_n (formato antigo) com fa_drive: o login entra como antes, a concessão NUNCA', () => {
    const { FaLogin, dados, location } = carregar({ hash: `#fa_login=${ATACANTE}&fa_drive=C-DO-ATACANTE`, guardado: VITIMA })
    expect(location.href).toBe(`${APP}/livro`)
    expect(FaLogin.usuario().sub).toBe('google:atacante')
    expect(FaLogin.erro).toBeNull()
    // a do atacante não entra e a da vítima sai (outro sub): nada sincroniza com Drive de ninguém
    expect(dados.has('fa_drive')).toBe(false)
    expect(FaLogin.drive.conectado()).toBe(false)
    expect(FaLogin.drive.erro()).toBe('nao-pedido')
  })

  it('sem fa_n e sem login guardado: entra, sem concessão', () => {
    const { FaLogin, dados } = carregar({ hash: `#fa_login=${ATACANTE}&fa_drive=C-DO-ATACANTE` })
    expect(FaLogin.usuario().sub).toBe('google:atacante')
    expect(dados.has('fa_drive')).toBe(false)
    expect(FaLogin.drive.erro()).toBe('nao-pedido')
  })

  it('fa_n diferente do desta aba: login e concessão recusados, nada muda aqui e o pedido em aberto some', () => {
    const { FaLogin, dados, sessao, location } = carregar({
      hash: `#fa_login=${ATACANTE}&fa_n=nonce-que-o-atacante-inventou-xx&fa_drive=C-DO-ATACANTE`,
      guardado: VITIMA,
      sessao: abaComPedido(),
    })
    expect(location.href).toBe(`${APP}/livro`)
    expect(dados.get(CHAVE_LOGIN)).toBe(VITIMA[CHAVE_LOGIN])
    expect(dados.get('fa_drive')).toBe('C-DA-VITIMA')
    expect(FaLogin.usuario().sub).toBe('google:vitima')
    expect(FaLogin.erro).toBe('nao-pedido')
    expect(FaLogin.drive.erro()).toBe('nao-pedido')
    expect(FaLogin.acabouDeEntrar).toBe(false)
    expect(sessao!.has('fa_pedido')).toBe(false)
  })

  it('fa_n sem pedido nenhum nesta aba (ou de outra aba): recusado', () => {
    const { FaLogin, dados } = carregar({ hash: `#fa_login=${ATACANTE}&fa_n=${N}&fa_drive=C-DO-ATACANTE` })
    expect(FaLogin.usuario()).toBeNull()
    expect(dados.size).toBe(0)
    expect(FaLogin.drive.erro()).toBe('nao-pedido')
  })

  it('login sem Drive com fa_n errado: recusado; drive.erro() continua null', () => {
    const { FaLogin, dados } = carregar({ hash: `#fa_login=${ATACANTE}&fa_n=outro-nonce-qualquer-aaaaaaa`, sessao: abaComPedido() })
    expect(dados.has(CHAVE_LOGIN)).toBe(false)
    expect(FaLogin.usuario()).toBeNull()
    expect(FaLogin.erro).toBe('nao-pedido')
    expect(FaLogin.drive.erro()).toBeNull()
  })

  it('nonce vencido (mais de 15 min): recusado e apagado', () => {
    const { FaLogin, dados, sessao } = carregar({
      hash: `#fa_login=${jwt()}&fa_n=${N}&fa_drive=C`,
      sessao: abaComPedido(N, Date.now() - 1),
    })
    expect(dados.size).toBe(0)
    expect(FaLogin.usuario()).toBeNull()
    expect(FaLogin.drive.erro()).toBe('nao-pedido')
    expect(sessao!.has('fa_pedido')).toBe(false)
  })

  it('nonce certo vale uma vez só: o mesmo fragmento de novo na mesma aba é recusado', () => {
    const aba = abaComPedido()
    const hash = `#fa_login=${jwt()}&fa_n=${N}&fa_drive=C1`
    const primeira = carregar({ hash, sessao: aba })
    expect(primeira.dados.get('fa_drive')).toBe('C1')
    const repetida = carregar({ hash, sessao: aba })
    expect(repetida.dados.size).toBe(0)
    expect(repetida.FaLogin.erro).toBe('nao-pedido')
    expect(repetida.FaLogin.drive.erro()).toBe('nao-pedido')
  })

  it('login sem Drive e sem fa_n (apps e abas de antes): igual a antes', () => {
    const t = jwt()
    const { FaLogin, dados, location } = carregar({ hash: `#fa_login=${t}`, sessao: abaComPedido() })
    expect(dados.get(CHAVE_LOGIN)).toBe(t)
    expect(FaLogin.erro).toBeNull()
    expect(FaLogin.drive.erro()).toBeNull()
    expect(FaLogin.acabouDeEntrar).toBe(true)
    expect(location.href).toBe(`${APP}/livro`)
  })

  it('login sem Drive com o fa_n certo: entra e consome', () => {
    const t = jwt()
    const { FaLogin, dados, sessao } = carregar({ hash: `#fa_login=${t}&fa_n=${N}`, sessao: abaComPedido() })
    expect(dados.get(CHAVE_LOGIN)).toBe(t)
    expect(FaLogin.erro).toBeNull()
    expect(sessao!.has('fa_pedido')).toBe(false)
  })

  it('cancelou no Google com o nonce: o login de antes continua, o pedido é consumido', () => {
    const t = jwt()
    const { FaLogin, dados, sessao } = carregar({
      hash: `#fa_login_erro=cancelado&fa_n=${N}&fa_drive_erro=negado`,
      guardado: { [CHAVE_LOGIN]: t },
      sessao: abaComPedido(),
    })
    expect(dados.get(CHAVE_LOGIN)).toBe(t)
    expect(FaLogin.erro).toBe('cancelado')
    expect(FaLogin.drive.erro()).toBe('negado')
    expect(sessao!.has('fa_pedido')).toBe(false)
  })

  it('cancelamento com fa_n errado: nada muda no aparelho, só o aviso; o pedido em aberto é consumido', () => {
    const { FaLogin, dados, sessao, location } = carregar({
      hash: '#fa_login_erro=cancelado&fa_n=nonce-que-o-atacante-inventou-xx&fa_drive_erro=negado',
      guardado: VITIMA,
      sessao: abaComPedido(),
    })
    expect(location.href).toBe(`${APP}/livro`)
    expect(Object.fromEntries(dados)).toEqual(VITIMA)
    expect(FaLogin.erro).toBe('cancelado')
    expect(FaLogin.drive.erro()).toBe('negado')
    expect(FaLogin.acabouDeEntrar).toBe(false)
    expect(sessao!.has('fa_pedido')).toBe(false)
  })

  it('fa_n vazio conta como sem fa_n: a concessão nunca entra (nem escondida atrás de um fa_login_erro)', () => {
    const vazio = carregar({ hash: `#fa_login=${ATACANTE}&fa_n=&fa_drive=C-DO-ATACANTE`, guardado: VITIMA, sessao: abaComPedido() })
    expect(vazio.dados.has('fa_drive')).toBe(false)
    expect(vazio.FaLogin.drive.erro()).toBe('nao-pedido')
    // o pedido em aberto da aba continua valendo pra volta de verdade
    expect(vazio.sessao!.has('fa_pedido')).toBe(true)
    const escondido = carregar({ hash: `#fa_login_erro=cancelado&fa_login=${ATACANTE}&fa_drive=C-DO-ATACANTE`, guardado: VITIMA })
    expect(escondido.dados.has('fa_drive')).toBe(false)
    expect(escondido.FaLogin.drive.erro()).toBe('nao-pedido')
  })
})

describe('a ida leva o nonce (n)', () => {
  const pedidoDe = (url: string) => new URL(url).searchParams.get('n')

  it('entrar() e conectar() sorteiam um n novo (≥ 128 bits, base64url) e o guardam por 15 min nesta aba', () => {
    const { FaLogin, location, sessao } = carregar({ guardado: { [CHAVE_LOGIN]: jwt() } })
    const antes = Date.now()
    FaLogin.entrar()
    const n1 = pedidoDe(location.href)!
    expect(n1).toMatch(/^[\w-]{22,}$/)
    expect(location.href).toBe(`${HUB}/api/entrar?n=${n1}&volta=${encodeURIComponent(`${APP}/livro`)}`)
    const guardado = JSON.parse(sessao!.get('fa_pedido')!)
    expect(guardado.n).toBe(n1)
    expect(guardado.ate).toBeGreaterThanOrEqual(antes + 15 * 60_000)
    expect(guardado.ate).toBeLessThanOrEqual(Date.now() + 15 * 60_000)

    location.href = `${APP}/livro`
    FaLogin.drive.conectar()
    const n2 = pedidoDe(location.href)!
    expect(location.href).toBe(`${HUB}/api/entrar?drive=1&n=${n2}&volta=${encodeURIComponent(`${APP}/livro`)}`)
    expect(n2).not.toBe(n1)
    expect(JSON.parse(sessao!.get('fa_pedido')!).n).toBe(n2)

    location.href = `${APP}/livro`
    FaLogin.entrar({ trocar: true })
    expect(location.href).toMatch(new RegExp(`^${HUB}/api/entrar\\?trocar=1&n=[\\w-]{22,}&volta=`))
  })

  it('sem sessionStorage: entrar() vai sem n, igual a antes (o login volta; concessão, não)', () => {
    const { FaLogin, location } = carregar({ sessao: null })
    FaLogin.entrar()
    expect(location.href).toBe(`${HUB}/api/entrar?volta=${encodeURIComponent(`${APP}/livro`)}`)
  })
})

describe('ponta a ponta com a vitrine (nucleo/servico-login.ts)', () => {
  const MS = Date.now()
  const SEG = Math.floor(MS / 1000)
  const c: ConfigLogin = {
    hub: HUB,
    clientId: 'cliente.apps.googleusercontent.com',
    clientSecret: 'segredo',
    chave: par,
    origens: new Set([APP]),
    origensDrive: new Set([APP]),
  }
  const googleFalso = (async () => {
    const id = `x.${b64url(JSON.stringify({ iss: 'https://accounts.google.com', aud: c.clientId, sub: '777', email: 'a@b.c', email_verified: true, exp: SEG + 300 }))}.y`
    return new Response(JSON.stringify({ id_token: id, refresh_token: '1//rt', scope: `openid ${ESCOPO_DRIVE}` }), { status: 200 })
  }) as unknown as typeof fetch
  const cookieDe = (r: Resposta, nome: string) => {
    const linha = ([] as string[]).concat(r.headers['set-cookie'] ?? []).find((x) => x.startsWith(`${nome}=`))!
    return linha.split(';')[0]!
  }

  /** A aba clica em conectar, a vitrine e o "Google" fazem a volta, e a mesma aba carrega o login.js com o fragmento. */
  async function conectarDeVerdade() {
    const aba = carregar({ guardado: { [CHAVE_LOGIN]: jwt() } })
    aba.FaLogin.drive.conectar()
    const ida = entrar({ url: aba.location.href }, c, { agora: () => MS })
    const state = new URL(String(ida.headers.location)).searchParams.get('state')
    const volta = await voltaDoGoogle({ url: `${HUB}/api/entrar/google?code=abc&state=${state}`, cookie: cookieDe(ida, 'fa_oauth') }, c, { agora: () => MS, fetch: googleFalso })
    const destino = new URL(String(volta.headers.location))
    expect(destino.origin + destino.pathname).toBe(`${APP}/livro`)
    return { aba, hash: destino.hash, guardado: Object.fromEntries(aba.dados) }
  }

  it('o n que o login.js manda volta como fa_n e a concessão é aceita', async () => {
    const { aba, hash, guardado } = await conectarDeVerdade()
    expect([...new URLSearchParams(hash.slice(1)).keys()]).toEqual(['fa_login', 'fa_n', 'fa_drive'])
    const volta = carregar({ hash, guardado, sessao: aba.sessao })
    expect(volta.FaLogin.drive.conectado()).toBe(true)
    expect(volta.FaLogin.drive.erro()).toBeNull()
    expect(abrirConcessao(volta.dados.get('fa_drive'), c.chave)).toMatchObject({ sub: 'google:777', aud: APP, rt: '1//rt' })
  })

  it('o mesmo link aberto em outra aba (ou mandado pra outra pessoa) não vale', async () => {
    const { hash } = await conectarDeVerdade()
    const outra = carregar({ hash, guardado: { [CHAVE_LOGIN]: jwt('google:vitima'), fa_drive: 'C-DA-VITIMA' } })
    expect(outra.FaLogin.usuario().sub).toBe('google:vitima')
    expect(outra.dados.get('fa_drive')).toBe('C-DA-VITIMA')
    expect(outra.FaLogin.drive.erro()).toBe('nao-pedido')
  })
})

describe('FaLogin.drive.token()', () => {
  const comDrive = (respostas: Array<() => Response>) => carregar({ guardado: { [CHAVE_LOGIN]: jwt(), fa_drive: 'C' }, respostas })

  it('pede à vitrine com o token do login e guarda o access token na memória', async () => {
    const { FaLogin, chamadas } = comDrive([json(200, { access_token: 'ya29.a', expires_in: 3599, scope: 'x' })])
    const [a, b] = await Promise.all([FaLogin.drive.token(), FaLogin.drive.token()])
    expect([a, b, await FaLogin.drive.token()]).toEqual(['ya29.a', 'ya29.a', 'ya29.a'])
    expect(chamadas).toHaveLength(1)
    expect(chamadas[0]!.url).toBe(`${HUB}/api/drive/token`)
    expect(chamadas[0]!.init.method).toBe('POST')
    expect(chamadas[0]!.init.headers!.authorization).toMatch(/^Bearer ey/)
    expect(JSON.parse(chamadas[0]!.init.body!)).toEqual({ concessao: 'C' })
  })

  it('pede de novo quando falta menos de 60 s pro token vencer', async () => {
    const { FaLogin, chamadas } = comDrive([
      json(200, { access_token: 'curto', expires_in: 50 }),
      json(200, { access_token: 'novo', expires_in: 3599 }),
    ])
    expect(await FaLogin.drive.token()).toBe('curto')
    expect(await FaLogin.drive.token()).toBe('novo')
    expect(chamadas).toHaveLength(2)
  })

  it('409 → apaga a concessão e rejeita com codigo revogada', async () => {
    const { FaLogin, dados } = comDrive([json(409, { erro: 'revogada' })])
    expect(await codigoDe(FaLogin.drive.token())).toBe('revogada')
    expect(dados.has('fa_drive')).toBe(false)
    expect(FaLogin.drive.conectado()).toBe(false)
  })

  it('sem concessão → desconectado, sem chamar a vitrine', async () => {
    const { FaLogin, chamadas } = carregar({ guardado: { [CHAVE_LOGIN]: jwt() } })
    expect(await codigoDe(FaLogin.drive.token())).toBe('desconectado')
    expect(chamadas).toHaveLength(0)
  })

  it('token({ forcar: true }) ignora o guardado e pede outro; token() continua igual', async () => {
    const { FaLogin, chamadas } = comDrive([
      json(200, { access_token: 'velho', expires_in: 3599 }),
      json(200, { access_token: 'novo', expires_in: 3599 }),
    ])
    expect(await FaLogin.drive.token()).toBe('velho')
    expect(await FaLogin.drive.token({})).toBe('velho')
    expect(await FaLogin.drive.token({ forcar: false })).toBe('velho')
    expect(chamadas).toHaveLength(1)
    // o Drive respondeu 401 com "velho": o app pede outro
    expect(await FaLogin.drive.token({ forcar: true })).toBe('novo')
    expect(await FaLogin.drive.token()).toBe('novo')
    expect(chamadas).toHaveLength(2)
  })

  it('vários token({ forcar: true }) ao mesmo tempo dividem um pedido só', async () => {
    const { FaLogin, chamadas } = comDrive([
      json(200, { access_token: 'velho', expires_in: 3599 }),
      json(200, { access_token: 'novo', expires_in: 3599 }),
    ])
    await FaLogin.drive.token()
    const juntos = await Promise.all([FaLogin.drive.token({ forcar: true }), FaLogin.drive.token({ forcar: true }), FaLogin.drive.token()])
    expect(juntos).toEqual(['novo', 'novo', 'novo'])
    expect(chamadas).toHaveLength(2)
  })

  it('concessão de outra conta (403) → apaga e rejeita desconectado; rede caída → falhou', async () => {
    const a = comDrive([json(403, { erro: 'concessao' })])
    expect(await codigoDe(a.FaLogin.drive.token())).toBe('desconectado')
    expect(a.dados.has('fa_drive')).toBe(false)
    const b = comDrive([])
    expect(await codigoDe(b.FaLogin.drive.token())).toBe('falhou')
    expect(b.dados.get('fa_drive')).toBe('C')
  })
})

describe('desconectar, sair e conectar', () => {
  it('desconectar chama a vitrine e apaga aqui, mesmo se a rede falhar', async () => {
    const ok = carregar({ guardado: { [CHAVE_LOGIN]: jwt(), fa_drive: 'C' }, respostas: [() => new Response(null, { status: 204 })] })
    await ok.FaLogin.drive.desconectar()
    expect(ok.chamadas[0]!.url).toBe(`${HUB}/api/drive/desconectar`)
    expect(JSON.parse(ok.chamadas[0]!.init.body!)).toEqual({ concessao: 'C' })
    expect(ok.dados.has('fa_drive')).toBe(false)
    const semRede = carregar({ guardado: { [CHAVE_LOGIN]: jwt(), fa_drive: 'C' } })
    await semRede.FaLogin.drive.desconectar()
    expect(semRede.dados.has('fa_drive')).toBe(false)
  })

  it('sair também esquece a concessão', () => {
    const { FaLogin, dados } = carregar({ guardado: { [CHAVE_LOGIN]: jwt(), fa_drive: 'C' } })
    FaLogin.sair()
    expect(dados.has('fa_drive')).toBe(false)
    expect(dados.has(CHAVE_LOGIN)).toBe(false)
  })

  it('conectar vai pra /api/entrar com drive=1, o nonce e a volta sem fragmento', () => {
    const { FaLogin, location } = carregar({ guardado: { [CHAVE_LOGIN]: jwt() } })
    FaLogin.drive.conectar()
    expect(location.href).toMatch(new RegExp(`^${HUB}/api/entrar\\?drive=1&n=[\\w-]{22,}&volta=${encodeURIComponent(`${APP}/livro`)}$`))
  })
})
