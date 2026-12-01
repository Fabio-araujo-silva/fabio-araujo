/**
 * Configuração da saída pra Vercel (Build Output API v3) da própria vitrine:
 * cabeçalhos de segurança, cache, /<slug> servindo o HTML pré-renderizado,
 * /ir/<slug> redirecionando pro projeto e /api/status indo pra função.
 */
import type { ProjetoNaVitrine } from '../../nucleo/vitrine.ts'

/** CSP fechada: nada de fora, nada embutido. */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ')

export const CABECALHOS = {
  'content-security-policy': CSP,
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'cross-origin-opener-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  'strict-transport-security': 'max-age=63072000; includeSubDomains',
}

type Rota = Record<string, unknown>

type ProjetoDaRota = Pick<ProjetoNaVitrine, 'slug' | 'url'> & { apelidos?: string[] }

export function rotas(projetos: ProjetoDaRota[]): Rota[] {
  const slugs = projetos.map((p) => p.slug)
  return [
    // segurança em tudo
    { src: '^/(.*)$', headers: CABECALHOS, continue: true },
    // arquivos com hash no nome: cache eterno
    { src: '^/assets/(.*)$', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    // capas e texturas: um dia (o nome não muda quando a imagem muda)
    {
      src: '^/(capas/.*|grao\\.png|favicon\\.svg|og\\.png)$',
      headers: { 'cache-control': 'public, max-age=86400, stale-while-revalidate=604800' },
      continue: true,
    },
    // /ir/<slug> → o endereço do projeto (link curto pra mandar)
    ...projetos.map((p) => ({
      src: `^/ir/${p.slug}/?$`,
      status: 307,
      headers: { location: p.url, 'cache-control': 'public, max-age=300' },
    })),
    // nomes antigos: /saideira → /danfe, /ir/saideira → endereço do projeto
    ...projetos.flatMap((p) =>
      (p.apelidos ?? []).flatMap((a) => [
        { src: `^/${a}/?$`, status: 308, headers: { location: `/${p.slug}` } },
        { src: `^/ir/${a}/?$`, status: 307, headers: { location: p.url, 'cache-control': 'public, max-age=300' } },
      ]),
    ),
    // função do status
    { src: '^/api/status/?$', dest: '/api/status' },
    // barra no fim → sem barra
    { src: `^/(${slugs.join('|')})/$`, status: 308, headers: { location: '/$1' } },
    { handle: 'filesystem' },
    // /<slug> → o HTML pré-renderizado daquele projeto
    ...slugs.map((s) => ({ src: `^/${s}$`, dest: `/${s}/index.html` })),
    // o resto: 404 com a vitrine
    { src: '^/(.*)$', dest: '/404.html', status: 404 },
  ]
}

export function configDaSaida(projetos: ProjetoDaRota[]) {
  return { version: 3, routes: rotas(projetos) }
}

export const VC_CONFIG_STATUS = {
  runtime: 'nodejs22.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  maxDuration: 15,
}
