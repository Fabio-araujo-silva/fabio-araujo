<h1 align="center">fabio-araujo</h1>

<p align="center">
  <a href="https://fabio-araujo.vercel.app"><b>fabio-araujo.vercel.app</b></a><br />
  Os projetos que eu fiz e estão no ar, cada um no seu endereço.
</p>

<p align="center">
  <a href="https://fabio-araujo.vercel.app"><img src="public/og.png" alt="A vitrine: Fabio Araujo, construo coisas que as pessoas usam e deixo no ar." width="720" /></a>
</p>

## No ar

| Projeto | Endereço | O que faz |
| --- | --- | --- |
| **DANFE** | [danfe-fabio-araujo.vercel.app](https://danfe-fabio-araujo.vercel.app) | Racha a conta do boteco: foto da comanda, cada um no que consumiu, Pix no zap |
| **amigo secreto 2** | [amigo-secreto-2-fabio-araujo.vercel.app](https://amigo-secreto-2-fabio-araujo.vercel.app) | Amigo secreto em que ninguém, nem o servidor, descobre quem tirou quem |
| **HSK Simulados** | [hsk-fabio-araujo.vercel.app](https://hsk-fabio-araujo.vercel.app) | Simulados do HSK 1–3 e HSKK só com provas oficiais e áudio original |
| **mybandecopal** | [bandejao-fabio-araujo.vercel.app](https://bandejao-fabio-araujo.vercel.app) | Cardápio do bandejão da USP com calorias e macros |
| **passinho.** | [passinho-fabio-araujo.vercel.app](https://passinho-fabio-araujo.vercel.app) | Jogo de dança que aprende a coreografia de qualquer vídeo e dá nota pela webcam |

Atalho pra mandar: `fabio-araujo.vercel.app/ir/<projeto>`.

## Como funciona

Cada projeto é uma pasta com um manifesto, `projetos/<slug>/projeto.json`, que
diz o que ele é, onde está o código, como publica, que banco usa e qual o
endereço. Desse arquivo saem a vitrine, o subdomínio na Vercel, a checagem de
saúde e a capa.

```bash
npm install
npm run dev                         # vitrine em http://localhost:5230
npm run validar                     # confere todos os manifestos
npm run novo -- <slug> --nome "X"   # projeto novo a partir do modelo
npm run publicar-projeto <slug>     # publica o projeto e liga <sub>-fabio-araujo.vercel.app
npm run capturas -- <slug>          # tira a capa (tela de celular)
npm run saude                       # quem está de pé agora
npm run publicar                    # publica a vitrine
npm test                            # testes
```

A vitrine é Vite + TypeScript sem framework (≈10 KB de JS gzip), pré-renderizada,
com CSP fechada e uma função só (`/api/status`, as bolinhas verdes). O vidro
líquido segura 60 fps: só `transform` e `opacity` animam, e um governador liga o
modo leve sozinho em computador sem placa de vídeo.

## Documentação

- [AGENTS.md](AGENTS.md): o guia pra quem (ou qual LLM) chegar no repositório
- [docs/novo-projeto.md](docs/novo-projeto.md): pôr um projeto novo no ar, do zero
- [docs/bancos.md](docs/bancos.md): qual banco usar e como conectar
- [docs/login.md](docs/login.md): login com Google em qualquer projeto, pela vitrine
- [docs/dominios.md](docs/dominios.md): endereços e domínio próprio
- [docs/arquitetura.md](docs/arquitetura.md): como as peças se encaixam e por quê
- [docs/design.md](docs/design.md): vidro líquido a 60 fps
- [docs/operacao.md](docs/operacao.md): quando algum projeto sai do ar

## Licença

Código sob [MIT](LICENSE). Os projetos listados têm repositório e licença próprios.
