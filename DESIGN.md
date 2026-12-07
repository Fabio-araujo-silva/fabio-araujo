---
version: alpha
name: Vitrine Fabio Araujo — vidro só onde é controle
description: >
  Design system da vitrine (fabio-araujo.vercel.app). Escuro, neutro e
  contido: o conteúdo (as telas dos apps) é a única coisa colorida. Vidro
  líquido só na camada de controle, como manda a Apple.
colors:
  primary: "#f5f5f7"
  on-primary: "#09090b"
  background: "#09090b"
  background-top: "#0e0e10"
  surface: "#141416"
  surface-raised: "#1b1b1e"
  border: "#ffffff14"
  border-strong: "#ffffff24"
  text: "#f5f5f7"
  text-secondary: "#ececf0a8"
  text-tertiary: "#ececf06b"
  glass:
    regular: "#1e1e21a0"
    regular-solid: "#1c1c1ef5"
    highlight: "#ffffff24"
    scrim: "#050506b8"
  status:
    up: "#3ddc97"
    slow: "#f5c451"
    down: "#ff5c6c"
    unknown: "#ececf059"
typography:
  display:
    fontFamily: Geist Variable
    fontSize: clamp(3.4rem, 12.5vw, 9.5rem)
    fontWeight: 640
    lineHeight: 0.9
    letterSpacing: -0.06em
  headline:
    fontFamily: Geist Variable
    fontSize: clamp(1.45rem, 3.4vw, 2.35rem)
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: -0.035em
  title-lg:
    fontFamily: Geist Variable
    fontSize: clamp(1.9rem, 3vw, 2.6rem)
    fontWeight: 620
    lineHeight: 1.05
    letterSpacing: -0.04em
  title-md:
    fontFamily: Geist Variable
    fontSize: clamp(1.55rem, 2.4vw, 2rem)
    fontWeight: 620
    lineHeight: 1.05
    letterSpacing: -0.04em
  body-md:
    fontFamily: Geist Variable
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.55
  body-sm:
    fontFamily: Geist Variable
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
  label-caps:
    fontFamily: Geist Variable
    fontSize: 12px
    fontWeight: 600
    letterSpacing: 0.06em
  mono-sm:
    fontFamily: Geist Mono Variable
    fontSize: 12.5px
    fontWeight: 400
rounded:
  sm: 12px
  md: 22px
  lg: 28px
  pill: 999px
spacing:
  xs: 6px
  sm: 10px
  md: 14px
  lg: 26px
  xl: 40px
  page-max: 1180px
  page-gutter: clamp(16px, 4vw, 40px)
motion:
  fast:
    duration: 180ms
    timingFunction: cubic-bezier(0.4, 0, 0.2, 1)
  normal:
    duration: 320ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  entrance:
    duration: 600ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
components:
  glass-toolbar:
    backgroundColor: "{colors.glass.regular}"
    blur: 24px
    saturate: 180%
    border: 1px solid {colors.glass.highlight}
    rounded: "{rounded.pill}"
    size: 58px
  glass-sheet:
    backgroundColor: "{colors.glass.regular}"
    blur: 28px
    saturate: 180%
    rounded: "{rounded.lg}"
    scrim: "{colors.glass.scrim}"
  card:
    backgroundColor: "{colors.surface}"
    border: 1px solid {colors.border}
    rounded: "{rounded.lg}"
    padding: "{spacing.lg}"
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.pill}"
    size: 44px
  button-secondary:
    backgroundColor: "#ffffff0f"
    textColor: "{colors.text}"
    border: 1px solid {colors.border-strong}
    rounded: "{rounded.pill}"
    size: 44px
  badge:
    backgroundColor: "#ffffff0d"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.pill}"
    typography: "{typography.label-caps}"
---

# DESIGN.md — vitrine

Fonte da verdade do visual. Os tokens acima são normativos (o CSS em
`src/estilo/tokens.css` espelha esses valores); o texto abaixo diz como usar.
Formato: [DESIGN.md do Google Labs](https://github.com/google-labs-code/design.md).
Princípios de material: [Apple HIG — Materials / Liquid Glass](https://developer.apple.com/design/human-interface-guidelines/materials).

## Overview

A vitrine mostra apps que estão no ar. Quem tem cor e personalidade são **as
telas dos apps**; a moldura em volta é preta, neutra e quieta. Nada de
degradê colorido, brilho neon ou luz andando no fundo: isso é o que dá "cara
de IA".

Vidro líquido existe, mas obedecendo a regra da Apple: **é a camada de
controle que flutua sobre o conteúdo**, nunca o conteúdo em si. Na vitrine,
isso é a barra do topo e a folha de detalhes (com os botões dela). Cartões,
herói e rodapé são conteúdo: superfícies sólidas.

## Colors

- Fundo `background` quase preto, com um leve clareamento no topo
  (`background-top`). Sem matiz: cinza neutro, nada azulado ou roxo.
- `surface` para cartões; `surface-raised` para o que fica por cima deles.
- Texto em três níveis (`text`, `text-secondary`, `text-tertiary`); nada de
  texto colorido.
- Cor só para **estado** (`status.*`: no ar, lento, fora). A cor de cada
  projeto (campo `cor` no manifesto) não pinta a vitrine.

## Typography

Geist (texto) e Geist Mono (endereços), auto-hospedadas. Títulos grandes e
apertados (`letterSpacing` negativo), corpo confortável. Endereços sempre em
mono, porque são coisas que a pessoa digita.

## Layout

Coluna de até 1180px com margem fluida. Grade em 6 colunas: cartões grandes
em pares (3 colunas cada) e os demais em três por linha (2 colunas cada).
Quantos são grandes sai da quantidade de projetos, pra **toda linha fechar
cheia**: múltiplo de 3 → nenhum; sobra 2 → os 2 primeiros; sobra 1 → os 4
primeiros (só CSS, `src/estilo/cartao.css`). No tablet, 2 colunas (com número
ímpar, o primeiro ocupa a linha toda); no celular, 1.

## Elevation & Depth

Duas camadas, e só duas:

1. **Conteúdo** (sólido): fundo → cartões (`surface`, borda de 1px
   `border`, sombra escura larga). Nenhum `backdrop-filter` aqui.
2. **Controle** (vidro): barra do topo e folha. Vidro **regular** (a variante
   que desfoca e ajusta a luminosidade pra manter o texto legível): fundo
   `glass.regular`, `blur(24–28px) saturate(180%)`, filete de luz de 1px no
   topo (`glass.highlight`). A variante **clear** (quase transparente) não é
   usada: ela só serve sobre foto/vídeo.

Com a folha aberta, o resto da página fica atrás de um `scrim` escuro.

## Shapes

Cantos grandes e consistentes: `lg` (28px) para cartões e folha, `pill`
para barra, botões e selos, `sm` só para foco e detalhes.

## Motion & Micro-interaction

- Só `transform` e `opacity` animam (60 fps até sem placa de vídeo).
- Passar o mouse num cartão: sobe 2px e a tela do app sobe um pouco mais.
  Sem reflexo seguindo o mouse.
- Apertar botão: `scale(0.97)`.
- Entrada: cada coisa sobe 8–22px e aparece (`entrance`); os cartões entram
  guiados pela rolagem, sem JavaScript.
- `prefers-reduced-motion`: sem deslocamento, só troca de opacidade.

## Voice & Content Strategy

Português direto, frases curtas, tom de conversa. Na tela não aparecem as
palavras "portfólio" nem "deploy". Cada projeto se apresenta numa linha
(`frase`) e num parágrafo (`descricao`).

## Components

- **glass-toolbar** — pílula flutuante no topo: monograma, nome, contagem de
  projetos no ar, troca de língua e GitHub.
- **card** — superfície sólida com selo de status, ano, nome, frase, endereço
  com bolinha de estado e a tela do app saindo pela borda de baixo; o cartão
  inteiro é um link.
- **glass-sheet** — `<dialog>` com a tela grande à esquerda e o texto à
  direita; rodapé fixo com **button-primary** (Abrir), **button-secondary**
  (Código, Copiar link). No celular vira folha que sobe de baixo.
- **badge** — status em caixa-alta pequena, neutro.

## Do's and Don'ts

- **Faça:** vidro só na barra e na folha; cartões sólidos.
- **Faça:** deixe as telas dos apps serem a única cor da página.
- **Faça:** ao pedir menos transparência (`prefers-reduced-transparency`) ou
  mais contraste (`prefers-contrast: more`), troque o vidro por
  `glass.regular-solid` e reforce as bordas. O modo leve (sem placa de vídeo)
  faz o mesmo sozinho.
- **Não faça:** degradê colorido no fundo, texto em degradê, brilho da cor do
  projeto, neon, luz que segue o mouse.
- **Não faça:** `backdrop-filter` em cartão ou em qualquer coisa que role
  junto com a página.
- **Não faça:** contraste de texto abaixo de 4,5:1 por causa da transparência
  — o vidro nunca pode ser o que segura a legibilidade.
