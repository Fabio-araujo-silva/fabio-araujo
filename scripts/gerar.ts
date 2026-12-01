/**
 * npm run gerar (o dev e o build chamam sozinhos)
 *
 * Transforma o registro em dados prontos pra vitrine:
 *   - src/gerado/vitrine.json  → hub + projetos resolvidos (endereço final, host)
 *   - src/gerado/alvos.json    → o que a função /api/status checa (slug + url de saúde)
 *   - src/gerado/cores.css     → a cor de cada projeto ([data-cor="slug"] { --cor }), sem style="" inline
 *   - public/capas/<slug>.<ext> → a capa de cada projeto, com nome estável
 * Nada aqui é editado à mão: a fonte é projetos/<slug>/projeto.json.
 */
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { lerRegistro, RAIZ, relatarProblemas } from './lib/registro.ts'
import { montarVitrine } from './lib/vitrine.ts'

const { hub, projetos, problemas } = lerRegistro()
if (relatarProblemas(problemas)) {
  console.error('\nA vitrine não foi gerada: conserte os projetos acima (npm run validar).')
  process.exit(1)
}

const pastaCapas = join(RAIZ, 'public', 'capas')
rmSync(pastaCapas, { recursive: true, force: true })
mkdirSync(pastaCapas, { recursive: true })
for (const p of projetos) {
  if (p.capa) copyFileSync(join(RAIZ, 'projetos', p.slug, p.capa), join(pastaCapas, `${p.slug}${extname(p.capa)}`))
}

const vitrine = montarVitrine(hub, projetos)
mkdirSync(join(RAIZ, 'src', 'gerado'), { recursive: true })
writeFileSync(join(RAIZ, 'src', 'gerado', 'vitrine.json'), `${JSON.stringify(vitrine, null, 2)}\n`)
const alvos = projetos.map((p) => ({ slug: p.slug, url: p.saude?.url ?? p.urlFinal }))
writeFileSync(join(RAIZ, 'src', 'gerado', 'alvos.json'), `${JSON.stringify(alvos, null, 2)}\n`)
const cores = projetos.map((p) => `[data-cor='${p.slug}'] { --cor: ${p.cor}; }`).join('\n')
writeFileSync(join(RAIZ, 'src', 'gerado', 'cores.css'), `/* gerado por scripts/gerar.ts */\n${cores}\n`)
console.log(`✓ vitrine gerada: ${projetos.length} projeto(s)`)
