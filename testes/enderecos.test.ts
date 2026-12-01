import { describe, expect, it } from 'vitest'
import { hostDe, hostDoSubdominio, urlDoProjeto } from '../nucleo/enderecos.ts'

const hub = { subdominios: { modelo: '{slug}-fabio-araujo.vercel.app', dominioProprio: null } }
const comDominio = { subdominios: { modelo: '{slug}-fabio-araujo.vercel.app', dominioProprio: 'fabioaraujo.dev' } }

describe('hostDoSubdominio', () => {
  it('usa o modelo do hub', () => {
    expect(hostDoSubdominio('saideira', hub)).toBe('saideira-fabio-araujo.vercel.app')
  })

  it('vira subdomínio de verdade quando há domínio próprio', () => {
    expect(hostDoSubdominio('saideira', comDominio)).toBe('saideira.fabioaraujo.dev')
  })

  it('recusa rótulos que não são DNS válido', () => {
    for (const ruim of ['Saideira', 'sai deira', '-saideira', 'saideira-', 'sai_deira', '', 'ç']) {
      expect(() => hostDoSubdominio(ruim, hub)).toThrow()
    }
  })

  it('recusa host com primeiro rótulo maior que 63', () => {
    expect(() => hostDoSubdominio('a'.repeat(60), hub)).toThrow(/comprido/)
  })

  it('exige {slug} no modelo', () => {
    expect(() => hostDoSubdominio('x', { subdominios: { modelo: 'fixo.vercel.app', dominioProprio: null } })).toThrow()
  })
})

describe('urlDoProjeto', () => {
  it('link usa a url dada, sem barra no fim', () => {
    expect(urlDoProjeto({ tipo: 'link', url: 'https://hsk-simulados.vercel.app/' }, hub)).toBe(
      'https://hsk-simulados.vercel.app',
    )
  })

  it('subdomínio sai do modelo', () => {
    expect(urlDoProjeto({ tipo: 'subdominio', subdominio: 'amgsecreto' }, hub)).toBe(
      'https://amgsecreto-fabio-araujo.vercel.app',
    )
  })

  it('subdomínio com url explícita respeita a url', () => {
    expect(urlDoProjeto({ tipo: 'subdominio', subdominio: 'x', url: 'https://outro.app' }, hub)).toBe('https://outro.app')
  })

  it('link sem url é erro', () => {
    expect(() => urlDoProjeto({ tipo: 'link' }, hub)).toThrow()
  })

  it('hostDe tira o protocolo', () => {
    expect(hostDe('https://saideira-fabio-araujo.vercel.app')).toBe('saideira-fabio-araujo.vercel.app')
  })
})
