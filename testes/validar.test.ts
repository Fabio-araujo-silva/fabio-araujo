import { describe, expect, it } from 'vitest'
import type { Projeto } from '../nucleo/tipos.ts'
import { validarConjunto, validarProjeto } from '../nucleo/validar.ts'

const bom = (): Record<string, unknown> => ({
  slug: 'saideira',
  nome: 'Saideira',
  frase: { pt: 'Racha a conta', en: 'Splits the tab' },
  descricao: 'Um parágrafo.',
  tipo: 'subdominio',
  subdominio: 'saideira',
  vercel: { projeto: 'saideira' },
  status: 'beta',
  ano: 2026,
  stack: ['TypeScript'],
  cor: '#f5a524',
  ordem: 1,
})

const campos = (o: unknown, pasta?: string) => validarProjeto(o, pasta).map((p) => p.campo)

describe('validarProjeto', () => {
  it('aceita um projeto completo', () => {
    expect(validarProjeto(bom(), 'saideira')).toEqual([])
  })

  it('aceita link sem vercel', () => {
    const o: Record<string, unknown> = { ...bom(), tipo: 'link', url: 'https://hsk-simulados.vercel.app' }
    delete o.subdominio
    delete o.vercel
    expect(validarProjeto(o)).toEqual([])
  })

  it('não é objeto', () => {
    expect(campos([])).toEqual(['(raiz)'])
    expect(campos(null)).toEqual(['(raiz)'])
  })

  it('pega campo desconhecido', () => {
    expect(campos({ ...bom(), frasee: 'x' })).toContain('frasee')
  })

  it('slug precisa bater com a pasta e não pode ser reservado', () => {
    expect(campos(bom(), 'outra')).toContain('slug')
    expect(campos({ ...bom(), slug: 'api' })).toContain('slug')
    expect(campos({ ...bom(), slug: 'Sai Deira' })).toContain('slug')
  })

  it('subdominio exige rótulo e projeto da Vercel', () => {
    const o = bom()
    delete o.subdominio
    delete o.vercel
    expect(campos(o)).toEqual(expect.arrayContaining(['subdominio', 'vercel']))
  })

  it('link exige url https', () => {
    expect(campos({ ...bom(), tipo: 'link', url: 'http://x.com' })).toContain('url')
  })

  it('confere status, ano, stack, cor e ordem', () => {
    const r = campos({ ...bom(), status: 'online', ano: 26, stack: [], cor: 'laranja', ordem: '1' })
    expect(r).toEqual(expect.arrayContaining(['status', 'ano', 'stack', 'cor', 'ordem']))
  })

  it('confere textos bilíngues e destaques', () => {
    const r = campos({ ...bom(), frase: { pt: 'a' }, destaques: ['ok', { pt: 'x', en: '' }] })
    expect(r).toEqual(expect.arrayContaining(['frase', 'destaques[1]']))
  })

  it('banco postgres precisa dizer a variável de conexão', () => {
    expect(campos({ ...bom(), banco: { tipo: 'postgres', provedor: 'neon' } })).toContain('banco.env')
    expect(campos({ ...bom(), banco: { tipo: 'postgres', env: 'DATABASE_URL' } })).toEqual([])
    expect(campos({ ...bom(), banco: { tipo: 'mongo' } })).toContain('banco.tipo')
  })

  it('envs com nome em maiúsculas e descrição', () => {
    const r = campos({ ...bom(), envs: [{ nome: 'chave', segredo: 'sim', obrigatoria: true, descricao: '' }] })
    expect(r).toEqual(expect.arrayContaining(['envs[0].nome', 'envs[0].segredo', 'envs[0].descricao']))
  })

  it('deploy com lista de comandos', () => {
    expect(campos({ ...bom(), deploy: { comandos: 'npm run build' } })).toContain('deploy')
    expect(campos({ ...bom(), deploy: { comandos: ['a'], automatico: 'sim' } })).toContain('deploy.automatico')
  })

  it('capa é um nome de imagem', () => {
    expect(campos({ ...bom(), capa: '../fora.png' })).toContain('capa')
    expect(campos({ ...bom(), capa: 'capa.webp' })).toEqual([])
  })
})

describe('validarConjunto', () => {
  it('pega slug e subdomínio repetidos', () => {
    const a = bom() as unknown as Projeto
    const b = { ...bom(), slug: 'outro' } as unknown as Projeto
    const r = validarConjunto([a, b])
    expect(r).toHaveLength(1)
    expect(r[0]!.campo).toBe('outro.subdominio')
  })
})

describe('banco redis', () => {
  it('aceita redis e exige a variável de conexão', () => {
    expect(campos({ ...bom(), banco: { tipo: 'redis', provedor: 'upstash', env: 'KV_REST_API_URL' } })).toEqual([])
    expect(campos({ ...bom(), banco: { tipo: 'redis' } })).toContain('banco.env')
  })
})

describe('deploy estático', () => {
  it('aceita pastaEstatica sem comandos, desde que tenha pastaLocal', () => {
    expect(campos({ ...bom(), pastaLocal: '../x', deploy: { pastaEstatica: 'web', ignorar: ['teste'] } })).toEqual([])
    expect(campos({ ...bom(), deploy: { pastaEstatica: 'web' } })).toContain('pastaLocal')
  })

  it('recusa deploy sem comandos nem pastaEstatica', () => {
    expect(campos({ ...bom(), deploy: {} })).toContain('deploy')
    expect(campos({ ...bom(), pastaLocal: '../x', deploy: { pastaEstatica: 'web', ignorar: 'teste' } })).toContain('deploy.ignorar')
  })
})
