/**
 * O recorte do registro que vai pro navegador: só o que a vitrine mostra.
 * Nada de pastaLocal, comandos de deploy, banco ou variáveis de ambiente —
 * isso é operação e fica no repositório.
 */
import { extname } from 'node:path'
import type { HubConfig, ProjetoResolvido } from '../../nucleo/tipos.ts'
import type { DadosDaVitrine, ProjetoNaVitrine } from '../../nucleo/vitrine.ts'

export function montarVitrine(hub: HubConfig, projetos: ProjetoResolvido[]): DadosDaVitrine {
  return {
    hub: { nome: hub.nome, url: hub.url, github: hub.github, linkedin: hub.linkedin, email: hub.email },
    projetos: projetos.map(
      (p): ProjetoNaVitrine => ({
        slug: p.slug,
        nome: p.nome,
        frase: p.frase,
        descricao: p.descricao,
        destaques: p.destaques ?? [],
        tipo: p.tipo,
        url: p.urlFinal,
        host: p.host,
        status: p.status,
        ano: p.ano,
        stack: p.stack,
        cor: p.cor,
        capa: p.capa ? `/capas/${p.slug}${extname(p.capa)}` : null,
        repo: p.repo?.publico ? p.repo.url : null,
        destaque: p.destaque ?? false,
        apelidos: p.apelidos ?? [],
      }),
    ),
  }
}
