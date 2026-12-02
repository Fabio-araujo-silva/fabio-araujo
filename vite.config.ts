import { defineConfig, type Plugin } from 'vite'
import { checarTodos } from './nucleo/saude.ts'
import { lerRegistro } from './scripts/lib/registro.ts'

/**
 * No `npm run dev` não existe função da Vercel: este plugin responde
 * /api/status com o mesmo código da função (funcoes/status.ts).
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

/**
 * Pré-carrega a Geist (latin) no <head>: o nome grande aparece já na letra
 * certa, sem trocar de fonte no meio (o arquivo tem hash, então o nome só se
 * sabe depois do build).
 */
function preloadDaFonte(): Plugin {
  return {
    name: 'preload-da-fonte',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const fontes = Object.keys(ctx.bundle ?? {}).filter((f) => /geist-latin-wght-normal-[\w-]+\.woff2$/.test(f))
        return fontes.map((f) => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${f}`, crossorigin: '' },
          injectTo: 'head' as const,
        }))
      },
    },
  }
}

export default defineConfig({
  plugins: [statusNoDev(), preloadDaFonte()],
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
