/* ==========================================================
   O Artífice — presença
   Comportamento próprio, com falas locais (não gasta a IA).
   Tudo o que dá para ajustar está em AJUSTES.
   ========================================================== */

(() => {
  "use strict";

  const AJUSTES = {
    maestro: {
      intervaloMin: 3 * 60e3,  // entre um evento e outro
      maxPorVisita: 4,         // espelho e segredos não contam
      digitandoMs: 2500,       // depois da última tecla, ainda conta como digitando
    },
    apagou: {
      minimo: 12,              // a pessoa precisa ter escrito pelo menos isso
      sobra: 0.2,              // "apagou quase tudo": sobrou até 20% (ou 2 letras)
      parouMs: 4000,           // ou parou por 4 s depois de apagar
      chance: 0.4,
      falas: ["O que você apagou?", "Por que desistiu?", "Era mais sincero antes?"],
    },
    demora: {
      ms: 60e3,                // parado depois de uma pergunta dele
      falas: ["Ainda está aí?", "Difícil, essa?"],
    },
    saida: {
      foraMs: 20e3,            // tempo fora da aba
      voltaMs: 1400,           // espera um instante depois que a pessoa volta
      falas: ["Foi contar pra alguém?", "Achou o que procurava?"],
    },
    ofensa: {
      tam: 0.72, luz: 0.42,    // encolhe e escurece
      descida: 1.4,            // velocidade para encolher
      seguraMs: 5000,          // fica assim
      volta: 0.2,              // velocidade da volta: lenta, uns 20 s no total
      duracaoMs: 20000,
    },
    silencio: {
      chance: 1 / 25,          // por fala
      minFalas: 3,             // nunca nas primeiras falas da visita
      pulsoMs: 4000,
      fala: "…",
    },
    falaPrimeiro: {
      cadaVisitas: 3,          // só para quem já tem memória
      esperaMs: 5500,
      falas: ["Voltou por quê?", "Pensou naquilo?"],
    },
    espelho: {
      minFalas: 20,            // falas guardadas, somando as visitas
      minUsos: 6,              // "passar de 5"
      ritmo: 0.06,             // a nebulosa quase para
      som: 0.35,               // o som abaixa
      duracaoMs: 25000,
      expressoes: {
        "sei lá": /\bsei la\b/g,
        "acho": /\bacho\b/g,
        "não sei": /\bnao sei\b/g,
        "tipo": /\btipo\b/g,
        "ok": /\bok\b/g,
        "talvez": /\btalvez\b/g,
        "kkk": /\bkk+\b/g,
        "normal": /\bnormal\b/g,
      },
      falas: [
        "Você disse '{x}' {n} vezes. Quem escreve suas respostas?",
        "'{x}', {n} vezes. Você fala ou repete?",
        "Já foram {n} '{x}'. De quem é essa palavra?",
        "{n} vezes '{x}'. Do que você se protege?",
      ],
    },
    segredos: {
      hora: 3, minuto: 33,
      tinta: [110, 6, 14],     // vermelho-escuro
      tintaMs: 60e3,
      palavra: "silencio",
      someEm: 1.2,             // velocidade para apagar
      escuroMs: 5000,
      volta: 0.3,              // velocidade para voltar
      somVoltaSeg: 6,
    },
  };

  const Palco = window.Palco;
  if (!Palco) return;
  const A = AJUSTES;
  const campo = document.getElementById("fala");
  const agora = () => performance.now();
  // sorteia sem repetir a última fala da mesma lista
  const ultimas = new Map();
  const sortear = (lista) => {
    const opcoes = lista.length > 1 ? lista.filter((f) => f !== ultimas.get(lista)) : lista;
    const fala = opcoes[Math.floor(Math.random() * opcoes.length)];
    ultimas.set(lista, fala);
    return fala;
  };
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

  // ---------- Guardado no navegador: só números ----------
  const CHAVE = "artifice.presenca";
  const vazio = () => ({ visitas: 0, falas: 0, usos: {} });
  let dados;
  try { dados = { ...vazio(), ...JSON.parse(localStorage.getItem(CHAVE)) }; } catch { dados = vazio(); }
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch {} };

  // ---------- Maestro ----------
  const visita = { eventos: 0, ultimo: -Infinity, ativo: false, desligado: false, espelhou: false, falas: 0 };
  let ultimaDigitacao = 0;
  const forcar = {};   // modo de teste

  const digitando = () => campo.value.trim().length > 0 || agora() - ultimaDigitacao < A.maestro.digitandoMs;

  function pode(tipo, { conta = true, aoEnviar = false } = {}) {
    if (forcar[tipo]) return true;
    if (visita.desligado || visita.ativo || Palco.ocupado() || document.hidden) return false;
    if (!aoEnviar && tipo !== "apagou" && digitando()) return false;
    if (conta && (visita.eventos >= A.maestro.maxPorVisita || agora() - visita.ultimo < A.maestro.intervaloMin)) return false;
    return true;
  }
  function contar(tipo) {
    delete forcar[tipo];
    visita.eventos++;
    visita.ultimo = agora();
  }
  function ocupar(ms) {
    visita.ativo = true;
    clearTimeout(ocupar.t);
    ocupar.t = setTimeout(() => (visita.ativo = false), ms);
  }

  function dizer(fala) {
    Palco.dizer(fala);
    armarDemora(fala);
  }

  // ---------- 1. Apagou ----------
  // só se registra QUE apagou; o texto apagado não é guardado nem enviado
  let pico = 0, apagou = false;
  const limiteApagou = () => Math.max(2, pico * A.apagou.sobra);

  campo.addEventListener("input", () => {
    ultimaDigitacao = agora();
    const n = campo.value.length;
    pico = Math.max(pico, n);
    if (!apagou && pico >= A.apagou.minimo && n <= limiteApagou()) apagou = true;
  });

  function apagouParou() {
    if (!apagou || agora() - ultimaDigitacao < A.apagou.parouMs || campo.value.length > limiteApagou()) return;
    apagou = false;
    pico = campo.value.length;
    if ((forcar.apagou || Math.random() < A.apagou.chance) && pode("apagou")) {
      contar("apagou");
      dizer(sortear(A.apagou.falas));
    }
  }

  // ---------- 2. Demora ----------
  let perguntaEm = 0;
  function armarDemora(fala) {
    perguntaEm = /\?\s*$/.test(fala) ? agora() : 0;
  }
  function demora() {
    if (!perguntaEm || campo.value.trim()) return;
    if (agora() - Math.max(perguntaEm, ultimaDigitacao) < A.demora.ms) return;
    perguntaEm = 0;    // uma chance por pergunta
    if (pode("demora")) {
      contar("demora");
      dizer(sortear(A.demora.falas));
    }
  }

  // ---------- 3. Saída ----------
  let saiuEm = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { saiuEm = agora(); return; }
    if (!saiuEm || agora() - saiuEm < A.saida.foraMs) return;
    saiuEm = 0;
    setTimeout(() => {
      if (pode("saida")) {
        contar("saida");
        dizer(sortear(A.saida.falas));
      }
    }, A.saida.voltaMs);
  });

  // ---------- 4. Ofensa ----------
  function ofensa() {
    contar("ofensa");
    ocupar(A.ofensa.duracaoMs);
    const e = Palco.estado;
    e.taxa.luz = e.taxa.tam = A.ofensa.descida;
    e.alvoLuz = A.ofensa.luz;
    if (!Palco.reduzMovimento) e.alvoTam = A.ofensa.tam;   // sem mudança de tamanho se o movimento é reduzido
    setTimeout(() => {
      e.taxa.luz = e.taxa.tam = A.ofensa.volta;
      e.alvoLuz = e.alvoTam = 1;
    }, A.ofensa.seguraMs);
  }

  // ---------- 6. Fala primeiro ----------
  if (window.Motor?.temMemoria()) {
    dados.visitas++;
    salvar();
    if (dados.visitas % A.falaPrimeiro.cadaVisitas === 0) {
      setTimeout(() => {
        if (!Palco.conversou() && pode("primeiro")) {
          contar("primeiro");
          dizer(sortear(A.falaPrimeiro.falas));
        }
      }, A.falaPrimeiro.esperaMs);
    }
  }

  // ---------- Espelho ----------
  function contarExpressoes(texto) {
    const t = norm(texto);
    for (const [nome, re] of Object.entries(A.espelho.expressoes)) {
      const n = (t.match(re) || []).length;
      if (n) dados.usos[nome] = (dados.usos[nome] || 0) + n;
    }
    dados.falas++;
    salvar();
  }

  function espelho() {
    const [x, n] = Object.entries(dados.usos).sort((a, b) => b[1] - a[1])[0] || [];
    if (!x) return null;
    visita.espelhou = true;
    delete forcar.espelho;
    ocupar(A.espelho.duracaoMs);
    const e = Palco.estado;
    e.taxa.ritmo = 0.6;
    e.alvoRitmo = A.espelho.ritmo;
    window.Som?.presenca(A.espelho.som, 3);
    setTimeout(() => {
      e.taxa.ritmo = 0.25;
      e.alvoRitmo = 1;
      window.Som?.presenca(1, 6);
    }, A.espelho.duracaoMs);
    return sortear(A.espelho.falas).replace("{x}", x).replace("{n}", n);
  }

  // ---------- Segredos ----------
  function silencioSecreto() {
    ocupar(A.segredos.escuroMs + 7000);
    const e = Palco.estado;
    Palco.calar();
    e.taxa.luz = A.segredos.someEm;
    e.alvoLuz = 0;
    window.Som?.presenca(0, 1.5);
    setTimeout(() => {
      e.taxa.luz = A.segredos.volta;
      e.alvoLuz = 1;
      window.Som?.presenca(1, A.segredos.somVoltaSeg);
    }, A.segredos.escuroMs + 1500);
  }

  let madrugadaEm = "";
  function madrugada(forcado = false) {
    const d = new Date();
    const chave = d.toDateString();
    const hora = d.getHours() === A.segredos.hora && d.getMinutes() === A.segredos.minuto;
    if (visita.desligado || (!forcado && (!hora || madrugadaEm === chave))) return;
    madrugadaEm = chave;
    Palco.estado.tinta = A.segredos.tinta.map((v) => v / 255);
    clearTimeout(madrugada.t);
    madrugada.t = setTimeout(() => (Palco.estado.tinta = null), A.segredos.tintaMs);
  }

  // ---------- Relógio ----------
  setInterval(() => {
    apagouParou();
    demora();
    madrugada();
  }, 1000);

  // ---------- Ganchos chamados pela página ----------
  window.Presenca = {
    // antes de mandar para a IA; pode devolver uma ação local
    aoEnviar(texto) {
      ultimaDigitacao = 0;
      const tinhaApagado = apagou;
      apagou = false;
      pico = 0;
      if (visita.desligado) return null;

      if (norm(texto) === A.segredos.palavra && !visita.ativo) {
        silencioSecreto();
        return { tipo: "apagar" };
      }

      contarExpressoes(texto);
      visita.falas++;

      const maior = Math.max(0, ...Object.values(dados.usos));
      if (forcar.espelho || (!visita.espelhou && dados.falas >= A.espelho.minFalas && maior >= A.espelho.minUsos
          && pode("espelho", { conta: false, aoEnviar: true }))) {
        const fala = espelho();
        if (fala) return { tipo: "fala", fala };
      }

      if (tinhaApagado && (forcar.apagou || Math.random() < A.apagou.chance) && pode("apagou", { aoEnviar: true })) {
        contar("apagou");
        return { tipo: "fala", fala: sortear(A.apagou.falas) };
      }

      if ((forcar.silencio || (visita.falas >= A.silencio.minFalas && Math.random() < A.silencio.chance))
          && pode("silencio", { aoEnviar: true })) {
        contar("silencio");
        ocupar(A.silencio.pulsoMs + 500);
        return { tipo: "silencio", ms: A.silencio.pulsoMs, fala: A.silencio.fala };
      }
      return null;
    },

    // depois que a resposta chegou
    aoResponder(texto, fala) {
      armarDemora(fala);
      if (visita.desligado) return;
      if ((forcar.ofensa || window.Motor?._entender(texto) === "insulto") && pode("ofensa", { aoEnviar: true })) ofensa();
    },

    // falas locais que viraram resposta também contam como pergunta dele
    aoFalar: armarDemora,

    // o aviso do CVV apareceu: nada de eventos até o fim da visita
    desligar() {
      visita.desligado = true;
      perguntaEm = 0;
      const e = Palco.estado;
      e.tinta = null;
      e.alvoLuz = e.alvoTam = e.alvoRitmo = 1;
      e.taxa.luz = e.taxa.tam = e.taxa.ritmo = 0.5;
      window.Som?.presenca(1, 3);
    },

    // usados pelo toque.js
    livre: () => !visita.desligado && !visita.ativo && !Palco.ocupado(),
    desligado: () => visita.desligado,
    ocupar: (ms) => ocupar(ms),
    soltar() { clearTimeout(ocupar.t); visita.ativo = false; },

    esquecer() {
      dados = vazio();
      visita.falas = 0;
      try { localStorage.removeItem(CHAVE); } catch {}
    },

    _ajustes: AJUSTES,
    _visita: visita,
    _dados: () => dados,
  };

  // ---------- Modo de teste (só no ambiente local) ----------
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  if (!local) return;

  const teste = {
    apagou: () => { contar("apagou"); dizer(sortear(A.apagou.falas)); },
    apagouAoEnviar: () => { forcar.apagou = true; apagou = true; },
    demora: () => { perguntaEm = agora() - A.demora.ms; ultimaDigitacao = 0; forcar.demora = true; },
    saida: () => { saiuEm = agora() - A.saida.foraMs; forcar.saida = true; document.dispatchEvent(new Event("visibilitychange")); },
    ofensa: () => ofensa(),
    silencio: () => { forcar.silencio = true; },       // vale para a próxima fala
    primeiro: () => { contar("primeiro"); dizer(sortear(A.falaPrimeiro.falas)); },
    espelho: () => { forcar.espelho = true; },         // vale para a próxima fala
    madrugada: () => madrugada(true),
    silencioSecreto: () => silencioSecreto(),
    liberar: () => { visita.eventos = 0; visita.ultimo = -Infinity; visita.ativo = false; visita.espelhou = false; },
  };
  window.Presenca.teste = teste;

  if (new URLSearchParams(location.search).has("teste")) {
    const painel = document.createElement("div");
    painel.style.cssText = "position:fixed;left:12px;top:60px;z-index:50;display:flex;flex-direction:column;gap:4px;font:11px system-ui;";
    for (const nome of Object.keys(teste)) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = nome;
      b.style.cssText = "background:#ffffff14;color:#ccd;border:1px solid #ffffff22;border-radius:6px;padding:4px 8px;cursor:pointer;text-align:left;";
      b.addEventListener("click", () => teste[nome]());
      painel.appendChild(b);
    }
    document.body.appendChild(painel);
  }
})();
