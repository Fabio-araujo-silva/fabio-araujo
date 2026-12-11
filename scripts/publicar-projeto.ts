/**
 * npm run publicar-projeto <slug> [--dry]
 *
 * Publica UM projeto do jeito que o projeto.json dele manda:
 *   - deploy.comandos  → roda cada comando dentro de pastaLocal (o projeto
 *                        tem o próprio fluxo, ex.: build:vercel + deploy);
 *   - deploy.pastaEstatica → copia a pasta pra .publicacoes/<slug>, põe um
 *                        vercel.json de site estático e sobe de lá, sem
 *                        criar nem mudar arquivo no repo do projeto.
 * No fim, se o projeto é do tipo "subdominio", liga o endereço dele.
 */
import { join } from 'node:path'
import { texto } from '../nucleo/textos.ts'
import { amarelo, cinza, lerArgs, negrito, rodar, verde, vermelho } from './lib/cli.ts'
import { copiarSemIgnorados, escrever, planoDePublicacao, type Passo } from './lib/publicacao.ts'
import { lerRegistro, RAIZ, relatarProblemas } from './lib/registro.ts'
import { ligarSubdominio } from './lib/vercel.ts'

const { soltos, opcoes } = lerArgs()
const simulado = opcoes.has('dry')
const slug = soltos[0]
if (!slug) {
  console.error('Uso: npm run publicar-projeto <slug> [--dry]')
  process.exit(1)
}

const { hub, projetos, problemas } = lerRegistro()
if (relatarProblemas(problemas)) process.exit(1)
const p = projetos.find((x) => x.slug === slug)
if (!p) {
  console.error(vermelho(`Não existe projeto "${slug}". Existem: ${projetos.map((x) => x.slug).join(', ')}`))
  process.exit(1)
}
if (p.deploy?.automatico) {
  console.log(amarelo(`${texto(p.nome, 'pt')} publica sozinho a cada push (deploy.automatico). Rodando os comandos mesmo assim.`))
}

let passos: Passo[]
try {
  passos = planoDePublicacao(p, hub, RAIZ)
} catch (e) {
  console.error(vermelho((e as Error).message))
  process.exit(1)
}

console.log(negrito(`\nPublicando ${texto(p.nome, 'pt')} → ${p.urlFinal}\n`))
for (const [i, passo] of passos.entries()) {
  const n = cinza(`${i + 1}/${passos.length}`)
  switch (passo.tipo) {
    case 'copiar':
      console.log(`${n} copiar ${passo.de} → ${passo.para} ${cinza(`(sem ${passo.ignorar.join(', ')})`)}`)
      if (!simulado) copiarSemIgnorados(passo.de, passo.para, passo.ignorar, passo.porCima)
      break
    case 'escrever':
      console.log(`${n} escrever ${passo.arquivo}`)
      if (!simulado) escrever(passo.arquivo, passo.conteudo)
      break
    case 'rodar': {
      console.log(`${n} ${passo.comando} ${cinza(`(em ${passo.pasta})`)}`)
      if (simulado) break
      const r = rodar(passo.comando, { cwd: passo.pasta, stdio: 'inherit', env: { ...process.env, ...passo.env } })
      if (!r.ok) {
        console.error(vermelho(`\n✗ falhou (código ${r.codigo}). Nada depois disso foi feito.`))
        process.exit(1)
      }
      break
    }
    case 'subdominio': {
      console.log(`${n} ligar subdomínio`)
      if (simulado) break
      const r = ligarSubdominio(p, hub)
      if (r.estado === 'ligado' || r.estado === 'ja-estava') console.log(verde(`  ✓ ${r.host}`))
      else {
        console.error(vermelho(`  ✗ ${r.host}: ${r.detalhe.split('\n').slice(-3).join(' ')}`))
        process.exit(1)
      }
      break
    }
  }
}

console.log(verde(`\n✓ ${simulado ? '[dry] plano ok' : 'no ar'}: ${p.urlFinal}`))
if (!simulado) console.log(cinza(`  confira com: npm run saude  ·  palco em ${join('.publicacoes', p.slug)}`))
