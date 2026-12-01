/**
 * npm run capturas [slug...] [--url <endereço>] [--esperar <ms>]
 *
 * Tira a capa de cada projeto: abre o endereço num Chrome sem janela, em
 * tamanho de celular (390×700, tela 2x), e salva projetos/<slug>/capa.webp.
 * Se o projeto.json ainda não tem "capa", o script põe.
 *
 * --url serve pra fotografar outra tela (ex.: uma página de demonstração ou o
 *   app rodando local antes de publicar) — só com UM slug.
 * Chrome: usa a variável CHROME ou o caminho padrão do Windows/macOS/Linux.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'
import { cinza, lerArgs, negrito, verde, vermelho } from './lib/cli.ts'
import { lerRegistro, RAIZ, relatarProblemas } from './lib/registro.ts'

export const LARGURA = 390
export const ALTURA = 700
export const ESCALA = 2

const CANDIDATOS = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean) as string[]

/** Põe "capa": "capa.webp" logo depois de "cor" sem reformatar o resto do JSON. */
export function comCapa(json: string, arquivo = 'capa.webp'): string {
  if (/"capa"\s*:/.test(json)) return json
  return json.replace(/("cor"\s*:\s*"#[0-9a-fA-F]{6}",?)(\r?\n)(\s*)/, (_m, cor: string, quebra: string, recuo: string) => {
    const virgula = cor.endsWith(',') ? cor : `${cor},`
    return `${virgula}${quebra}${recuo}"capa": "${arquivo}",${quebra}${recuo}`
  })
}

async function principal() {
  const { soltos, opcoes } = lerArgs()
  const { projetos, problemas } = lerRegistro()
  if (relatarProblemas(problemas)) process.exit(1)
  const url = opcoes.get('url')
  if (typeof url === 'string' && soltos.length !== 1) {
    console.error(vermelho('--url só funciona com um slug: npm run capturas -- <slug> --url <endereço>'))
    process.exit(1)
  }
  const esperar = Number(opcoes.get('esperar') ?? 1500)
  const alvos = projetos.filter((p) => soltos.length === 0 || soltos.includes(p.slug))
  const chrome = CANDIDATOS.find((c) => existsSync(c))
  if (!chrome) {
    console.error(vermelho('Não achei o Chrome. Diga onde ele está com a variável CHROME.'))
    process.exit(1)
  }

  const navegador = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--hide-scrollbars'] })
  let falhas = 0
  try {
    for (const p of alvos) {
      const endereco = typeof url === 'string' ? url : p.urlFinal
      process.stdout.write(`${negrito(p.slug.padEnd(15))} ${cinza(endereco)} … `)
      const pagina = await navegador.newPage()
      try {
        await pagina.setViewport({ width: LARGURA, height: ALTURA, deviceScaleFactor: ESCALA, isMobile: true, hasTouch: true })
        await pagina.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }])
        await pagina.goto(endereco, { waitUntil: 'networkidle2', timeout: 45_000 })
        await new Promise((r) => setTimeout(r, esperar))
        const destino = join(RAIZ, 'projetos', p.slug, 'capa.webp')
        await pagina.screenshot({ path: destino as `${string}.webp`, type: 'webp', quality: 82 })
        const manifesto = join(RAIZ, 'projetos', p.slug, 'projeto.json')
        const antes = readFileSync(manifesto, 'utf8')
        const depois = comCapa(antes)
        if (depois !== antes) writeFileSync(manifesto, depois)
        console.log(verde('ok'))
      } catch (e) {
        falhas++
        console.log(vermelho(`falhou: ${(e as Error).message.split('\n')[0]}`))
      } finally {
        await pagina.close()
      }
    }
  } finally {
    await navegador.close()
  }
  process.exit(falhas ? 1 : 0)
}

if (import.meta.main) await principal()
