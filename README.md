# O Artífice

Um glóbulo de energia numa nebulosa, que muda de cor com o que sente e responde com perguntas. Um simulador sombrio sobre a relação entre a consciência humana e a inteligência artificial.

## Como funciona

- `public/index.html`, `style.css`: página e vidro.
- `public/script.js`: glóbulo e nebulosa em WebGL, conversa, botão "esquecer-me".
- `public/audio.js`: trilha gerada no navegador (Web Audio), uma peça por sentimento.
- `public/falas.json`: banco de falas (temas, gatilhos, camadas estranho / conhecido / íntimo, cuidado).
- `public/falas.js`: checagem de cuidado, intimidade e humor. Guarda no navegador só temas, humor e intimidade, nunca o texto digitado.
- `public/presenca.js`: comportamento próprio do Artífice (reage quando a pessoa apaga, demora, sai da aba, xinga), com falas locais que não gastam a IA. Tempos, chances e falas ficam no objeto `AJUSTES`, no topo. No ambiente local, abra `/?teste` para disparar cada evento.
- `public/toque.js`: o glóbulo reage ao toque (tocar, segurar) e às vezes faz uma pergunta que se responde segurando. Ajustes no topo; no `/?teste` local há botões para cada um.
- `src/index.js`: Worker com `POST /api/falar`. Manda as últimas 12 falas à IA da Cloudflare (Workers AI, modelo Gemma 4 26B A4B) e devolve `{ fala, sentimento }`.
- `src/personagem.txt`: o prompt do Artífice. Edite este arquivo para mudar o jeito dele falar.

## Privacidade

O que a pessoa digita é enviado à IA da Cloudflare para gerar a pergunta, mas **o site não guarda esse texto**: não há banco de dados nem registro das conversas. O histórico vive só na memória da aba e some ao fechar ou ao clicar em "esquecer-me". No navegador ficam apenas temas, humor, intimidade e a contagem de algumas expressões (só os números). A página avisa: "o que você diz é lido por uma IA".

Sem login.

## Rodar localmente

```
npx wrangler dev --port 5173
```

Abre em http://localhost:5173. A IA roda na conta da Cloudflare mesmo em desenvolvimento (precisa de `wrangler login`). Para ver só o visual, sem a IA: `node .claude/serve.mjs`.

## Limites

- Até 15 pedidos por minuto por visitante e 280 caracteres por fala.
- Se a IA falhar, demorar mais de 10 s ou a cota grátis do dia acabar, o Artífice diz: "Cansei. Volta mais tarde?"

## Publicar

Cloudflare Workers com static assets (`wrangler.jsonc`). A cada push na `main`, o Workers Builds publica sozinho, se o repositório estiver conectado. Manualmente:

```
npx wrangler deploy
```

## Cuidado

Falas com sinal de risco de suicídio não recebem enigma: o Artífice mostra o CVV (188), o 192 e o cvv.org.br. A checagem por gatilhos (`public/falas.json`, seção `cuidado`) roda no navegador antes de qualquer envio e de novo no Worker. Se a IA perceber risco que os gatilhos não pegaram, o Worker devolve o mesmo aviso.
