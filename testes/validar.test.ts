import { describe, expect, it } from 'vitest'
import type { Projeto } from '../nucleo/tipos.ts'
import { validarConjunto, validarProjeto } from '../nucleo/validar.ts'

const bom = (): Record<string, unknown> => ({
  slug: 'danfe',
  nome: 'DANFE',
  frase: { pt: 'Racha a conta', en: 'Splits the tab' },
  descricao: 'Um parágrafo.',
  tipo: 'subdominio',
  subdominio: 'danfe',
  vercel: { projeto: 'danfe' },
  status: 'beta',
  ano: 2026,
  stack: ['TypeScript'],
  cor: '#f5a524',
  ordem: 1,
})

const campos = (o: unknown, pasta?: string) => validarProjeto(o, pasta).map((p) => p.campo)

describe('validarProjeto', () => {
  it('aceita um projeto completo', () => {
    expect(validarProjeto(bom(), 'danfe')).toEqual([])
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

describe('validarHub', () => {
  const hubBom = () => ({
    nome: 'Fabio Araujo',
    url: 'https://fabio-araujo.vercel.app',
    vercel: { time: 'fabio-410b', projeto: 'fabio-araujo' },
    subdominios: { modelo: '{slug}-fabio-araujo.vercel.app', dominioProprio: null },
    github: 'https://github.com/x',
    linkedin: 'https://linkedin.com/in/x',
    email: 'a@b.c',
  })

  it('aceita o hub certo, com ou sem domínio próprio', async () => {
    const { validarHub } = await import('../nucleo/validar.ts')
    expect(validarHub(hubBom())).toEqual([])
    expect(validarHub({ ...hubBom(), subdominios: { modelo: '{slug}-x.vercel.app', dominioProprio: 'fabioaraujo.dev' } })).toEqual([])
  })

  it('aponta modelo sem {slug}, domínio torto e url sem https', async () => {
    const { validarHub } = await import('../nucleo/validar.ts')
    const r = validarHub({ ...hubBom(), url: 'http://x', subdominios: { modelo: 'fixo.vercel.app', dominioProprio: 'Não é domínio' } })
    expect(r.map((p) => p.campo)).toEqual(expect.arrayContaining(['url', 'subdominios.modelo', 'subdominios.dominioProprio']))
  })
})

describe('apelidos', () => {
  it('aceita slugs antigos e recusa inválidos ou reservados', () => {
    expect(campos({ ...bom(), apelidos: ['nome-antigo'] })).toEqual([])
    expect(campos({ ...bom(), apelidos: ['Nome Antigo', 'api'] })).toEqual(expect.arrayContaining(['apelidos[0]', 'apelidos[1]']))
  })

  it('apelido não pode bater com o slug de outro projeto', () => {
    const a = { ...bom(), slug: 'danfe', subdominio: 'danfe', apelidos: ['saideira'] } as unknown as Projeto
    const b = { ...bom(), slug: 'saideira', subdominio: 'outro' } as unknown as Projeto
    expect(validarConjunto([a, b]).length).toBe(1)
  })
})

describe('deploy.preparar e deploy.extras', () => {
  it('só valem com pastaEstatica', () => {
    expect(campos({ ...bom(), pastaLocal: '../x', deploy: { pastaEstatica: '.', preparar: ['a'], extras: 'extras' } })).toEqual([])
    expect(campos({ ...bom(), pastaLocal: '../x', deploy: { comandos: ['a'], preparar: ['b'] } })).toContain('deploy')
    expect(campos({ ...bom(), pastaLocal: '../x', deploy: { pastaEstatica: '.', extras: '../fora' } })).toContain('deploy.extras')
  })
})

describe('drive (ponte do Google Drive)', () => {
  it('aceita drive com login', () => {
    expect(validarProjeto({ ...bom(), login: true, drive: true })).toEqual([])
  })

  it('drive sem login, ou que não é booleano, é recusado', () => {
    expect(campos({ ...bom(), drive: true })).toEqual(['drive'])
    expect(campos({ ...bom(), login: false, drive: true })).toEqual(['drive'])
    expect(campos({ ...bom(), login: true, drive: 'sim' })).toEqual(['drive'])
  })
})
