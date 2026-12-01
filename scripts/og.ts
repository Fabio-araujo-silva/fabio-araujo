/**
 * npm run og [-- --url <endereço da vitrine>]
 *
 * Gera public/og.png (1200×630), a imagem que aparece quando o link da
 * vitrine é colado no WhatsApp, LinkedIn, X… É uma foto do topo da própria
 * página, então muda junto com ela. Rode com `npm run dev` ligado (padrão:
 * http://localhost:5230) ou aponte pro endereço publicado.
 */
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'
import { lerArgs, verde } from './lib/cli.ts'
import { acharChrome } from './lib/chrome.ts'
import { RAIZ } from './lib/registro.ts'

const { opcoes } = lerArgs()
const url = String(opcoes.get('url') ?? 'http://localhost:5230/')
const alvo = new URL(url)
alvo.searchParams.set('modo', 'pleno')

const navegador = await puppeteer.launch({ executablePath: acharChrome(), headless: true, args: ['--hide-scrollbars'] })
try {
  const p = await navegador.newPage()
  await p.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 })
  await p.goto(alvo.href, { waitUntil: 'networkidle0', timeout: 45_000 })
  // sem a barra do topo e com tudo já entrado
  await p.addStyleTag({ content: '.topo{display:none!important} *{animation-delay:0s!important;animation-duration:0s!important}' })
  await new Promise((r) => setTimeout(r, 800))
  const destino = join(RAIZ, 'public', 'og.png')
  await p.screenshot({ path: destino as `${string}.png`, type: 'png' })
  console.log(verde(`✓ ${destino}`))
} finally {
  await navegador.close()
}
