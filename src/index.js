/* ==========================================================
   O Artífice — Worker
   POST /api/falar: recebe as últimas falas e devolve { fala, sentimento }.
   Nada do que a pessoa escreve é guardado aqui.
   ========================================================== */

import PERSONAGEM from "./personagem.txt";
import FALAS from "../public/falas.json";

const MODELO = "@cf/google/gemma-4-26b-a4b-it";
const SENTIMENTOS = ["alegria", "tristeza", "raiva", "medo", "nojo", "surpresa", "confianca", "expectativa", "latente"];
const CAMADAS = ["estranho", "conhecido", "intimo"];
const LIMITES = {
  corpo: 8000,       // bytes do pedido
  mensagens: 12,     // últimas falas consideradas
  texto: 280,        // caracteres por fala (igual ao campo da página)
  resposta: 120,     // caracteres da fala do Artífice
};

// ---------- Cuidado: a mesma checagem do falas.js ----------
const norm = (s) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const GATILHOS = FALAS.cuidado.gatilhos.map(norm);
const temRisco = (t) => {
  const s = ` ${norm(t)} `;
  return GATILHOS.some((g) => s.includes(` ${g} `));
};
const CUIDADO = { fala: FALAS.cuidado.texto, sentimento: "latente", cuidado: true };

// ---------- Personagem ----------
// O texto antes de "# Camadas" vale sempre; cada linha [camada] entra só na sua vez.
const [BASE, BLOCO_CAMADAS = ""] = PERSONAGEM.split(/^# Camadas.*$/m);
const LINHA_CAMADA = Object.fromEntries(
  [...BLOCO_CAMADAS.matchAll(/^\[(\w+)\]\s*(.+)$/gm)].map((m) => [m[1], m[2].trim()])
);

const ESQUEMA = {
  type: "json_schema",
  json_schema: {
    name: "fala_do_artifice",
    strict: true,
    schema: {
      type: "object",
      properties: {
        fala: { type: "string" },
        sentimento: { type: "string", enum: SENTIMENTOS },
        risco: { type: "boolean" },
      },
      required: ["fala", "sentimento", "risco"],
      additionalProperties: false,
    },
  },
};

const json = (dados, status = 200) =>
  new Response(JSON.stringify(dados), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function validar(corpo) {
  if (!corpo || typeof corpo !== "object" || !Array.isArray(corpo.mensagens)) return null;
  const camada = CAMADAS.includes(corpo.camada) ? corpo.camada : "estranho";
  const mensagens = corpo.mensagens.slice(-LIMITES.mensagens).map((m) => ({
    papel: m && m.papel === "artifice" ? "artifice" : "pessoa",
    texto: typeof m?.texto === "string" ? m.texto.trim().slice(0, LIMITES.texto) : "",
  })).filter((m) => m.texto);
  if (!mensagens.length || mensagens[mensagens.length - 1].papel !== "pessoa") return null;
  return { camada, mensagens };
}

async function falar(request, env) {
  if (request.method !== "POST") return json({ erro: "método" }, 405);
  if (Number(request.headers.get("content-length") || 0) > LIMITES.corpo) return json({ erro: "grande" }, 413);

  // limite por visitante (IP), sem guardar nada além da contagem
  const ip = request.headers.get("cf-connecting-ip") || "anon";
  if (env.LIMITE) {
    const { success } = await env.LIMITE.limit({ key: ip });
    if (!success) return json({ erro: "limite" }, 429);
  }

  let corpo;
  try {
    const bruto = await request.text();
    if (bruto.length > LIMITES.corpo) return json({ erro: "grande" }, 413);
    corpo = JSON.parse(bruto);
  } catch {
    return json({ erro: "json" }, 400);
  }
  const pedido = validar(corpo);
  if (!pedido) return json({ erro: "pedido" }, 400);

  // cuidado antes da IA, também aqui
  const ultima = pedido.mensagens[pedido.mensagens.length - 1].texto;
  if (temRisco(ultima)) return json(CUIDADO);

  const sistema = [BASE.trim(), LINHA_CAMADA[pedido.camada]].filter(Boolean).join("\n\n");
  const messages = [{ role: "system", content: sistema }];
  // o Artífice pode falar primeiro ou duas vezes seguidas (eventos da página):
  // junta falas seguidas do mesmo lado e abre com a pessoa, para os papéis alternarem
  for (const m of pedido.mensagens) {
    const role = m.papel === "artifice" ? "assistant" : "user";
    const anterior = messages[messages.length - 1];
    if (anterior.role === role) anterior.content += `\n${m.texto}`;
    else {
      if (role === "assistant" && anterior.role === "system") messages.push({ role: "user", content: "(chegou e ainda não disse nada)" });
      messages.push({ role, content: m.texto });
    }
  }

  const chamar = (msgs, temperatura) =>
    env.AI.run(MODELO, {
      messages: msgs,
      max_completion_tokens: 80,
      temperature: temperatura,
      chat_template_kwargs: { enable_thinking: false },
      response_format: ESQUEMA,
    });
  // falha passageira da IA (erro, JSON quebrado ou sem fala): tenta de novo uma vez
  const perguntar = async (msgs, temperatura) => {
    for (let tentativa = 0; ; tentativa++) {
      try {
        const r = await chamar(msgs, temperatura);
        let s = r?.choices?.[0]?.message?.content ?? r?.response;
        if (typeof s === "string") s = JSON.parse(s);
        if (!s || (s.risco !== true && !(typeof s.fala === "string" && s.fala.trim()))) throw new Error("sem fala");
        return s;
      } catch (e) {
        if (tentativa >= 1) throw e;
        console.warn("IA falhou, tentando de novo:", e?.message || e);
      }
    }
  };
  const limpar = (s) => (typeof s?.fala === "string" ? s.fala.replace(/\s+/g, " ").trim().slice(0, LIMITES.resposta) : "");

  // perguntas já feitas, para não repetir
  const anteriores = pedido.mensagens.filter((m) => m.papel === "artifice");
  const feitas = new Set(anteriores.map((m) => norm(m.texto)));
  // abertura "o que" / "por que": não pode repetir a da pergunta anterior
  const abertura = (f) => (norm(f).match(/^(o que|por que|porque)\b/) || [])[1]?.replace("porque", "por que") || "";
  const aberturaAnterior = anteriores.length ? abertura(anteriores[anteriores.length - 1].texto) : "";

  let saida, fala;
  try {
    saida = await perguntar(messages, 0.7);
    fala = limpar(saida);
    const repetiuAbertura = (f) => aberturaAnterior && abertura(f) === aberturaAnterior;
    const ruim = (f) => !f || feitas.has(norm(f)) || !f.endsWith("?") || repetiuAbertura(f);
    if (saida?.risco !== true && ruim(fala)) {
      // repetiu ou não perguntou: uma única nova tentativa, dizendo o que corrigir
      const motivo = feitas.has(norm(fala))
        ? `Você já perguntou: "${fala}". Faça outra pergunta, diferente.`
        : repetiuAbertura(fala)
          ? `Sua última pergunta já começou com "${aberturaAnterior}". Refaça sem começar com "O que" nem "Por que": peça um caso, aponte uma contradição, inverta ou duvide.`
          : "Responda com uma pergunta, terminando em ponto de interrogação.";
      const nova = await perguntar([...messages, { role: "system", content: motivo }], 0.9);
      if (nova?.risco === true || !ruim(limpar(nova))) {
        saida = nova;
        fala = limpar(nova);
      }
    }
  } catch (e) {
    console.error("IA falhou", e?.message || e);
    return json({ erro: "ia" }, 503);
  }

  if (saida?.risco === true) return json(CUIDADO);
  if (!fala) return json({ erro: "vazia" }, 502);
  const sentimento = SENTIMENTOS.includes(saida?.sentimento) ? saida.sentimento : "latente";
  return json({ fala, sentimento });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/falar") return falar(request, env);
    if (url.pathname.startsWith("/api/")) return json({ erro: "não encontrado" }, 404);
    return env.ASSETS.fetch(request);
  },
};
