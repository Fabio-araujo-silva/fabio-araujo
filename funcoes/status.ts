/**
 * GET /api/status — a vitrine pergunta "quem está no ar agora?".
 *
 * Roda como função da Vercel (empacotada pelo scripts/publicar.ts). A lista
 * de endereços vem do registro na hora do build (src/gerado/alvos.json), e a
 * CDN guarda a resposta por 60 s: no máximo uma rodada de checagens por
 * minuto, por mais gente que abra a página.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { checarTodos } from '../nucleo/saude.ts'
import alvos from '../src/gerado/alvos.json' with { type: 'json' }

export interface RespostaDeStatus {
  atualizadoEm: string
  projetos: Awaited<ReturnType<typeof checarTodos>>
}

export async function status(): Promise<RespostaDeStatus> {
  const projetos = await checarTodos(alvos, { tempoLimiteMs: 6000 })
  return { atualizadoEm: new Date().toISOString(), projetos }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405
    res.setHeader('Allow', 'GET, HEAD')
    res.end()
    return
  }
  const corpo = JSON.stringify(await status())
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300')
  res.end(req.method === 'HEAD' ? undefined : corpo)
}
