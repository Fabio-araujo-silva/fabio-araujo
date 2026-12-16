/**
 * O painel da vitrine (só o dono entra): por enquanto, a ordem dos projetos.
 *
 *   GET  /api/admin/ordem   → quem entrou, os projetos no ar, a ordem salva na main e a que está no ar
 *   POST /api/admin/ordem   { ordem: [slugs] } → grava projetos/ordem.json na main (um commit; o push publica)
 *
 * Quem pode: a sessão da vitrine (cookie fa_sessao, o mesmo do login com
 * Google, docs/login.md) com o e-mail de um dono (FA_ADMINS; sem ela, o
 * e-mail do hub.config.json). Função pura: funcoes/admin-ordem.ts só adapta req/res.
 */
import type { KeyObject } from 'node:crypto'
import { ErroDoGithub, gravarArquivoNoGithub, lerArquivoDoGithub, type ConfigGithub } from './github.ts'
import { lerCookies, verificarToken } from './login.ts'
import { aplicarOrdem, ARQUIVO_DA_ORDEM, conferirNovaOrdem, juntarComOArquivo, lerListaDaOrdem, textoDaOrdem } from './ordem.ts'
import { COOKIE_SESSAO, type Resposta } from './servico-login.ts'

export const MENSAGEM_DO_COMMIT = 'chore(vitrine): nova ordem dos projetos pelo painel'

/** O que o painel mostra de cada projeto (recorte do que está no ar). */
export interface ProjetoDoPainel {
  slug: string
  nome: string
  host: string
  capa: string | null
  tipo: string
  status: string
}

export interface ConfigAdmin {
  /** endereço da vitrine, sem barra no fim */
  hub: string
  /** chave pública da vitrine (confere o cookie de sessão) */
  publica: KeyObject
  /** e-mails que entram no painel (minúsculos) */
  admins: readonly string[]
  /** os projetos como estão no ar, na ordem do ar (src/gerado/vitrine.json do build) */
  projetos: readonly ProjetoDoPainel[]
  /** null = sem FA_GITHUB_TOKEN: dá pra ver, não dá pra salvar */
  github: ConfigGithub | null
}

export interface PedidoAdmin {
  metodo: string
  cookie?: string
  /** cabeçalho Origin (contra CSRF no POST) */
  origem?: string
  /** cabeçalho Content-Type */
  tipo?: string
  /** corpo do POST; null = grande demais */
  corpo?: string | null
}

export interface DepsAdmin {
  fetch?: typeof fetch
  agora?: () => number
}

export const LIMITE_DO_CORPO_ADMIN = 16_384

/** Resposta do GET (o painel em src/admin.ts lê isso). */
export interface EstadoDoPainel {
  eu: { email: string; nome: string | null }
  /** os projetos no ar, na ordem salva */
  projetos: ProjetoDoPainel[]
  /** ordem salva na main (projetos/ordem.json) */
  salva: string[]
  /** ordem do que está no ar agora (o último build) */
  noAr: string[]
  podeSalvar: boolean
  /** algo a avisar (GitHub fora, token faltando) */
  aviso: string | null
}

function json(status: number, corpo: unknown, extra: Record<string, string> = {}): Resposta {
  return {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...extra },
    corpo: JSON.stringify(corpo),
  }
}

/** Quem está pedindo: o dono, alguém que não é o dono ou ninguém. */
export function quemEntrou(
  p: Pick<PedidoAdmin, 'cookie'>,
  c: Pick<ConfigAdmin, 'hub' | 'publica' | 'admins'>,
  agora = Math.floor(Date.now() / 1000),
): { tipo: 'dono'; email: string; nome: string | null } | { tipo: 'outro'; email: string } | { tipo: 'ninguem' } {
  const sessao = lerCookies(p.cookie)[COOKIE_SESSAO]
  if (!sessao) return { tipo: 'ninguem' }
  try {
    const s = verificarToken(sessao, c.publica, { iss: c.hub, aud: c.hub, agora })
    const email = s.email.toLowerCase()
    return c.admins.includes(email) ? { tipo: 'dono', email, nome: s.nome } : { tipo: 'outro', email }
  } catch {
    return { tipo: 'ninguem' }
  }
}

/** A ordem salva na main. Arquivo estragado não trava: volta sem lista (e o motivo), mas com o sha pra gravar por cima. */
async function ordemSalva(c: ConfigAdmin, f: typeof fetch): Promise<{ lista: string[] | null; sha: string | null; estragado: string | null }> {
  if (!c.github) return { lista: null, sha: null, estragado: null }
  const arq = await lerArquivoDoGithub(c.github, ARQUIVO_DA_ORDEM, f)
  if (!arq) return { lista: null, sha: null, estragado: null }
  try {
    return { lista: lerListaDaOrdem(arq.texto), sha: arq.sha, estragado: null }
  } catch (e) {
    return { lista: null, sha: arq.sha, estragado: (e as Error).message }
  }
}

export async function painelDaOrdem(p: PedidoAdmin, c: ConfigAdmin, d: DepsAdmin = {}): Promise<Resposta> {
  if (p.metodo !== 'GET' && p.metodo !== 'POST') return json(405, { erro: 'metodo' }, { allow: 'GET, POST' })

  const agora = Math.floor((d.agora?.() ?? Date.now()) / 1000)
  const quem = quemEntrou(p, c, agora)
  if (quem.tipo === 'ninguem') return json(401, { erro: 'entrar' })
  if (quem.tipo === 'outro') return json(403, { erro: 'conta', email: quem.email })

  const f = d.fetch ?? fetch
  const noAr = c.projetos.map((x) => x.slug)

  if (p.metodo === 'GET') {
    let salva = noAr
    let aviso: string | null = c.github ? null : 'Falta a variável FA_GITHUB_TOKEN na Vercel: dá pra ver a ordem, mas não salvar.'
    try {
      const s = await ordemSalva(c, f)
      if (s.lista) salva = aplicarOrdem(c.projetos, s.lista).map((x) => x.slug)
      if (s.estragado) aviso = `${s.estragado} Mostrando a ordem que está no ar; salvar conserta o arquivo.`
    } catch (e) {
      aviso = `Não deu pra ler a ordem salva no GitHub: ${(e as Error).message} Mostrando a ordem que está no ar.`
    }
    const porSlug = new Map(c.projetos.map((x) => [x.slug, x]))
    const estado: EstadoDoPainel = {
      eu: { email: quem.email, nome: quem.nome },
      projetos: salva.map((s) => porSlug.get(s)!),
      salva,
      noAr,
      podeSalvar: Boolean(c.github),
      aviso,
    }
    return json(200, estado)
  }

  // POST: só da própria vitrine (o cookie é SameSite=Lax, e o Origin confirma)
  if (p.origem !== c.hub) return json(403, { erro: 'origem' })
  if (!/^application\/json\b/i.test(p.tipo ?? '')) return json(415, { erro: 'tipo', mensagem: 'Mande JSON.' })
  if (p.corpo === null) return json(413, { erro: 'grande' })
  if (!c.github) return json(503, { erro: 'github', mensagem: 'Falta a variável FA_GITHUB_TOKEN na Vercel (docs/ordem.md).' })

  let pedida: unknown
  try {
    pedida = (JSON.parse(p.corpo ?? '') as { ordem?: unknown }).ordem
  } catch {
    return json(400, { erro: 'ordem', mensagem: 'O corpo não é JSON.' })
  }
  const conferida = conferirNovaOrdem(pedida, noAr)
  if (!conferida.ok) return json(400, { erro: 'ordem', mensagem: conferida.erro })

  // duas tentativas: se o arquivo mudou entre ler e gravar (409/422), lê de novo e grava por cima
  for (let tentativa = 1; ; tentativa++) {
    try {
      const atual = await ordemSalva(c, f)
      const lista = juntarComOArquivo(conferida.lista, atual.lista ?? [])
      const { commit } = await gravarArquivoNoGithub(c.github, ARQUIVO_DA_ORDEM, textoDaOrdem(lista), { mensagem: MENSAGEM_DO_COMMIT, sha: atual.sha }, f)
      return json(200, { salva: conferida.lista, commit })
    } catch (e) {
      const conflito = e instanceof ErroDoGithub && (e.status === 409 || e.status === 422)
      if (conflito && tentativa < 2) continue
      const mensagem = e instanceof ErroDoGithub ? e.message : 'Não deu pra falar com o GitHub agora.'
      return json(502, { erro: 'github', mensagem })
    }
  }
}
