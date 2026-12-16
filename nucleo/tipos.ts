/**
 * Tipos do registro de projetos.
 *
 * Cada projeto vive numa pasta `projetos/<slug>/` com um `projeto.json`.
 * Esse arquivo é a ÚNICA fonte de verdade: a vitrine, os redirecionamentos,
 * a checagem de saúde e os scripts de subdomínio saem dele.
 */

/** Texto curto em português, ou nas duas línguas da vitrine. */
export type Texto = string | { pt: string; en: string }

export type Idioma = 'pt' | 'en'

/**
 * - `subdominio`: o projeto ganha um endereço próprio no padrão do hub
 *   (`<subdominio>-fabio-araujo.vercel.app`) que aponta pro projeto na Vercel.
 * - `link`: o projeto já tem endereço próprio e a vitrine só aponta pra ele
 *   (ex.: hsk-simulados, que não pode ser substituído).
 */
export type TipoDeProjeto = 'subdominio' | 'link'

export type Status = 'no-ar' | 'beta' | 'pausado'

export type TipoDeBanco = 'postgres' | 'sqlite' | 'supabase' | 'redis' | 'navegador' | 'arquivos' | 'nenhum'

export interface Banco {
  tipo: TipoDeBanco
  /** quem hospeda: neon, supabase, vercel… */
  provedor?: string
  /** nome do recurso no provedor (ex.: "saideira-db" na integração Neon da Vercel) */
  recurso?: string
  /** variável de ambiente que guarda a conexão */
  env?: string
  /** como migrar, onde ficam as migrações, cuidados */
  notas?: string
}

export interface VariavelDeAmbiente {
  nome: string
  /** segredo de verdade (chave de API, senha) ou só configuração */
  segredo: boolean
  obrigatoria: boolean
  descricao: string
}

export interface Deploy {
  /** comandos, na ordem, rodados dentro de `pastaLocal` */
  comandos?: string[]
  /**
   * Site estático publicado PELO HUB, sem tocar no repo do projeto: a pasta
   * (relativa a `pastaLocal`) é copiada pra `.publicacoes/<slug>` e sobe de lá.
   */
  pastaEstatica?: string
  /** nomes de arquivo/pasta que não vão na cópia do site estático */
  ignorar?: string[]
  /**
   * Pasta dentro de projetos/<slug>/ copiada POR CIMA do palco do site
   * estático (ex.: uma função api/ que só existe no ar).
   */
  extras?: string
  /**
   * Comandos rodados DENTRO do palco antes de publicar, com a variável
   * ORIGEM apontando pra pasta do projeto (ex.: gerar um JSON que no PC sai
   * de um servidor local).
   */
  preparar?: string[]
  /** reescritas do site estático (ex.: /api/config → /dados/config.json) */
  reescritas?: Array<{ de: string; para: string }>
  /** `true` se um push no GitHub já publica sozinho (integração Git da Vercel) */
  automatico?: boolean
  notas?: string
}

export interface Projeto {
  slug: string
  /** nome que aparece na vitrine; pode ter versão em inglês */
  nome: Texto
  /** uma linha, até ~90 caracteres */
  frase: Texto
  /** um parágrafo */
  descricao: Texto
  /** o que tem de interessante, em tópicos curtos */
  destaques?: Texto[]
  tipo: TipoDeProjeto
  /** rótulo do subdomínio (obrigatório quando tipo = subdominio) */
  subdominio?: string
  /** endereço público; quando tipo = subdominio, sai do modelo do hub se ficar vazio */
  url?: string
  /** outros endereços que também servem o mesmo projeto */
  outrasUrls?: string[]
  /** slugs antigos: /<apelido> e /ir/<apelido> na vitrine redirecionam pro slug atual */
  apelidos?: string[]
  status: Status
  /** ano em que o projeto nasceu */
  ano: number
  stack: string[]
  /** cor de destaque do cartão (hex) */
  cor: string
  /** imagem de capa dentro da pasta do projeto (webp/png/jpg) */
  capa?: string
  repo?: { url: string; publico: boolean }
  /** endereço que responde 2xx quando o projeto está de pé */
  saude?: { url: string }
  vercel?: { projeto: string }
  /** caminho do código no PC, relativo à raiz deste repositório */
  pastaLocal?: string
  deploy?: Deploy
  banco?: Banco
  envs?: VariavelDeAmbiente[]
  /** usa o login com Google da vitrine (libera os endereços dele pra receber token) */
  login?: boolean
  /** pode conectar o Google Drive pela vitrine (pasta oculta do app); só vale com login */
  drive?: boolean
  /** ordem na vitrine (menor primeiro) */
  ordem: number
  /** cartão grande na grade */
  destaque?: boolean
}

export interface HubConfig {
  nome: string
  url: string
  vercel: { time: string; projeto: string }
  subdominios: {
    /** padrão com `{slug}`, ex.: "{slug}-fabio-araujo.vercel.app" */
    modelo: string
    /** quando existir domínio próprio (ex.: "fabioaraujo.dev"), vira "{slug}.<dominio>" */
    dominioProprio: string | null
  }
  github: string
  linkedin: string
  email: string
}

/** Projeto pronto pra vitrine: textos resolvidos e endereço final calculado. */
export interface ProjetoResolvido extends Projeto {
  urlFinal: string
  /** host sem protocolo, pra mostrar */
  host: string
}
