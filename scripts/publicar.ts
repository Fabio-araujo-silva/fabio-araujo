/**
 * npm run publicar [--dry]   |   npm run build:vercel (= --so-build)
 *
 * Publica a VITRINE (este repositório) em fabio-araujo.vercel.app:
 *   1. npm run build (gerar + vite + pré-render);
 *   2. monta .vercel/output: dist/ como estático + funcoes/*.ts como funções em /api/*
 *      (esbuild) + config.json com cabeçalhos, rotas e redirecionamentos;
 *   3. npx vercel deploy --prebuilt --prod no projeto do hub.config.json.
 * No dia a dia nada disso é preciso: push na main e a Vercel roda os passos
 * 1 e 2 sozinha (build:vercel, pelo vercel.json). O passo 3 é o plano B à mão.
 * Pra publicar um PROJETO (saideira, passinho…), é npm run publicar-projeto <slug>.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'esbuild'
import type { DadosDaVitrine } from '../nucleo/vitrine.ts'
import { cinza, lerArgs, negrito, rodar, verde, vermelho } from './lib/cli.ts'
import { lerHub, RAIZ } from './lib/registro.ts'
import { configDaSaida, FUNCOES, VC_CONFIG_FUNCAO } from './lib/saida-vercel.ts'

const { opcoes } = lerArgs()
const simulado = opcoes.has('dry')
const soBuild = opcoes.has('so-build')
const hub = lerHub()
const escopo = `--scope ${hub.vercel.time}`

function passo(titulo: string) {
  console.log(`\n${negrito(titulo)}`)
}

function rodarOuSair(comando: string) {
  console.log(cinza(`  $ ${comando}`))
  const r = rodar(comando, { cwd: RAIZ, stdio: 'inherit' })
  if (!r.ok) {
    console.error(vermelho(`✗ falhou (código ${r.codigo})`))
    process.exit(1)
  }
}

passo('1. build')
rodarOuSair('npm run build')

passo('2. .vercel/output')
const saida = join(RAIZ, '.vercel', 'output')
rmSync(saida, { recursive: true, force: true })
cpSync(join(RAIZ, 'dist'), join(saida, 'static'), { recursive: true })
for (const f of FUNCOES) {
  const funcao = join(saida, 'functions', `${f.rota}.func`)
  mkdirSync(funcao, { recursive: true })
  await build({
    entryPoints: [join(RAIZ, f.arquivo)],
    outfile: join(funcao, 'index.mjs'),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node22',
    logLevel: 'warning',
  })
  writeFileSync(join(funcao, '.vc-config.json'), JSON.stringify(VC_CONFIG_FUNCAO, null, 2))
}
const dados = JSON.parse(readFileSync(join(RAIZ, 'src', 'gerado', 'vitrine.json'), 'utf8')) as DadosDaVitrine
writeFileSync(join(saida, 'config.json'), JSON.stringify(configDaSaida(dados.projetos), null, 2))
console.log(verde(`  ✓ ${saida}`))

if (soBuild) process.exit(0)

passo('3. publicar')
if (simulado) {
  console.log(cinza(`  [dry] npx vercel deploy --prebuilt --prod --yes ${escopo}`))
  process.exit(0)
}
if (!existsSync(join(RAIZ, '.vercel', 'project.json'))) {
  rodarOuSair(`npx vercel link --yes --project ${hub.vercel.projeto} ${escopo}`)
}
rodarOuSair(`npx vercel deploy --prebuilt --prod --yes ${escopo}`)
console.log(verde(`\n✓ no ar: ${hub.url}`))
