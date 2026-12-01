/**
 * Conversa com a CLI da Vercel (npx vercel). Tudo passa pelo time do
 * hub.config.json (`--scope`), pra nunca cair na conta errada.
 */
import { hostDoSubdominio } from '../../nucleo/enderecos.ts'
import type { HubConfig, Projeto } from '../../nucleo/tipos.ts'
import { rodar } from './cli.ts'

export type ResultadoDoSubdominio =
  | { estado: 'ligado'; host: string }
  | { estado: 'ja-estava'; host: string }
  | { estado: 'ocupado'; host: string; detalhe: string }
  | { estado: 'erro'; host: string; detalhe: string }

export function comandoDoSubdominio(p: Projeto, hub: HubConfig): { host: string; comando: string } {
  if (p.tipo !== 'subdominio' || !p.subdominio || !p.vercel) throw new Error(`${p.slug} não é do tipo subdominio`)
  const host = hostDoSubdominio(p.subdominio, hub)
  return { host, comando: `npx vercel domains add ${host} ${p.vercel.projeto} --scope ${hub.vercel.time}` }
}

/** Interpreta a saída da CLI (separado pra dar pra testar sem rede). */
export function lerSaidaDoSubdominio(host: string, ok: boolean, saida: string): ResultadoDoSubdominio {
  if (ok) return { estado: 'ligado', host }
  if (/already (assigned|exists|in use by this project)/i.test(saida)) return { estado: 'ja-estava', host }
  if (/not available|in use|owned by|another (team|account)/i.test(saida)) {
    return { estado: 'ocupado', host, detalhe: saida.trim() }
  }
  return { estado: 'erro', host, detalhe: saida.trim() }
}

export function ligarSubdominio(p: Projeto, hub: HubConfig): ResultadoDoSubdominio {
  const { host, comando } = comandoDoSubdominio(p, hub)
  const r = rodar(comando)
  return lerSaidaDoSubdominio(host, r.ok, r.saida)
}
