import { describe, expect, it } from 'vitest'
import type { HubConfig, Projeto } from '../nucleo/tipos.ts'
import { comandoDoSubdominio, lerSaidaDoSubdominio } from '../scripts/lib/vercel.ts'

const hub = {
  vercel: { time: 'fabio-410b', projeto: 'fabio-araujo' },
  subdominios: { modelo: '{slug}-fabio-araujo.vercel.app', dominioProprio: null },
} as HubConfig

const projeto = { slug: 'passinho', tipo: 'subdominio', subdominio: 'passinho', vercel: { projeto: 'kinect-2-dance' } } as Projeto

describe('comandoDoSubdominio', () => {
  it('monta o vercel domains add com o time do hub', () => {
    expect(comandoDoSubdominio(projeto, hub)).toEqual({
      host: 'passinho-fabio-araujo.vercel.app',
      comando: 'npx vercel domains add passinho-fabio-araujo.vercel.app kinect-2-dance --scope fabio-410b',
    })
  })

  it('recusa projeto do tipo link', () => {
    expect(() => comandoDoSubdominio({ ...projeto, tipo: 'link' }, hub)).toThrow()
  })
})

describe('lerSaidaDoSubdominio', () => {
  it('ok = ligado', () => {
    expect(lerSaidaDoSubdominio('h', true, '').estado).toBe('ligado')
  })

  it('já atribuído = já estava', () => {
    expect(lerSaidaDoSubdominio('h', false, 'Error: domain already assigned to project').estado).toBe('ja-estava')
  })

  it('nome de outra conta = ocupado', () => {
    expect(lerSaidaDoSubdominio('h', false, 'The domain "h" is not available').estado).toBe('ocupado')
  })

  it('qualquer outra coisa = erro com detalhe', () => {
    const r = lerSaidaDoSubdominio('h', false, '  boom  ')
    expect(r).toEqual({ estado: 'erro', host: 'h', detalhe: 'boom' })
  })
})
