/** GET /api/entrar?volta=<url do app> — ver nucleo/servico-login.ts */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { entrar } from '../nucleo/servico-login.ts'
import { configLogin, responder, semConfiguracao, urlDo } from './_login.ts'

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const c = configLogin()
  if (!c) return semConfiguracao(res)
  responder(res, entrar({ url: urlDo(req), cookie: req.headers.cookie }, c))
}
