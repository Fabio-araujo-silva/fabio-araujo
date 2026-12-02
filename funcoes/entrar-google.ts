/** GET /api/entrar/google?code&state — o Google volta pra cá (redirect URI do cliente OAuth). */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { voltaDoGoogle } from '../nucleo/servico-login.ts'
import { configLogin, responder, semConfiguracao, urlDo } from './_login.ts'

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const c = configLogin()
  if (!c) return semConfiguracao(res)
  responder(res, await voltaDoGoogle({ url: urlDo(req), cookie: req.headers.cookie }, c))
}
