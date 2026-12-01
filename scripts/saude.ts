/**
 * npm run saude [-- --json] — pergunta pra cada projeto se ele está de pé.
 * Com --json sai uma lista pra máquina (ou LLM) ler; o código de saída é 1
 * se algum endereço estiver fora.
 * Também confere as outrasUrls (ex.: saideira-chi.vercel.app) pra ninguém
 * perceber tarde que um endereço antigo morreu.
 */
import { checarTodos, type Saude } from '../nucleo/saude.ts'
import { amarelo, cinza, lerArgs, negrito, verde, vermelho } from './lib/cli.ts'
import { lerRegistro, relatarProblemas } from './lib/registro.ts'

const { projetos, problemas } = lerRegistro()
if (relatarProblemas(problemas)) process.exit(1)

const alvos = projetos.flatMap((p) => [
  { slug: p.slug, url: p.saude?.url ?? p.urlFinal, rotulo: p.host },
  ...(p.outrasUrls ?? []).map((u) => ({ slug: p.slug, url: u, rotulo: new URL(u).host })),
])

const resultados = await checarTodos(alvos)

if (lerArgs().opcoes.has('json')) {
  const lista = resultados.map((s, i) => ({ ...s, endereco: alvos[i]!.url }))
  console.log(JSON.stringify(lista, null, 2))
  process.exit(lista.some((s) => s.estado === 'fora') ? 1 : 0)
}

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
