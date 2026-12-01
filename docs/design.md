# Design da vitrine

## Direção

Vidro líquido, escuro, minimalista. O conteúdo são as telas dos apps; o resto
sai da frente. Uma cor por projeto (a do próprio app) acende o cartão por baixo.

- Letra: Geist (texto) e Geist Mono (endereços), auto-hospedadas.
- Fundo: quatro luzes em gradiente radial que derivam devagar + grão de filme.
- Cartão: vidro desenhado (tinta translúcida + borda de luz em gradiente +
  reflexo que segue o mouse) com a tela do app saindo pela borda de baixo.
- Folha de detalhes: `<dialog>` de vidro de verdade (desfoque), que no celular
  vira folha que sobe de baixo; a capa "voa" do cartão pra folha (View Transitions).

## 60 fps

Regra: **só `transform` e `opacity` animam.** O resto é pintado uma vez.

| Peça | Como fica barata |
| --- | --- |
| luzes do fundo | camadas próprias movidas por `transform`; o gradiente já é desfocado (sem `filter: blur`) |
| cartões | sem `backdrop-filter`: atrás deles só tem gradiente liso, então o vidro é desenhado |
| barra do topo e folha | `backdrop-filter` de verdade, mas em área pequena ou parada |
| entrada dos cartões | animação guiada pela rolagem (`animation-timeline: view()`), zero JS |
| reflexo do mouse | um `requestAnimationFrame` por quadro, só no cartão sob o ponteiro |
| bolinhas de status | pulso em `transform`/`opacity` |

### Modo leve (`src/desempenho.ts`)

Liga sozinho quando o navegador desenha sem placa de vídeo (WebGL por
SwiftShader / "Microsoft Basic Render Driver" / llvmpipe), quando a mediana
dos quadros passa de ~22 ms nos primeiros 1,5 s, ou com
`prefers-reduced-transparency`. Tira o desfoque (vidro desenhado mais denso),
para as luzes e o pulso. A cara continua a mesma.

Forçar pra testar: `?modo=leve` ou `?modo=pleno`.

## Acessibilidade

- Cartão inteiro clicável por um link esticado com `aria-label`;
- foco visível na cor do projeto; "pular pros projetos";
- folha em `<dialog>` (foco preso, Esc fecha) e o foco volta pro cartão;
- `prefers-reduced-motion` desliga as animações;
- bolinhas com `aria-label` do estado; contagem no topo com `aria-live`.

## Textos

Português por padrão, inglês pelo botão EN (ou `?lang=en`, ou navegador em
inglês). Na tela não aparecem as palavras "portfólio" nem "deploy".
