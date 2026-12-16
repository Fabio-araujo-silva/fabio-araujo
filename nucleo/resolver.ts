import { hostDe, urlDoProjeto } from './enderecos.ts'
import { texto } from './textos.ts'
import type { HubConfig, Projeto, ProjetoResolvido } from './tipos.ts'

/** Calcula o endereço final de cada projeto e põe na ordem da vitrine. */
export function resolverProjetos(projetos: Projeto[], hub: Pick<HubConfig, 'subdominios'>): ProjetoResolvido[] {
  return projetos
    .map((p) => {
      const urlFinal = urlDoProjeto(p, hub)
      return { ...p, urlFinal, host: hostDe(urlFinal) }
    })
    .sort((a, b) => a.ordem - b.ordem || texto(a.nome, 'pt').localeCompare(texto(b.nome, 'pt'), 'pt-BR'))
}

/**
 * Quem pode receber o token do login (projetos com "login": true) e quem pode
 * conectar o Google Drive (com "drive": true também), em todos os endereços
 * de cada um. Vira src/gerado/login.json.
 */
export function origensDoLogin(projetos: Pick<ProjetoResolvido, 'login' | 'drive' | 'urlFinal' | 'outrasUrls'>[]): {
  origens: string[]
  origensDrive: string[]
} {
  const de = (ps: typeof projetos) => [...new Set(ps.flatMap((p) => [p.urlFinal, ...(p.outrasUrls ?? [])]).map((u) => new URL(u).origin))]
  const comLogin = projetos.filter((p) => p.login)
  return { origens: de(comLogin), origensDrive: de(comLogin.filter((p) => p.drive)) }
}
