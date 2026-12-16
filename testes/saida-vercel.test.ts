import { describe, expect, it } from 'vitest'
import { CABECALHOS, configDaSaida, CSP } from '../scripts/lib/saida-vercel.ts'

const projetos = [
  { slug: 'danfe', url: 'https://danfe-fabio-araujo.vercel.app' },
  { slug: 'passinho', url: 'https://passinho-fabio-araujo.vercel.app' },
]

describe('configDaSaida', () => {
  const { version, routes } = configDaSaida(projetos)
  const achar = (src: string) => routes.find((r) => r.src === src)

  it('é Build Output v3', () => {
    expect(version).toBe(3)
  })

  it('primeira rota põe os cabeçalhos de segurança em tudo', () => {
    expect(routes[0]).toEqual({ src: '^/(.*)$', headers: CABECALHOS, continue: true })
  })

  it('/ir/<slug> redireciona pro endereço do projeto', () => {
    expect(achar('^/ir/danfe/?$')).toMatchObject({ status: 307, headers: { location: projetos[0]!.url } })
  })

  it('/<slug> serve o HTML pré-renderizado, depois do filesystem', () => {
    const fs = routes.findIndex((r) => r.handle === 'filesystem')
    const slug = routes.findIndex((r) => r.src === '^/passinho$')
    expect(slug).toBeGreaterThan(fs)
    expect(routes[slug]).toMatchObject({ dest: '/passinho/index.html' })
  })

  it('termina com 404 da vitrine', () => {
    expect(routes.at(-1)).toMatchObject({ dest: '/404.html', status: 404 })
  })

  it('/api/status vai pra função antes do filesystem', () => {
    const api = routes.findIndex((r) => r.dest === '/api/status')
    const fs = routes.findIndex((r) => r.handle === 'filesystem')
    expect(api).toBeGreaterThanOrEqual(0)
    expect(api).toBeLessThan(fs)
  })
})

describe('CSP', () => {
  it('não libera nada embutido nem de fora', () => {
    expect(CSP).not.toContain('unsafe-inline')
    expect(CSP).not.toContain('unsafe-eval')
    expect(CSP).toContain("script-src 'self'")
    expect(CSP).toContain("frame-ancestors 'none'")
  })
})

describe('apelidos (nomes antigos)', () => {
  const { routes } = configDaSaida([{ slug: 'danfe', url: 'https://danfe-fabio-araujo.vercel.app', apelidos: ['saideira'] }])

  it('/saideira vai pra /danfe e /ir/saideira vai pro endereço novo', () => {
    expect(routes.find((r) => r.src === '^/saideira/?$')).toMatchObject({ status: 308, headers: { location: '/danfe' } })
    expect(routes.find((r) => r.src === '^/ir/saideira/?$')).toMatchObject({
      status: 307,
      headers: { location: 'https://danfe-fabio-araujo.vercel.app' },
    })
  })

  it('o redirecionamento vem antes do filesystem', () => {
    const fs = routes.findIndex((r) => r.handle === 'filesystem')
    expect(routes.findIndex((r) => r.src === '^/saideira/?$')).toBeLessThan(fs)
  })
})

describe('ponte do Google Drive', () => {
  const { routes } = configDaSaida([])
  const fs = routes.findIndex((r) => r.handle === 'filesystem')

  it('/api/drive/token e /api/drive/desconectar vão pras funções, antes do filesystem', () => {
    for (const rota of ['/api/drive/token', '/api/drive/desconectar']) {
      const i = routes.findIndex((r) => r.dest === rota)
      expect(i).toBeGreaterThanOrEqual(0)
      expect(i).toBeLessThan(fs)
    }
  })

  it('as duas funções são publicadas', async () => {
    const { FUNCOES } = await import('../scripts/lib/saida-vercel.ts')
    expect(FUNCOES).toEqual(
      expect.arrayContaining([
        { arquivo: 'funcoes/drive-token.ts', rota: 'api/drive/token' },
        { arquivo: 'funcoes/drive-desconectar.ts', rota: 'api/drive/desconectar' },
      ]),
    )
  })
})
