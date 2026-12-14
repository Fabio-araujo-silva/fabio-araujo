import { describe, expect, it } from 'vitest'
import { CHAVES_UNIVERSAIS, chavesDoProjeto, gravarNoDotenv, lerDotenv } from '../nucleo/chaves.ts'

describe('chaves universais', () => {
  it('são a do Claude e a da ElevenLabs', () => {
    expect(CHAVES_UNIVERSAIS.map((c) => c.nome)).toEqual(['ANTHROPIC_API_KEY', 'ELEVENLABS_API_KEY'])
  })

  it('o projeto usa as que lista em envs', () => {
    const envs = [
      { nome: 'DATABASE_URL', segredo: true, obrigatoria: true, descricao: '' },
      { nome: 'ELEVENLABS_API_KEY', segredo: true, obrigatoria: false, descricao: '' },
    ]
    expect(chavesDoProjeto({ envs })).toEqual(['ELEVENLABS_API_KEY'])
    expect(chavesDoProjeto({})).toEqual([])
  })

  it('lê e grava .env sem mexer no resto', () => {
    expect(lerDotenv('# x\nA=1\nB="dois"\n').get('B')).toBe('dois')
    expect(gravarNoDotenv('A=1\nB=2\n', 'B', '3')).toBe('A=1\nB=3\n')
    expect(gravarNoDotenv('A=1', 'C', '$x')).toBe('A=1\nC=$x\n')
    expect(gravarNoDotenv('', 'C', '9')).toBe('C=9\n')
  })
})
