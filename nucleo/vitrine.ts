/** Formato dos dados que a vitrine recebe (src/gerado/vitrine.json). */
import type { Status, Texto, TipoDeProjeto } from './tipos.ts'

export interface ProjetoNaVitrine {
  slug: string
  nome: string
  frase: Texto
  descricao: Texto
  destaques: Texto[]
  tipo: TipoDeProjeto
  /** endereço final, com https */
  url: string
  host: string
  status: Status
  ano: number
  stack: string[]
  cor: string
  /** caminho público da capa, ou null */
  capa: string | null
  /** só quando o repositório é público */
  repo: string | null
  destaque: boolean
  /** slugs antigos que redirecionam pra este */
  apelidos: string[]
}

export interface DadosDaVitrine {
  hub: { nome: string; url: string; github: string; linkedin: string; email: string }
  projetos: ProjetoNaVitrine[]
}
