/**
 * Confere os projetos DE VERDADE (pasta projetos/): se alguém quebrar um
 * manifesto, `npm test` já avisa, não só o build.
 */
import { describe, expect, it } from 'vitest'
import { origensDoLogin } from '../nucleo/resolver.ts'
import { lerRegistro } from '../scripts/lib/registro.ts'
import { configDaSaida } from '../scripts/lib/saida-vercel.ts'

describe('projetos/ deste repositório', () => {
  const { projetos, problemas, hub } = lerRegistro()

  it('todos os manifestos são válidos', () => {
    expect(Object.fromEntries(problemas)).toEqual({})
  })

  it('o hsk-simulados fica no subdomínio hsk', () => {
    const hsk = projetos.find((p) => p.slug === 'hsk-simulados')!
    expect(hsk.tipo).toBe('subdominio')
    expect(hsk.urlFinal).toBe('https://hsk-fabio-araujo.vercel.app')
  })

  describe('Audiobook (ex-Sarau): mudança de endereço sem perder a biblioteca', () => {
    const NOVO = 'https://audiobook-fabio-araujo.vercel.app'
    const ANTIGO = 'https://sarau-fabio-araujo.vercel.app'
    const audiobook = projetos.find((p) => p.slug === 'audiobook')!

    it('a vitrine leva pro endereço novo', () => {
      expect(audiobook.urlFinal).toBe(NOVO)
      const { routes } = configDaSaida([{ slug: audiobook.slug, url: audiobook.urlFinal, apelidos: audiobook.apelidos }])
      for (const src of ['^/ir/audiobook/?$', '^/ir/sarau/?$']) {
        expect(routes.find((r) => r.src === src)).toMatchObject({ status: 307, headers: { location: NOVO } })
      }
      expect(routes.find((r) => r.src === '^/sarau/?$')).toMatchObject({ status: 308, headers: { location: '/audiobook' } })
    })

    it('o login e o Drive aceitam os dois endereços enquanto a biblioteca muda de lugar', () => {
      const { origens, origensDrive } = origensDoLogin(projetos)
      expect(origens).toEqual(expect.arrayContaining([NOVO, ANTIGO]))
      expect(origensDrive).toEqual(expect.arrayContaining([NOVO, ANTIGO]))
    })
  })

  it('todo subdomínio segue o modelo do hub', () => {
    for (const p of projetos.filter((x) => x.tipo === 'subdominio')) {
      expect(p.host).toBe(hub.subdominios.modelo.replace('{slug}', p.subdominio!))
    }
  })

  it('no máximo dois cartões grandes', () => {
    expect(projetos.filter((p) => p.destaque).length).toBeLessThanOrEqual(2)
  })

  it('nenhum manifesto carrega valor de segredo nem caminho de painel escondido', () => {
    const texto = JSON.stringify(projetos)
    expect(texto).not.toMatch(/sk-ant-|postgres(ql)?:\/\/|eyJhbGci|administracao/i)
  })
})
