# Design da vitrine

A fonte da verdade é o **[DESIGN.md](../DESIGN.md)** na raiz: tokens (cores,
letra, cantos, espaços, movimento, componentes) no formato do Google Labs e as
regras de uso, seguindo o Liquid Glass da Apple. `src/estilo/tokens.css`
espelha os valores de lá. Este arquivo fica com o que é de implementação.

## Em uma frase

Preto neutro, conteúdo sólido, vidro só na camada de controle (barra do topo e
folha de detalhes). A única cor da página são as telas dos apps.

## 60 fps

Regra: **só `transform` e `opacity` animam.** O resto é pintado uma vez.

| Peça | Como fica barata |
| --- | --- |
| fundo | um degradê cinza parado e grão de filme; nada anima |
| cartões | superfície sólida, sem `backdrop-filter`: rolar a página não recalcula desfoque |
| barra do topo e folha | `backdrop-filter` de verdade (vidro regular), mas em área pequena ou parada |
| entrada dos cartões | animação guiada pela rolagem (`animation-timeline: view()`), zero JS |
| bolinhas de status | pulso em `transform`/`opacity` |

### Modo leve (`src/desempenho.ts`)

Liga sozinho quando o navegador desenha sem placa de vídeo (WebGL por
SwiftShader / "Microsoft Basic Render Driver" / llvmpipe), quando a mediana
dos quadros passa de ~22 ms nos primeiros 1,5 s, ou com
`prefers-reduced-transparency`. Troca o vidro por superfície sólida e para o
pulso. Forçar pra testar: `?modo=leve` ou `?modo=pleno`.

## Acessibilidade

- Cartão inteiro clicável por um link esticado com `aria-label`;
- foco visível; "pular pros projetos" (acompanha a língua);
- folha em `<dialog>` (foco preso, Esc fecha) e o foco volta pro cartão;
- `prefers-reduced-motion` desliga os deslocamentos;
- `prefers-reduced-transparency` e `prefers-contrast: more` trocam o vidro
  por sólido (e engrossam as bordas no segundo caso);
- bolinhas com `aria-label` do estado e "lento/fora do ar" escrito ao lado;
  contagem no topo com `aria-live`.

## Textos

Português por padrão, inglês pelo botão EN (ou `?lang=en`, ou navegador em
inglês). Na tela não aparecem as palavras "portfólio" nem "deploy".
