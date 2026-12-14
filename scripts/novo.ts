/**
 * npm run novo -- <slug> [--nome "Nome"] [--sub <rótulo>] [--pasta ../codigo]
 *                       [--vercel <projeto>] [--repo <url>] [--link <url>]
 *
 * Cria projetos/<slug>/projeto.json a partir de projetos/_modelo, já com o
 * que deu pra saber pelos argumentos. Depois é preencher os textos e rodar
 * npm run validar. Com --link, o projeto vira tipo "link" (só aponta pra um
 * endereço que já existe, como o hsk-simulados).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROTULO_DNS } from '../nucleo/enderecos.ts'
import type { Projeto } from '../nucleo/tipos.ts'
import { SLUGS_RESERVADOS } from '../nucleo/validar.ts'
import { cinza, lerArgs, negrito, verde, vermelho } from './lib/cli.ts'
import { lerRegistro, RAIZ } from './lib/registro.ts'

export interface Pedido {
  slug: string
  nome?: string
  sub?: string
  pasta?: string
  vercel?: string
  repo?: string
  link?: string
}

/** Monta o manifesto novo a partir do modelo. Puro, pra testar. */
export function montarNovo(modelo: Record<string, unknown>, pedido: Pedido, proximaOrdem: number): Record<string, unknown> {
  const { slug } = pedido
  const p: Record<string, unknown> = { ...structuredClone(modelo) }
  p.slug = slug
  p.nome = pedido.nome ?? slug
  p.ordem = proximaOrdem
  p.ano = new Date().getFullYear()
  if (pedido.link) {
    p.tipo = 'link'
    p.url = pedido.link
    delete p.subdominio
    delete p.vercel
  } else {
    p.subdominio = pedido.sub ?? slug
    p.vercel = { projeto: pedido.vercel ?? slug }
  }
  p.repo = pedido.repo ? { url: pedido.repo, publico: true } : undefined
  if (!p.repo) delete p.repo
  if (pedido.pasta) p.pastaLocal = pedido.pasta
  else delete p.pastaLocal
  if (!pedido.pasta) delete p.deploy
  return p
}

function principal() {
  const { soltos, opcoes } = lerArgs()
  const slug = soltos[0]
  const texto = (k: string) => {
    const v = opcoes.get(k)
    return typeof v === 'string' ? v : undefined
  }
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || SLUGS_RESERVADOS.has(slug)) {
    console.error(vermelho('Uso: npm run novo -- <slug-em-minusculas> [--nome "Nome"] [--sub rotulo] [--pasta ../codigo]'))
    process.exit(1)
  }
  const pasta = join(RAIZ, 'projetos', slug)
  if (existsSync(pasta)) {
    console.error(vermelho(`projetos/${slug} já existe.`))
    process.exit(1)
  }
  const sub = texto('sub')
  if (sub && !ROTULO_DNS.test(sub)) {
    console.error(vermelho(`--sub "${sub}" não é um rótulo de DNS (minúsculas, números e hífen).`))
    process.exit(1)
  }
  const { projetos } = lerRegistro()
  const ordem = Math.max(0, ...projetos.map((p: Projeto) => p.ordem)) + 1
  const modelo = JSON.parse(readFileSync(join(RAIZ, 'projetos', '_modelo', 'projeto.json'), 'utf8')) as Record<string, unknown>
  const novo = montarNovo(
    modelo,
    { slug, nome: texto('nome'), sub, pasta: texto('pasta'), vercel: texto('vercel'), repo: texto('repo'), link: texto('link') },
    ordem,
  )
  mkdirSync(pasta, { recursive: true })
  writeFileSync(join(pasta, 'projeto.json'), `${JSON.stringify(novo, null, 2)}\n`)
  console.log(verde(`✓ projetos/${slug}/projeto.json criado`))
  console.log(`\n${negrito('Agora:')}`)
  console.log(`  1. preencha frase, descricao, destaques, stack, cor, status ${cinza('(textos em pt/en)')}`)
  console.log(`  2. diga como publica (deploy) e qual banco usa ${cinza('(docs/bancos.md)')}`)
  console.log(`     IA ou voz? liste ANTHROPIC_API_KEY / ELEVENLABS_API_KEY em envs e rode npm run chaves -- --aplicar ${slug} ${cinza('(chaves universais)')}`)
  console.log(`  3. npm run validar → npm run publicar-projeto ${slug} → npm run capturas -- ${slug}`)
  console.log(`  4. npm run publicar ${cinza('(a vitrine passa a mostrar o projeto)')}`)
}

if (import.meta.main) principal()
