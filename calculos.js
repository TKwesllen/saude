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
})(typeof window !== "undefined" ? window : globalThis);
