/**
 * Configuração da saída pra Vercel (Build Output API v3) da própria vitrine:
 * cabeçalhos de segurança, cache, /<slug> servindo o HTML pré-renderizado,
 * /ir/<slug> redirecionando pro projeto e /api/* indo pras funções.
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
    // funções: status e o login com Google (docs/login.md)
    { src: '^/api/status/?$', dest: '/api/status' },
    // painel do dono: a ordem dos projetos (docs/ordem.md)
    { src: '^/api/admin/ordem/?$', dest: '/api/admin/ordem' },
    { src: '^/api/entrar/google/?$', dest: '/api/entrar/google' },
    { src: '^/api/entrar/?$', dest: '/api/entrar' },
    { src: '^/api/sair/?$', dest: '/api/sair' },
    // ponte do Google Drive (docs/login.md, seção Google Drive)
    { src: '^/api/drive/token/?$', dest: '/api/drive/token' },
    { src: '^/api/drive/desconectar/?$', dest: '/api/drive/desconectar' },
    { src: '^/\.well-known/jwks\.json$', dest: '/api/jwks' },
    // a biblioteca do login é carregada pelos apps (outros domínios)
    {
      src: '^/login\.js$',
      headers: {
        'access-control-allow-origin': '*',
        'cross-origin-resource-policy': 'cross-origin',
        'cache-control': 'public, max-age=300, stale-while-revalidate=86400',
      },
      continue: true,
    },
    // barra no fim → sem barra
    { src: `^/(${slugs.join('|')})/$`, status: 308, headers: { location: '/$1' } },
    { handle: 'filesystem' },
    // páginas legais do login (o Google pede na tela de consentimento)
    { src: '^/privacidade/?$', dest: '/privacidade.html' },
    { src: '^/termos/?$', dest: '/termos.html' },
    // o painel do dono (a página; quem decide quem entra é /api/admin/ordem)
    { src: '^/admin/?$', dest: '/admin.html', headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } },
    // /<slug> → o HTML pré-renderizado daquele projeto
    ...slugs.map((s) => ({ src: `^/${s}$`, dest: `/${s}/index.html` })),
    // o resto: 404 com a vitrine
    { src: '^/(.*)$', dest: '/404.html', status: 404 },
  ]
}

export function configDaSaida(projetos: ProjetoDaRota[]) {
  return { version: 3, routes: rotas(projetos) }
}

/**
 * As funções da vitrine: arquivo em funcoes/ → caminho da função na saída.
 * NÃO volte a pasta pra api/: no build pelo git a Vercel compila sozinha
 * qualquer api/*.ts por cima das nossas funções, e a versão dela quebra (500).
 */
export const FUNCOES = [
  { arquivo: 'funcoes/status.ts', rota: 'api/status' },
  { arquivo: 'funcoes/admin-ordem.ts', rota: 'api/admin/ordem' },
  { arquivo: 'funcoes/entrar.ts', rota: 'api/entrar' },
  { arquivo: 'funcoes/entrar-google.ts', rota: 'api/entrar/google' },
  { arquivo: 'funcoes/sair.ts', rota: 'api/sair' },
  { arquivo: 'funcoes/jwks.ts', rota: 'api/jwks' },
  { arquivo: 'funcoes/drive-token.ts', rota: 'api/drive/token' },
  { arquivo: 'funcoes/drive-desconectar.ts', rota: 'api/drive/desconectar' },
] as const

export const VC_CONFIG_FUNCAO = {
  runtime: 'nodejs22.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  maxDuration: 15,
}
