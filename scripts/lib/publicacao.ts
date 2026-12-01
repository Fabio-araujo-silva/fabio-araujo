/**
 * Plano de publicação de um projeto: o que rodar, onde, em que ordem.
 * Separado da execução pra dar pra conferir (--dry) e testar.
 */
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import type { HubConfig, Projeto } from '../../nucleo/tipos.ts'

export type Passo =
  | { tipo: 'copiar'; de: string; para: string; ignorar: string[]; porCima?: boolean }
  | { tipo: 'escrever'; arquivo: string; conteudo: string }
  | { tipo: 'rodar'; comando: string; pasta: string; env?: Record<string, string> }
  | { tipo: 'subdominio' }

/** Nunca vão pra um site estático, mesmo sem estar em `ignorar`. */
export const SEMPRE_FORA = ['.git', '.vercel', 'node_modules', '.env', '.DS_Store', 'Thumbs.db']

/**
 * vercel.json de um site estático publicado pelo hub: HTML sempre fresco,
 * resto com cache curto (os arquivos não têm hash no nome, então "immutable"
 * prenderia versão velha no navegador de quem já abriu).
 */
export function vercelJsonEstatico(reescritas: Array<{ de: string; para: string }> = []): string {
  return `${JSON.stringify(
    {
      // com uma função em api/, a Vercel deixa de servir a raiz sozinha: "/" aponta pro index.html
      rewrites: [{ source: '/', destination: '/index.html' }, ...reescritas.map((r) => ({ source: r.de, destination: r.para }))],
      $schema: 'https://openapi.vercel.sh/vercel.json',
      framework: null,
      buildCommand: '',
      installCommand: '',
      outputDirectory: '.',
      cleanUrls: false,
      headers: [
        {
          source: '/(.*)',
          headers: [
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          ],
        },
        {
          source: '/(.*)\\.(js|mjs|css|wasm|task|png|jpg|jpeg|webp|svg|woff2|json|mp4|mp3)',
          headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' }],
        },
        {
          source: '/((?!.*\\.).*|.*\\.html)',
          headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }],
        },
      ],
    },
    null,
    2,
  )}\n`
}

export function planoDePublicacao(p: Projeto, hub: HubConfig, raizDoHub: string): Passo[] {
  if (!p.deploy) throw new Error(`${p.slug} não tem "deploy" no projeto.json`)
  if (!p.pastaLocal) throw new Error(`${p.slug} não tem "pastaLocal" no projeto.json`)
  const pasta = resolve(raizDoHub, p.pastaLocal)
  const escopo = `--scope ${hub.vercel.time}`
  const passos: Passo[] = []

  if (p.deploy.pastaEstatica) {
    if (!p.vercel) throw new Error(`${p.slug}: site estático precisa de "vercel.projeto"`)
    const palco = join(raizDoHub, '.publicacoes', p.slug)
    passos.push(
      {
        tipo: 'copiar',
        de: join(pasta, p.deploy.pastaEstatica),
        para: palco,
        ignorar: [...SEMPRE_FORA, ...(p.deploy.ignorar ?? [])],
      },
      ...(p.deploy.extras
        ? [{ tipo: 'copiar' as const, de: join(raizDoHub, 'projetos', p.slug, p.deploy.extras), para: palco, ignorar: [], porCima: true }]
        : []),
      ...(p.deploy.preparar ?? []).map((comando) => ({ tipo: 'rodar' as const, comando, pasta: palco, env: { ORIGEM: pasta } })),
      { tipo: 'escrever', arquivo: join(palco, 'vercel.json'), conteudo: vercelJsonEstatico(p.deploy.reescritas) },
      { tipo: 'rodar', comando: `npx vercel link --yes --project ${p.vercel.projeto} ${escopo}`, pasta: palco },
      { tipo: 'rodar', comando: `npx vercel deploy --prod --yes ${escopo}`, pasta: palco },
    )
  } else {
    for (const comando of p.deploy.comandos ?? []) passos.push({ tipo: 'rodar', comando, pasta })
  }

  if (p.tipo === 'subdominio') passos.push({ tipo: 'subdominio' })
  return passos
}

/** Copia uma pasta pulando os nomes da lista (em qualquer nível). */
export function copiarSemIgnorados(de: string, para: string, ignorar: string[], porCima = false): void {
  if (!existsSync(de)) throw new Error(`Pasta não existe: ${de}`)
  if (!porCima) rmSync(para, { recursive: true, force: true })
  mkdirSync(para, { recursive: true })
  const fora = new Set(ignorar)
  cpSync(de, para, { recursive: true, filter: (origem) => !fora.has(basename(origem)) })
}

export function escrever(arquivo: string, conteudo: string): void {
  writeFileSync(arquivo, conteudo)
}
