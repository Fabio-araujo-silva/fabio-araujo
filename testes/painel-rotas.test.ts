import { describe, expect, it } from 'vitest'
import { FUNCOES, rotas } from '../scripts/lib/saida-vercel.ts'

describe('painel do dono na saída da Vercel', () => {
  const r = rotas([{ slug: 'danfe', url: 'https://danfe-fabio-araujo.vercel.app' }])

  it('a função da ordem existe e tem rota', () => {
    expect(FUNCOES).toContainEqual({ arquivo: 'funcoes/admin-ordem.ts', rota: 'api/admin/ordem' })
    expect(r).toContainEqual({ src: '^/api/admin/ordem/?$', dest: '/api/admin/ordem' })
  })

  it('a página do painel sai sem cache e fora dos buscadores, antes do 404', () => {
    const i = r.findIndex((x) => x.src === '^/admin/?$')
    expect(r[i]).toMatchObject({ dest: '/admin.html', headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } })
    expect(i).toBeLessThan(r.findIndex((x) => x.dest === '/404.html'))
    expect(i).toBeGreaterThan(r.findIndex((x) => x.handle === 'filesystem'))
  })
})
