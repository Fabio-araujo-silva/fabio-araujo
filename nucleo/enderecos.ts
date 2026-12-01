/**
 * Endereços dos projetos.
 *
 * Por que não `saideira.fabio-araujo.vercel.app`? Porque a Vercel só entrega
 * UM nível de subdomínio em `vercel.app` (cada `*.vercel.app` é um nome
 * solto, sem hierarquia). O mais perto disso sem domínio próprio é
 * `saideira-fabio-araujo.vercel.app`. Quando houver domínio próprio, basta
 * preencher `subdominios.dominioProprio` no hub.config.json e todos viram
 * `saideira.<dominio>` sem mexer em mais nada (ver docs/dominios.md).
 */
import type { HubConfig, Projeto } from './tipos.ts'

/** Rótulo de DNS válido: minúsculas, números e hífen, sem hífen nas pontas. */
export const ROTULO_DNS = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/

export function hostDoSubdominio(rotulo: string, hub: Pick<HubConfig, 'subdominios'>): string {
  if (!ROTULO_DNS.test(rotulo)) throw new Error(`Subdomínio inválido: "${rotulo}"`)
  const { dominioProprio, modelo } = hub.subdominios
  if (dominioProprio) return `${rotulo}.${dominioProprio}`
  if (!modelo.includes('{slug}')) throw new Error('O modelo de subdomínio precisa ter {slug}')
  const host = modelo.replaceAll('{slug}', rotulo)
  // um rótulo de DNS tem no máximo 63 caracteres
  const primeiro = host.split('.')[0] ?? ''
  if (primeiro.length > 63) throw new Error(`Subdomínio comprido demais: "${host}"`)
  return host
}

/** Endereço final de um projeto, já com https. */
export function urlDoProjeto(p: Pick<Projeto, 'tipo' | 'url' | 'subdominio'>, hub: Pick<HubConfig, 'subdominios'>): string {
  if (p.tipo === 'link') {
    if (!p.url) throw new Error('Projeto do tipo link precisa de url')
    return semBarraNoFim(p.url)
  }
  if (p.url) return semBarraNoFim(p.url)
  if (!p.subdominio) throw new Error('Projeto do tipo subdominio precisa de subdominio')
  return `https://${hostDoSubdominio(p.subdominio, hub)}`
}

export function hostDe(url: string): string {
  return new URL(url).host
}

function semBarraNoFim(url: string): string {
  return url.replace(/\/+$/, '')
}
