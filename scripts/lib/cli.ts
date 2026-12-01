/**
 * Pedacinhos comuns dos scripts: argumentos, rodar comando, cores no terminal.
 */
import { spawnSync, type SpawnSyncOptions } from 'node:child_process'

export interface Args {
  /** argumentos soltos (ex.: slugs) */
  soltos: string[]
  /** --chave valor  ou  --flag */
  opcoes: Map<string, string | true>
}

export function lerArgs(argv = process.argv.slice(2)): Args {
  const soltos: string[] = []
  const opcoes = new Map<string, string | true>()
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a.startsWith('--')) {
      const [chave, valor] = a.slice(2).split('=', 2) as [string, string | undefined]
      if (valor !== undefined) opcoes.set(chave, valor)
      else if (argv[i + 1] !== undefined && !argv[i + 1]!.startsWith('--')) opcoes.set(chave, argv[++i]!)
      else opcoes.set(chave, true)
    } else soltos.push(a)
  }
  return { soltos, opcoes }
}

export interface Resultado {
  ok: boolean
  codigo: number | null
  saida: string
}

/** Roda um comando e devolve a saída (stdout + stderr juntos). */
export function rodar(comando: string, opcoes: SpawnSyncOptions = {}): Resultado {
  const r = spawnSync(comando, { shell: true, encoding: 'utf8', ...opcoes })
  const saida = `${r.stdout ?? ''}${r.stderr ?? ''}`
  return { ok: r.status === 0, codigo: r.status, saida }
}

const usaCor = process.stdout.isTTY && !process.env.NO_COLOR
const pinta = (n: number) => (s: string) => (usaCor ? `\x1b[${n}m${s}\x1b[0m` : s)
export const verde = pinta(32)
export const vermelho = pinta(31)
export const amarelo = pinta(33)
export const cinza = pinta(90)
export const negrito = pinta(1)
