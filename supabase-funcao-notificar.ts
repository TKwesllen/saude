// Minha Saúde — robô das notificações (Supabase Edge Function "saude-notificar").
// Chamado pelo agendador do banco (pg_cron) todo dia às 21h de Brasília.
// Precisa do cabeçalho x-robo-token (a senha do robô, guardada no Vault do banco) e do segredo VAPID_PRIVATE_KEY.
// Corpo opcional: {"modo": "auto" | "dia" | "semana" | "teste"}
// @ts-nocheck
import webpush from "npm:web-push@3.6.7";

// ---- calculos.js (cópia do app) ----
/* Minha Saúde — cálculos (sem tela, para poder testar separado) */
(function (raiz) {
  "use strict";

  const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // Idade em anos completos numa data (texto AAAA-MM-DD)
  function idade(nascimento, naData) {
    const [a, m, d] = nascimento.split("-").map(Number);
    const [A, M, D] = naData.split("-").map(Number);
    return A - a - (M < m || (M === m && D < d) ? 1 : 0);
  }

  /**
   * Meta diária.
   * TMB: Katch-McArdle (370 + 21,6 × massa magra) quando há % de gordura;
   *      senão Mifflin-St Jeor (10×peso + 6,25×altura − 5×idade + 5 homem / −161 mulher).
   * Gasto = TMB × fator de atividade. Meta = gasto − déficit, nunca abaixo da TMB.
   * Proteína = g/kg × peso; gordura = 25% das calorias; carboidrato = o resto.
   */
  function calcularMeta({ sexo, nascimento, altura_cm, atividade, deficit, proteina_gkg }, peso, gordura, hojeIso) {
    const anos = idade(nascimento, hojeIso);
    let tmb, formula, massaMagra = null;
    if (gordura) {
      massaMagra = peso * (1 - gordura / 100);
      tmb = 370 + 21.6 * massaMagra;
      formula = "Katch-McArdle";
    } else {
      tmb = 10 * peso + 6.25 * Number(altura_cm) - 5 * anos + (sexo === "F" ? -161 : 5);
      formula = "Mifflin-St Jeor";
    }
    const gasto = tmb * Number(atividade);
    const desejada = gasto - Number(deficit);
    const meta = Math.round(Math.max(desejada, tmb));
    const prot = Math.round(Number(proteina_gkg) * peso);
    const gord = Math.round((meta * 0.25) / 9);
    const carb = Math.max(0, Math.round((meta - prot * 4 - gord * 9) / 4));
    return {
      anos, formula, massaMagra, tmb: Math.round(tmb), gasto: Math.round(gasto), meta,
      limitada: desejada < tmb, deficitReal: Math.round(gasto - meta), prot, carb, gord,
    };
  }

  // Nutrientes de um alimento (valores por 100 g) para X gramas
  function nutrientes(al, gramas) {
    const f = gramas / 100, r = (v) => Math.round((v || 0) * f * 10) / 10;
    return { kcal: Math.round((al.k || 0) * f), proteina: r(al.p), carbo: r(al.cb), gordura: r(al.g) };
  }

  // Tamanhos visuais (volume aproximado em ml) — vira gramas pela densidade do alimento
  const TAMANHOS = [
    ["Ponta do polegar", 15], ["Baralho de cartas", 90], ["Palma da mão", 100],
    ["Bola de tênis", 150], ["Copo americano", 190], ["Punho fechado", 250],
  ];
  const gramasTamanho = (al, ml) => Math.round(ml * (al.d || 0.8));

  // Busca sem acento: todas as palavras precisam aparecer; os mais comuns primeiro
  function buscar(lista, texto, limite = 40) {
    const termos = norm(texto).split(/[\s,]+/).filter(Boolean);
    if (!termos.length) return [];
    const achados = [];
    for (const a of lista) {
      const alvo = a._busca || (a._busca = norm(a.n + " " + (a.a || "")));
      if (!termos.every((t) => alvo.includes(t))) continue;
      const nome = norm(a.n);
      let pontos = 0;
      if (nome.startsWith(termos[0])) pontos += 4;
      if (a.a && norm(a.a).includes(termos.join(" "))) pontos += 3;
      if (a.pop) pontos += 2;
      if (a.u) pontos += 5;                      // alimento cadastrado por você
      if (a.id && a.id[0] === "b") pontos -= 1.5; // tabela completa do IBGE: só ganha da TACO se for bem melhor
      if (/\bcru[a]?\b/.test(nome) && !termos.some((t) => t.startsWith("cru"))) pontos -= 2;
      pontos -= nome.length / 60;
      achados.push([pontos, a]);
    }
    return achados.sort((x, y) => y[0] - x[0]).slice(0, limite).map((x) => x[1]);
  }

  // Média dos últimos N dias (por data) para cada ponto
  function mediaMovel(pontos, dias = 7) {
    return pontos.map((p, i) => {
      const t0 = Date.parse(p.data) - (dias - 1) * 864e5;
      const janela = pontos.slice(0, i + 1).filter((q) => Date.parse(q.data) >= t0);
      return { data: p.data, v: janela.reduce((s, q) => s + q.v, 0) / janela.length };
    });
  }

  // Tendência (kg por semana) por regressão linear; precisa de 4+ pesagens em 10+ dias
  function tendencia(pontos) {
    if (pontos.length < 4) return null;
    const x = pontos.map((p) => Date.parse(p.data) / 864e5), y = pontos.map((p) => p.v);
    if (x[x.length - 1] - x[0] < 10) return null;
    const mx = x.reduce((s, v) => s + v, 0) / x.length, my = y.reduce((s, v) => s + v, 0) / y.length;
    let num = 0, den = 0;
    for (let i = 0; i < x.length; i++) { num += (x[i] - mx) * (y[i] - my); den += (x[i] - mx) ** 2; }
    const porDia = num / den;
    return { porSemana: porDia * 7, porDia, base: my + porDia * (x[x.length - 1] - mx), ultimoDia: x[x.length - 1] };
  }

  // Carga estimada para 1 repetição (Epley) — para comparar séries com repetições diferentes
  const umaRep = (carga, reps) => (reps > 1 ? carga * (1 + reps / 30) : carga);

  // Gasto estimado de um treino de musculação: MET 5, descontando o que o corpo já gastaria parado
  const MET_TREINO = 5, MIN_PADRAO = 60;
  const gastoTreino = (duracaoMin, peso) => Math.round((MET_TREINO - 1) * (peso || 70) * (Number(duracaoMin) || MIN_PADRAO) / 60);

  // Cardio: MET por tipo e intensidade (Compêndio de Atividades Físicas, valores aproximados).
  // O gasto desconta o que o corpo já gastaria parado (MET - 1), igual à musculação.
  const CARDIO = [
    ["esteira", "Esteira (caminhada)", "🚶", [3.5, 4.5, 6.0]],
    ["caminhada", "Caminhada na rua", "🚶", [3.0, 3.8, 5.0]],
    ["corrida", "Corrida", "🏃", [7.0, 9.0, 11.5]],
    ["bike", "Bicicleta / bike ergométrica", "🚴", [4.0, 6.8, 8.8]],
    ["eliptico", "Elíptico / transport", "🏃", [4.0, 5.0, 7.0]],
    ["escada", "Escada / simulador de escada", "🧗", [4.0, 6.0, 8.8]],
    ["natacao", "Natação", "🏊", [5.8, 7.0, 9.8]],
    ["corda", "Pular corda", "🤸", [8.8, 11.0, 12.3]],
    ["hiit", "HIIT / funcional", "🔥", [6.0, 8.0, 10.0]],
    ["outro", "Outro cardio", "❤️", [4.0, 6.0, 8.0]],
  ];
  const INTENSIDADES = ["leve", "moderada", "forte"];
  function gastoCardio(tipo, intensidade, duracaoMin, peso) {
    const c = CARDIO.find((x) => x[0] === tipo) || CARDIO[CARDIO.length - 1];
    const met = c[3][Math.max(0, INTENSIDADES.indexOf(intensidade))];
    return Math.round((met - 1) * (peso || 70) * (Number(duracaoMin) || 30) / 60);
  }
  // Gasto de um registro da aba Treino: cardio guarda as calorias; musculação calcula pela duração
  const gastoDe = (t, peso) => (t.kcal !== null && t.kcal !== undefined && t.kcal !== "" ? Number(t.kcal) : gastoTreino(t.duracao_min, peso));

  raiz.Calc = { MIN_PADRAO, gastoTreino, CARDIO, INTENSIDADES, gastoCardio, gastoDe, norm, idade, calcularMeta, nutrientes, TAMANHOS, gramasTamanho, buscar, mediaMovel, tendencia, umaRep };
})(globalThis);

// ---- mensagens.js (cópia do app) ----
/* Minha Saúde — textos das notificações (usado pelo app e pelo robô das 21h) */
(function (raiz) {
  "use strict";
  const sorteia = (lista) => lista[Math.floor(Math.random() * lista.length)];
  const n0 = (v) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 }).format(Math.round(v || 0));
  const n1 = (v) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(v || 0);

  // ---------- Na hora em que você lança comida ----------
  const quaseLa = (falta) => sorteia([
    `Faltam só ${n0(falta)} kcal pra fechar o dia. Escolhe bem a próxima refeição 😉`,
    `Já foram 80% da meta. Sobram ${n0(falta)} kcal, usa com sabedoria 🧠`,
    `Reta final! ${n0(falta)} kcal até a meta. Pensa em proteína e salada 🥗`,
  ]);
  const passou = (excesso) => sorteia([
    `Passou ${n0(excesso)} kcal da meta. Hora de fechar a cozinha! 🚪🔒`,
    `Alerta de geladeira: +${n0(excesso)} kcal acima da meta. Amanhã a gente compensa 😅`,
    `Ops, estourou ${n0(excesso)} kcal. Bebe uma água e vai deitar que é mais seguro 💧`,
    `A meta pediu arrego: ${n0(excesso)} kcal a mais. Segura a onda no resto do dia! 🛑`,
  ]);
  const proteinaOk = (g) => sorteia([
    `Proteína do dia batida (${n0(g)} g)! Os músculos agradecem 💪`,
    `${n0(g)} g de proteína! Hoje o bíceps vai dormir feliz 💪😴`,
    `Meta de proteína: ✅. Isso é que é foco!`,
  ]);

  // ---------- Resumo do dia (21h) ----------
  // d = { kcal, proteina, meta, metaProt, itens, sequencia, diasSemPesar, treino }
  function resumoDia(d) {
    if (!d.itens) return { titulo: "Cadê o diário de hoje? 🤔", corpo: sorteia([
      "Nada lançado hoje. Esqueceu ou foi jejum? Lança antes de dormir 😅",
      "O diário de hoje tá em branco. Comida não lançada também tem caloria, viu? 👀",
    ]) };
    const dif = d.meta - d.kcal, protOk = d.proteina >= d.metaProt * 0.9;
    const extras = [];
    if (d.sequencia >= 3) extras.push(`🔥 ${d.sequencia} dias seguidos na meta!`);
    if (d.diasSemPesar >= 7) extras.push(`⚖️ Faz ${d.diasSemPesar} dias que você não sobe na balança.`);
    let titulo, corpo;
    if (dif >= 0 && protOk) {
      titulo = sorteia(["Dia perfeito! 🏆", "Mandou bem demais! 🎯", "Hoje foi 10/10 ✨"]);
      corpo = `${n0(d.kcal)} de ${n0(d.meta)} kcal e ${n0(d.proteina)} g de proteína. ` + sorteia([
        "Continua assim que o resultado vem!", "Disciplina nível monge 🧘", "Pode dormir com a consciência leve 😴"]);
    } else if (dif >= 0) {
      titulo = "Déficit ok, proteína devendo 🍗";
      corpo = `Ficou ${n0(dif)} kcal abaixo da meta, mas faltaram ${n0(d.metaProt - d.proteina)} g de proteína. Amanhã reforça o frango, o ovo ou o whey!`;
    } else if (-dif <= 200) {
      titulo = "Passou raspando 😬";
      corpo = `Ficou ${n0(-dif)} kcal acima da meta. Nada grave, amanhã é dia de ajustar o prato.`;
    } else {
      titulo = sorteia(["A meta chorou hoje 😭", "Dia de rodízio? 🍕", "Hoje o garfo venceu 🍴"]);
      corpo = `${n0(-dif)} kcal acima da meta (${n0(d.kcal)} de ${n0(d.meta)}). ` + sorteia([
        "Amanhã é outro dia: água, proteína e foco!", "Respira, aceita e volta pro plano amanhã 💪",
        "Um dia não estraga nada. Uma semana, sim. Bora corrigir! 🚀"]);
    }
    if (extras.length) corpo += " " + extras.join(" ");
    return { titulo, corpo };
  }

  // ---------- Resumo da semana (domingo 21h) ----------
  // s = { diasLancados, diasNaMeta, mediaKcal, mediaMeta, diasProtOk, variacaoPeso, treinos }
  function resumoSemana(s) {
    const extras = [];
    if (s.variacaoPeso !== null && s.variacaoPeso !== undefined) {
      extras.push(s.variacaoPeso < 0 ? `⚖️ ${n1(-s.variacaoPeso)} kg a menos na semana!` : s.variacaoPeso > 0 ? `⚖️ +${n1(s.variacaoPeso)} kg na semana.` : "⚖️ Peso estável.");
    }
    if (s.treinos) extras.push(`🏋️ ${s.treinos} ${s.treinos === 1 ? "treino" : "treinos"}.`);
    const base = `${s.diasNaMeta} de ${s.diasLancados || 0} dias lançados na meta, média de ${n0(s.mediaKcal)} kcal por dia.`;
    let titulo, corpo;
    if (s.diasLancados < 3) {
      titulo = "Semana fantasma 👻";
      corpo = `Só ${s.diasLancados} ${s.diasLancados === 1 ? "dia lançado" : "dias lançados"}. Sem registro não tem resultado, bora lançar tudo essa semana!`;
    } else if (s.diasNaMeta >= 5 || (s.diasNaMeta / s.diasLancados >= 0.75 && s.mediaKcal <= s.mediaMeta)) {
      titulo = sorteia(["Semana de campeão! 🏆", "Que semana! Tá voando 🚀", "Semana nota 10 🔥"]);
      corpo = base + " " + sorteia(["Se continuar assim, o espelho vai começar a elogiar 😎", "O shape agradece. Mantém o ritmo!", "Foco total, é assim que se faz 💪"]);
    } else if (s.mediaKcal <= s.mediaMeta) {
      titulo = "Semana ok, dá pra melhorar 🙂";
      corpo = base + " Na média ficou dentro, mas teve dia escapando. Essa semana: mais constância!";
    } else {
      titulo = sorteia(["Semana rolando ladeira abaixo 🎳", "Alerta de semana pesada 🚨", "Semana do glutão 🍔"]);
      corpo = base + " " + sorteia([
        "Se você não quiser sair rolando, vai com calma nos doces. FOCO! 🍩🚫",
        "A balança mandou avisar que está preocupada 😅 Bora fechar a boca essa semana!",
        "Calma que a roupa ainda serve... por enquanto. Volta pro plano! 👖",
        "Menos fim de semana eterno, mais plano alimentar. Você consegue! 💪",
      ]);
    }
    if (extras.length) corpo += " " + extras.join(" ");
    return { titulo, corpo };
  }

  raiz.Mensagens = { quaseLa, passou, proteinaOk, resumoDia, resumoSemana };
})(globalThis);


const C = globalThis.Calc, M = globalThis.Mensagens;
const URL_SB = "https://qldgudxaixzzhlxkdxdw.supabase.co", CHAVE = "sb_publishable_gFdUxzGnUqvwhiDRkbfd7A_Lz5MzsI-", VAPID_PUBLICA = "BHA4IczNrMeUNTjHN4_nAqIK9eRYDzjUrM0TGUwrI1pnDGk7yQg5jHTCOJ1FDlCRlymLSfio-rjz8DxGChTnDOQ";
let TOKEN = "";

const diaMais = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const diasEntre = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);

async function rpc(nome, corpo) {
  const r = await fetch(`${URL_SB}/rest/v1/rpc/${nome}`, {
    method: "POST", headers: { apikey: CHAVE, "Content-Type": "application/json" }, body: JSON.stringify(corpo),
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`${nome}: ${r.status} ${txt}`);
  return txt ? JSON.parse(txt) : null;
}

// Monta os números do dia e da semana de um usuário
function calcular(u) {
  const hoje = u.hoje, corpo = u.corpo || [], dias = {}, treinos = {};
  for (const d of u.dias || []) dias[d.data] = { kcal: Number(d.kcal), proteina: Number(d.proteina), itens: Number(d.itens) };
  for (const t of u.treinos || []) (treinos[t.data] ||= []).push(t);
  const ult = corpo[corpo.length - 1];
  if (!ult) return null;
  const peso = Number(ult.peso);
  const gord = [...corpo].reverse().find((c) => c.gordura);
  const base = C.calcularMeta(u.perfil, peso, gord ? Number(gord.gordura) : null, hoje);
  const metaDe = (d) => base.meta + (treinos[d] || []).reduce((s, t) => s + C.gastoDe(t, peso), 0);
  const hojeD = dias[hoje] || { kcal: 0, proteina: 0, itens: 0 };
  let sequencia = 0;
  for (let i = 0; i < 14; i++) {
    const d = diaMais(hoje, -i), x = dias[d];
    if (!x || !x.itens || x.kcal > metaDe(d)) break;
    sequencia++;
  }
  const semana = Array.from({ length: 7 }, (_, i) => diaMais(hoje, -6 + i));
  const lancados = semana.filter((d) => dias[d] && dias[d].itens);
  const antes = [...corpo].reverse().find((c) => c.data < semana[0]);
  const naSemana = corpo.filter((c) => c.data >= semana[0]);
  return {
    dia: { kcal: hojeD.kcal, proteina: hojeD.proteina, itens: hojeD.itens, meta: metaDe(hoje), metaProt: base.prot,
      sequencia, diasSemPesar: diasEntre(ult.data, hoje), treino: !!treinos[hoje] },
    semana: {
      diasLancados: lancados.length,
      diasNaMeta: lancados.filter((d) => dias[d].kcal <= metaDe(d)).length,
      mediaKcal: lancados.length ? lancados.reduce((s, d) => s + dias[d].kcal, 0) / lancados.length : 0,
      mediaMeta: lancados.length ? lancados.reduce((s, d) => s + metaDe(d), 0) / lancados.length : base.meta,
      diasProtOk: lancados.filter((d) => dias[d].proteina >= base.prot * 0.9).length,
      variacaoPeso: antes && naSemana.length ? Math.round((Number(naSemana[naSemana.length - 1].peso) - Number(antes.peso)) * 10) / 10 : null,
      treinos: semana.reduce((s, d) => s + (treinos[d] || []).length, 0),
    },
  };
}


async function executar(modo) {
  const usuarios = (await rpc("saude_notificacoes", { p_token: TOKEN })) || [];
  webpush.setVapidDetails("https://tkwesllen.github.io/saude/", VAPID_PUBLICA, Deno.env.get("VAPID_PRIVATE_KEY"));
  const log = [];
  for (const u of usuarios) {
    const p = u.perfil, r = calcular(u);
    if (!r) { log.push("usuário sem peso registrado"); continue; }
    const msgs = [];
    const domingo = new Date(u.hoje + "T12:00:00Z").getUTCDay() === 0;
    if (modo === "teste") msgs.push({ titulo: "Notificações funcionando ✅", corpo: "O robô das 21h consegue falar com o seu celular. Até mais tarde! 👋", tag: "teste" });
    if ((modo === "auto" && p.notif_dia !== false) || modo === "dia") msgs.push({ ...M.resumoDia(r.dia), tag: "dia" });
    if ((modo === "auto" && domingo && p.notif_semana !== false) || modo === "semana") msgs.push({ ...M.resumoSemana(r.semana), tag: "semana" });
    log.push(`hoje=${u.hoje} dia=${JSON.stringify(r.dia)}`);
    for (const m of msgs) {
      for (const s of u.inscricoes || []) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ titulo: m.titulo, corpo: m.corpo, tag: m.tag, url: "./" }), { TTL: 6 * 3600, urgency: "high" });
          log.push(`[${m.tag}] enviado: ${m.titulo}`);
        } catch (e) {
          log.push(`[${m.tag}] falhou: ${e.statusCode || ""} ${e.body || e.message}`);
          if (e.statusCode === 404 || e.statusCode === 410) await rpc("saude_push_remover", { p_token: TOKEN, p_endpoint: s.endpoint });
        }
      }
    }
  }
  return log;
}

Deno.serve(async (req) => {
  TOKEN = req.headers.get("x-robo-token") || "";
  if (!TOKEN) return new Response("sem token", { status: 401 });
  let modo = "auto";
  try { const b = await req.json(); if (b && b.modo) modo = String(b.modo); } catch (_) {}
  try {
    const log = await executar(modo);
    console.log(log.join("\n"));
    return new Response(JSON.stringify({ ok: true, modo, log }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ ok: false, erro: String(e.message || e) }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
