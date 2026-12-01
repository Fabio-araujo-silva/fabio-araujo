import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['testes/**/*.test.ts'],
    // no Windows o pool de forks às vezes trava; threads é estável
    pool: 'threads',
  },
})
