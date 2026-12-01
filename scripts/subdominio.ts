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
import { amarelo, cinza, lerArgs, negrito, verde, vermelho } from './lib/cli.ts'
import { lerRegistro, relatarProblemas } from './lib/registro.ts'
import { comandoDoSubdominio, ligarSubdominio } from './lib/vercel.ts'

const { soltos, opcoes } = lerArgs()
const simulado = opcoes.has('dry')
const { hub, projetos, problemas } = lerRegistro()
if (relatarProblemas(problemas)) process.exit(1)

const desconhecidos = soltos.filter((s) => !projetos.some((p) => p.slug === s))
if (desconhecidos.length) {
  console.error(vermelho(`Não existe projeto com slug: ${desconhecidos.join(', ')}`))
  process.exit(1)
}
const alvos = projetos.filter((p) => p.tipo === 'subdominio' && (soltos.length === 0 || soltos.includes(p.slug)))
if (alvos.length === 0) {
  console.log('Nenhum projeto do tipo "subdominio" pra ligar.')
  process.exit(0)
}

let falhas = 0
for (const p of alvos) {
  const { host, comando } = comandoDoSubdominio(p, hub)
  console.log(`\n${negrito(p.slug)} → ${host} ${cinza(`(projeto ${p.vercel!.projeto})`)}`)
  if (simulado) {
    console.log(cinza(`  [dry] ${comando}`))
    continue
  }
  const r = ligarSubdominio(p, hub)
  if (r.estado === 'ligado') console.log(verde('  ✓ ligado'))
  else if (r.estado === 'ja-estava') console.log(verde('  ✓ já estava ligado'))
  else {
    falhas++
    if (r.estado === 'ocupado') {
      console.log(vermelho(`  ✗ ${host} já é de outra conta. Troque "subdominio" em projetos/${p.slug}/projeto.json.`))
    } else {
      console.log(vermelho('  ✗ a Vercel recusou:'))
      console.log(amarelo(r.detalhe.split('\n').slice(-8).map((l) => `    ${l}`).join('\n')))
    }
  }
}

process.exit(falhas ? 1 : 0)
