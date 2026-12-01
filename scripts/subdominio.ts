/**
 * npm run subdominio [slug...] [--dry]
 *
 * Liga o endereço <subdominio>-fabio-araujo.vercel.app (ou <sub>.<domínio
 * próprio>) ao projeto da Vercel de cada projeto do tipo "subdominio".
 * Sem slug, faz todos. É idempotente: rodar de novo não estraga nada.
 *
 * Por baixo é só `vercel domains add <host> <projeto> --scope <time>`.
 * Um nome *.vercel.app é de quem pegar primeiro: se já for de outra
 * pessoa, a Vercel recusa e o script avisa — aí é trocar o "subdominio".
 */
import { hostDoSubdominio } from '../nucleo/enderecos.ts'
import { amarelo, cinza, lerArgs, negrito, rodar, verde, vermelho } from './lib/cli.ts'
import { lerRegistro, relatarProblemas } from './lib/registro.ts'

const { soltos, opcoes } = lerArgs()
const simulado = opcoes.has('dry')
const { hub, projetos, problemas } = lerRegistro()
if (relatarProblemas(problemas)) process.exit(1)

const alvos = projetos.filter((p) => p.tipo === 'subdominio' && (soltos.length === 0 || soltos.includes(p.slug)))
const desconhecidos = soltos.filter((s) => !projetos.some((p) => p.slug === s))
if (desconhecidos.length) {
  console.error(vermelho(`Não existe projeto com slug: ${desconhecidos.join(', ')}`))
  process.exit(1)
}
if (alvos.length === 0) {
  console.log('Nenhum projeto do tipo "subdominio" pra ligar.')
  process.exit(0)
}

let falhas = 0
for (const p of alvos) {
  const host = hostDoSubdominio(p.subdominio!, hub)
  const projetoVercel = p.vercel!.projeto
  const cmd = `npx vercel domains add ${host} ${projetoVercel} --scope ${hub.vercel.time}`
  console.log(`\n${negrito(p.slug)} → ${host} ${cinza(`(projeto ${projetoVercel})`)}`)
  if (simulado) {
    console.log(cinza(`  [dry] ${cmd}`))
    continue
  }
  const r = rodar(cmd)
  const jaEra = /already (assigned|exists|in use by this project)|já/i.test(r.saida)
  if (r.ok || jaEra) {
    console.log(verde(r.ok ? '  ✓ ligado' : '  ✓ já estava ligado'))
  } else if (/not available|in use|owned by/i.test(r.saida)) {
    falhas++
    console.log(vermelho(`  ✗ ${host} já é de outra conta. Troque "subdominio" em projetos/${p.slug}/projeto.json.`))
  } else {
    falhas++
    console.log(vermelho('  ✗ a Vercel recusou:'))
    console.log(amarelo(r.saida.trim().split('\n').slice(-8).map((l) => `    ${l}`).join('\n')))
  }
}

process.exit(falhas ? 1 : 0)
