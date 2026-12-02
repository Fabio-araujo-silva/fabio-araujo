/** GET /api/sair?volta=<url do app> — apaga a sessão da vitrine. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { sair } from '../nucleo/servico-login.ts'
import { configLogin, responder, semConfiguracao, urlDo } from './_login.ts'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const c = configLogin()
  if (!c) return semConfiguracao(res)
  responder(res, sair({ url: urlDo(req), cookie: req.headers.cookie }, c))
}
