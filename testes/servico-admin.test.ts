import { describe, expect, it } from 'vitest'
import { assinarToken, gerarChave, lerChave } from '../nucleo/login.ts'
import { lerListaDaOrdem, textoDaOrdem } from '../nucleo/ordem.ts'
import { MENSAGEM_DO_COMMIT, painelDaOrdem, type ConfigAdmin, type EstadoDoPainel, type PedidoAdmin } from '../nucleo/servico-admin.ts'

const HUB = 'https://fabio-araujo.vercel.app'
const chave = lerChave(gerarChave().pem)
const agoraMs = 1_800_000_000_000
const agora = () => agoraMs
const seg = agoraMs / 1000

const projetos = ['ofensiva', 'danfe', 'bateu'].map((slug) => ({
  slug,
  nome: slug.toUpperCase(),
  host: `${slug}-fabio-araujo.vercel.app`,
  capa: `/capas/${slug}.webp`,
  tipo: 'subdominio',
  status: 'no-ar',
}))

const github = { token: 't0k3n', repo: 'Fabio-araujo-silva/fabio-araujo', ramo: 'main' }
const c: ConfigAdmin = { hub: HUB, publica: chave.publica, admins: ['araujo.fabio@usp.br'], projetos, github }

function sessao(email = 'araujo.fabio@usp.br', o: { aud?: string; exp?: number; chave?: typeof chave } = {}) {
  const t = assinarToken(
    { sub: 'google:1', email, nome: 'Fabio', foto: null, iss: HUB, aud: o.aud ?? HUB, iat: seg, exp: o.exp ?? seg + 3600, amr: 'google' },
    o.chave ?? chave,
  )
  return `outro=1; fa_sessao=${encodeURIComponent(t)}`
}

/** GitHub de mentira: guarda o arquivo e os pedidos. */
function githubFalso(inicial: string | null, o: { status?: number; conflitos?: number } = {}) {
  let arquivo = inicial
  let sha = 1
  let conflitos = o.conflitos ?? 0
  const pedidos: { metodo: string; url: string; corpo?: Record<string, string>; auth?: string }[] = []
  const f = (async (url: string, init: RequestInit = {}) => {
    const metodo = init.method ?? 'GET'
    const corpo = init.body ? (JSON.parse(String(init.body)) as Record<string, string>) : undefined
    pedidos.push({ metodo, url, corpo, auth: (init.headers as Record<string, string>).authorization })
    if (o.status) return new Response('{}', { status: o.status })
    if (url === `https://api.github.com/repos/${github.repo}`) return new Response('{}', { status: 200 })
    if (metodo === 'GET') {
      if (arquivo === null) return new Response('{}', { status: 404 })
      return Response.json({ content: Buffer.from(arquivo).toString('base64'), encoding: 'base64', sha: `sha${sha}` })
    }
    if (conflitos > 0) {
      conflitos--
      sha++ // alguém gravou no meio
      return new Response('{}', { status: 409 })
    }
    if (arquivo !== null && corpo?.sha !== `sha${sha}`) return new Response('{}', { status: 409 })
    arquivo = Buffer.from(corpo!.content!, 'base64').toString('utf8')
    sha++
    return Response.json({ commit: { sha: 'abc1234def' } })
  }) as unknown as typeof fetch
  return { f, pedidos, arquivo: () => arquivo }
}

const get = (cookie?: string): PedidoAdmin => ({ metodo: 'GET', cookie })
const post = (ordem: unknown, extra: Partial<PedidoAdmin> = {}): PedidoAdmin => ({
  metodo: 'POST',
  cookie: sessao(),
  origem: HUB,
  tipo: 'application/json',
  corpo: JSON.stringify({ ordem }),
  ...extra,
})
const corpo = (r: { corpo?: string }) => JSON.parse(r.corpo ?? 'null')

describe('quem entra no painel', () => {
  it('sem sessão: 401 (o painel mostra "Entrar com Google")', async () => {
    const r = await painelDaOrdem(get(), c, { agora })
    expect(r.status).toBe(401)
    expect(corpo(r)).toEqual({ erro: 'entrar' })
    expect(r.headers['cache-control']).toBe('no-store')
  })

  it('outra conta Google: 403 com o e-mail, sem nada da vitrine', async () => {
    const r = await painelDaOrdem(get(sessao('alguem@gmail.com')), c, { agora })
    expect(r.status).toBe(403)
    expect(corpo(r)).toEqual({ erro: 'conta', email: 'alguem@gmail.com' })
  })

  it('o e-mail do dono vale sem diferença de maiúscula', async () => {
    const g = githubFalso(null)
    const r = await painelDaOrdem(get(sessao('Araujo.Fabio@USP.br')), c, { agora, fetch: g.f })
    expect(r.status).toBe(200)
  })

  it('sessão vencida, de outra chave ou de outro público não entra', async () => {
    const outra = lerChave(gerarChave().pem)
    for (const cookie of [sessao(undefined, { exp: seg - 1 }), sessao(undefined, { chave: outra }), sessao(undefined, { aud: 'https://ofensiva-fabio-araujo.vercel.app' })]) {
      expect((await painelDaOrdem(get(cookie), c, { agora })).status).toBe(401)
    }
  })
})

describe('GET /api/admin/ordem', () => {
  it('sem arquivo no GitHub: a ordem salva é a que está no ar', async () => {
    const g = githubFalso(null)
    const r = await painelDaOrdem(get(sessao()), c, { agora, fetch: g.f })
    const e = corpo(r) as EstadoDoPainel
    expect(e.salva).toEqual(['ofensiva', 'danfe', 'bateu'])
    expect(e.noAr).toEqual(['ofensiva', 'danfe', 'bateu'])
    expect(e.podeSalvar).toBe(true)
    expect(e.aviso).toBeNull()
    expect(e.eu).toEqual({ email: 'araujo.fabio@usp.br', nome: 'Fabio' })
    expect(g.pedidos[0]!.url).toBe('https://api.github.com/repos/Fabio-araujo-silva/fabio-araujo/contents/projetos/ordem.json?ref=main')
    expect(g.pedidos[0]!.auth).toBe('Bearer t0k3n')
  })

  it('com arquivo: projetos na ordem salva (ainda publicando = diferente do ar)', async () => {
    const g = githubFalso(textoDaOrdem(['bateu', 'sumiu', 'ofensiva']))
    const e = corpo(await painelDaOrdem(get(sessao()), c, { agora, fetch: g.f })) as EstadoDoPainel
    expect(e.salva).toEqual(['bateu', 'ofensiva', 'danfe'])
    expect(e.projetos.map((p) => p.slug)).toEqual(e.salva)
    expect(e.noAr).toEqual(['ofensiva', 'danfe', 'bateu'])
  })

  it('sem token: mostra a ordem do ar e avisa que não dá pra salvar', async () => {
    const e = corpo(await painelDaOrdem(get(sessao()), { ...c, github: null }, { agora })) as EstadoDoPainel
    expect(e.podeSalvar).toBe(false)
    expect(e.aviso).toMatch(/FA_GITHUB_TOKEN/)
    expect(e.salva).toEqual(e.noAr)
  })

  it('GitHub recusando o token: avisa e mostra a ordem do ar', async () => {
    const g = githubFalso(null, { status: 401 })
    const e = corpo(await painelDaOrdem(get(sessao()), c, { agora, fetch: g.f })) as EstadoDoPainel
    expect(e.aviso).toMatch(/recusou o token/)
    expect(e.salva).toEqual(e.noAr)
  })

  it('arquivo estragado no GitHub: avisa, não quebra', async () => {
    const g = githubFalso('{ nao')
    const e = corpo(await painelDaOrdem(get(sessao()), c, { agora, fetch: g.f })) as EstadoDoPainel
    expect(e.aviso).toMatch(/JSON inválido/)
  })
})

describe('POST /api/admin/ordem', () => {
  it('grava o ordem.json na main com um commit e devolve a ordem salva', async () => {
    const g = githubFalso(null)
    const r = await painelDaOrdem(post(['bateu', 'ofensiva', 'danfe']), c, { agora, fetch: g.f })
    expect(r.status).toBe(200)
    expect(corpo(r)).toEqual({ salva: ['bateu', 'ofensiva', 'danfe'], commit: 'abc1234def' })
    const put = g.pedidos.find((p) => p.metodo === 'PUT')!
    expect(put.url).toBe('https://api.github.com/repos/Fabio-araujo-silva/fabio-araujo/contents/projetos/ordem.json')
    expect(put.corpo).toMatchObject({ message: MENSAGEM_DO_COMMIT, branch: 'main' })
    expect(put.corpo!.sha).toBeUndefined()
    expect(lerListaDaOrdem(g.arquivo()!)).toEqual(['bateu', 'ofensiva', 'danfe'])
  })

  it('troca o arquivo que já existe (com o sha) e guarda quem ainda não está no ar', async () => {
    const g = githubFalso(textoDaOrdem(['ofensiva', 'novo', 'danfe', 'bateu']))
    const r = await painelDaOrdem(post(['danfe', 'bateu', 'ofensiva']), c, { agora, fetch: g.f })
    expect(r.status).toBe(200)
    expect(g.pedidos.find((p) => p.metodo === 'PUT')!.corpo!.sha).toBe('sha1')
    expect(lerListaDaOrdem(g.arquivo()!)).toEqual(['danfe', 'bateu', 'ofensiva', 'novo'])
  })

  it('o arquivo mudou no meio: lê de novo e grava (uma vez)', async () => {
    const g = githubFalso(textoDaOrdem(['ofensiva', 'danfe', 'bateu']), { conflitos: 1 })
    const r = await painelDaOrdem(post(['danfe', 'bateu', 'ofensiva']), c, { agora, fetch: g.f })
    expect(r.status).toBe(200)
    expect(g.pedidos.filter((p) => p.metodo === 'PUT')).toHaveLength(2)
  })

  it('conflito de novo: desiste com mensagem', async () => {
    const g = githubFalso(textoDaOrdem(['ofensiva', 'danfe', 'bateu']), { conflitos: 5 })
    const r = await painelDaOrdem(post(['danfe', 'bateu', 'ofensiva']), c, { agora, fetch: g.f })
    expect(r.status).toBe(502)
    expect(corpo(r).mensagem).toMatch(/mudou no GitHub/)
  })

  it('recusa ordem que não é exatamente os projetos no ar', async () => {
    const g = githubFalso(null)
    const r = await painelDaOrdem(post(['bateu', 'ofensiva']), c, { agora, fetch: g.f })
    expect(r.status).toBe(400)
    expect(corpo(r)).toEqual({ erro: 'ordem', mensagem: 'Faltou: danfe.' })
    expect(g.pedidos).toHaveLength(0)
  })

  it('só aceita da própria vitrine, em JSON, de quem é dono', async () => {
    const g = githubFalso(null)
    const ordem = ['bateu', 'ofensiva', 'danfe']
    expect((await painelDaOrdem(post(ordem, { origem: 'https://malvado.example' }), c, { agora, fetch: g.f })).status).toBe(403)
    expect((await painelDaOrdem(post(ordem, { origem: undefined }), c, { agora, fetch: g.f })).status).toBe(403)
    expect((await painelDaOrdem(post(ordem, { tipo: 'text/plain' }), c, { agora, fetch: g.f })).status).toBe(415)
    expect((await painelDaOrdem(post(ordem, { corpo: null }), c, { agora, fetch: g.f })).status).toBe(413)
    expect((await painelDaOrdem(post(ordem, { cookie: sessao('alguem@gmail.com') }), c, { agora, fetch: g.f })).status).toBe(403)
    expect((await painelDaOrdem(post(ordem, { cookie: undefined }), c, { agora, fetch: g.f })).status).toBe(401)
    expect(g.pedidos).toHaveLength(0)
  })

  it('sem token: 503 dizendo o que falta', async () => {
    const r = await painelDaOrdem(post(['bateu', 'ofensiva', 'danfe']), { ...c, github: null }, { agora })
    expect(r.status).toBe(503)
    expect(corpo(r).mensagem).toMatch(/FA_GITHUB_TOKEN/)
  })

  it('outros métodos: 405', async () => {
    expect((await painelDaOrdem({ metodo: 'DELETE', cookie: sessao() }, c, { agora })).status).toBe(405)
  })
})
