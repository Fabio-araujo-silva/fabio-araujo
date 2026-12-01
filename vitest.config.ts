import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['testes/**/*.test.ts'],
    // no Windows o pool de forks às vezes trava; threads é estável
    pool: 'threads',
    // folga pra máquina ocupada (o Windows com várias sessões abertas)
    testTimeout: 20_000,
  },
})
