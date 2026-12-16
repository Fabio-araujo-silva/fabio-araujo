/** POST /api/drive/desconectar — revoga o acesso ao Drive no Google (ver nucleo/servico-drive.ts). */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { desconectarDrive } from '../nucleo/servico-drive.ts'
import { configLogin, pedidoDoDrive, responder, semConfiguracao } from './_login.ts'

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const c = configLogin()
  if (!c) return semConfiguracao(res)
  responder(res, await desconectarDrive(await pedidoDoDrive(req), c))
}
