import { readFileSync, writeFileSync } from 'node:fs'
import type { IncomingMessage } from 'node:http'
import { extname, join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { ARQUIVO_DA_ORDEM, conferirNovaOrdem, juntarComOArquivo, lerListaDaOrdem, textoDaOrdem } from './nucleo/ordem.ts'
import { checarTodos } from './nucleo/saude.ts'
import type { EstadoDoPainel } from './nucleo/servico-admin.ts'
import { texto } from './nucleo/textos.ts'
import { lerRegistro, RAIZ } from './scripts/lib/registro.ts'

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
 * O painel (admin.html) no `npm run dev`: sem Google nem GitHub. Quem entra é
 * o dono do hub.config.json (?como=ninguem ou ?como=outro na página simula os
 * outros casos) e salvar grava o projetos/ordem.json LOCAL, que já vale como
 * "no ar" (o registro relê a cada pedido).
 */
function painelNoDev(): Plugin {
  const corpoDe = async (req: IncomingMessage) => {
    const partes: Buffer[] = []
    for await (const parte of req as AsyncIterable<Buffer>) partes.push(parte)
    return Buffer.concat(partes).toString('utf8')
  }
  return {
    name: 'painel-no-dev',
    configureServer(server) {
      server.middlewares.use('/api/admin/ordem', async (req, res) => {
        const responder = (status: number, corpo: unknown) => {
          res.statusCode = status
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify(corpo))
        }
        const como = new URL(req.url ?? '/', 'http://x').searchParams.get('como')
        const { hub, projetos } = lerRegistro()
        if (como === 'ninguem') return responder(401, { erro: 'entrar' })
        if (como === 'outro') return responder(403, { erro: 'conta', email: 'outra.pessoa@gmail.com' })
        const slugs = projetos.map((p) => p.slug)
        if (req.method === 'POST') {
          const conferida = conferirNovaOrdem((JSON.parse(await corpoDe(req)) as { ordem?: unknown }).ordem, slugs)
          if (!conferida.ok) return responder(400, { erro: 'ordem', mensagem: conferida.erro })
          let doArquivo: string[] = []
          try {
            doArquivo = lerListaDaOrdem(readFileSync(join(RAIZ, ARQUIVO_DA_ORDEM), 'utf8'))
          } catch {
            // sem arquivo (ou estragado): começa do zero
          }
          writeFileSync(join(RAIZ, ARQUIVO_DA_ORDEM), textoDaOrdem(juntarComOArquivo(conferida.lista, doArquivo)))
          return responder(200, { salva: conferida.lista, commit: '' })
        }
        const estado: EstadoDoPainel = {
          eu: { email: hub.email, nome: hub.nome },
          projetos: projetos.map((p) => ({
            slug: p.slug,
            nome: texto(p.nome, 'pt'),
            host: p.host,
            capa: p.capa ? `/capas/${p.slug}${extname(p.capa)}` : null,
            tipo: p.tipo,
            status: p.status,
          })),
          salva: slugs,
          noAr: slugs,
          podeSalvar: true,
          aviso: 'Modo dev: salvar grava o projetos/ordem.json local (sem commit).',
        }
        responder(200, estado)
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
  plugins: [statusNoDev(), painelNoDev(), preloadDaFonte()],
  server: { port: 5230, strictPort: true },
  preview: { port: 5231, strictPort: true },
  build: {
    target: 'es2022',
    sourcemap: false,
    cssMinify: true,
    // nada inline: a CSP da vitrine não libera script/estilo embutido
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    // duas páginas: a vitrine e o painel do dono
    rolldownOptions: { input: { vitrine: join(RAIZ, 'index.html'), painel: join(RAIZ, 'admin.html') } },
  },
})
