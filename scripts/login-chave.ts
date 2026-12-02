/**
 * npm run login:chave [-- --vercel]
 *
 * Gera a chave Ed25519 que assina os tokens do login (FA_LOGIN_CHAVE).
 * Com --vercel, já grava no projeto da vitrine na Vercel (produção) — a
 * chave nunca aparece no terminal nem vai pro git. Sem --vercel, imprime em
 * base64 (uma linha) pra você colar onde quiser.
 *
 * Trocar a chave desloga todo mundo de todos os apps (os tokens antigos param
 * de bater com o jwks). Os apps pegam a chave nova sozinhos.
 */
import { spawnSync } from 'node:child_process'
import { gerarChave } from '../nucleo/login.ts'
import { lerArgs, verde, vermelho } from './lib/cli.ts'
import { lerHub, RAIZ } from './lib/registro.ts'

const { pem, kid } = gerarChave()
const base64 = Buffer.from(pem).toString('base64')

if (!lerArgs().opcoes.has('vercel')) {
  console.log(`FA_LOGIN_CHAVE (kid ${kid}):\n${base64}`)
  process.exit(0)
}

const hub = lerHub()
// valor direto em --value: mandar pelo stdin (pipe) no Windows gravava a variável VAZIA
const r = spawnSync(
  `npx vercel env add FA_LOGIN_CHAVE --environment production --value "${base64}" --yes --force --scope ${hub.vercel.time}`,
  { cwd: RAIZ, shell: true, encoding: 'utf8' },
)
if (r.status !== 0) {
  console.error(vermelho(`✗ a Vercel recusou:\n${(r.stdout ?? '') + (r.stderr ?? '')}`))
  process.exit(1)
}
console.log(verde(`✓ FA_LOGIN_CHAVE gravada na Vercel (kid ${kid}). Publique de novo: npm run publicar`))
