/**
 * npm run chaves                       mostra quem usa cada chave universal e se o .env.chaves existe
 * npm run chaves -- --aplicar [slug…]  grava as chaves universais nos projetos (todos os que as listam,
 *                                      ou só os slugs dados): na Vercel (produção e preview, segredo) e
 *                                      no .env da pasta local
 * npm run chaves -- --aplicar lupa --so-local   só o .env do PC
 *
 * Os valores vêm de `.env.chaves` (raiz deste repositório, fora do git) e nunca aparecem no terminal.
 * A Vercel só usa a chave nova no próximo deploy (um push na main basta).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { CHAVES_UNIVERSAIS, chavesDoProjeto, gravarNoDotenv, lerDotenv } from '../nucleo/chaves.ts'
import { amarelo, cinza, lerArgs, negrito, rodar, verde, vermelho } from './lib/cli.ts'
import { lerRegistro, RAIZ } from './lib/registro.ts'

const ARQUIVO = join(RAIZ, '.env.chaves')
const { soltos, opcoes } = lerArgs()
const { hub, projetos } = lerRegistro()
const valores = existsSync(ARQUIVO) ? lerDotenv(readFileSync(ARQUIVO, 'utf8')) : new Map<string, string>()

console.log(negrito('Chaves universais') + cinza(`  (valores em ${ARQUIVO})`))
for (const c of CHAVES_UNIVERSAIS) {
  const usam = projetos.filter((p) => chavesDoProjeto(p).includes(c.nome)).map((p) => p.slug)
  const tem = valores.get(c.nome) ? verde('✓ no .env.chaves') : vermelho('✗ falta no .env.chaves')
  console.log(`  ${c.nome.padEnd(20)} ${c.servico.padEnd(20)} ${tem}   ${cinza(usam.join(', ') || 'nenhum projeto')}`)
}

if (!opcoes.has('aplicar')) process.exit(0)

// `--aplicar lupa` chega como opção com valor (aplicar=lupa): esse valor também é um slug
const aplicar = opcoes.get('aplicar')
const slugs = typeof aplicar === 'string' ? [aplicar, ...soltos] : soltos
const alvo = projetos.filter((p) => chavesDoProjeto(p).length && (!slugs.length || slugs.includes(p.slug)))
const desconhecidos = slugs.filter((s) => !projetos.some((p) => p.slug === s))
if (desconhecidos.length) console.log(amarelo(`  ! sem manifesto: ${desconhecidos.join(', ')}`))
const semUso = slugs.filter((s) => projetos.some((p) => p.slug === s && !chavesDoProjeto(p).length))
if (semUso.length) console.log(amarelo(`  ! não lista chave universal em envs: ${semUso.join(', ')}`))

let falhas = 0
for (const p of alvo) {
  console.log(negrito(`\n${p.slug}`))
  for (const nome of chavesDoProjeto(p)) {
    const valor = valores.get(nome)
    if (!valor) { console.log(vermelho(`  ✗ ${nome}: sem valor no .env.chaves`)); falhas++; continue }
    if (!opcoes.has('so-local')) {
      if (!p.vercel) console.log(cinza(`  - ${nome}: sem projeto na Vercel`))
      else {
        // valor direto em --value: pelo stdin (pipe) no Windows a variável ficava VAZIA
        const r = rodar(`npx vercel env add ${nome} --environment production,preview --value "${valor}" --sensitive --yes --force --project ${p.vercel.projeto} --scope ${hub.vercel.time}`, { cwd: RAIZ })
        if (r.ok) console.log(verde(`  ✓ ${nome} na Vercel (${p.vercel.projeto})`))
        else { console.log(vermelho(`  ✗ ${nome} na Vercel: ${r.saida.split(valor).join('…').trim().split('\n').slice(-3).join(' ')}`)); falhas++ }
      }
    }
    if (p.pastaLocal) {
      const env = join(resolve(RAIZ, p.pastaLocal), '.env')
      if (!existsSync(resolve(RAIZ, p.pastaLocal))) { console.log(cinza(`  - ${nome}: pasta local não existe neste PC`)); continue }
      // segredo só vai para um .env que o git ignora
      const ignorado = rodar(`git check-ignore -q "${env}"`, { cwd: resolve(RAIZ, p.pastaLocal) })
      if (!ignorado.ok && ignorado.codigo === 1) { console.log(vermelho(`  ✗ ${nome}: o .env de ${p.pastaLocal} não está no .gitignore; não gravei`)); falhas++; continue }
      const antes = existsSync(env) ? readFileSync(env, 'utf8') : ''
      const depois = gravarNoDotenv(antes, nome, valor)
      if (depois !== antes) writeFileSync(env, depois)
      console.log(verde(`  ✓ ${nome} no .env local`) + cinza(depois === antes ? ' (já estava)' : ''))
    }
  }
}
if (falhas) { console.log(vermelho(`\n${falhas} falha(s).`)); process.exit(1) }
console.log(cinza('\nA Vercel usa as chaves novas no próximo deploy (push na main).'))
