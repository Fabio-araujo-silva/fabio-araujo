/** GET /.well-known/jwks.json — a chave pública dos tokens de login. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { chavePublica } from '../nucleo/servico-login.ts'
import { configLogin, responder, semConfiguracao } from './_login.ts'

export default function handler(_req: IncomingMessage, res: ServerResponse) {
  const c = configLogin()
  if (!c) return semConfiguracao(res)
  responder(res, chavePublica(c))
}
