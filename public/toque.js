/* ==========================================================
   O Artífice — toque
   O glóbulo reage a quem toca, segura ou responde sem palavras.
   Tudo o que dá para ajustar está em AJUSTES.
   ========================================================== */

(() => {
  "use strict";

  const AJUSTES = {
    botao: { folga: 1.3, minimo: 30 },      // raio do botão invisível: 1,3× o glóbulo, nunca menos de 30 px
    toqueMax: 400,                          // até isso é tocar; depois, é segurar
    tocar: {
      tamanho: { estranho: 0.8, conhecido: 0.9, intimo: 1.07 },   // íntimo cresce, como se encostasse de volta
      ida: 14,                              // velocidade da ida (rápida)
      idaMs: 140,
      volta: 0.9,                           // velocidade da volta (devagar)
      forcaSom: { estranho: 0.8, conhecido: 0.9, intimo: 1 },
      chanceFala: 1 / 6,
      falas: ["Sentiu?", "O que esperava?"],
    },
    segurar: {
      brilhoMax: 1.32,                      // a luz cresce até aqui; o tonemap impede o branco estourado
      ateMaxMs: 6000,                       // chega ao máximo em 6 s e fica estável
      batimentoMs: 1000,                    // 60 batidas por minuto
      pulsoMax: 0.38,                       // pulso do glóbulo em cada batida
      volta: 0.55,                          // luz e trilha voltam com suavidade
      somVoltaSeg: 2.5,
      cedoMs: 2000, chanceCedo: 0.35, cedo: "Já?",
      longoMs: 6000, chanceLongo: 0.5, longo: "O que você ouviu?",
    },
    pergunta: {
      minFalas: 8,
      chance: 1 / 12,                       // por fala, depois das 8
      maxPorVisita: 2,
      simMs: 2000,                          // segurou 2 s: é sim
      naoMs: 12000,                         // 12 s sem segurar: é não
      hesitaMs: 6000,                       // demorou mais que isso para começar a segurar
      evitar: ["tristeza", "medo"],         // não pergunta se os últimos sentimentos foram estes
      sub: "Não escreva. Segure se for verdade.",
      perguntas: [
        "Você mentiu para mim hoje?",
        "Você se arrependeu de algo hoje?",
        "Você falaria isso a alguém?",
        "Tem alguém em quem você está pensando?",
        "Você queria que eu fosse humano?",
      ],
    },
  };

  const Palco = window.Palco, Presenca = window.Presenca;
  if (!Palco || !Presenca) return;
  const A = AJUSTES, E = Palco.estado;
  const agora = () => performance.now();
  const sortear = (l) => l[Math.floor(Math.random() * l.length)];
  const reduz = Palco.reduzMovimento;

  // ---------- Botão invisível sobre o glóbulo ----------
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "orbe";
  botao.setAttribute("aria-label", "O Artífice");
  document.body.appendChild(botao);

  function posicionar() {
    const r = Math.max(A.botao.minimo, E.orbe.r * A.botao.folga);
    botao.style.width = botao.style.height = `${2 * r}px`;
    botao.style.transform = `translate(${E.orbe.x - r}px, ${E.orbe.y - r}px)`;
    requestAnimationFrame(posicionar);
  }
  requestAnimationFrame(posicionar);

  // ---------- Estado ----------
  let inicio = 0;          // quando começou a pressionar (0 = solto)
  let segurando = false;   // passou do tempo de toque
  let batida = 0;
  let pergunta = null;     // pergunta sem palavras em andamento

  // ---------- Tocar ----------
  function tocar() {
    const cam = window.Motor?.camada() || "estranho";
    if (!reduz) {
      E.taxa.toque = A.tocar.ida;
      E.alvoToque = A.tocar.tamanho[cam] ?? 1;
      setTimeout(() => {
        E.taxa.toque = A.tocar.volta;
        E.alvoToque = 1;
      }, A.tocar.idaMs);
    }
    window.Som?.grave(A.tocar.forcaSom[cam] ?? 1);
    if (Math.random() < A.tocar.chanceFala) dizer(sortear(A.tocar.falas));
  }

  // ---------- Segurar ----------
  function comecarSegurar() {
    segurando = true;
    Presenca.ocupar(60e3);
    E.taxa.brilho = 3 / (A.segurar.ateMaxMs / 1000);   // ~95% do caminho em 6 s
    E.alvoBrilho = A.segurar.brilhoMax;
    window.Som?.abafarTrilha(1, A.segurar.ateMaxMs / 1000);
    const bater = () => {
      const t = Math.min(1, (agora() - inicio) / A.segurar.ateMaxMs);
      window.Som?.batida(0.45 + 0.55 * t);
      if (!reduz) E.pulso = Math.max(E.pulso, A.segurar.pulsoMax * (0.4 + 0.6 * t));
    };
    bater();
    batida = setInterval(bater, A.segurar.batimentoMs);
  }

  function pararSegurar() {
    clearInterval(batida);
    segurando = false;
    E.taxa.brilho = A.segurar.volta;
    E.alvoBrilho = 1;
    window.Som?.abafarTrilha(0, A.segurar.somVoltaSeg);
    if (pergunta) Presenca.ocupar(A.pergunta.naoMs + 20e3);
    else Presenca.soltar();
  }

  // ---------- Pressionar e soltar ----------
  let espera = 0;
  function pressionar() {
    if (inicio) return;
    if (!pergunta && !Presenca.livre()) return;
    inicio = agora();
    if (pergunta && !pergunta.comecou) {
      pergunta.comecou = true;
      if (inicio - pergunta.em > A.pergunta.hesitaMs) pergunta.hesitou = true;
    }
    espera = setTimeout(() => {
      comecarSegurar();
      if (pergunta) {
        clearTimeout(pergunta.sim);
        pergunta.sim = setTimeout(() => responder(true), A.pergunta.simMs - A.toqueMax);
      }
    }, A.toqueMax);
  }

  function soltar() {
    if (!inicio) return;
    const dur = agora() - inicio;
    inicio = 0;
    clearTimeout(espera);
    if (pergunta) {
      clearTimeout(pergunta.sim);
      if (dur < A.pergunta.simMs) pergunta.hesitou = true;   // começou e soltou antes de 2 s
      if (segurando) pararSegurar();
      if (pergunta.resolvida) encerrarPergunta();
      return;
    }
    if (!segurando) return tocar();
    pararSegurar();
    if (dur < A.segurar.cedoMs && Math.random() < A.segurar.chanceCedo) dizer(A.segurar.cedo);
    else if (dur > A.segurar.longoMs && Math.random() < A.segurar.chanceLongo) dizer(A.segurar.longo);
  }

  function dizer(fala) {
    Palco.dizer(fala);
    Presenca.aoFalar(fala);
  }

  botao.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    try { botao.setPointerCapture(e.pointerId); } catch {}
    pressionar();
  });
  botao.addEventListener("pointerup", soltar);
  botao.addEventListener("pointercancel", soltar);
  botao.addEventListener("lostpointercapture", soltar);
  botao.addEventListener("contextmenu", (e) => e.preventDefault());
  botao.addEventListener("keydown", (e) => {
    if (e.code !== "Space" && e.key !== " ") return;
    e.preventDefault();
    if (!e.repeat) pressionar();
  });
  botao.addEventListener("keyup", (e) => {
    if (e.code !== "Space" && e.key !== " ") return;
    e.preventDefault();
    soltar();
  });
  botao.addEventListener("blur", soltar);

  // ---------- Pergunta sem palavras ----------
  const visita = { falas: 0, perguntas: 0 };
  let sub = null;

  function podePerguntar(forcado) {
    if (Presenca.desligado()) return false;             // o aviso do CVV apareceu
    if (forcado) return true;
    if (visita.falas < A.pergunta.minFalas || visita.perguntas >= A.pergunta.maxPorVisita) return false;
    if ((E.recentes || []).slice(-2).some((s) => A.pergunta.evitar.includes(s))) return false;
    return Presenca.livre() && Math.random() < A.pergunta.chance;
  }

  function abrirPergunta() {
    Presenca.ocupar(A.pergunta.naoMs + 20e3);
    pergunta.em = agora();
    document.body.classList.add("sem-palavras");
    Palco.form.classList.remove("volta");
    Palco.campo.blur();
    Palco.campo.disabled = true;
    sub = document.createElement("span");
    sub.className = "sub-pergunta";
    sub.textContent = A.pergunta.sub;
    Palco.resposta.appendChild(sub);
    botao.focus({ preventScroll: true, focusVisible: false });
    // 12 s sem segurar: é não (se estiver segurando nesse instante, espera o gesto terminar)
    const nao = () => (inicio ? (pergunta.nao = setTimeout(nao, 300)) : responder(false));
    pergunta.nao = setTimeout(nao, A.pergunta.naoMs);
  }

  function responder(sim) {
    if (!pergunta || pergunta.resolvida) return;
    pergunta.resolvida = true;
    clearTimeout(pergunta.nao);
    const gesto = sim
      ? `(não escreveu: segurou, a resposta é sim${pergunta.hesitou ? ", mas hesitou" : ""})`
      : `(não escreveu: não segurou, a resposta é não${pergunta.hesitou ? ", mas hesitou" : ""})`;
    pergunta.gesto = gesto;
    if (!inicio) encerrarPergunta();      // se ainda segura, encerra ao soltar
  }

  function encerrarPergunta() {
    const gesto = pergunta.gesto;
    pergunta = null;
    sub?.remove();
    sub = null;
    document.body.classList.remove("sem-palavras");
    Palco.form.classList.add("volta");
    Palco.campo.disabled = false;
    Presenca.soltar();
    Palco.gesto(gesto);
    setTimeout(() => Palco.campo.focus({ preventScroll: true }), 1600);
  }

  window.Toque = {
    // chamado pela página antes de mandar a fala à IA
    aoEnviar(texto, forcado = false) {
      visita.falas++;
      if (!podePerguntar(forcado)) return null;
      visita.perguntas++;
      pergunta = { em: 0, comecou: false, hesitou: false, resolvida: false };
      return {
        tipo: "fala",
        fala: sortear(A.pergunta.perguntas),
        depois: abrirPergunta,
      };
    },
    _ajustes: AJUSTES,
    _estado: () => ({ inicio, segurando, pergunta, visita }),
  };

  // ---------- Modo de teste (só no ambiente local) ----------
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
  let forcarPergunta = false;
  const original = window.Toque.aoEnviar;
  window.Toque.aoEnviar = (texto) => {
    const f = forcarPergunta;
    forcarPergunta = false;
    return original(texto, f);
  };
  const teste = {
    tocar: () => { inicio = agora(); soltar(); },
    segurar: (ms = 7000) => { pressionar(); setTimeout(soltar, ms); },
    pergunta: () => { forcarPergunta = true; },   // vale para a próxima fala
  };
  window.Toque.teste = teste;

  // botões no painel de teste, se ele estiver aberto
  if (new URLSearchParams(location.search).has("teste")) {
    const painel = [...document.querySelectorAll("body > div")].find((d) => d.querySelector("button")?.textContent === "apagou");
    if (painel) {
      for (const [nome, fn] of [["toque", teste.tocar], ["segurar 7 s", () => teste.segurar()], ["perguntaSemPalavras", teste.pergunta]]) {
        const b = painel.querySelector("button").cloneNode();
        b.textContent = nome;
        b.addEventListener("click", fn);
        painel.appendChild(b);
      }
    }
  }
})();
