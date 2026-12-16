/** POST /api/drive/token — troca a concessão do Drive por um access token (ver nucleo/servico-drive.ts). */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tokenDoDrive } from '../nucleo/servico-drive.ts'
import { configLogin, pedidoDoDrive, responder, semConfiguracao } from './_login.ts'

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const c = configLogin()
  if (!c) return semConfiguracao(res)
  responder(res, await tokenDoDrive(await pedidoDoDrive(req), c))
}
