/**
 * Confere os projetos DE VERDADE (pasta projetos/): se alguém quebrar um
 * manifesto, `npm test` já avisa, não só o build.
 */
import { describe, expect, it } from 'vitest'
import { lerRegistro } from '../scripts/lib/registro.ts'

describe('projetos/ deste repositório', () => {
  const { projetos, problemas, hub } = lerRegistro()

  it('todos os manifestos são válidos', () => {
    expect(Object.fromEntries(problemas)).toEqual({})
  })

  it('o hsk-simulados continua só como link, no endereço dele', () => {
    const hsk = projetos.find((p) => p.slug === 'hsk-simulados')!
    expect(hsk.tipo).toBe('link')
    expect(hsk.urlFinal).toBe('https://hsk-simulados.vercel.app')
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
