/** Onde está o Chrome pra tirar fotos (capturas e og). Variável CHROME ganha. */
import { existsSync } from 'node:fs'

export const CANDIDATOS = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean) as string[]

export function acharChrome(): string {
  const c = CANDIDATOS.find((x) => existsSync(x))
  if (!c) throw new Error('Não achei o Chrome. Diga onde ele está com a variável CHROME.')
  return c
}
