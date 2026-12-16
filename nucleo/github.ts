/**
 * O mínimo da API de conteúdo do GitHub pra ler e gravar UM arquivo de texto
 * na main. Gravar = um commit, feito em nome do dono do token (o Fabio), e a
 * Vercel publica o push sozinha.
 *
 * Token: fine-grained, só no repositório da vitrine, permissão
 * "Contents: Read and write". Variável FA_GITHUB_TOKEN (docs/ordem.md).
 */

export interface ConfigGithub {
  token: string
  /** "dono/repositorio" */
  repo: string
  /** ramo onde ler e gravar (main) */
  ramo: string
}

export class ErroDoGithub extends Error {
  readonly status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.status = status
  }
}

function cabecalhos(g: ConfigGithub): Record<string, string> {
  return {
    authorization: `Bearer ${g.token}`,
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
    'user-agent': 'vitrine-fabio-araujo',
  }
}

function enderecoDo(g: ConfigGithub, caminho: string): string {
  return `https://api.github.com/repos/${g.repo}/contents/${caminho.split('/').map(encodeURIComponent).join('/')}`
}

/** Explica o status do GitHub em português (o painel mostra isso). */
export function explicarStatus(status: number): string {
  if (status === 401) return 'O GitHub recusou o token (FA_GITHUB_TOKEN venceu ou foi apagado).'
  if (status === 403) return 'O token do GitHub não pode mexer nesse repositório (falta "Contents: Read and write").'
  if (status === 404) return 'O GitHub não achou o repositório (confira FA_GITHUB_REPO e o acesso do token).'
  if (status === 409 || status === 422) return 'O arquivo mudou no GitHub enquanto você salvava.'
  return `O GitHub respondeu ${status}.`
}

/** Lê o arquivo no ramo. null = não existe. */
export async function lerArquivoDoGithub(g: ConfigGithub, caminho: string, f: typeof fetch = fetch): Promise<{ texto: string; sha: string } | null> {
  const r = await f(`${enderecoDo(g, caminho)}?ref=${encodeURIComponent(g.ramo)}`, { headers: cabecalhos(g), cache: 'no-store' })
  if (r.status === 404) {
    // 404 também é "repositório não existe / token sem acesso": só é "arquivo não existe" se o repositório responde
    const repo = await f(`https://api.github.com/repos/${g.repo}`, { headers: cabecalhos(g), cache: 'no-store' })
    if (repo.ok) return null
    throw new ErroDoGithub(repo.status, explicarStatus(repo.status))
  }
  if (!r.ok) throw new ErroDoGithub(r.status, explicarStatus(r.status))
  const j = (await r.json()) as { content?: string; encoding?: string; sha?: string }
  if (typeof j.content !== 'string' || typeof j.sha !== 'string') throw new ErroDoGithub(502, 'O GitHub mandou um arquivo sem conteúdo.')
  return { texto: Buffer.from(j.content, 'base64').toString('utf8'), sha: j.sha }
}

/** Grava (cria ou troca) o arquivo no ramo: um commit. Devolve o sha do commit. */
export async function gravarArquivoNoGithub(
  g: ConfigGithub,
  caminho: string,
  texto: string,
  o: { mensagem: string; sha: string | null },
  f: typeof fetch = fetch,
): Promise<{ commit: string }> {
  const corpo: Record<string, string> = { message: o.mensagem, content: Buffer.from(texto, 'utf8').toString('base64'), branch: g.ramo }
  if (o.sha) corpo.sha = o.sha
  const r = await f(enderecoDo(g, caminho), {
    method: 'PUT',
    headers: { ...cabecalhos(g), 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  })
  if (!r.ok) throw new ErroDoGithub(r.status, explicarStatus(r.status))
  const j = (await r.json()) as { commit?: { sha?: string } }
  return { commit: j.commit?.sha ?? '' }
}
