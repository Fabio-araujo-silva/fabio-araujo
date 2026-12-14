Leia o [AGENTS.md](AGENTS.md): ele é o guia completo deste repositório (o que é,
mapa, como pôr projeto novo no ar, bancos e regras).

Resumo das regras que mais importam:

- Commits só em nome do Fabio, sem co-autoria nem marca de IA, um por mudança.
- `projetos/<slug>/projeto.json` é a única fonte de verdade de cada projeto.
- hsk-simulados fica em hsk-fabio-araujo.vercel.app (o antigo hsk-simulados.vercel.app foi removido em 13/12/2026); trocar o endereço exige mudar também o Supabase.
- Nenhum valor de segredo no repositório; recurso novo na nuvem só com o Fabio autorizando.
- Claude e ElevenLabs têm chave UNIVERSAL (`.env.chaves`, fora do git): projeto novo lista o nome em `envs` e roda `npm run chaves -- --aplicar <slug>`.
- Responder em português do Brasil.
