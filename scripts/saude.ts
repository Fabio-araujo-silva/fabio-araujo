/**
 * npm run saude — pergunta pra cada projeto se ele está de pé.
 * Também confere as outrasUrls (ex.: saideira-chi.vercel.app) pra ninguém
 * perceber tarde que um endereço antigo morreu.
 */
import { checarTodos, type Saude } from '../nucleo/saude.ts'
import { amarelo, cinza, negrito, verde, vermelho } from './lib/cli.ts'
import { lerRegistro, relatarProblemas } from './lib/registro.ts'

const { projetos, problemas } = lerRegistro()
if (relatarProblemas(problemas)) process.exit(1)

const alvos = projetos.flatMap((p) => [
  { slug: p.slug, url: p.saude?.url ?? p.urlFinal, rotulo: p.host },
  ...(p.outrasUrls ?? []).map((u) => ({ slug: p.slug, url: u, rotulo: new URL(u).host })),
])

const resultados = await checarTodos(alvos)

const icone = (s: Saude) =>
  s.estado === 'no-ar' ? verde('●') : s.estado === 'lento' ? amarelo('●') : s.estado === 'fora' ? vermelho('●') : cinza('○')

console.log(negrito('\nSaúde dos projetos\n'))
let fora = 0
resultados.forEach((s, i) => {
  const a = alvos[i]!
  if (s.estado === 'fora') fora++
  const tempo = s.ms !== undefined ? `${s.ms} ms` : ''
  const http = s.http ? `HTTP ${s.http}` : s.estado === 'fora' ? 'sem resposta' : ''
  console.log(`${icone(s)} ${a.slug.padEnd(15)} ${a.rotulo.padEnd(40)} ${cinza(`${http} ${tempo}`.trim())}`)
})
console.log()
process.exit(fora ? 1 : 0)
