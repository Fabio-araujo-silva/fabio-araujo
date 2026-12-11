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
