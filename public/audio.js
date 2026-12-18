/* ==========================================================
   O Artífice — som
   Direção sonora: o vácuo ressoando. Pads de vidro escuro,
   graves de órgão distante, sinos FM como cristal, respiração
   de vento filtrado. Cada sentimento é uma peça própria, com
   escala, andamento, timbre e motivo melódico. Tudo é gerado
   ao vivo com Web Audio: não há arquivo, nem loop.
   ========================================================== */

(() => {
  "use strict";

  // ---------- Ajustes (tudo num lugar só) ----------
  const AJUSTES = {
    musicaPadrao: 10,   // % na primeira visita
    efeitosPadrao: 45,  // %
    nivelMusica: 1.6,   // ganho interno da trilha
    nivelEfeitos: 1.0,  // ganho interno dos efeitos
    efeitosAgudoMax: 2600, // Hz: acima disso os efeitos são abafados (mais grave = número menor)
    reverbMusica: 0.7,  // quanto da sala aparece
    transicao: 6,       // segundos de passagem entre sentimentos
    antecedencia: 3,    // segundos agendados à frente
    andamento: 1,       // multiplica o BPM de todas as peças
  };

  const ESCALA = {
    dorico:        [0, 2, 3, 5, 7, 9, 10],
    lidio:         [0, 2, 4, 6, 7, 9, 11],
    eolio:         [0, 2, 3, 5, 7, 8, 10],
    frigio:        [0, 1, 3, 5, 7, 8, 10],
    frigioDom:     [0, 1, 4, 5, 7, 8, 10],
    locrio:        [0, 1, 3, 5, 6, 8, 10],
    lidioDom:      [0, 2, 4, 6, 7, 9, 10],
    mixolidio:     [0, 2, 4, 5, 7, 9, 10],
    maior:         [0, 2, 4, 5, 7, 9, 11],
  };

  // Motivos: [grau relativo ao acorde, duração em batidas]
  const PECAS = {
    latente: {
      nome: "Vigília", raiz: 38, escala: ESCALA.dorico, bpm: 44,
      onda: "triangle", brilho: 900, detune: 7, setima: true, nivelPad: 1,
      sino: { razao: 3.5, indice: 1.0, decai: 5 }, oitava: 24,
      ar: 0.35, arVel: 0.03, densidade: 0.55,
      prog: [[0, 3, 5, 4], [0, 6, 2, 3], [5, 3, 0, 4]],
      motivos: [
        [[4, 2], [3, 1], [2, 1], [1, 3]],
        [[0, 1], [2, 1], [4, 2], [5, 1], [4, 3]],
      ],
    },
    alegria: {
      nome: "Centelha", raiz: 41, escala: ESCALA.lidio, bpm: 60,
      onda: "sawtooth", brilho: 1700, detune: 6, setima: true, nivelPad: 0.55,
      sino: { razao: 2, indice: 1.4, decai: 3 }, oitava: 24,
      ar: 0.18, arVel: 0.05, densidade: 0.9, cintilar: true,
      prog: [[0, 1, 4, 5], [0, 3, 1, 4]],
      motivos: [
        [[0, 1], [2, 1], [4, 1], [6, 1], [7, 2], [4, 2]],
        [[4, 1], [5, 0.5], [4, 0.5], [2, 1], [3, 1], [4, 3]],
      ],
    },
    tristeza: {
      nome: "Maré baixa", raiz: 37, escala: ESCALA.eolio, bpm: 40,
      onda: "triangle", brilho: 650, detune: 5, setima: true, nivelPad: 1.1,
      sino: { razao: 1, indice: 0.8, decai: 6 }, oitava: 24,
      ar: 0.3, arVel: 0.02, densidade: 0.5,
      prog: [[0, 5, 2, 6], [0, 3, 5, 4]],
      motivos: [
        [[4, 2], [3, 1], [2, 1], [0, 3]],
        [[2, 1], [1, 1], [0, 2], [-1, 1], [0, 3]],
      ],
    },
    raiva: {
      nome: "Ferrugem", raiz: 40, escala: ESCALA.frigio, bpm: 72,
      onda: "sawtooth", brilho: 1500, detune: 12, setima: false, nivelPad: 0.6,
      aspereza: 6, trem: 0.25,
      sino: { razao: 1.41, indice: 3, decai: 1.8 }, oitava: 24,
      ar: 0.55, arVel: 0.25, densidade: 0.9, pulso: 1,
      prog: [[0, 1, 0, 6], [0, 5, 1, 0]],
      motivos: [
        [[0, 0.5], [1, 0.5], [0, 1], [4, 1], [3, 0.5], [1, 0.5], [0, 2]],
        [[7, 1], [6, 0.5], [4, 0.5], [5, 1], [1, 2]],
      ],
    },
    medo: {
      nome: "Corredor", raiz: 35, escala: ESCALA.frigioDom, bpm: 52,
      onda: "triangle", brilho: 750, detune: 9, setima: false, nivelPad: 1,
      sino: { razao: 3.73, indice: 2, decai: 4 }, oitava: 36,
      ar: 0.45, arVel: 0.07, densidade: 0.6, pulso: 0.4, assobio: true,
      prog: [[0, 1, 0, 5], [0, 6, 1, 0]],
      motivos: [
        [[0, 2], [1, 2], [0, 1], [-2, 3]],
        [[4, 1], [5, 1], [1, 4]],
      ],
    },
    nojo: {
      nome: "Pântano", raiz: 44, escala: ESCALA.locrio, bpm: 46,
      onda: "sawtooth", brilho: 550, detune: 22, oscilante: true, setima: false, nivelPad: 0.7,
      sino: { razao: 1.07, indice: 1.5, decai: 2.5 }, oitava: 24,
      ar: 0.4, arVel: 0.03, densidade: 0.5,
      prog: [[0, 4, 1, 0], [0, 3, 4, 1]],
      motivos: [
        [[0, 1.5], [-1, 0.5], [0, 1], [4, 3]],
        [[2, 2], [1, 1], [1, 1], [0, 3]],
      ],
    },
    surpresa: {
      nome: "Fagulha", raiz: 45, escala: ESCALA.lidioDom, bpm: 76,
      onda: "sawtooth", brilho: 2300, detune: 8, setima: true, nivelPad: 0.5,
      sino: { razao: 2, indice: 2, decai: 2 }, oitava: 24,
      ar: 0.3, arVel: 0.2, densidade: 1, cintilar: true,
      prog: [[0, 1, 6, 4], [0, 4, 1, 5]],
      motivos: [
        [[0, 0.5], [4, 0.5], [7, 1], [6, 0.5], [4, 0.5], [8, 2]],
        [[4, 0.5], [3, 0.5], [4, 0.5], [6, 0.5], [7, 3]],
      ],
    },
    confianca: {
      nome: "Âmbar", raiz: 46, escala: ESCALA.mixolidio, bpm: 56,
      onda: "triangle", brilho: 1200, detune: 5, setima: false, nivelPad: 1,
      sino: { razao: 1, indice: 1, decai: 5 }, oitava: 24,
      ar: 0.2, arVel: 0.04, densidade: 0.75,
      prog: [[0, 3, 6, 0], [0, 4, 3, 0]],
      motivos: [
        [[0, 1], [1, 1], [2, 2], [4, 1], [2, 3]],
        [[4, 2], [2, 1], [3, 1], [1, 2], [0, 2]],
      ],
    },
    expectativa: {
      nome: "Limiar", raiz: 38, escala: ESCALA.maior, bpm: 50,
      onda: "triangle", brilho: 1500, detune: 6, sus: true, nivelPad: 1,
      sino: { razao: 3, indice: 1, decai: 4 }, oitava: 24,
      ar: 0.3, arVel: 0.06, densidade: 0.6,
      prog: [[0, 4, 5, 3], [3, 4, 0, 4]],
      motivos: [
        [[0, 1], [1, 1], [3, 1], [4, 4]],
        [[4, 1], [5, 1], [6, 3], [6, 1]],
      ],
    },
  };

  // Forma de cada ciclo (32 compassos): depois recomeça com outra progressão,
  // outro motivo e outra tonalidade.
  const SECOES = [["intro", 4], ["tema", 8], ["variacao", 8], ["respiro", 4], ["retorno", 8]];
  const TOTAL = SECOES.reduce((s, x) => s + x[1], 0);
  const MODULA = [0, -2, 3, 0, 5, -2];

  // ---------- Utilidades ----------
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const aleat = (a, b) => a + Math.random() * (b - a);
  const grauMidi = (base, escala, g) => {
    const n = escala.length;
    const o = Math.floor(g / n);
    const i = ((g % n) + n) % n;
    return base + o * 12 + escala[i];
  };

  function impulso(ctx, seg, decai, escuro) {
    const len = Math.floor(ctx.sampleRate * seg);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        lp += (Math.random() * 2 - 1 - lp) * escuro;
        d[i] = lp * Math.pow(1 - i / len, decai);
      }
    }
    return buf;
  }

  function ruido(ctx, seg) {
    const len = Math.floor(ctx.sampleRate * seg);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function curvaAspera(k) {
    const n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.tanh(k * x) / Math.tanh(k);
    }
    return c;
  }

  // Transformações do motivo
  const T = {
    resposta: (m) => m.map(([g, d], i) => [i === m.length - 1 ? 0 : g - 1, d]),
    desloca: (m, k) => m.map(([g, d]) => [g + k, d]),
    inverte: (m) => m.map(([g, d]) => [m[0][0] - (g - m[0][0]), d]),
    retro: (m) => { const gs = m.map((x) => x[0]).reverse(); return m.map(([, d], i) => [gs[i], d]); },
    aumenta: (m) => m.map(([g, d]) => [g, d * 1.5]),
    ornamenta: (m) => m.flatMap(([g, d], i) => (i % 2 && d >= 1 ? [[g + 1, 0.25], [g, d - 0.25]] : [[g, d]])),
    cadencia: (m) => [m[0], m[1], [0, 4]],
  };

  // ---------- Motor da trilha ----------
  class Motor {
    constructor(ctx, destino) {
      this.ctx = ctx;
      this.saida = ctx.createGain();
      this.saida.gain.value = AJUSTES.nivelMusica;
      this.saida.connect(destino);

      this.rev = ctx.createConvolver();
      this.rev.buffer = impulso(ctx, 7, 2.6, 0.18);
      const revVol = ctx.createGain();
      revVol.gain.value = AJUSTES.reverbMusica;
      this.rev.connect(revVol).connect(this.saida);

      this.eco = ctx.createDelay(2);
      this.eco.delayTime.value = 0.68;
      const fb = ctx.createGain(); fb.gain.value = 0.36;
      const ef = ctx.createBiquadFilter(); ef.type = "lowpass"; ef.frequency.value = 2000;
      const ecoPan = ctx.createStereoPanner(); ecoPan.pan.value = -0.3;
      this.eco.connect(ef).connect(fb).connect(this.eco);
      const ecoOut = ctx.createGain(); ecoOut.gain.value = 0.5;
      ef.connect(ecoPan).connect(ecoOut);
      ecoOut.connect(this.saida);
      ecoOut.connect(this.rev);

      this.ruido = ruido(ctx, 5);
      this.peca = null;
    }
    tocar(chave, quando) {
      const t = quando ?? this.ctx.currentTime + 0.05;
      if (this.peca && this.peca.chave === chave) return;
      if (this.peca) this.peca.parar(t);
      this.peca = new Peca(this, chave, t);
    }
    parar() {
      if (this.peca) this.peca.parar(this.ctx.currentTime);
      this.peca = null;
    }
    agendar(ate) {
      if (this.peca) this.peca.agendar(ate);
    }
  }

  class Peca {
    constructor(m, chave, t0) {
      const ctx = (this.ctx = m.ctx);
      const d = (this.d = PECAS[chave]);
      this.m = m;
      this.chave = chave;
      this.beat = 60 / (d.bpm * AJUSTES.andamento);
      this.compassoDur = this.beat * 4;
      this.acordeLen = d.bpm > 60 ? 2 : 1;
      this.n = 0;
      this.ciclo = 0;
      this.proxT = t0 + 0.1;
      this.vivos = [];

      // barramentos da peça
      this.seco = ctx.createGain();
      this.trem = ctx.createGain();
      this.out = ctx.createGain(); this.out.gain.value = 0;
      this.revIn = ctx.createGain();
      this.outRev = ctx.createGain(); this.outRev.gain.value = 0;
      this.ecoIn = ctx.createGain();
      this.outEco = ctx.createGain(); this.outEco.gain.value = 0;
      this.seco.connect(this.trem).connect(this.out).connect(m.saida);
      this.revIn.connect(this.outRev).connect(m.rev);
      this.ecoIn.connect(this.outEco).connect(m.eco);

      // uma única curva de entrada/saída controla os três envios
      this.fade = ctx.createConstantSource();
      this.fade.offset.setValueAtTime(0, t0);
      this.fade.offset.linearRampToValueAtTime(1, t0 + AJUSTES.transicao);
      this.fade.connect(this.out.gain);
      this.fade.connect(this.outRev.gain);
      this.fade.connect(this.outEco.gain);
      this.fade.start(t0);
      this.vivos.push(this.fade);

      if (d.aspereza) {
        this.aspero = ctx.createWaveShaper();
        this.aspero.curve = curvaAspera(d.aspereza);
        this.aspero.oversample = "2x";
        const comp = ctx.createGain(); comp.gain.value = 0.55;
        this.aspero.connect(comp).connect(this.seco);
      }
      if (d.trem) {
        this.trem.gain.value = 1 - d.trem;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = (d.bpm / 60) * 2;
        const lg = ctx.createGain(); lg.gain.value = d.trem;
        lfo.connect(lg).connect(this.trem.gain);
        lfo.start(t0);
        this.vivos.push(lfo);
      }

      // respiração: vento filtrado contínuo
      if (d.ar) {
        const src = ctx.createBufferSource();
        src.buffer = m.ruido; src.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 650; bp.Q.value = 0.9;
        const lfo = ctx.createOscillator(); lfo.frequency.value = d.arVel;
        const lg = ctx.createGain(); lg.gain.value = 420;
        lfo.connect(lg).connect(bp.frequency);
        const g = ctx.createGain(); g.gain.value = 0.05 * d.ar;
        src.connect(bp).connect(g);
        this.enviar(g, 0.8, 0);
        src.start(t0, Math.random() * 4);
        lfo.start(t0);
        this.vivos.push(src, lfo);
      }
    }

    enviar(no, rev, eco, via) {
      no.connect(via || this.seco);
      if (rev) { const r = this.ctx.createGain(); r.gain.value = rev; no.connect(r).connect(this.revIn); }
      if (eco) { const e = this.ctx.createGain(); e.gain.value = eco; no.connect(e).connect(this.ecoIn); }
    }

    parar(t) {
      this.parando = true;
      const p = this.fade.offset;
      if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else p.cancelScheduledValues(t);
      p.setTargetAtTime(0, t, AJUSTES.transicao / 3.5);
      const fim = t + AJUSTES.transicao * 1.6 + AJUSTES.antecedencia;
      this.vivos.forEach((n) => { try { n.stop(fim); } catch (_) {} });
      const ms = (fim - this.ctx.currentTime + 1) * 1000;
      setTimeout(() => {
        try { this.out.disconnect(); this.outRev.disconnect(); this.outEco.disconnect(); } catch (_) {}
      }, Math.max(ms, 0));
    }

    agendar(ate) {
      while (!this.parando && this.proxT < ate) {
        this.compasso(this.proxT);
        this.proxT += this.compassoDur;
      }
    }

    compasso(t) {
      const d = this.d;
      const idx = this.n % TOTAL;
      if (idx === 0 && this.n > 0) this.ciclo++;
      this.n++;

      let s = 0, acc = 0;
      while (idx >= acc + SECOES[s][1]) { acc += SECOES[s][1]; s++; }
      const secao = SECOES[s][0];
      const noSec = idx - acc;

      const prog = d.prog[this.ciclo % d.prog.length];
      const base = d.raiz + MODULA[this.ciclo % MODULA.length];
      const g = prog[Math.floor(idx / this.acordeLen) % prog.length];
      const melBase = base + d.oitava;

      // harmonia
      if (idx % this.acordeLen === 0) {
        const dur = this.compassoDur * this.acordeLen;
        const fraco = secao === "respiro" || (secao === "intro" && noSec === 0);
        const graus = d.sus ? [g, g + 3, g + 4, g + 7]
          : fraco ? [g, g + 4, g + 7]
          : [g, g + 2, g + 4, d.setima ? g + 6 : g + 7];
        graus.forEach((gg, i) =>
          this.pad(t + i * aleat(0.02, 0.07), dur, grauMidi(base + 12, d.escala, gg), fraco ? 0.6 : 1)
        );
        if (!(secao === "intro" && noSec === 0)) this.baixo(t, dur, grauMidi(base, d.escala, g));
      }

      // melodia
      if ((secao === "tema" || secao === "variacao" || secao === "retorno") && noSec % 2 === 0) {
        const fi = noSec / 2;
        if (!(d.densidade < 0.7 && fi === 2)) this.frase(t, secao, fi, g, melBase);
      }
      if (secao === "intro" && noSec === 3) {
        this.sino(t + this.beat * 2, grauMidi(melBase, d.escala, g + 4), 0.45, d.sino.decai * 1.4);
      }
      if (secao === "respiro" && noSec === 0) {
        this.sino(t + this.beat, grauMidi(melBase, d.escala, g + 4), 0.5, d.sino.decai * 1.5);
      }
      if (secao === "respiro" && noSec === 3) {
        // anacruse: o motivo se anuncia antes de voltar
        const m = d.motivos[this.ciclo % d.motivos.length];
        this.sino(t + this.beat * 2, grauMidi(melBase, d.escala, g + m[0][0]), 0.4, 3);
        this.sino(t + this.beat * 3, grauMidi(melBase, d.escala, g + m[1][0]), 0.45, 3);
      }

      // cintilar: arpejo leve
      if (d.cintilar && (secao === "variacao" || secao === "retorno")) {
        const arp = [0, 2, 4, 7, 9, 7, 4, 2];
        arp.forEach((a, i) =>
          this.sino(t + (i * this.beat) / 2 + aleat(0, 0.015), grauMidi(melBase + 12, d.escala, g + a), 0.16 + aleat(0, 0.06), 1.3)
        );
      }

      // pulso: coração
      if (d.pulso && secao !== "intro" && secao !== "respiro") {
        for (let b = 0; b < 4; b++) {
          if (d.pulso >= 1 || Math.random() < d.pulso) this.coracao(t + b * this.beat);
        }
      }

      // assobio distante
      if (d.assobio && secao === "variacao" && noSec % 2 === 1) {
        this.assobio(t, grauMidi(melBase + 12, d.escala, g + (noSec % 4 === 1 ? 4 : 6)), this.compassoDur * 1.6);
      }
    }

    frase(t, secao, fi, g, melBase) {
      const d = this.d;
      const m = d.motivos[this.ciclo % d.motivos.length];
      let notas;
      if (secao === "tema") notas = [m, T.resposta(m), T.desloca(m, 2), T.cadencia(m)][fi];
      else if (secao === "variacao") notas = [T.inverte(m), T.retro(m), T.desloca(T.inverte(m), 2), T.aumenta(T.resposta(m))][fi];
      else notas = [m, T.resposta(m), T.ornamenta(m), T.cadencia(m)][fi];

      let b = 0;
      for (const [gg, dur] of notas) {
        if (b >= 8) break;
        const tt = t + b * this.beat + aleat(-0.01, 0.025);
        const vel = (0.78 + aleat(-0.12, 0.1)) * (b === 0 ? 1 : 0.88);
        this.sino(tt, grauMidi(melBase, d.escala, g + gg), vel, Math.min(d.sino.decai, dur * this.beat * 2 + 1.5));
        b += dur;
      }
    }

    // ----- instrumentos -----
    pad(t, dur, midi, vel) {
      const ctx = this.ctx, d = this.d, f = mtof(midi);
      const atk = Math.min(2.5, dur * 0.4), rel = 3.5;
      const pico = 0.04 * vel * d.nivelPad;
      const fim = t + dur + rel + 0.3;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(pico, t + atk);
      g.gain.setValueAtTime(pico, t + dur);
      g.gain.setTargetAtTime(0, t + dur, rel / 3.5);

      const fl = ctx.createBiquadFilter();
      fl.type = "lowpass"; fl.Q.value = 0.6;
      fl.frequency.setValueAtTime(d.brilho * 0.5, t);
      fl.frequency.linearRampToValueAtTime(d.brilho, t + dur * 0.5);
      fl.frequency.linearRampToValueAtTime(d.brilho * 0.6, t + dur + rel);

      for (const s of [-1, 1]) {
        const o = ctx.createOscillator();
        o.type = d.onda;
        o.frequency.value = f;
        const det = s * d.detune + aleat(-2, 2);
        o.detune.setValueAtTime(det, t);
        if (d.oscilante) {
          o.detune.linearRampToValueAtTime(det + aleat(-35, 35), t + dur * 0.5);
          o.detune.linearRampToValueAtTime(det + aleat(-35, 35), fim);
        }
        o.connect(fl);
        o.start(t); o.stop(fim);
      }
      const p = ctx.createStereoPanner();
      p.pan.value = aleat(-0.5, 0.5);
      fl.connect(g).connect(p);
      this.enviar(p, 0.6, 0, this.aspero);
    }

    baixo(t, dur, midi) {
      const ctx = this.ctx, f = mtof(midi);
      const fim = t + dur + 3;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.11, t + 1.2);
      g.gain.setValueAtTime(0.11, t + dur);
      g.gain.setTargetAtTime(0, t + dur, 0.7);
      const fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = 380;
      const o1 = ctx.createOscillator(); o1.type = "sine"; o1.frequency.value = f;
      const o2 = ctx.createOscillator(); o2.type = "triangle"; o2.frequency.value = f * 2;
      const g2 = ctx.createGain(); g2.gain.value = 0.22;
      o1.connect(fl); o2.connect(g2).connect(fl);
      fl.connect(g);
      [o1, o2].forEach((o) => { o.start(t); o.stop(fim); });
      this.enviar(g, 0.2, 0);
    }

    sino(t, midi, vel, decai) {
      const ctx = this.ctx, s = this.d.sino, f = mtof(midi);
      const fim = t + decai + 0.4;
      const car = ctx.createOscillator(); car.frequency.value = f;
      const mod = ctx.createOscillator(); mod.frequency.value = f * s.razao;
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(f * s.indice, t);
      mg.gain.setTargetAtTime(f * s.indice * 0.06, t, 0.22);
      mod.connect(mg).connect(car.frequency);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.085 * vel, t + 0.006);
      g.gain.setTargetAtTime(0, t + 0.006, decai / 4);

      const h = ctx.createOscillator(); h.frequency.value = f * 2.002;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.018 * vel, t);
      hg.gain.setTargetAtTime(0, t, decai / 9);
      h.connect(hg).connect(g);

      const fl = ctx.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.value = 5200;
      const p = ctx.createStereoPanner(); p.pan.value = aleat(-0.45, 0.45);
      car.connect(g);
      g.connect(fl).connect(p);
      [car, mod, h].forEach((o) => { o.start(t); o.stop(fim); });
      this.enviar(p, 0.75, 0.28);
    }

    coracao(t) {
      const ctx = this.ctx;
      [[0, 0.2], [0.27, 0.12]].forEach(([dt, v]) => {
        const tt = t + dt;
        const o = ctx.createOscillator();
        o.frequency.setValueAtTime(68, tt);
        o.frequency.exponentialRampToValueAtTime(36, tt + 0.2);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, tt);
        g.gain.linearRampToValueAtTime(v, tt + 0.012);
        g.gain.setTargetAtTime(0, tt + 0.012, 0.09);
        o.connect(g);
        o.start(tt); o.stop(tt + 0.7);
        this.enviar(g, 0.12, 0);
      });
    }

    assobio(t, midi, dur) {
      const ctx = this.ctx, f = mtof(midi);
      const o = ctx.createOscillator(); o.frequency.value = f;
      o.detune.setValueAtTime(-60, t);
      o.detune.linearRampToValueAtTime(0, t + dur * 0.4);
      o.detune.linearRampToValueAtTime(-25, t + dur);
      const vib = ctx.createOscillator(); vib.frequency.value = 4.6;
      const vg = ctx.createGain(); vg.gain.value = 9;
      vib.connect(vg).connect(o.detune);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.022, t + dur * 0.35);
      g.gain.linearRampToValueAtTime(0, t + dur);
      const p = ctx.createStereoPanner(); p.pan.value = aleat(-0.7, 0.7);
      o.connect(g).connect(p);
      [o, vib].forEach((n) => { n.start(t); n.stop(t + dur + 0.1); });
      this.enviar(p, 0.9, 0.4);
    }
  }

  // ---------- Efeitos ----------
  class Efeitos {
    constructor(ctx, destino) {
      this.ctx = ctx;
      this.saida = ctx.createGain();
      this.saida.gain.value = AJUSTES.nivelEfeitos;
      // efeitos mais graves: corta o brilho agudo de todos eles
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = AJUSTES.efeitosAgudoMax; lp.Q.value = 0.4;
      this.saida.connect(lp).connect(destino);
      this.rev = ctx.createConvolver();
      this.rev.buffer = impulso(ctx, 3.2, 3, 0.3);
      const rv = ctx.createGain(); rv.gain.value = 0.6;
      this.rev.connect(rv).connect(this.saida);
      this.ruido = ruido(ctx, 2);
      this.ultimaTecla = 0;
      this.vozes = 0;
    }
    ligar(no, rev) {
      no.connect(this.saida);
      if (rev) { const r = this.ctx.createGain(); r.gain.value = rev; no.connect(r).connect(this.rev); }
    }
    vaga(dur) {
      // limita sons simultâneos
      if (this.vozes > 12) return false;
      this.vozes++;
      setTimeout(() => this.vozes--, dur * 1000);
      return true;
    }
    cristal(t, f, vel, decai, pan = 0, razao = 2) {
      const ctx = this.ctx;
      const car = ctx.createOscillator(); car.frequency.value = f;
      const mod = ctx.createOscillator(); mod.frequency.value = f * razao;
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(f * 0.9, t);
      mg.gain.setTargetAtTime(f * 0.05, t, 0.08);
      mod.connect(mg).connect(car.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + 0.004);
      g.gain.setTargetAtTime(0, t + 0.004, decai / 4);
      const p = ctx.createStereoPanner(); p.pan.value = pan;
      car.connect(g).connect(p);
      [car, mod].forEach((o) => { o.start(t); o.stop(t + decai + 0.2); });
      this.ligar(p, 0.7);
    }
    // digitação: toque de vidro minúsculo, com limite de frequência
    tecla() {
      const ctx = this.ctx, t = ctx.currentTime;
      if (t - this.ultimaTecla < 0.05 || !this.vaga(0.2)) return;
      this.ultimaTecla = t;
      const src = ctx.createBufferSource();
      src.buffer = this.ruido;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass";
      bp.frequency.value = [1150, 1300, 1450, 1250, 1050][Math.floor(Math.random() * 5)];
      bp.Q.value = 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.06 * aleat(0.7, 1), t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      const p = ctx.createStereoPanner(); p.pan.value = aleat(-0.2, 0.2);
      src.connect(bp).connect(g).connect(p);
      src.start(t, Math.random() * 1.5, 0.06);
      this.ligar(p, 0.15);
    }
    // dizer: a fala sobe em sopro
    dizer() {
      const ctx = this.ctx, t = ctx.currentTime;
      if (!this.vaga(1.4)) return;
      const src = ctx.createBufferSource();
      src.buffer = this.ruido;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 2.2;
      bp.frequency.setValueAtTime(180, t);
      bp.frequency.exponentialRampToValueAtTime(1100, t + 0.8);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      src.connect(bp).connect(g);
      src.start(t, 0, 1);
      this.ligar(g, 0.6);
    }
    // absorver: o glóbulo floresce com o acorde do sentimento
    absorver(raizMidi, escala) {
      const ctx = this.ctx, t = ctx.currentTime;
      if (!this.vaga(3)) return;
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(90, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.3, t + 0.015);
      g.gain.setTargetAtTime(0, t + 0.015, 0.22);
      o.connect(g); o.start(t); o.stop(t + 1.5);
      this.ligar(g, 0.3);
      [0, 2, 4, 7].forEach((gr, i) =>
        this.cristal(t + 0.03 + i * 0.045, mtof(grauMidi(raizMidi + 24, escala, gr)), 0.05, 3.2, (i - 1.5) * 0.25)
      );
    }
    // toque no glóbulo: grave e curto, na tônica da peça, com um brilho de vidro
    grave(raizMidi, escala, forca = 1) {
      const ctx = this.ctx, t = ctx.currentTime;
      if (!this.vaga(1.2)) return;
      const f = mtof(raizMidi);
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(f * 1.5, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.22 * forca, t + 0.01);
      g.gain.setTargetAtTime(0, t + 0.01, 0.16);
      o.connect(g); o.start(t); o.stop(t + 1);
      this.ligar(g, 0.25);
      this.cristal(t + 0.01, mtof(grauMidi(raizMidi + 24, escala, 0)), 0.025 * forca, 1.4, 0, 2);
    }
    // coração: tum-tum abafado
    batida(vel = 1) {
      const ctx = this.ctx, t = ctx.currentTime;
      if (!this.vaga(0.8)) return;
      [[0, 0.32], [0.26, 0.2]].forEach(([dt, v]) => {
        const tt = t + dt;
        const o = ctx.createOscillator();
        o.frequency.setValueAtTime(70, tt);
        o.frequency.exponentialRampToValueAtTime(38, tt + 0.18);
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 160;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, tt);
        g.gain.linearRampToValueAtTime(v * vel, tt + 0.014);
        g.gain.setTargetAtTime(0, tt + 0.014, 0.08);
        o.connect(lp).connect(g);
        o.start(tt); o.stop(tt + 0.6);
        this.ligar(g, 0.05);
      });
    }
    // toque discreto ao abrir e fechar painéis
    toque(abrir, raizMidi, escala) {
      const t = this.ctx.currentTime;
      if (!this.vaga(1)) return;
      const gr = abrir ? [4, 7] : [7, 4];
      gr.forEach((x, i) => this.cristal(t + i * 0.07, mtof(grauMidi(raizMidi + 24, escala, x)), 0.035, 1.2, 0.3, 2));
    }
  }

  // ---------- Controle e estado ----------
  const CHAVE = "artifice.som";
  let pref = { musica: true, volMusica: AJUSTES.musicaPadrao, volEfeitos: AJUSTES.efeitosPadrao, mudo: false };
  try { Object.assign(pref, JSON.parse(localStorage.getItem(CHAVE) || "{}")); } catch (_) {}
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(pref)); } catch (_) {} };

  let ctx = null, motor = null, efeitos = null, busMusica, busEfeitos, abafa, filtroToque, presenca, relogio;
  let emocao = "latente";
  let pronto = false;

  const curva = (v) => Math.pow(v / 100, 0.7);

  function iniciar() {
    if (ctx) { if (ctx.state === "suspended" && !document.hidden) ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC({ latencyHint: "playback" });

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.02; comp.release.value = 0.4;
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -2; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.15;
      presenca = ctx.createGain(); // volume geral dos eventos de presença (espelho, silêncio)
      comp.connect(lim).connect(presenca).connect(ctx.destination);

      busMusica = ctx.createGain(); busMusica.gain.value = 0;
      abafa = ctx.createGain();
      filtroToque = ctx.createBiquadFilter(); // aberto: não muda a trilha; fecha quando seguram o glóbulo
      filtroToque.type = "lowpass"; filtroToque.frequency.value = 20000; filtroToque.Q.value = 0.5;
      busMusica.connect(abafa).connect(filtroToque).connect(comp);
      busEfeitos = ctx.createGain();
      busEfeitos.connect(comp);

      motor = new Motor(ctx, busMusica);
      efeitos = new Efeitos(ctx, busEfeitos);
      pronto = true;

      aplicarVolumes(3);
      if (pref.musica) motor.tocar(emocao);
      relogio = setInterval(() => {
        if (ctx.state === "running") motor.agendar(ctx.currentTime + AJUSTES.antecedencia);
      }, 200);
      ctx.resume();
      atualizarUI();
    } catch (e) {
      console.warn("Som indisponível:", e);
    }
  }

  function aplicarVolumes(rampa = 0.4) {
    if (!pronto) return;
    const t = ctx.currentTime;
    const vm = pref.mudo || !pref.musica ? 0 : curva(pref.volMusica);
    const ve = pref.mudo ? 0 : curva(pref.volEfeitos);
    busMusica.gain.cancelScheduledValues(t);
    busMusica.gain.setValueAtTime(busMusica.gain.value, t);
    busMusica.gain.linearRampToValueAtTime(vm, t + rampa);
    busEfeitos.gain.setTargetAtTime(ve, t, 0.05);
  }

  function abafar() {
    // a música recua por um instante para o efeito aparecer
    const t = ctx.currentTime;
    abafa.gain.cancelScheduledValues(t);
    abafa.gain.setTargetAtTime(0.55, t, 0.08);
    abafa.gain.setTargetAtTime(1, t + 0.9, 0.6);
  }

  // abaixa e pausa ao ocultar a aba
  document.addEventListener("visibilitychange", () => {
    if (!pronto) return;
    if (document.hidden) {
      busMusica.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      setTimeout(() => document.hidden && ctx.suspend(), 600);
    } else {
      ctx.resume().then(() => aplicarVolumes(1.5));
    }
  });

  // o navegador só libera som após a primeira interação
  const primeira = () => {
    iniciar();
    removeEventListener("pointerdown", primeira, true);
    removeEventListener("keydown", primeira, true);
  };
  addEventListener("pointerdown", primeira, true);
  addEventListener("keydown", primeira, true);

  // ---------- Interface ----------
  const $ = (id) => document.getElementById(id);
  const ui = {};

  function atualizarUI() {
    if (!ui.nome) return;
    ui.nome.textContent = PECAS[emocao].nome;
    const tocando = pronto && pref.musica && !pref.mudo && ctx.state === "running";
    ui.estado.textContent = !pronto ? "pronta para tocar"
      : pref.mudo ? "em silêncio"
      : !pref.musica ? "música desligada"
      : "tocando";
    document.body.classList.toggle("som-tocando", tocando);
    ui.musica.setAttribute("aria-pressed", String(pref.musica));
    ui.musica.textContent = pref.musica ? "música" : "música (off)";
    ui.mudo.setAttribute("aria-pressed", String(pref.mudo));
    ui.mudo.textContent = pref.mudo ? "devolver o som" : "silenciar tudo";
    ui.volMusica.value = pref.volMusica;
    ui.volEfeitos.value = pref.volEfeitos;
    ui.volMusica.style.setProperty("--v", pref.volMusica + "%");
    ui.volEfeitos.style.setProperty("--v", pref.volEfeitos + "%");
  }

  function montarUI() {
    ui.toggle = $("somToggle");
    ui.painel = $("somPainel");
    ui.nome = $("somNome");
    ui.estado = $("somEstado");
    ui.musica = $("somMusica");
    ui.volMusica = $("somVolMusica");
    ui.volEfeitos = $("somVolEfeitos");
    ui.mudo = $("somMudo");
    if (!ui.toggle) return;

    ui.toggle.addEventListener("click", () => {
      const abrir = ui.painel.hidden;
      ui.painel.hidden = !abrir;
      ui.toggle.setAttribute("aria-expanded", String(abrir));
      Som.toque(abrir);
    });
    ui.musica.addEventListener("click", () => {
      pref.musica = !pref.musica;
      if (pronto) {
        if (pref.musica) motor.tocar(emocao);
        else setTimeout(() => !pref.musica && motor.parar(), 500);
      }
      aplicarVolumes(1.2); salvar(); atualizarUI();
    });
    ui.mudo.addEventListener("click", () => {
      pref.mudo = !pref.mudo;
      aplicarVolumes(0.6); salvar(); atualizarUI();
    });
    ui.volMusica.addEventListener("input", () => {
      pref.volMusica = +ui.volMusica.value;
      if (pref.volMusica > 0 && !pref.musica) { pref.musica = true; if (pronto) motor.tocar(emocao); }
      aplicarVolumes(0.15); salvar(); atualizarUI();
    });
    ui.volEfeitos.addEventListener("input", () => {
      pref.volEfeitos = +ui.volEfeitos.value;
      aplicarVolumes(0.15); salvar(); atualizarUI();
      if (pronto) efeitos.toque(true, PECAS[emocao].raiz, PECAS[emocao].escala);
    });
    addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !ui.painel.hidden) ui.toggle.click();
    });
    atualizarUI();
  }

  // ---------- API usada pelo site ----------
  const seguro = (fn) => (...a) => { try { if (pronto) fn(...a); } catch (e) { console.warn(e); } };

  const Som = {
    emocao(chave) {
      if (!PECAS[chave]) return;
      emocao = chave;
      if (pronto && pref.musica) motor.tocar(chave);
      atualizarUI();
    },
    tecla: seguro(() => efeitos.tecla()),
    dizer: seguro(() => efeitos.dizer()),
    absorver: seguro(() => { abafar(); efeitos.absorver(PECAS[emocao].raiz, PECAS[emocao].escala); }),
    toque: seguro((abrir) => efeitos.toque(abrir, PECAS[emocao].raiz, PECAS[emocao].escala)),
    grave: seguro((forca) => efeitos.grave(PECAS[emocao].raiz, PECAS[emocao].escala, forca)),
    batida: seguro((vel) => efeitos.batida(vel)),
    // abafa a trilha de 0 (aberta) a 1 (como ouvida de dentro), em "seg" segundos
    abafarTrilha: seguro((q, seg = 1) => {
      const t = ctx.currentTime;
      const f = 20000 * Math.pow(380 / 20000, Math.max(0, Math.min(1, q)));
      filtroToque.frequency.cancelScheduledValues(t);
      filtroToque.frequency.setValueAtTime(filtroToque.frequency.value, t);
      filtroToque.frequency.setTargetAtTime(f, t, Math.max(0.05, seg / 3));
    }),
    // leva todo o som até "nivel" (0 a 1) em cerca de "seg" segundos, sem cortes
    presenca: seguro((nivel, seg = 2) => {
      const t = ctx.currentTime;
      presenca.gain.cancelScheduledValues(t);
      presenca.gain.setValueAtTime(presenca.gain.value, t);
      presenca.gain.setTargetAtTime(Math.max(0, Math.min(1, nivel)), t, Math.max(0.05, seg / 3));
    }),
    // para testes: renderiza uma peça fora do tempo real
    _render: async (chave, seg = 60) => {
      const off = new OfflineAudioContext(2, 44100 * seg, 44100);
      const m = new Motor(off, off.destination);
      m.tocar(chave, 0);
      m.agendar(seg);
      return off.startRendering();
    },
    _pecas: PECAS,
    _ajustes: AJUSTES,
  };
  window.Som = Som;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montarUI);
  else montarUI();
})();
