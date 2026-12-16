/**
 * Lê o registro do disco: hub.config.json + projetos/<slug>/projeto.json,
 * na ordem de projetos/ordem.json (nucleo/ordem.ts).
 * Só pra Node (scripts e build). A vitrine recebe o resultado já pronto em
 * src/gerado/vitrine.json (npm run gerar).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { aplicarOrdem, ARQUIVO_DA_ORDEM, lerListaDaOrdem } from '../../nucleo/ordem.ts'
import { resolverProjetos } from '../../nucleo/resolver.ts'
import type { HubConfig, Projeto, ProjetoResolvido } from '../../nucleo/tipos.ts'
import { validarConjunto, validarHub, validarProjeto, type Problema } from '../../nucleo/validar.ts'

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
export const PASTA_PROJETOS = join(RAIZ, 'projetos')

export interface Leitura {
  hub: HubConfig
  projetos: ProjetoResolvido[]
  /** problemas por pasta de projeto ("*" = do conjunto) */
  problemas: Map<string, Problema[]>
}

export function lerHub(raiz = RAIZ): HubConfig {
  return JSON.parse(readFileSync(join(raiz, 'hub.config.json'), 'utf8')) as HubConfig
}

export function pastasDeProjeto(pasta = PASTA_PROJETOS): string[] {
  if (!existsSync(pasta)) return []
  return readdirSync(pasta)
    .filter((n) => !n.startsWith('.') && !n.startsWith('_') && statSync(join(pasta, n)).isDirectory())
    .sort()
}

export function lerRegistro(raiz = RAIZ): Leitura {
  const hub = lerHub(raiz)
  const pastaProjetos = join(raiz, 'projetos')
  const problemas = new Map<string, Problema[]>()
  const doHub = validarHub(hub)
  if (doHub.length) problemas.set('../hub.config.json', doHub)
  const validos: Projeto[] = []

  for (const nome of pastasDeProjeto(pastaProjetos)) {
    const arquivo = join(pastaProjetos, nome, 'projeto.json')
    if (!existsSync(arquivo)) {
      problemas.set(nome, [{ campo: '(arquivo)', mensagem: 'falta projeto.json nesta pasta' }])
      continue
    }
    let bruto: unknown
    try {
      bruto = JSON.parse(readFileSync(arquivo, 'utf8'))
    } catch (e) {
      problemas.set(nome, [{ campo: '(json)', mensagem: `JSON inválido: ${(e as Error).message}` }])
      continue
    }
    const ps = validarProjeto(bruto, nome)
    const p = bruto as Projeto
    if (p.capa && !existsSync(join(pastaProjetos, nome, p.capa))) {
      ps.push({ campo: 'capa', mensagem: `arquivo "${p.capa}" não existe na pasta` })
    }
    if (ps.length) problemas.set(nome, ps)
    else validos.push(p)
  }

  const doConjunto = validarConjunto(validos)
  if (doConjunto.length) problemas.set('*', doConjunto)

  // a ordem da vitrine (o painel grava): quem não está na lista vai pro fim, pelo campo "ordem"
  let lista: string[] = []
  const arquivoDaOrdem = join(raiz, ARQUIVO_DA_ORDEM)
  if (existsSync(arquivoDaOrdem)) {
    try {
      lista = lerListaDaOrdem(readFileSync(arquivoDaOrdem, 'utf8'))
    } catch (e) {
      problemas.set('ordem.json', [{ campo: '(json)', mensagem: (e as Error).message }])
    }
  }

  // hub quebrado: não dá pra calcular endereço nenhum; os problemas dizem o porquê
  return { hub, projetos: doHub.length ? [] : aplicarOrdem(resolverProjetos(validos, hub), lista), problemas }
}

/** Imprime os problemas e diz se tem algum. */
export function relatarProblemas(problemas: Map<string, Problema[]>): boolean {
  for (const [pasta, ps] of problemas) {
    console.error(`\n✗ projetos/${pasta === '*' ? '(todos)' : pasta}`)
    for (const p of ps) console.error(`  - ${p.campo}: ${p.mensagem}`)
  }
  return problemas.size > 0
}
