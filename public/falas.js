/* ==========================================================
   O Artífice — motor de falas
   Lê falas.json, entende o tema da fala e escolhe a pergunta.
   Guarda no navegador só temas, humor e intimidade, nunca o texto.
   ========================================================== */

(() => {
  "use strict";

  // ---------- Ajustes ----------
  const AJUSTES = {
    conhecido: 15,          // pontos de intimidade para virar "conhecido"
    intimo: 45,             // pontos para virar "íntimo"
    tetoDiario: 8,          // pontos de conversa que contam por dia
    bonusNovoDia: 3,        // voltar em outro dia
    falaLonga: 60,          // caracteres para contar como fala longa
    fechadoMin: 10,         // minutos em que ele se fecha depois de um insulto
    humorHoras: 2,          // depois disso, o humor esfria até a latência
    retornoDias: 3,         // ausência que ele comenta
    chanceAbertura: 0.25,   // cerca de 1 a cada 4 falas (só no íntimo)
    chanceFecho: 0.2,       // cerca de 1 a cada 5 perguntas (só no íntimo)
  };
  const CHAVE = "artifice.memoria";
  const CAMADAS = ["estranho", "conhecido", "intimo"];

  let banco = null;
  const prontas = fetch("falas.json", { cache: "no-cache" })
    .then((r) => r.json())
    .then((j) => (banco = preparar(j)))
    .catch((e) => console.error("Não foi possível ler falas.json", e));

  // ---------- Texto ----------
  const norm = (s) =>
    s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, " ").trim();
  const RISO = /^(k{2,}|(ha){2,}h?|(he){2,}|(hu){2,}|(rs){2,}|lol|kkk+)$/;
  const sorteia = (a) => a[Math.floor(Math.random() * a.length)];

  function preparar(j) {
    const grupos = [];
    const add = (obj, comum) => {
      for (const [id, g] of Object.entries(obj)) {
        grupos.push({
          id, comum, sentimento: g.sentimento,
          gatilhos: (g.gatilhos || []).map((t) => ({ t: norm(t), peso: norm(t).split(" ").length })),
          falas: { estranho: g.estranho, conhecido: g.conhecido, intimo: g.intimo },
        });
      }
    };
    add(j.temas, false);
    add(j.comuns, true);
    return {
      grupos,
      porId: Object.fromEntries(grupos.map((g) => [g.id, g])),
      cuidado: { ...j.cuidado, gatilhos: j.cuidado.gatilhos.map(norm) },
      aberturas: j.aberturas_intimo || [],
      fechos: j.fechos_intimo || [],
      especiais: j.especiais || {},
    };
  }

  // ---------- Memória ----------
  const hoje = () => new Date().toLocaleDateString("sv"); // AAAA-MM-DD
  const vazia = () => ({ v: 1, pontos: 0, dia: null, pontosDia: 0, temas: {}, usadas: {}, insistiu: {}, humor: null, ultima: 0, fechadoAte: 0 });
  let mem = (() => {
    try { return { ...vazia(), ...JSON.parse(localStorage.getItem(CHAVE)) }; } catch { return vazia(); }
  })();
  const existia = !!mem.ultima;
  const ausencia = mem.ultima ? Date.now() - mem.ultima : 0;
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(mem)); } catch {} };
  let primeiraDaSessao = true;
  let madrugadaDita = false;
  let camadaForcada = null; // só para a prévia de desenvolvimento

  function camada() {
    if (camadaForcada) return camadaForcada;
    if (Date.now() < mem.fechadoAte) return "estranho";
    if (mem.pontos >= AJUSTES.intimo) return "intimo";
    if (mem.pontos >= AJUSTES.conhecido) return "conhecido";
    return "estranho";
  }

  function somarPontos(n) {
    if (mem.dia !== hoje()) {
      if (mem.dia) mem.pontos += AJUSTES.bonusNovoDia;
      mem.dia = hoje();
      mem.pontosDia = 0;
    }
    const cabe = Math.max(0, Math.min(n, AJUSTES.tetoDiario - mem.pontosDia));
    mem.pontos += cabe;
    mem.pontosDia += cabe;
  }

  // ---------- Entender ----------
  function temCuidado(t) {
    const s = ` ${t} `;
    return banco.cuidado.gatilhos.some((g) => s.includes(` ${g} `));
  }

  function entender(t) {
    const s = ` ${t} `;
    let melhor = [], nota = 0;
    for (const g of banco.grupos) {
      let p = 0;
      for (const gat of g.gatilhos) if (gat.t && s.includes(` ${gat.t} `)) p += gat.peso;
      if (g.id === "riso") p += t.split(" ").filter((w) => RISO.test(w)).length ? 1 : 0;
      if (!p) continue;
      if (g.comum) p *= 0.9; // na dúvida, o tema vence o cumprimento
      if (p > nota + 1e-6) { melhor = [g]; nota = p; }
      else if (Math.abs(p - nota) < 1e-6) melhor.push(g);
    }
    return melhor.length ? sorteia(melhor) : banco.porId.fuga;
  }

  // ---------- Escolher ----------
  function escolher(grupo, cam) {
    // começa pela camada atual; se ela já passou inteira, empresta das de baixo
    const ordem = CAMADAS.slice(0, CAMADAS.indexOf(cam) + 1).reverse();
    for (const c of ordem) {
      const lista = grupo.falas[c] || [];
      const chave = `${grupo.id}.${c}`;
      const usadas = mem.usadas[chave] || [];
      const livres = lista.map((_, i) => i).filter((i) => !usadas.includes(i));
      if (livres.length) {
        const i = sorteia(livres);
        mem.usadas[chave] = [...usadas, i];
        return lista[i];
      }
    }
    // tudo passou: recomeça a camada atual, sem repetir a última
    const lista = grupo.falas[cam];
    const chave = `${grupo.id}.${cam}`;
    const ultima = (mem.usadas[chave] || []).slice(-1)[0];
    const livres = lista.map((_, i) => i).filter((i) => i !== ultima || lista.length === 1);
    const i = sorteia(livres);
    mem.usadas[chave] = [i];
    return lista[i];
  }

  let ultimaAbertura = "", ultimoFecho = "";
  function vestir(fala, cam) {
    if (cam !== "intimo") return fala;
    let txt = fala;
    if (Math.random() < AJUSTES.chanceAbertura) {
      const a = sorteia(banco.aberturas.filter((x) => x !== ultimaAbertura));
      if (a) { ultimaAbertura = a; txt = `${a} ${txt}`; }
    }
    if (fala.trim().endsWith("?") && Math.random() < AJUSTES.chanceFecho) {
      const f = sorteia(banco.fechos.filter((x) => x !== ultimoFecho));
      if (f) { ultimoFecho = f; txt = `${txt} ${f}`; }
    }
    return txt;
  }

  function especial(nome) {
    const e = banco.especiais[nome];
    if (!e || !e.falas || !e.falas.length) return null;
    const texto = escolher({ id: `especial.${nome}`, falas: { estranho: e.falas } }, "estranho");
    return { texto, sentimento: e.sentimento };
  }

  // ---------- Responder ----------
  function responder(bruto) {
    if (!banco) return { tipo: "fala", texto: "Ainda estou chegando. Diga outra vez.", sentimento: "latente" };
    const t = norm(bruto);

    if (temCuidado(t)) {
      return { tipo: "cuidado", texto: banco.cuidado.texto, sentimento: banco.cuidado.sentimento || "latente" };
    }

    const cam = camada();
    const grupo = entender(t);
    let saida = null;

    // momentos de memória, sempre no lugar da fala do tema
    if (primeiraDaSessao) {
      if (!existia && grupo.id === "saudacao") saida = especial("primeira");
      else if (existia && cam !== "estranho" && ausencia > AJUSTES.retornoDias * 864e5) saida = especial("retorno");
    }
    const vezes = (mem.temas[grupo.id] || 0) + 1;
    if (!saida && !grupo.comum && cam !== "estranho" && vezes >= 5 && mem.insistiu[grupo.id] !== hoje() && Math.random() < 0.5) {
      saida = especial("insistencia");
      if (saida) { saida.sentimento = grupo.sentimento; mem.insistiu[grupo.id] = hoje(); }
    }
    const hora = new Date().getHours();
    if (!saida && !madrugadaDita && cam !== "estranho" && hora < 5 && Math.random() < 0.3) {
      saida = especial("madrugada");
      madrugadaDita = !!saida;
    }
    if (!saida) saida = { texto: vestir(escolher(grupo, cam), cam), sentimento: grupo.sentimento };

    // memória: só o tema, nunca a frase
    if (grupo.id !== "fuga") mem.temas[grupo.id] = vezes;
    if (grupo.id === "insulto") mem.fechadoAte = Date.now() + AJUSTES.fechadoMin * 6e4;
    else if (!grupo.comum && grupo.id !== "fuga") {
      somarPontos(1 + (vezes === 1 ? 2 : 0) + (bruto.length >= AJUSTES.falaLonga ? 1 : 0));
    }
    mem.humor = { s: saida.sentimento, t: Date.now() };
    mem.ultima = Date.now();
    primeiraDaSessao = false;
    salvar();

    return { tipo: "fala", texto: saida.texto, sentimento: saida.sentimento, tema: grupo.id, camada: cam };
  }

  // ---------- Com a IA ----------
  // Cuidado sempre antes de qualquer envio.
  function cuidado(bruto) {
    if (!banco || !temCuidado(norm(bruto))) return null;
    return { tipo: "cuidado", texto: banco.cuidado.texto, sentimento: banco.cuidado.sentimento || "latente" };
  }

  // A IA responde; aqui só se registra o tema (para a intimidade) e o humor.
  function registrar(bruto, sentimento) {
    if (banco) {
      const grupo = entender(norm(bruto));
      const vezes = (mem.temas[grupo.id] || 0) + 1;
      if (grupo.id !== "fuga") mem.temas[grupo.id] = vezes;
      if (grupo.id === "insulto") mem.fechadoAte = Date.now() + AJUSTES.fechadoMin * 6e4;
      else if (!grupo.comum && grupo.id !== "fuga") {
        somarPontos(1 + (vezes === 1 ? 2 : 0) + (bruto.length >= AJUSTES.falaLonga ? 1 : 0));
      }
    }
    if (sentimento) mem.humor = { s: sentimento, t: Date.now() };
    mem.ultima = Date.now();
    salvar();
  }

  // humor guardado: volta no mesmo sentimento, ou esfria até a latência
  function humorInicial() {
    if (!mem.humor) return "latente";
    return Date.now() - mem.humor.t < AJUSTES.humorHoras * 36e5 ? mem.humor.s : "latente";
  }

  function esquecer() {
    mem = vazia();
    try { localStorage.removeItem(CHAVE); } catch {}
    primeiraDaSessao = false;
    return banco ? especial("esquecido") : { texto: "Pronto. Seremos estranhos de novo.", sentimento: "latente" };
  }

  // proximidade de 0 a 1, para a nebulosa chegar mais perto sem avisar
  function proximidade() {
    return Math.min(1, mem.pontos / (AJUSTES.intimo * 1.6));
  }

  window.Motor = {
    prontas, responder, cuidado, registrar, esquecer, humorInicial, proximidade,
    camada, temMemoria: () => !!mem.ultima,
    forcarCamada: (c) => (camadaForcada = CAMADAS.includes(c) ? c : null),
    _mem: () => mem, _ajustes: AJUSTES, _entender: (s) => banco && entender(norm(s)).id,
  };
})();
