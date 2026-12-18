/* ==========================================================
   O Artífice — glóbulo, nebulosa e sentimentos
   ========================================================== */

(() => {
  "use strict";

  // ---------- Sentimentos ----------
  // agitação: fraca · normal · agitada (controla velocidade e turbulência)
  const NIVEL = { fraca: 0.12, normal: 0.45, agitada: 1.2 };

  const SENTIMENTOS = {
    latente:     { nome: "Latente",     rgb: [205, 215, 245], nivel: "fraca" },   // estado de repouso, antes de qualquer conversa
    alegria:     { nome: "Alegria",     rgb: [255, 206, 84],  nivel: "normal" },
    tristeza:    { nome: "Tristeza",    rgb: [70, 128, 255],  nivel: "fraca" },
    raiva:       { nome: "Raiva",       rgb: [255, 44, 36],   nivel: "agitada" },
    medo:        { nome: "Medo",        rgb: [150, 80, 255],  nivel: "normal" },
    nojo:        { nome: "Nojo",        rgb: [80, 214, 104],  nivel: "fraca" },
    surpresa:    { nome: "Surpresa",    rgb: [255, 128, 30],  nivel: "agitada" },
    confianca:   { nome: "Confiança",   rgb: [40, 214, 200],  nivel: "normal" },
    expectativa: { nome: "Expectativa", rgb: [255, 112, 178], nivel: "fraca" },
  };

  const reduzMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // estado atual (interpolado) e alvo
  const estado = {
    cor: SENTIMENTOS.latente.rgb.map((v) => v / 255),
    agit: NIVEL.fraca,
    pulso: 0,
    alvoCor: SENTIMENTOS.latente.rgb.map((v) => v / 255),
    alvoAgit: NIVEL.fraca,
    atual: "latente",
    proximidade: 0,   // intimidade: a nebulosa chega mais perto, sem avisar
    prox: 0,
  };

  function sentir(chave) {
    const s = SENTIMENTOS[chave];
    if (!s) return;
    estado.atual = chave;
    estado.alvoCor = s.rgb.map((v) => v / 255);
    estado.alvoAgit = NIVEL[s.nivel];
    document.body.dataset.emotion = chave;
    window.Som?.emocao(chave);
    document.documentElement.style.setProperty("--alma", s.rgb.join(", "));
  }

  // ---------- Shader ----------
  const VERT = `
    attribute vec2 a;
    void main(){ gl_Position = vec4(a, 0.0, 1.0); }
  `;

  const FRAG = `
    precision highp float;
    uniform vec2  uRes;
    uniform float uTime;
    uniform float uFlow; // tempo acumulado na velocidade da agitação
    uniform vec3  uColor;
    uniform float uAgit;
    uniform float uPulse;
    uniform vec2  uCenter;
    uniform float uScale;

    float hash(vec2 p){
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1,0)), u.x),
                 mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
    }
    float fbm(vec2 p){
      float v = 0.0, a = 0.5;
      mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
      for (int i = 0; i < 5; i++){ v += a * noise(p); p = m * p; a *= 0.5; }
      return v;
    }

    void main(){
      vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y);
      vec2 p  = (uv - uCenter) / uScale;
      float d = length(p);

      // tempo da nebulosa: acelera com a agitação
      float t = uFlow * 0.05;

      // ---- Nebulosa (domain warping) ----
      vec2 q = vec2(fbm(p * 1.5 + vec2(0.0, t)), fbm(p * 1.5 + vec2(5.2, -t) ));
      vec2 r = vec2(
        fbm(p * 2.0 + q * (1.4 + 1.2 * uAgit) + vec2(1.7, 9.2) + t * 1.3),
        fbm(p * 2.0 + q * (1.4 + 1.2 * uAgit) + vec2(8.3, 2.8) - t * 1.1)
      );
      float n = fbm(p * 1.7 + r * (1.3 + 0.6 * uAgit));

      float envelope = exp(-d * d * (4.2 - 1.2 * uAgit));
      vec3 tom   = uColor;
      vec3 claro = mix(uColor, vec3(1.0), 0.22);
      vec3 fundo = uColor * 0.28 + vec3(0.012, 0.006, 0.03);

      vec3 col = vec3(0.006, 0.006, 0.012);
      col += fundo * pow(n, 3.2) * envelope * 1.25;
      col += tom * smoothstep(0.5, 1.0, n) * envelope * 0.42;

      // filamentos finos, como fios de energia
      float fio = 1.0 - abs(2.0 * fbm(p * 3.4 + r * 2.2 - t) - 1.0);
      fio = pow(fio, 14.0) * envelope * envelope;
      col += claro * fio * (0.08 + 0.22 * uAgit);

      // ---- Glóbulo ----
      float respira = 0.035 * sin(uTime * 0.9) + 0.012 * sin(uTime * 2.3);
      float R = 0.12 * (1.0 + respira + 0.16 * uPulse);
      float ang = atan(p.y, p.x);
      float borda = fbm(vec2(ang * 1.6 + t * 3.0, d * 6.0 - uFlow * 0.5));
      float Rw = R * (1.0 + (borda - 0.5) * (0.12 + 0.35 * uAgit));

      // energia girando dentro do glóbulo
      vec2 ip = p / R;
      float gira = uFlow * 0.22;
      mat2 rot = mat2(cos(gira), -sin(gira), sin(gira), cos(gira));
      float energia = fbm(rot * ip * 1.8 + q * 2.0 + vec2(uFlow * 0.1, 0.0));

      float corpo = smoothstep(Rw, Rw * 0.55, d);
      float brilho = exp(-max(d - Rw * 0.7, 0.0) * (16.0 - 4.0 * uAgit));
      float halo = exp(-d * 5.0) * (0.2 + 0.12 * uPulse);
      float coroa = exp(-abs(d - Rw) * 60.0) * 0.35;

      col += tom * halo;
      col += claro * brilho * 0.6;
      col += claro * coroa;

      vec3 nucleo = mix(claro, vec3(1.0), smoothstep(R * 0.85, 0.0, d) * 0.9);
      nucleo *= 0.8 + 0.55 * energia;
      col = mix(col, nucleo * (1.15 + 0.5 * uPulse), corpo);

      // ---- Estrelas distantes ----
      vec2 sg = floor(gl_FragCoord.xy / 2.0);
      float h = hash(sg);
      float estrela = step(0.9978, h) * (0.4 + 0.6 * sin(uTime * (0.6 + h * 2.0) + h * 80.0));
      col += vec3(0.75, 0.78, 0.9) * max(estrela, 0.0) * 0.35 * (1.0 - envelope);

      // vinheta e tonemap
      col *= smoothstep(1.1, 0.1, length(uv));
      col = 1.0 - exp(-col * 1.35);

      // dithering para não haver degraus no escuro
      col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const canvas = document.getElementById("artifice");
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" });

  let U = null;
  if (gl) {
    const sh = (tipo, src) => {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const vs = sh(gl.VERTEX_SHADER, VERT);
    const fs = sh(gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram();
    if (vs && fs) {
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
    }
    if (vs && fs && gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "a");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      U = {};
      ["uRes", "uTime", "uFlow", "uColor", "uAgit", "uPulse", "uCenter", "uScale"].forEach(
        (n) => (U[n] = gl.getUniformLocation(prog, n))
      );
    }
  }
  if (!U) document.documentElement.classList.add("sem-webgl");

  // resolução: limitada para manter fluidez
  let largura = 0, altura = 0;
  function ajustar() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const area = innerWidth * innerHeight * dpr * dpr;
    const reduz = area > 2.2e6 ? Math.sqrt(2.2e6 / area) : 1; // telas grandes renderizam um pouco menor
    largura = Math.round(innerWidth * dpr * reduz);
    altura = Math.round(innerHeight * dpr * reduz);
    canvas.width = largura;
    canvas.height = altura;
    if (gl) gl.viewport(0, 0, largura, altura);
  }
  addEventListener("resize", ajustar);
  ajustar();

  // o glóbulo segue o ponteiro de leve
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener("pointermove", (e) => {
    mouse.x = (e.clientX / innerWidth - 0.5) * 2;
    mouse.y = (e.clientY / innerHeight - 0.5) * 2;
  });

  // ---------- Laço ----------
  let antes = performance.now();
  let tempo = Math.random() * 100;
  let fluxo = Math.random() * 100;

  function quadro(agora) {
    const dt = Math.min((agora - antes) / 1000, 0.1);
    antes = agora;
    tempo += dt * (reduzMovimento ? 0.25 : 1);

    // transições lentas, como humor que muda
    const k = 1 - Math.exp(-dt * 0.9);
    for (let i = 0; i < 3; i++) estado.cor[i] += (estado.alvoCor[i] - estado.cor[i]) * k;
    estado.agit += (estado.alvoAgit - estado.agit) * (1 - Math.exp(-dt * 0.7));
    // fraca ≈ 0,5× · normal ≈ 1,2× · agitada ≈ 2,9×
    fluxo += dt * (0.25 + 2.2 * estado.agit) * (reduzMovimento ? 0.25 : 1);
    estado.pulso *= Math.exp(-dt * 1.6);
    if (estado.esperando) estado.pulso = Math.max(estado.pulso, 0.22 + 0.12 * Math.sin(tempo * 3.2));
    estado.prox += (estado.proximidade - estado.prox) * (1 - Math.exp(-dt * 0.15));

    mouse.sx += (mouse.x - mouse.sx) * (1 - Math.exp(-dt * 1.2));
    mouse.sy += (mouse.y - mouse.sy) * (1 - Math.exp(-dt * 1.2));

    if (U) {
      const celular = innerWidth < 600;
      const escala = (celular ? 1.3 : 1) * (1 + 0.12 * estado.prox);
      gl.uniform2f(U.uRes, largura, altura);
      gl.uniform1f(U.uTime, tempo);
      gl.uniform1f(U.uFlow, fluxo);
      gl.uniform3f(U.uColor, estado.cor[0], estado.cor[1], estado.cor[2]);
      gl.uniform1f(U.uAgit, estado.agit);
      gl.uniform1f(U.uPulse, estado.pulso);
      gl.uniform2f(U.uCenter, mouse.sx * 0.012, (celular ? 0.16 : 0.07) - mouse.sy * 0.012);
      gl.uniform1f(U.uScale, escala);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);

  // ---------- Conversa ----------
  const form = document.getElementById("form");
  const campo = document.getElementById("fala");
  const botao = document.getElementById("dizer");
  const resposta = document.getElementById("resposta");

  function falar(texto, cuidado = false) {
    resposta.classList.remove("some");
    resposta.classList.toggle("cuidado", cuidado);
    resposta.textContent = "";
    texto.split(" ").forEach((w, i) => {
      // no cuidado, o 188 e o site viram links que se tocam
      let s;
      const limpo = w.replace(/^[(]+|[.,;:)]+$/g, "");
      if (cuidado && /^(188|192)$/.test(limpo)) {
        s = document.createElement("a");
        s.href = `tel:${limpo}`;
      } else if (cuidado && limpo === "cvv.org.br") {
        s = document.createElement("a");
        s.href = "https://cvv.org.br";
        s.target = "_blank";
        s.rel = "noopener";
      } else s = document.createElement("span");
      s.classList.add("p");
      s.textContent = w;
      s.style.animationDelay = `${i * (cuidado ? 25 : 70)}ms`;
      resposta.appendChild(s);
      resposta.appendChild(document.createTextNode(" "));
    });
  }

  function eco(texto) {
    const el = document.createElement("div");
    el.className = "eco";
    el.textContent = texto;
    const r = form.getBoundingClientRect();
    const alvoY = innerHeight * (innerWidth < 600 ? 0.4 : 0.43);
    el.style.top = `${r.top + 16}px`;
    el.style.setProperty("--sobe", `${alvoY - r.top - 16}px`);
    document.body.appendChild(el);
    el.addEventListener("animationend", () => el.remove());
  }

  campo.addEventListener("input", () => (botao.disabled = esperando || !campo.value.trim()));
  campo.addEventListener("keydown", (e) => {
    if (e.key.length === 1 || e.key === "Backspace") window.Som?.tecla();
  });
  botao.disabled = true;

  // histórico só na memória desta aba; "esquecer-me" também o apaga
  let historico = [];
  let esperando = false;
  const CANSADO = "Cansei. Volta mais tarde?";
  const ESPERA_MAX = 10000;

  async function perguntarIA() {
    const ctrl = new AbortController();
    const relogio = setTimeout(() => ctrl.abort(), ESPERA_MAX);
    try {
      const r = await fetch("/api/falar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mensagens: historico.slice(-12), camada: window.Motor.camada() }),
        signal: ctrl.signal,
      });
      if (!r.ok) throw new Error(`api ${r.status}`);
      const d = await r.json();
      if (typeof d.fala !== "string" || !d.fala.trim()) throw new Error("vazia");
      return d;
    } finally {
      clearTimeout(relogio);
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const texto = campo.value.trim();
    if (!texto || esperando) return;
    campo.value = "";
    botao.disabled = true;

    eco(texto);
    window.Som?.dizer();
    const chegou = new Promise((ok) => setTimeout(ok, 750));

    // cuidado primeiro, sem passar pela IA
    const c = window.Motor.cuidado(texto);
    if (c) {
      await chegou;
      falar(c.texto, true);
      estado.pulso = 0.2;
      sentir(c.sentimento);
      return;
    }

    esperando = true;
    estado.esperando = true;
    historico.push({ papel: "pessoa", texto });
    resposta.classList.add("some");

    let r;
    try {
      [r] = await Promise.all([perguntarIA(), chegou.then(() => window.Som?.absorver())]);
    } catch (erro) {
      console.warn("Artífice sem resposta:", erro.message);
      historico.pop();
      r = { fala: CANSADO, sentimento: "latente", falhou: true };
    }
    esperando = false;
    estado.esperando = false;
    botao.disabled = !campo.value.trim();

    if (r.cuidado) {
      historico.pop();
      falar(r.fala, true);
      estado.pulso = 0.2;
      sentir("latente");
      return;
    }
    if (!r.falhou) {
      historico.push({ papel: "artifice", texto: r.fala });
      window.Motor.registrar(texto, r.sentimento);
    }
    falar(r.fala);
    estado.pulso = 1;
    sentir(r.sentimento);
    estado.proximidade = window.Motor.proximidade();
  });

  sentir(window.Motor.humorInicial());
  estado.proximidade = estado.prox = window.Motor.proximidade();

  // ---------- Esquecer-me ----------
  const esquecer = document.getElementById("esquecer");
  let confirmando = 0;
  const rotulo = () => {
    esquecer.hidden = !window.Motor.temMemoria();
    esquecer.textContent = "esquecer-me";
    esquecer.classList.remove("confirma");
  };
  esquecer.addEventListener("click", () => {
    if (!confirmando) {
      esquecer.textContent = "esquecer tudo?";
      esquecer.classList.add("confirma");
      confirmando = setTimeout(() => { confirmando = 0; rotulo(); }, 4000);
      return;
    }
    clearTimeout(confirmando);
    confirmando = 0;
    historico = [];
    const r = window.Motor.esquecer();
    falar(r.texto);
    sentir(r.sentimento || "latente");
    estado.proximidade = 0;
    rotulo();
  });
  form.addEventListener("submit", () => setTimeout(rotulo, 800));
  rotulo();

  setTimeout(() => campo.focus({ preventScroll: true }), 3800);
})();
