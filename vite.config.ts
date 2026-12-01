import { defineConfig, type Plugin } from 'vite'
import { checarTodos } from './nucleo/saude.ts'
import { lerRegistro } from './scripts/lib/registro.ts'

/**
 * No `npm run dev` não existe função da Vercel: este plugin responde
 * /api/status com o mesmo código da função (api/status.ts).
 */
function statusNoDev(): Plugin {
  return {
    name: 'status-no-dev',
    configureServer(server) {
      server.middlewares.use('/api/status', async (_req, res) => {
        const { projetos } = lerRegistro()
        const saude = await checarTodos(projetos.map((p) => ({ slug: p.slug, url: p.saude?.url ?? p.urlFinal })))
        res.setHeader('content-type', 'application/json; charset=utf-8')
        res.end(JSON.stringify({ atualizadoEm: new Date().toISOString(), projetos: saude }))
      })
    },
  }
}

export default defineConfig({
  plugins: [statusNoDev()],
  server: { port: 5230, strictPort: true },
  preview: { port: 5231, strictPort: true },
  build: {
    target: 'es2022',
    sourcemap: false,
    cssMinify: true,
    // nada inline: a CSP da vitrine não libera script/estilo embutido
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
  },
})
