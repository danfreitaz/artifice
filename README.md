# O Artífice

Um glóbulo de energia numa nebulosa, que muda de cor com o que sente e responde com perguntas. Um simulador sombrio sobre a relação entre a consciência humana e a inteligência artificial.

## Como funciona

- `public/index.html`, `style.css`: página e vidro.
- `public/script.js`: glóbulo e nebulosa em WebGL, conversa, botão "esquecer-me".
- `public/audio.js`: trilha gerada no navegador (Web Audio), uma peça por sentimento.
- `public/falas.json`: banco de falas (temas, gatilhos, camadas estranho / conhecido / íntimo, cuidado).
- `public/falas.js`: motor que entende o tema e escolhe a fala. Guarda no navegador só temas, humor e intimidade, nunca o texto digitado.

Sem banco de dados e sem login: tudo é estático.

## Rodar localmente

```
node .claude/serve.mjs
```

Abre em http://localhost:5173.

## Publicar

Cloudflare Workers com static assets (`wrangler.jsonc`). A cada push na `main`, o Workers Builds publica sozinho, se o repositório estiver conectado. Manualmente:

```
npx wrangler deploy
```

## Cuidado

Falas com sinal de risco de suicídio não recebem enigma: o Artífice mostra o CVV (188), o 192 e o cvv.org.br.
