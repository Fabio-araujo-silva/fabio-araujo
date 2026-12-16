/**
 * GET/POST /api/admin/ordem — o painel da vitrine (ver nucleo/servico-admin.ts e docs/ordem.md).
 *
 * Variáveis (Vercel, projeto fabio-araujo):
 *   FA_LOGIN_CHAVE   — a mesma do login (confere o cookie de sessão)
 *   FA_GITHUB_TOKEN  — token fine-grained do repositório da vitrine, "Contents: Read and write"
 *   FA_ADMINS        — opcional: e-mails que entram, separados por vírgula (padrão: o e-mail do hub.config.json)
 *   FA_GITHUB_REPO   — opcional: "dono/repositorio" (padrão: o da vitrine)
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { lerChave } from '../nucleo/login.ts'
import { LIMITE_DO_CORPO_ADMIN, painelDaOrdem, type ConfigAdmin, type PedidoAdmin } from '../nucleo/servico-admin.ts'
import { texto } from '../nucleo/textos.ts'
import type { DadosDaVitrine } from '../nucleo/vitrine.ts'
import hub from '../hub.config.json' with { type: 'json' }
import dados from '../src/gerado/vitrine.json' with { type: 'json' }

export const REPO_DA_VITRINE = 'Fabio-araujo-silva/fabio-araujo'

let cache: ConfigAdmin | null = null

function config(): ConfigAdmin | null {
  if (cache) return cache
  const { FA_LOGIN_CHAVE: chave, FA_GITHUB_TOKEN: token, FA_ADMINS: admins, FA_GITHUB_REPO: repo } = process.env
  if (!chave) return null
  cache = {
    hub: hub.url,
    publica: lerChave(chave).publica,
    admins: (admins || hub.email)
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
    projetos: (dados as DadosDaVitrine).projetos.map((p) => ({
      slug: p.slug,
      nome: texto(p.nome, 'pt'),
      host: p.host,
      capa: p.capa,
      tipo: p.tipo,
      status: p.status,
    })),
    github: token ? { token, repo: repo || REPO_DA_VITRINE, ramo: 'main' } : null,
  }
  return cache
}

async function lerPedido(req: IncomingMessage): Promise<PedidoAdmin> {
  const cabecalho = (nome: string) => {
    const v = req.headers[nome]
    return Array.isArray(v) ? v[0] : v
  }
  const p: PedidoAdmin = { metodo: req.method ?? 'GET', cookie: cabecalho('cookie'), origem: cabecalho('origin'), tipo: cabecalho('content-type') }
  if (p.metodo !== 'POST') return p
  const partes: Buffer[] = []
  let total = 0
  for await (const parte of req as AsyncIterable<Buffer>) {
    total += parte.length
    if (total > LIMITE_DO_CORPO_ADMIN) return { ...p, corpo: null }
    partes.push(parte)
  }
  return { ...p, corpo: Buffer.concat(partes).toString('utf8') }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const c = config()
  if (!c) {
    res.statusCode = 503
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.setHeader('cache-control', 'no-store')
    res.end(JSON.stringify({ erro: 'config', mensagem: 'Falta FA_LOGIN_CHAVE na Vercel.' }))
    return
  }
  const r = await painelDaOrdem(await lerPedido(req), c)
  res.statusCode = r.status
  for (const [k, v] of Object.entries(r.headers)) res.setHeader(k, v)
  res.end(r.corpo)
}
