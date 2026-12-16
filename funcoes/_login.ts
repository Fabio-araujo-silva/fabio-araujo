/**
 * Peças comuns das funções de login: monta a configuração a partir das
 * variáveis de ambiente e do registro (gerado no build) e escreve a resposta.
 *
 * Variáveis (Vercel, projeto fabio-araujo):
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET  — cliente OAuth "Aplicativo da Web" no Google Cloud
 *   FA_LOGIN_CHAVE                          — chave Ed25519 (npm run login:chave)
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { lerChave } from '../nucleo/login.ts'
import type { ConfigLogin, Resposta } from '../nucleo/servico-login.ts'
import { LIMITE_DO_CORPO, type PedidoDrive } from '../nucleo/servico-drive.ts'
import login from '../src/gerado/login.json' with { type: 'json' }

let cache: ConfigLogin | null = null

export function configLogin(): ConfigLogin | null {
  if (cache) return cache
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret, FA_LOGIN_CHAVE: chave } = process.env
  if (!clientId || !clientSecret || !chave) return null
  // origensDrive: projetos com "drive": true (scripts/gerar.ts)
  const origensDrive = (login as { origensDrive?: string[] }).origensDrive ?? []
  cache = { hub: login.hub, clientId, clientSecret, chave: lerChave(chave), origens: new Set(login.origens), origensDrive: new Set(origensDrive) }
  return cache
}

/** Pedido das rotas do Drive: método, Origin, Authorization e o corpo (até LIMITE_DO_CORPO bytes). */
export async function pedidoDoDrive(req: IncomingMessage): Promise<PedidoDrive> {
  const metodo = req.method ?? 'GET'
  const cabecalho = (nome: string) => {
    const v = req.headers[nome]
    return Array.isArray(v) ? v[0] : v
  }
  const p: PedidoDrive = { metodo, origem: cabecalho('origin'), autorizacao: cabecalho('authorization') }
  if (metodo !== 'POST') return p
  if (Number(req.headers['content-length'] ?? 0) > LIMITE_DO_CORPO) return { ...p, corpo: null }
  const partes: Buffer[] = []
  let total = 0
  for await (const parte of req as AsyncIterable<Buffer>) {
    total += parte.length
    if (total > LIMITE_DO_CORPO) return { ...p, corpo: null }
    partes.push(parte)
  }
  return { ...p, corpo: Buffer.concat(partes).toString('utf8') }
}

export function urlDo(req: IncomingMessage): string {
  return new URL(req.url ?? '/', 'https://fabio-araujo.vercel.app').href.replace('https://fabio-araujo.vercel.app', login.hub)
}

export function responder(res: ServerResponse, r: Resposta): void {
  res.statusCode = r.status
  for (const [k, v] of Object.entries(r.headers)) res.setHeader(k, v)
  res.end(r.corpo)
}

export function semConfiguracao(res: ServerResponse): void {
  responder(res, {
    status: 503,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    corpo: 'O login da vitrine ainda não foi configurado (faltam GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET ou FA_LOGIN_CHAVE). Ver docs/login.md.',
  })
}
