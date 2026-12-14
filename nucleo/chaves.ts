/**
 * Chaves universais: as chaves de API que valem para TODOS os projetos do Fabio.
 *
 * Os valores moram só no PC, em `.env.chaves` na raiz deste repositório (fora do git), e vão para cada
 * projeto pelo `npm run chaves -- --aplicar`: na Vercel (produção e preview, como segredo) e no `.env`
 * da pasta local. Um projeto usa uma chave universal quando lista o nome dela em `envs` no manifesto.
 *
 * Projeto novo que precisa de IA ou de voz não cria chave própria: lista a universal e roda o script.
 */
import type { Projeto } from './tipos.ts'

export interface ChaveUniversal {
  nome: string
  servico: string
  /** pra que serve, do jeito que entra no manifesto do projeto */
  descricao: string
}

export const CHAVES_UNIVERSAIS: readonly ChaveUniversal[] = [
  { nome: 'ANTHROPIC_API_KEY', servico: 'Claude (Anthropic)', descricao: 'Claude: chave universal da vitrine (npm run chaves).' },
  { nome: 'ELEVENLABS_API_KEY', servico: 'ElevenLabs', descricao: 'ElevenLabs (voz e transcrição): chave universal da vitrine (npm run chaves).' },
]

const NOMES = new Set(CHAVES_UNIVERSAIS.map((c) => c.nome))

export const ehUniversal = (nome: string) => NOMES.has(nome)

/** As chaves universais que um projeto declara usar. */
export function chavesDoProjeto(p: Pick<Projeto, 'envs'>): string[] {
  return (p.envs ?? []).map((e) => e.nome).filter(ehUniversal)
}

/** Lê um arquivo .env simples (NOME=valor por linha; # comenta). */
export function lerDotenv(texto: string): Map<string, string> {
  const m = new Map<string, string>()
  for (const linha of texto.split(/\r?\n/)) {
    const r = linha.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
    if (!r) continue
    m.set(r[1]!, r[2]!.replace(/^(['"])(.*)\1$/, '$2'))
  }
  return m
}

/** Põe (ou troca) NOME=valor num .env, mantendo o resto do arquivo como está. */
export function gravarNoDotenv(texto: string, nome: string, valor: string): string {
  const linha = `${nome}=${valor}`
  const re = new RegExp(`^\\s*${nome}\\s*=.*$`, 'm')
  if (re.test(texto)) return texto.replace(re, () => linha)
  const base = texto && !texto.endsWith('\n') ? `${texto}\n` : texto
  return `${base}${linha}\n`
}
