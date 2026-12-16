/**
 * Validação do `projeto.json`, sem dependência: devolve TODOS os problemas
 * de uma vez, cada um com o caminho do campo, pra quem estiver editando
 * (pessoa ou LLM) consertar tudo numa passada só.
 */
import { ROTULO_DNS } from './enderecos.ts'
import { textoValido } from './textos.ts'
import type { Projeto } from './tipos.ts'

export interface Problema {
  campo: string
  mensagem: string
}

export const STATUS = ['no-ar', 'beta', 'pausado'] as const
export const TIPOS = ['subdominio', 'link'] as const
export const TIPOS_DE_BANCO = ['postgres', 'sqlite', 'supabase', 'redis', 'navegador', 'arquivos', 'nenhum'] as const

const CAMPOS_CONHECIDOS = new Set([
  '$schema',
  'slug',
  'nome',
  'frase',
  'descricao',
  'destaques',
  'tipo',
  'subdominio',
  'url',
  'outrasUrls',
  'apelidos',
  'status',
  'ano',
  'stack',
  'cor',
  'capa',
  'repo',
  'saude',
  'vercel',
  'pastaLocal',
  'deploy',
  'banco',
  'envs',
  'ordem',
  'login',
  'drive',
  'destaque',
])

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const COR = /^#[0-9a-fA-F]{6}$/
const NOME_DE_ENV = /^[A-Z][A-Z0-9_]*$/
const CAPA = /^[\w.-]+\.(webp|png|jpe?g|avif)$/

/** Slugs que não podem existir porque são caminhos do próprio hub. */
export const SLUGS_RESERVADOS = new Set(['api', 'assets', 'ir', 'projetos', 'fontes', 'sobre', 'en', 'pt', '404', 'privacidade', 'termos', 'login'])

function ehUrlHttps(u: unknown): u is string {
  if (typeof u !== 'string') return false
  try {
    return new URL(u).protocol === 'https:'
  } catch {
    return false
  }
}

function ehObjeto(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

export function validarProjeto(bruto: unknown, pasta?: string): Problema[] {
  const p: Problema[] = []
  const erro = (campo: string, mensagem: string) => p.push({ campo, mensagem })

  if (!ehObjeto(bruto)) return [{ campo: '(raiz)', mensagem: 'o projeto.json precisa ser um objeto' }]
  const o = bruto

  for (const k of Object.keys(o)) if (!CAMPOS_CONHECIDOS.has(k)) erro(k, 'campo desconhecido (erro de digitação?)')

  // identidade
  if (typeof o.slug !== 'string' || !SLUG.test(o.slug)) erro('slug', 'use minúsculas, números e hífens (ex.: "amigo-secreto")')
  else {
    if (SLUGS_RESERVADOS.has(o.slug)) erro('slug', `"${o.slug}" é reservado pelo hub`)
    if (pasta && pasta !== o.slug) erro('slug', `precisa ser igual ao nome da pasta ("${pasta}")`)
  }
  if (!textoValido(o.nome)) erro('nome', 'obrigatório: "…" ou { "pt": "…", "en": "…" }')
  if (!textoValido(o.frase)) erro('frase', 'texto obrigatório: "…" ou { "pt": "…", "en": "…" }')
  if (!textoValido(o.descricao)) erro('descricao', 'texto obrigatório: "…" ou { "pt": "…", "en": "…" }')
  if (o.destaques !== undefined) {
    if (!Array.isArray(o.destaques)) erro('destaques', 'precisa ser uma lista')
    else o.destaques.forEach((d, i) => textoValido(d) || erro(`destaques[${i}]`, 'texto inválido'))
  }

  // endereço
  if (!TIPOS.includes(o.tipo as never)) erro('tipo', `use ${TIPOS.map((t) => `"${t}"`).join(' ou ')}`)
  if (o.tipo === 'subdominio') {
    if (typeof o.subdominio !== 'string' || !ROTULO_DNS.test(o.subdominio)) {
      erro('subdominio', 'obrigatório no tipo subdominio: minúsculas, números e hífen (ex.: "amigo-secreto-2")')
    }
    if (!ehObjeto(o.vercel)) erro('vercel', 'obrigatório no tipo subdominio: { "projeto": "<nome do projeto na Vercel>" }')
  }
  if (o.tipo === 'link' && !ehUrlHttps(o.url)) erro('url', 'obrigatório no tipo link, com https')
  if (o.url !== undefined && !ehUrlHttps(o.url)) erro('url', 'precisa ser https')
  if (o.outrasUrls !== undefined) {
    if (!Array.isArray(o.outrasUrls)) erro('outrasUrls', 'precisa ser uma lista')
    else o.outrasUrls.forEach((u, i) => ehUrlHttps(u) || erro(`outrasUrls[${i}]`, 'precisa ser https'))
  }

  if (o.apelidos !== undefined) {
    if (!Array.isArray(o.apelidos)) erro('apelidos', 'lista de slugs antigos')
    else
      o.apelidos.forEach((a, i) => {
        if (typeof a !== 'string' || !SLUG.test(a) || SLUGS_RESERVADOS.has(a)) erro(`apelidos[${i}]`, 'slug antigo inválido')
      })
  }

  // vitrine
  if (!STATUS.includes(o.status as never)) erro('status', `use ${STATUS.map((s) => `"${s}"`).join(', ')}`)
  if (typeof o.ano !== 'number' || !Number.isInteger(o.ano) || o.ano < 2000 || o.ano > 2100) erro('ano', 'ano com 4 dígitos')
  if (!Array.isArray(o.stack) || o.stack.length === 0 || o.stack.some((s) => typeof s !== 'string' || !s.trim())) {
    erro('stack', 'lista com pelo menos uma tecnologia')
  }
  if (typeof o.cor !== 'string' || !COR.test(o.cor)) erro('cor', 'cor em hex com 6 dígitos (ex.: "#f5a524")')
  if (o.capa !== undefined && (typeof o.capa !== 'string' || !CAPA.test(o.capa))) {
    erro('capa', 'nome de arquivo de imagem dentro da pasta do projeto (webp, png, jpg ou avif)')
  }
  if (typeof o.ordem !== 'number' || !Number.isFinite(o.ordem)) erro('ordem', 'número (menor aparece primeiro)')
  if (o.destaque !== undefined && typeof o.destaque !== 'boolean') erro('destaque', 'true ou false')
  if (o.login !== undefined && typeof o.login !== 'boolean') erro('login', 'true ou false')
  if (o.drive !== undefined && typeof o.drive !== 'boolean') erro('drive', 'true ou false')
  else if (o.drive === true && o.login !== true) erro('drive', 'só vale com "login": true (a ponte do Drive usa o login da vitrine)')

  // código e operação
  if (o.repo !== undefined) {
    if (!ehObjeto(o.repo) || !ehUrlHttps(o.repo.url) || typeof o.repo.publico !== 'boolean') {
      erro('repo', '{ "url": "https://github.com/…", "publico": true|false }')
    }
  }
  if (o.saude !== undefined && (!ehObjeto(o.saude) || !ehUrlHttps(o.saude.url))) erro('saude', '{ "url": "https://…" }')
  if (o.vercel !== undefined && (!ehObjeto(o.vercel) || typeof o.vercel.projeto !== 'string' || !o.vercel.projeto)) {
    erro('vercel', '{ "projeto": "<nome do projeto na Vercel>" }')
  }
  if (o.pastaLocal !== undefined && (typeof o.pastaLocal !== 'string' || !o.pastaLocal.trim())) erro('pastaLocal', 'caminho relativo')
  if (o.deploy !== undefined) {
    const d = o.deploy
    const comandosOk = (c: unknown) => Array.isArray(c) && c.every((x) => typeof x === 'string')
    const estatico = ehObjeto(d) && typeof d.pastaEstatica === 'string' && d.pastaEstatica.trim() !== ''
    if (!ehObjeto(d) || (d.comandos === undefined ? !estatico : !comandosOk(d.comandos))) {
      erro('deploy', '{ "comandos": ["…"] } ou, pra site estático, { "pastaEstatica": "web" }')
    } else {
      if (d.automatico !== undefined && typeof d.automatico !== 'boolean') erro('deploy.automatico', 'true ou false')
      if (d.pastaEstatica !== undefined && !estatico) erro('deploy.pastaEstatica', 'pasta relativa a pastaLocal')
      if (d.ignorar !== undefined && !comandosOk(d.ignorar)) erro('deploy.ignorar', 'lista de nomes de arquivo/pasta')
      if (d.preparar !== undefined && !comandosOk(d.preparar)) erro('deploy.preparar', 'lista de comandos')
      if (d.extras !== undefined && (typeof d.extras !== 'string' || !/^[\w.-]+$/.test(d.extras))) {
        erro('deploy.extras', 'nome de uma pasta dentro de projetos/<slug>/')
      }
      if (d.reescritas !== undefined) {
        const ok =
          Array.isArray(d.reescritas) &&
          d.reescritas.every(
            (r) => ehObjeto(r) && typeof r.de === 'string' && r.de.startsWith('/') && typeof r.para === 'string' && r.para.startsWith('/'),
          )
        if (!ok) erro('deploy.reescritas', 'lista de { "de": "/caminho", "para": "/arquivo" }')
      }
      if ((d.preparar !== undefined || d.extras !== undefined || d.reescritas !== undefined) && !estatico) {
        erro('deploy', 'preparar e extras só valem com pastaEstatica')
      }
      if (estatico && o.pastaLocal === undefined) erro('pastaLocal', 'obrigatória com deploy.pastaEstatica')
    }
  }
  if (o.banco !== undefined) {
    if (!ehObjeto(o.banco)) erro('banco', 'objeto')
    else if (!TIPOS_DE_BANCO.includes(o.banco.tipo as never)) {
      erro('banco.tipo', `use ${TIPOS_DE_BANCO.map((t) => `"${t}"`).join(', ')}`)
    } else if (['postgres', 'supabase', 'redis'].includes(o.banco.tipo as string) && typeof o.banco.env !== 'string') {
      erro('banco.env', 'diga qual variável de ambiente guarda a conexão (ex.: "DATABASE_URL")')
    }
  }
  if (o.envs !== undefined) {
    if (!Array.isArray(o.envs)) erro('envs', 'lista')
    else
      o.envs.forEach((e, i) => {
        if (!ehObjeto(e)) return erro(`envs[${i}]`, 'objeto')
        if (typeof e.nome !== 'string' || !NOME_DE_ENV.test(e.nome)) erro(`envs[${i}].nome`, 'MAIÚSCULAS_COM_SUBLINHADO')
        if (typeof e.segredo !== 'boolean') erro(`envs[${i}].segredo`, 'true ou false')
        if (typeof e.obrigatoria !== 'boolean') erro(`envs[${i}].obrigatoria`, 'true ou false')
        if (typeof e.descricao !== 'string' || !e.descricao.trim()) erro(`envs[${i}].descricao`, 'obrigatória')
      })
  }

  return p
}

/** Problemas que só aparecem olhando todos os projetos juntos. */
export function validarConjunto(projetos: Projeto[]): Problema[] {
  const p: Problema[] = []
  const vistos = new Map<string, string>()
  for (const pr of projetos) {
    const usos: Array<[string, string | undefined]> = [
      ['slug', pr.slug],
      ['subdominio', pr.subdominio],
      // apelido disputa espaço com slug: os dois viram /<nome> na vitrine
      ...(pr.apelidos ?? []).map((a): [string, string] => ['slug', a]),
    ]
    for (const [chave, valor] of usos) {
      if (!valor) continue
      const id = `${chave}:${valor}`
      const dono = vistos.get(id)
      if (dono) p.push({ campo: `${pr.slug}.${chave}`, mensagem: `"${valor}" já é usado por ${dono}` })
      else vistos.set(id, pr.slug)
    }
  }
  return p
}

/** Confere o hub.config.json (o mesmo formato de esquema/hub.schema.json). */
export function validarHub(bruto: unknown): Problema[] {
  const p: Problema[] = []
  const erro = (campo: string, mensagem: string) => p.push({ campo, mensagem })
  if (!ehObjeto(bruto)) return [{ campo: '(raiz)', mensagem: 'o hub.config.json precisa ser um objeto' }]
  const o = bruto
  if (typeof o.nome !== 'string' || !o.nome.trim()) erro('nome', 'obrigatório')
  if (!ehUrlHttps(o.url)) erro('url', 'endereço da vitrine, com https')
  if (!ehObjeto(o.vercel) || typeof o.vercel.time !== 'string' || typeof o.vercel.projeto !== 'string') {
    erro('vercel', '{ "time": "<scope>", "projeto": "<projeto da vitrine>" }')
  }
  if (!ehObjeto(o.subdominios)) erro('subdominios', '{ "modelo": "{slug}-…vercel.app", "dominioProprio": null }')
  else {
    const { modelo, dominioProprio } = o.subdominios
    if (typeof modelo !== 'string' || !modelo.includes('{slug}')) erro('subdominios.modelo', 'precisa ter {slug}')
    if (dominioProprio !== null && (typeof dominioProprio !== 'string' || !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dominioProprio))) {
      erro('subdominios.dominioProprio', 'null ou um domínio como "fabioaraujo.dev"')
    }
  }
  for (const k of ['github', 'linkedin'] as const) if (!ehUrlHttps(o[k])) erro(k, 'link com https')
  if (typeof o.email !== 'string' || !o.email.includes('@')) erro('email', 'e-mail de contato')
  return p
}
