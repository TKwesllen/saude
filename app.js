/* Minha Saúde — app (HTML + JS puro, dados no Supabase) */
(function () {
  "use strict";
  const C = window.Calc;

  const REFEICOES = [
    { k: "cafe", n: "Café da manhã", emoji: "🍳" },
    { k: "lanche_manha", n: "Lanche da manhã", emoji: "🍎" },
    { k: "almoco", n: "Almoço", emoji: "🍛" },
    { k: "lanche", n: "Lanche da tarde", emoji: "🍌" },
    { k: "cafe_tarde", n: "Café da tarde", emoji: "🥪" },
    { k: "jantar", n: "Jantar", emoji: "🥗" },
    { k: "ceia", n: "Ceia", emoji: "🥛" },
  ];
  // Atividade do dia a dia, SEM contar o treino (o treino entra só nos dias em que é registrado)
  const ATIVIDADES = [
    [1.2, "Sedentário", "Trabalho sentado, anda pouco"],
    [1.375, "Pouco ativo", "Anda bastante ou trabalha em pé"],
    [1.55, "Ativo", "Trabalho com esforço físico"],
    [1.725, "Muito ativo", "Trabalho braçal pesado"],
    [1.9, "Extremamente ativo", "Trabalho braçal muito pesado o dia todo"],
  ];
  // Gasto do treino (musculação): MET 5, descontando o que o corpo já gastaria parado
  const MIN_PADRAO = C.MIN_PADRAO;
  const gastoTreino = (t) => C.gastoDe(t, pesoAtual());
  const ehCardio = (t) => t && t.tipo === "cardio";
  const cardioInfo = (tipo) => C.CARDIO.find((c) => c[0] === tipo) || C.CARDIO[C.CARDIO.length - 1];
  async function treinosDoPeriodo(de, ate) {
    const r = await sb.from("saude_treinos").select("id,data,nome,duracao_min,tipo,kcal").gte("data", de).lte("data", ate);
    checar(r, "carregar os treinos");
    const porDia = {}; for (const t of r.data) (porDia[t.data] ||= []).push(t);
    return porDia;
  }
  const extraDoDia = (lista) => (lista || []).reduce((s, t) => s + gastoTreino(t), 0);
  const DIAS_SEM = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  // Figuras para os tamanhos de comparação (mesma ordem de Calc.TAMANHOS)
  const EMOJI_TAMANHO = ["👍", "🃏", "✋", "🥎", "🥛", "✊"];
  const NOME_TAMANHO = ["Polegar", "Baralho", "Palma da mão", "Bola de tênis", "Copo americano", "Punho fechado"];

  // ---------------- Ícones ----------------
  const ICONES = window.ICONES || {};
  const ic = (nome, extra = "") =>
    `<svg class="ic ${nome === "dumbbell" ? "halter " : ""}${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nome] || ""}</svg>`;
  const LOGO = () => `<svg viewBox="0 0 52 40" aria-hidden="true">
    <path d="M5 34 11.5 9.5 22 27l8.5-15.5" fill="none" stroke="var(--lima)" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M30.5 15C31 6.5 37.5 2.6 47.5 2.2 47 11.4 41.6 16.4 32 16.2Z" fill="var(--lima)"/>
    <path d="M32.5 15.2C36 11 39.6 8 44.5 5.3" stroke="var(--fundo)" stroke-width="1.6" stroke-linecap="round" fill="none"/></svg>`;
  function pintarIconesEstaticos() {
    document.querySelectorAll("i[data-ic]").forEach((el) => (el.outerHTML = ic(el.dataset.ic, el.className || "")));
    document.querySelectorAll("[data-logo]").forEach((el) => (el.innerHTML = LOGO()));
  }
  pintarIconesEstaticos();

  // Figura de cada alimento (pelo nome, senão pela categoria)
  const EMOJI_NOME = [
    [/^sorvete|^picole|geladinho|milk shake/, "🍦"], [/^arroz/, "🍚"], [/^feij|^baiao|feijoada/, "🥘"], [/^bolo|quindim|torta/, "🍰"], [/^pao|torrada|^biscoito|bolacha/, "🍞"],
    [/^frango|^peru|coxinha/, "🍗"], [/^cafe|capuccino/, "☕"], [/^banana/, "🍌"], [/^ovo|omelete/, "🥚"], [/^pizza/, "🍕"],
    [/^macarrao|lasanha|nhoque|yakisoba/, "🍝"], [/^maca\b|^maca,/, "🍎"], [/^laranja|tangerina/, "🍊"], [/^leite|^iogurte|^queijo|requeijao/, "🥛"],
    [/^batata/, "🥔"], [/^tomate/, "🍅"], [/^cenoura/, "🥕"], [/^alface|couve|rucula|agriao|repolho|salada/, "🥬"], [/^chocolate|achocolatado/, "🍫"],
    [/^refrigerante|suco|bebida/, "🥤"], [/^cerveja/, "🍺"], [/^uva/, "🍇"], [/^abacaxi/, "🍍"], [/^melancia/, "🍉"], [/^morango/, "🍓"],
    [/^tapioca|beiju|cuscuz/, "🌮"], [/^mandioca|farinha|farofa/, "🥖"], [/^aveia|granola|cereal/, "🥣"], [/^carne|hamburguer|bife/, "🥩"],
    [/^porco|linguica|bacon|presunto|mortadela/, "🥓"], [/^sardinha|atum|peixe|pescada|merluza|salmao|tilapia|abadejo|cacao|corvina/, "🐟"],
    [/^camarao/, "🦐"], [/^azeite|oleo|manteiga|margarina/, "🧈"], [/^acucar|mel\b|doce|geleia|rapadura/, "🍯"], [/^castanha|amendoim|noz|amendoa|pacoca/, "🥜"],
    [/^whey|proteina|suplemento/, "💪"],
  ];
  const EMOJI_CAT = { "Cereais e derivados": "🌾", "Verduras, hortaliças e derivados": "🥦", "Frutas e derivados": "🍎", "Gorduras e óleos": "🧈",
    "Pescados e frutos do mar": "🐟", "Carnes e derivados": "🥩", "Leite e derivados": "🥛", "Bebidas (alcoólicas e não alcoólicas)": "🥤",
    "Ovos e derivados": "🥚", "Produtos açucarados": "🍬", "Miscelâneas": "🧂", "Outros alimentos industrializados": "🥫",
    "Alimentos preparados": "🍲", "Leguminosas e derivados": "🥘", "Nozes e sementes": "🥜" };
  function emojiDe(nome, cat) {
    const n = C.norm(nome);
    for (const [re, e] of EMOJI_NOME) if (re.test(n)) return e;
    return EMOJI_CAT[cat] || "🍽️";
  }

  // ---------------- Supabase ----------------
  const cfg = window.APP_CONFIG || {};
  const $app = document.getElementById("app");
  if (!cfg.SUPABASE_URL || !window.supabase) {
    document.body.classList.remove("deslogado");
    $app.innerHTML = `<div class="cartao"><h2>Falta configurar</h2><p>Confira o arquivo <b>config.js</b>.</p></div>`;
    return;
  }
  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);

  // ---------------- Utilitários ----------------
  const pad = (n) => String(n).padStart(2, "0");
  const isoDe = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hojeIso = () => isoDe(new Date());
  const somarDias = (iso, n) => { const [a, m, d] = iso.split("-").map(Number); return isoDe(new Date(a, m - 1, d + n)); };
  const dataCurta = (iso) => { const [a, m, d] = iso.split("-").map(Number); return `${pad(d)}/${pad(m)}${a !== new Date().getFullYear() ? "/" + String(a).slice(2) : ""}`; };
  const diaMes = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${d} ${MESES[m - 1]}`; };
  const diaSemana = (iso) => { const [a, m, d] = iso.split("-").map(Number); return DIAS_SEM[new Date(a, m - 1, d).getDay()]; };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt0 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
  const fmt1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
  const n0 = (v) => fmt0.format(Math.round(v || 0));
  const n1 = (v) => fmt1.format(v || 0);
  const lerNum = (t) => {
    const s = String(t ?? "").trim().replace(/\s|kg|kcal|g|%/gi, "").replace(",", ".");
    if (!s) return null;
    const v = Number(s);
    return isFinite(v) && v >= 0 ? v : NaN;
  };
  let avisoTimer;
  function aviso(msg, ruim) {
    const el = document.getElementById("aviso");
    el.textContent = msg; el.className = "aviso" + (ruim ? " ruim" : ""); el.hidden = false;
    clearTimeout(avisoTimer); avisoTimer = setTimeout(() => (el.hidden = true), ruim ? 5000 : 2200);
  }
  function checar({ error }, oque) {
    if (error) { console.error(error); aviso(`Erro ao ${oque}: ${error.message}`, true); throw error; }
  }
  const soma = (itens, campo) => itens.reduce((s, x) => s + Number(x[campo] || 0), 0);
  const nomeCurto = (n) => n.split(",")[0];
  const resumoItens = (itens) => {
    if (!itens.length) return "Nada lançado";
    const nomes = [...new Set(itens.map((x) => nomeCurto(x.nome)))];
    return nomes.slice(0, 2).join(" e ") + (nomes.length > 2 ? ` +${nomes.length - 2}` : "");
  };
  // Refeição sugerida pelo horário
  const refeicaoAgora = () => { const d = new Date(), h = d.getHours() + d.getMinutes() / 60;
    return h < 7.5 ? "cafe" : h < 10.5 ? "lanche_manha" : h < 13.5 ? "almoco" : h < 16 ? "lanche" : h < 18.5 ? "cafe_tarde" : h < 22 ? "jantar" : "ceia"; };
  // Dieta com opções: cada refeição pode ter várias opções (1, 2, 3…); a opção 1 é a principal
  const opDe = (x) => Number(x.opcao || 1);
  const opcoesDe = (k) => [...new Set(st.dieta.filter((x) => x.refeicao === k).map(opDe))].sort((a, b) => a - b);
  const planoOp = (k, op) => st.dieta.filter((x) => x.refeicao === k && opDe(x) === op);
  const planoPrincipal = () => REFEICOES.flatMap((r) => { const ops = opcoesDe(r.k); return ops.length ? planoOp(r.k, ops[0]) : []; });

  // ---------------- Estado ----------------
  const st = {
    user: null, aba: "hoje", dia: hojeIso(),
    perfil: null, corpo: [], meta: null,
    diario: [], dieta: [], meus: [], recentes: null,
    treinos: [], series: [], fichas: [], editor: null, fichaEd: null, cardioEd: null, periodo: 30, exercicioEvo: "",
  };
  function pesoAtual() { return st.corpo.length ? Number(st.corpo[st.corpo.length - 1].peso) : null; }
  function gorduraAtual() {
    for (let i = st.corpo.length - 1; i >= 0; i--) if (st.corpo[i].gordura) return Number(st.corpo[i].gordura);
    return null;
  }
  function recalcularMeta() {
    const p = pesoAtual();
    st.meta = st.perfil && p ? C.calcularMeta(st.perfil, p, gorduraAtual(), hojeIso()) : null;
  }

  // ---------------- Dados ----------------
  async function carregarBase() {
    const [rp, rc, rm] = await Promise.all([
      sb.from("saude_perfil").select("*").limit(1),
      sb.from("saude_corpo").select("*").order("data"),
      sb.from("saude_alimentos").select("*").order("nome"),
    ]);
    checar(rp, "carregar o perfil"); checar(rc, "carregar as medidas"); checar(rm, "carregar seus alimentos");
    st.perfil = rp.data[0] || null;
    st.corpo = rc.data;
    st.meus = rm.data;
    recalcularMeta();
    setTimeout(sincronizarPush, 1500);
  }
  const meuParaAl = (m) => ({
    id: "u" + m.id, n: m.nome, k: Number(m.kcal), p: Number(m.proteina), cb: Number(m.carbo), g: Number(m.gordura),
    d: 0.8, u: true, m: m.porcao_g ? [[m.porcao_nome || "porção", Number(m.porcao_g)]] : undefined, pop: 1,
  });
  const todosAlimentos = () => st.meus.map(meuParaAl).concat(window.ALIMENTOS_BASE || []);
  const alimentoPorRef = (ref) => todosAlimentos().find((a) => a.id === ref);
  const emojiItem = (x) => { const al = x.ref ? alimentoPorRef(x.ref) : null; return emojiDe(x.nome, al && al.c); };

  async function carregarDiario() {
    const r = await sb.from("saude_diario").select("*").eq("data", st.dia).order("criado_em");
    checar(r, "carregar o dia");
    st.diario = r.data;
  }
  async function carregarDieta() {
    const r = await sb.from("saude_dieta").select("*").order("criado_em");
    checar(r, "carregar sua dieta");
    st.dieta = r.data;
  }
  async function carregarRecentes() {
    if (st.recentes) return st.recentes;
    const r = await sb.from("saude_diario").select("nome,ref,quantidade,gramas,kcal,proteina,carbo,gordura")
      .order("criado_em", { ascending: false }).limit(300);
    checar(r, "carregar os recentes");
    const vistos = new Set(); st.recentes = [];
    for (const x of r.data) {
      const chave = x.nome + "|" + x.quantidade;
      if (vistos.has(chave)) continue;
      vistos.add(chave); st.recentes.push(x);
      if (st.recentes.length >= 15) break;
    }
    return st.recentes;
  }
  async function caloriasPorDia(de, ate) {
    const r = await sb.from("saude_diario").select("data,kcal").gte("data", de).lte("data", ate);
    checar(r, "carregar as calorias");
    const porDia = {}; for (const x of r.data) porDia[x.data] = (porDia[x.data] || 0) + Number(x.kcal);
    return porDia;
  }

  // ---------------- Navegação ----------------
  const TITULOS = { hoje: "Hoje", dieta: "Minha dieta", corpo: "Corpo e evolução", treino: "Treinos", ajustes: "Ajustes", inicio: "Bem-vindo" };
  function atualizarTopo() {
    document.body.classList.toggle("deslogado", !st.user);
    document.body.dataset.aba = st.aba;
    const ehHoje = st.dia === hojeIso();
    document.getElementById("titulo").textContent = st.aba === "hoje" && !ehHoje ? "Diário" : TITULOS[st.aba];
    document.getElementById("subtitulo").textContent = st.aba === "hoje" ? `${diaSemana(st.dia)}, ${diaMes(st.dia)}` : "";
    document.getElementById("diaNav").hidden = st.aba !== "hoje";
    document.getElementById("rotuloDia").textContent = (ehHoje ? "Hoje, " : "") + diaMes(st.dia);
    document.getElementById("inpDia").value = st.dia;
    document.getElementById("diaProx").disabled = st.dia >= hojeIso();
    document.querySelectorAll("[data-aba]").forEach((b) => b.classList.toggle("ativa", b.dataset.aba === st.aba));
    document.getElementById("usuarioSidebar").textContent = st.user ? st.user.email : "";
  }
  document.querySelectorAll("[data-aba]").forEach((b) => (b.onclick = () => abrir(b.dataset.aba)));
  document.getElementById("diaAnt").onclick = () => { st.dia = somarDias(st.dia, -1); abrir("hoje"); };
  document.getElementById("diaProx").onclick = () => { if (st.dia < hojeIso()) { st.dia = somarDias(st.dia, 1); abrir("hoje"); } };
  document.getElementById("inpDia").onchange = (e) => { if (e.target.value) { st.dia = e.target.value > hojeIso() ? hojeIso() : e.target.value; abrir("hoje"); } };

  async function abrir(aba) {
    if (!st.perfil || !st.corpo.length) aba = "inicio";
    if (aba !== "treino") { st.editor = null; st.fichaEd = null; st.cardioEd = null; }
    st.aba = aba;
    atualizarTopo();
    try {
      if (aba === "inicio") telaInicio();
      else if (aba === "hoje") await telaHoje();
      else if (aba === "dieta") { await carregarDieta(); telaDieta(); }
      else if (aba === "corpo") await telaCorpo();
      else if (aba === "treino") await telaTreino();
      else telaAjustes();
    } catch (e) { /* aviso já mostrado */ }
    window.scrollTo(0, 0);
  }

  // ---------------- Login ----------------
  function telaLogin() {
    atualizarTopo();
    document.getElementById("login").innerHTML = `
      <div class="login-cartao">
        <div class="login-topo">
          <span class="login-logo">${LOGO()}</span>
          <h1>Minha Saúde</h1>
          <p>Dieta, corpo e treino num lugar só</p>
        </div>
        <form class="login-form" id="formLogin">
          <h2>Entrar</h2>
          <p class="sub">Use o mesmo login do app de despesas.</p>
          <label class="campo">E-mail
            <span class="entrada">${ic("mail")}<input type="email" name="email" placeholder="E-mail" autocomplete="username" required></span>
          </label>
          <label class="campo">Senha
            <span class="entrada">${ic("lock")}<input type="password" name="senha" placeholder="Senha" autocomplete="current-password" required>
              <button type="button" class="olho" id="btnOlho" aria-label="Mostrar senha">${ic("eye")}</button></span>
          </label>
          <div class="erro" id="erroLogin"></div>
          <button class="btn btn-primario largo" type="submit">Entrar</button>
        </form>
      </div>`;
    const f = document.getElementById("formLogin");
    document.getElementById("btnOlho").onclick = (e) => {
      const ver = f.senha.type === "password";
      f.senha.type = ver ? "text" : "password";
      e.currentTarget.innerHTML = ic(ver ? "eye-off" : "eye");
    };
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const btn = f.querySelector("button[type=submit]");
      btn.disabled = true;
      const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.senha.value });
      btn.disabled = false;
      if (error) document.getElementById("erroLogin").textContent =
        error.message.includes("Invalid") ? "E-mail ou senha incorretos." : error.message;
    };
  }

  // ---------------- Perfil (partes: dados pessoais e metas) ----------------
  function formPerfilHtml({ dados = true, metas = true, peso = false } = {}) {
    const p = st.perfil || { sexo: "M", nascimento: "", altura_cm: "", atividade: 1.55, deficit: 500, proteina_gkg: 2, peso_meta: "" };
    return `
      ${dados ? `<div class="seg" id="segSexo">
        <button type="button" data-sexo="M" class="${p.sexo === "M" ? "ativo" : ""}">Homem</button>
        <button type="button" data-sexo="F" class="${p.sexo === "F" ? "ativo" : ""}">Mulher</button>
      </div>
      <div class="dupla">
        <label class="campo">Data de nascimento
          <span class="entrada">${ic("calendar")}<input name="nascimento" type="date" value="${esc(p.nascimento)}" required></span></label>
        <label class="campo">Altura (cm)
          <span class="entrada">${ic("ruler")}<input name="altura" inputmode="decimal" value="${p.altura_cm ? n1(p.altura_cm) : ""}" placeholder="175" required></span></label>
      </div>
      ${peso ? `<div class="dupla">
        <label class="campo">Peso atual (kg)
          <span class="entrada">${ic("scale")}<input name="peso" inputmode="decimal" placeholder="80,0" required></span></label>
        <label class="campo">% de gordura <small>(opcional)</small>
          <span class="entrada">${ic("activity")}<input name="gordura" inputmode="decimal" placeholder="Ex: 22"></span></label>
      </div>` : ""}
      <label class="campo">Atividade no dia a dia <small>(sem contar o treino)</small>
        <span class="entrada">${ic("activity")}<select name="atividade">${ATIVIDADES.map(([v, t, d]) =>
          `<option value="${v}" ${Math.abs(Number(p.atividade) - v) < 0.001 ? "selected" : ""}>${t} — ${d}</option>`).join("")}</select>${ic("chevron-down", "seta-select")}</span></label>` : ""}
      ${metas ? `<div class="tripla">
        <label class="campo">Déficit por dia (kcal)
          <span class="entrada">${ic("trending-down")}<input name="deficit" inputmode="numeric" value="${p.deficit}" required></span></label>
        <label class="campo">Proteína (g por kg)
          <span class="entrada">${ic("biceps-flexed")}<input name="proteina" inputmode="decimal" value="${n1(p.proteina_gkg)}" required></span></label>
        <label class="campo">Peso meta (kg)
          <span class="entrada">${ic("target")}<input name="pesoMeta" inputmode="decimal" value="${p.peso_meta ? n1(p.peso_meta) : ""}" placeholder="Opcional"></span></label>
      </div>` : ""}
      <div class="erro" data-erro></div>`;
  }
  function ligarFormPerfil(form, aoSalvar) {
    let sexo = (st.perfil && st.perfil.sexo) || "M";
    form.querySelectorAll("[data-sexo]").forEach((b) => (b.onclick = () => {
      sexo = b.dataset.sexo;
      form.querySelectorAll("[data-sexo]").forEach((x) => x.classList.toggle("ativo", x === b));
    }));
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const erro = (m) => { form.querySelector("[data-erro]").textContent = m; };
      const atual = st.perfil || {};
      const dados = { user_id: st.user.id, sexo, nascimento: atual.nascimento, altura_cm: atual.altura_cm, atividade: atual.atividade ?? 1.55,
        deficit: atual.deficit ?? 500, proteina_gkg: atual.proteina_gkg ?? 2, peso_meta: atual.peso_meta ?? null, atualizado_em: new Date().toISOString() };
      if (form.nascimento) {
        const altura = lerNum(form.altura.value);
        if (!form.nascimento.value || form.nascimento.value > hojeIso()) return erro("Confira a data de nascimento.");
        if (!(altura >= 100 && altura <= 250)) return erro("Altura em centímetros, entre 100 e 250.");
        Object.assign(dados, { nascimento: form.nascimento.value, altura_cm: altura, atividade: Number(form.atividade.value) });
      }
      if (form.deficit) {
        const deficit = lerNum(form.deficit.value), prot = lerNum(form.proteina.value), pesoMeta = lerNum(form.pesoMeta.value);
        if (!(deficit >= 0 && deficit <= 1500)) return erro("Déficit entre 0 e 1.500 kcal.");
        if (!(prot >= 0.8 && prot <= 3)) return erro("Proteína entre 0,8 e 3 g por kg.");
        if (pesoMeta !== null && !(pesoMeta >= 30 && pesoMeta <= 300)) return erro("Confira o peso meta.");
        Object.assign(dados, { deficit: Math.round(deficit), proteina_gkg: Math.round(prot * 10) / 10, peso_meta: pesoMeta });
      }
      let peso = null, gordura = null;
      if (form.peso) {
        peso = lerNum(form.peso.value); gordura = lerNum(form.gordura.value);
        if (!(peso >= 30 && peso <= 300)) return erro("Confira o peso (em kg).");
        if (gordura !== null && !(gordura >= 3 && gordura <= 70)) return erro("% de gordura entre 3 e 70.");
      }
      erro("");
      const btn = form.querySelector("button[type=submit]"); btn.disabled = true;
      try {
        checar(await sb.from("saude_perfil").upsert(dados), "salvar o perfil");
        st.perfil = dados;
        if (peso) {
          checar(await sb.from("saude_corpo").upsert({ user_id: st.user.id, data: hojeIso(), peso, gordura }, { onConflict: "user_id,data" }), "salvar o peso");
          await carregarBase();
        }
        recalcularMeta();
        aviso("Salvo · meta recalculada");
        aoSalvar();
      } catch (e) { /* aviso já mostrado */ } finally { btn.disabled = false; }
    };
  }

  function telaInicio() {
    $app.innerHTML = `
      <section class="cartao inicio">
        <div class="inicio-topo"><span class="tile">${ic("target")}</span>
          <div><h2>Vamos calcular sua meta</h2><p class="nota">Com esses dados o app calcula quanto seu corpo gasta por dia e quanto você pode comer para perder gordura sem perder músculo.</p></div></div>
        <form id="formPerfil" autocomplete="off">${formPerfilHtml({ peso: true })}
          <button class="btn btn-primario largo" type="submit">Calcular minha meta</button>
        </form>
      </section>`;
    ligarFormPerfil(document.getElementById("formPerfil"), () => abrir("hoje"));
  }

  // ---------------- Componentes ----------------
  let nAnel = 0;
  function anel(consumido, meta) {
    const r = 50, c = 2 * Math.PI * r, frac = meta ? Math.min(consumido / meta, 1) : 0, passou = consumido > meta, id = "gAnel" + (++nAnel);
    return `<svg class="anel" viewBox="0 0 120 120" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E6FF8A"/><stop offset="1" stop-color="#9FD10F"/></linearGradient></defs>
      <circle cx="60" cy="60" r="${r}" class="anel-fundo"/>
      <circle cx="60" cy="60" r="${r}" class="anel-valor ${passou ? "passou" : ""}" stroke="${passou ? "" : `url(#${id})`}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - frac)}" transform="rotate(-90 60 60)"/>
    </svg>`;
  }
  const MACROS = [["prot", "Proteína", "biceps-flexed", "proteina"], ["carb", "Carboidrato", "wheat", "carbo"], ["gord", "Gordura", "droplet", "gordura"]];
  function linhasMacro(itens, m, comBarra = true) {
    return MACROS.map(([k, nome, icone, campo]) => {
      const atual = soma(itens, campo), alvo = m[k], pct = alvo ? Math.min((atual / alvo) * 100, 100) : 0;
      return `<div class="macro">
        <span class="tile">${ic(icone)}</span>
        <div class="macro-txt">
          <div class="macro-topo"><span>${nome}</span><b>${n0(atual)} g<small> / ${n0(alvo)}</small></b></div>
          ${comBarra ? `<div class="barra"><div style="width:${pct}%"></div></div>` : ""}
        </div></div>`;
    }).join("");
  }
  // Linha de refeição (celular) / cartão (computador)
  function cartaoRefeicao(ref, itens, destino, nota = "") {
    const total = soma(itens, "kcal");
    return `<div class="refeicao ${itens.length ? "" : "vazia"}" data-ref-abrir="${ref.k}" data-destino="${destino}" role="button" tabindex="0">
      <span class="ref-foto">${ref.emoji}</span>
      <span class="ref-txt"><b>${ref.n}</b><small>${esc(resumoItens(itens))}</small>${nota ? `<em class="ref-nota">${esc(nota)}</em>` : ""}</span>
      <span class="ref-kcal">${itens.length ? n0(total) + " kcal" : ""}</span>
      <button class="btn-mais" data-add="${ref.k}" data-destino="${destino}" aria-label="Adicionar em ${ref.n}">${ic("plus")}</button>
      <span class="ref-seta">${ic("chevron-right")}</span>
    </div>`;
  }
  function ligarRefeicoes() {
    $app.querySelectorAll("[data-add]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); abrirAdicionar(b.dataset.add, b.dataset.destino); }));
    $app.querySelectorAll("[data-ref-abrir]").forEach((el) => (el.onclick = () => abrirRefeicao(el.dataset.refAbrir, el.dataset.destino)));
  }

  // ---------------- Hoje ----------------
  async function telaHoje() {
    const de7 = somarDias(st.dia, -6);
    const [, , cal, rt, tDia] = await Promise.all([
      carregarDiario(), carregarDieta(), caloriasPorDia(de7, st.dia),
      sb.from("saude_treinos").select("*").order("data", { ascending: false }).order("criado_em", { ascending: false }).limit(1),
      treinosDoPeriodo(st.dia, st.dia),
    ]);
    checar(rt, "carregar o último treino");
    const ultimoTreino = rt.data[0];
    const treinosHoje = tDia[st.dia] || [], extra = extraDoDia(treinosHoje);
    // Dia com treino: a meta sobe o gasto estimado do treino (vai para o carboidrato)
    const m = { ...st.meta, meta: st.meta.meta + extra, carb: st.meta.carb + Math.round(extra / 4) };
    st.hojeMeta = { dia: st.dia, meta: m.meta, prot: m.prot };
    const consumido = soma(st.diario, "kcal"), resta = m.meta - consumido;
    const diaVazio = !st.diario.length && st.dieta.length;
    const ultimaPesagem = st.corpo[st.corpo.length - 1].data;
    const semPesar = st.dia === hojeIso() && ultimaPesagem < somarDias(hojeIso(), -6);
    const dias7 = Array.from({ length: 7 }, (_, i) => somarDias(de7, i));

    $app.innerHTML = `
      <div class="hoje-grade">
        <section class="cartao resumo-dia">
          <div class="anel-bloco">
            <div class="anel-wrap">${anel(consumido, m.meta)}
              <div class="anel-texto"><b>${n0(consumido)}</b><span>kcal</span><small>registradas</small></div>
            </div>
          </div>
          <div class="macros">${linhasMacro(st.diario, m)}</div>
          <div class="restam ${resta < 0 ? "passou" : ""}">${ic("flame")}
            <span>${resta >= 0 ? `Ainda pode comer <b>${n0(resta)} kcal</b> · meta ${n0(m.meta)}` : `Passou <b>${n0(-resta)} kcal</b> da meta de ${n0(m.meta)}`}</span></div>
          <div class="treino-dia ${extra ? "com" : ""}">${ic("dumbbell")}<span>${extra
            ? `<b>Dia de treino:</b> ${treinosHoje.map((t) => esc(t.nome)).join(", ")} · <b>+${n0(extra)} kcal</b> na meta`
            : `<b>Dia sem treino</b> · meta sem o gasto de treino (${n0(st.meta.meta)} kcal). Registrou um treino? A meta sobe sozinha.`}</span></div>
        </section>

        <section class="cartao treino-rapido so-pc">
          <div class="tr-foto">${ic("dumbbell")}</div>
          <button class="tr-titulo" id="btnUltTreino"><span>${ultimoTreino ? `<b>${esc(ultimoTreino.nome)}</b><small>${diaSemana(ultimoTreino.data)}, ${diaMes(ultimoTreino.data)}</small>` : `<b>Nenhum treino ainda</b><small>Registre o primeiro</small>`}</span>${ic("chevron-right")}</button>
          <button class="btn btn-primario largo" id="btnNovoTreinoHoje">${ic("plus")}Novo treino</button>
        </section>

        <div class="refeicoes-bloco">
          ${semPesar ? `<button class="aviso-linha" id="btnPesar">${ic("scale")}<span><b>Hora de se pesar</b><small>Última pesagem em ${dataCurta(ultimaPesagem)}</small></span>${ic("chevron-right")}</button>` : ""}
          <div class="secao-titulo"><h2>Refeições ${st.dia === hojeIso() ? "de hoje" : "do dia"}</h2>
            <button class="btn-mais grande" id="btnAddAgora" aria-label="Adicionar alimento">${ic("plus")}</button></div>
          ${diaVazio ? `<button class="btn btn-contorno largo" id="btnCopiarTudo">${ic("copy")}Preencher o dia com minha dieta (${n0(soma(planoPrincipal(), "kcal"))} kcal)</button>` : ""}
          <div class="lista-refeicoes">${REFEICOES.map((r) => cartaoRefeicao(r, st.diario.filter((x) => x.refeicao === r.k), "diario")).join("")}</div>
        </div>

        <section class="cartao evolucao-cal so-pc">
          <h2 class="cartao-titulo">${ic("chart-column", "lima")}Calorias da semana<span class="total">meta ${n0(st.meta.meta)} sem treino</span></h2>
          ${graficoLinhas([{ nome: "kcal", classe: "s-lima", area: true, pontosVisiveis: true, pontos: dias7.map((d) => ({ data: d, v: cal[d] || 0 })) }],
            { casas: 0, alvo: st.meta.meta, legenda: false, rotulosX: dias7.map((d) => DIAS_SEM[new Date(d + 'T12:00').getDay()].slice(0, 3) + ' ' + Number(d.slice(8))) })}
        </section>
      </div>`;
    ligarRefeicoes();
    document.getElementById("btnAddAgora").onclick = () => abrirAdicionar(st.dia === hojeIso() ? refeicaoAgora() : "almoco", "diario");
    const bt = document.getElementById("btnCopiarTudo"); if (bt) bt.onclick = () => copiarDaDieta(null, null);
    const bp = document.getElementById("btnPesar"); if (bp) bp.onclick = () => abrir("corpo");
    document.getElementById("btnNovoTreinoHoje").onclick = async () => { await abrir("treino"); novoTreino(null); };
    document.getElementById("btnUltTreino").onclick = async () => { await abrir("treino"); if (ultimoTreino) editarTreino(ultimoTreino.id); };
  }

  async function copiarDaDieta(refeicao, op) {
    const itens = refeicao ? planoOp(refeicao, op) : planoPrincipal();
    if (!itens.length) return;
    try {
      checar(await sb.from("saude_diario").insert(itens.map((x) => ({
        data: st.dia, refeicao: x.refeicao, nome: x.nome, ref: x.ref, quantidade: x.quantidade, gramas: x.gramas,
        kcal: x.kcal, proteina: x.proteina, carbo: x.carbo, gordura: x.gordura,
      }))), "copiar da dieta");
      st.recentes = null;
      aviso(`${itens.length} ${itens.length === 1 ? "item copiado" : "itens copiados"}`);
      if ($dlgR.open) $dlgR.close();
      if ($dlgA.open) $dlgA.close();
      await telaHoje();
    } catch (e) { /* aviso já mostrado */ }
  }

  // ---------------- Itens de uma refeição ----------------
  const $dlgR = document.getElementById("dlgRefeicao");
  const $dlgRC = document.getElementById("dlgRefeicaoCorpo");
  $dlgR.addEventListener("click", (e) => { if (e.target === $dlgR) $dlgR.close(); });
  function abrirRefeicao(k, destino, opSel) {
    if (destino === "diario" && !st.diario.some((x) => x.refeicao === k)) return abrirAdicionar(k, "diario");
    const ref = REFEICOES.find((r) => r.k === k);
    const ops = opcoesDe(k);
    const op = destino === "dieta" ? (opSel || ops[0] || 1) : null;
    const lista = destino === "dieta" ? planoOp(k, op) : st.diario.filter((x) => x.refeicao === k);
    const novaOp = (ops.length ? Math.max(...ops) : 0) + 1;
    const opsDieta = destino === "dieta" ? (ops.includes(op) ? ops : ops.concat(op)).sort((a, b) => a - b) : [];
    $dlgRC.innerHTML = `
      <div class="dlg-topo"><button type="button" class="btn-seta" data-fechar aria-label="Fechar">${ic("chevron-left")}</button>
        <h3>${ref.n}</h3><span class="dlg-topo-dir">${lista.length ? n0(soma(lista, "kcal")) + " kcal" : ""}</span></div>
      ${destino === "dieta" ? `<div class="chips-ref chips-op">${opsDieta.map((o) =>
          `<button type="button" data-op="${o}" class="${o === op ? "ativo" : ""}">Opção ${o}<small>${n0(soma(planoOp(k, o), "kcal"))} kcal</small></button>`).join("")}
          <button type="button" data-op="${novaOp}" class="nova">${ic("plus")}Nova opção</button></div>` : ""}
      <div class="lista-itens">${lista.length ? lista.map((x) => `<button class="item" data-item="${x.id}">
          <span class="tile-emoji">${emojiItem(x)}</span>
          <span class="item-txt"><b>${esc(x.nome)}</b><small>${esc(x.quantidade || (x.gramas ? n0(x.gramas) + " g" : ""))}</small></span>
          <span class="item-kcal">${n0(x.kcal)}<small> kcal</small></span></button>`).join("")
        : `<p class="vazio">Nada lançado nesta refeição.</p>`}</div>
      ${lista.length ? `<div class="mini-macros">${MACROS.map(([, nome, , campo]) => `<span>${nome}<b>${n1(soma(lista, campo))} g</b></span>`).join("")}</div>` : ""}
      ${destino === "diario" && !lista.length && ops.length ? `<div class="copiar-ops"><div class="qtd-rot">Copiar da minha dieta</div>${ops.map((o) => {
          const p = planoOp(k, o);
          return `<button class="item" data-copiar-op="${o}"><span class="tile">${ic("copy")}</span>
            <span class="item-txt"><b>${ops.length > 1 ? "Opção " + o : "Plano da refeição"}</b><small>${esc(p.map((x) => nomeCurto(x.nome)).join(", "))}</small></span>
            <span class="item-kcal">${n0(soma(p, "kcal"))}<small> kcal</small></span></button>`; }).join("")}</div>` : ""}
      ${destino === "diario" && !lista.length ? `<div class="copiar-ops" id="repetirRecentes" hidden></div>` : ""}
      <button class="btn btn-primario largo" id="btnAddRef">${ic("plus")}${destino === "dieta" ? `Adicionar à opção ${op}` : "Adicionar alimento"}</button>
      ${destino === "dieta" && lista.length && ops.length > 1 ? `<button class="btn btn-perigo largo" id="btnApagarOp">${ic("trash-2")}Excluir a opção ${op}</button>` : ""}`;
    $dlgRC.querySelector("[data-fechar]").onclick = () => $dlgR.close();
    $dlgRC.querySelectorAll("[data-item]").forEach((b) => (b.onclick = () => { $dlgR.close(); editarItem(b.dataset.item, destino); }));
    document.getElementById("btnAddRef").onclick = () => { $dlgR.close(); abrirAdicionar(k, destino, op); };
    $dlgRC.querySelectorAll("[data-copiar-op]").forEach((b) => (b.onclick = () => copiarDaDieta(k, Number(b.dataset.copiarOp))));
    $dlgRC.querySelectorAll("[data-op]").forEach((b) => (b.onclick = () => abrirRefeicao(k, destino, Number(b.dataset.op))));
    const bo = document.getElementById("btnApagarOp");
    if (bo) bo.onclick = async () => {
      if (!confirm(`Excluir a opção ${op} do ${ref.n} (${lista.length} ${lista.length === 1 ? "item" : "itens"})?`)) return;
      try { checar(await sb.from("saude_dieta").delete().in("id", lista.map((x) => x.id)), "excluir a opção"); await carregarDieta(); telaDieta(); abrirRefeicao(k, "dieta"); } catch (e) { /* aviso */ }
    };
    if (destino === "diario" && !lista.length) mostrarRepetir(k);
    if ($dlgR.open) return;
    $dlgR.showModal();
  }

  // Refeições dos últimos dias para repetir (a mesma refeição primeiro, depois as outras)
  const rotuloQuando = (iso) => {
    const dif = Math.round((Date.parse(st.dia + "T12:00:00") - Date.parse(iso + "T12:00:00")) / 864e5);
    if (dif === 0) return iso === hojeIso() ? "Hoje" : "Neste dia";
    if (dif === 1 && st.dia === hojeIso()) return "Ontem";
    return `${diaSemana(iso)}, ${diaMes(iso)}`;
  };
  async function linhasRecentes(dia) {
    const r = await sb.from("saude_diario").select("data,refeicao,nome,ref,quantidade,gramas,kcal,proteina,carbo,gordura")
      .gte("data", somarDias(dia, -14)).lte("data", dia).order("data", { ascending: false }).limit(600);
    checar(r, "carregar as refeições recentes");
    return r.data;
  }
  function agruparRepetir(linhas, k, dia) {
    const grupos = new Map();
    for (const x of linhas) {
      if (x.data === dia && x.refeicao === k) continue;
      const ch = x.data + "|" + x.refeicao;
      if (!grupos.has(ch)) grupos.set(ch, { data: x.data, refeicao: x.refeicao, itens: [] });
      grupos.get(ch).itens.push(x);
    }
    const vistos = new Set(), lista = [];
    const ordem = [...grupos.values()].sort((a, b) =>
      (b.refeicao === k) - (a.refeicao === k) || b.data.localeCompare(a.data) ||
      REFEICOES.findIndex((r) => r.k === b.refeicao) - REFEICOES.findIndex((r) => r.k === a.refeicao));
    for (const g of ordem) {
      const assinatura = g.itens.map((x) => x.nome + "@" + Math.round(x.gramas || 0) + "@" + Math.round(x.kcal)).sort().join("|");
      if (vistos.has(assinatura)) continue;      // refeição igual a uma mais recente: mostra só uma vez
      vistos.add(assinatura); lista.push(g);
      if (lista.length >= 5) break;
    }
    return lista;
  }
  const repetirHtml = (lista, attr) => `<div class="qtd-rot">Repetir o que você comeu</div>` + lista.map((g, i) => {
    const nomeRef = (REFEICOES.find((r) => r.k === g.refeicao) || {}).n || g.refeicao;
    return `<button type="button" class="item" ${attr}="${i}"><span class="tile">${ic("history")}</span>
      <span class="item-txt"><b>${esc(rotuloQuando(g.data))} · ${esc(nomeRef)}</b><small>${esc(g.itens.map((x) => nomeCurto(x.nome)).join(", "))}</small></span>
      <span class="item-kcal">${n0(soma(g.itens, "kcal"))}<small> kcal</small></span></button>`;
  }).join("");
  async function mostrarRepetir(k) {
    const el = document.getElementById("repetirRecentes");
    if (!el) return;
    const dia = st.dia;
    let linhas;
    try { linhas = await linhasRecentes(dia); } catch (e) { return; }
    if (!$dlgR.open || st.dia !== dia || !document.getElementById("repetirRecentes")) return;
    const lista = agruparRepetir(linhas, k, dia);
    if (!lista.length) return;
    el.innerHTML = repetirHtml(lista, "data-repetir");
    el.hidden = false;
    el.querySelectorAll("[data-repetir]").forEach((b) => (b.onclick = () => repetirRefeicao(k, lista[b.dataset.repetir].itens)));
  }
  async function repetirRefeicao(k, itens) {
    try {
      checar(await sb.from("saude_diario").insert(itens.map((x) => ({
        data: st.dia, refeicao: k, nome: x.nome, ref: x.ref, quantidade: x.quantidade, gramas: x.gramas,
        kcal: x.kcal, proteina: x.proteina, carbo: x.carbo, gordura: x.gordura,
      }))), "repetir a refeição");
      st.recentes = null;
      const antes = { kcal: soma(st.diario, "kcal"), prot: soma(st.diario, "proteina") };
      aviso(`${itens.length} ${itens.length === 1 ? "item lançado" : "itens lançados"} · ${n0(soma(itens, "kcal"))} kcal`);
      if ($dlgR.open) $dlgR.close();
      if ($dlgA.open) $dlgA.close();
      await telaHoje();
      avisarNaHora(antes);
    } catch (e) { /* aviso já mostrado */ }
  }

  // ---------------- Minha dieta ----------------
  function telaDieta() {
    const m = st.meta, principal = planoPrincipal(), total = soma(principal, "kcal"), dif = m.meta - total;
    let estado, classe;
    if (!st.dieta.length) { estado = "Monte seu plano e depois copie para o dia em “Hoje”."; classe = "neutro"; }
    else if (Math.abs(dif) <= 100) { estado = "Bate com a meta"; classe = "bom"; }
    else if (dif > 0) { estado = `${n0(dif)} kcal abaixo`; classe = "bom"; }
    else { estado = `${n0(-dif)} kcal acima`; classe = "ruim"; }
    $app.innerHTML = `
      <section class="cartao macros-plano">
        <div class="mp-topo"><h2>Macros do plano</h2><span class="selo ${classe}">${esc(classe === "neutro" ? "Plano vazio" : estado)}</span></div>
        <div class="mp-linha">${MACROS.map(([k, nome, icone, campo]) => `<div class="mp-macro">${ic(icone)}<span><small>${nome}</small><b>${n0(soma(principal, campo))} g</b><i>meta ${n0(m[k])} g</i></span></div>`).join("")}</div>
        <div class="mp-total"><span>Total do plano<small>com a opção 1 de cada refeição</small></span><b>${n0(total)} kcal</b><span class="mp-meta">de ${n0(m.meta)} kcal</span></div>
        ${classe === "neutro" ? `<p class="nota">${esc(estado)}</p>` : ""}
      </section>
      <div class="secao-titulo"><h2>Refeições do plano</h2></div>
      <div class="lista-refeicoes plano">${REFEICOES.map((r) => { const ops = opcoesDe(r.k);
        return cartaoRefeicao(r, ops.length ? planoOp(r.k, ops[0]) : [], "dieta", ops.length > 1 ? `${ops.length} opções` : ""); }).join("")}</div>`;
    ligarRefeicoes();
  }

  // ---------------- Adicionar alimento ----------------
  const $dlgA = document.getElementById("dlgAlimento");
  const $dlgAC = document.getElementById("dlgAlimentoCorpo");
  let ad = null;
  // Fechar sem salvar o prato: pergunta antes de descartar
  function fecharAdicionar() {
    if (ad && ad.bandeja.length && !confirm(`Descartar ${ad.bandeja.length === 1 ? "o item que ainda não foi salvo" : `os ${ad.bandeja.length} itens que ainda não foram salvos`}?`)) return;
    $dlgA.close();
  }
  $dlgA.addEventListener("click", (e) => { if (e.target === $dlgA) fecharAdicionar(); });
  $dlgA.addEventListener("cancel", (e) => { e.preventDefault(); fecharAdicionar(); });

  async function abrirAdicionar(refeicao, destino, opcao) {
    ad = { refeicao, destino, opcao: opcao || 1, al: null, modo: "caseira", medida: null, qtd: 1, gramas: 100, busca: "", bandeja: [] };
    passoBusca();
    $dlgA.showModal();
    try { await carregarRecentes(); if (ad && !ad.al && !ad.busca) desenharResultados(); } catch (e) { /* aviso */ }
    if (destino === "diario") {
      const meu = ad, dia = st.dia;
      try { const l = await linhasRecentes(dia); if (ad === meu && st.dia === dia) { ad.linhasRep = l; if (!ad.al && !ad.busca) desenharResultados(); } } catch (e) { /* segue sem */ }
    }
  }
  function cabecalhoDlg(titulo, voltar) {
    return `<div class="dlg-topo">
      <button type="button" class="btn-seta" ${voltar ? "data-voltar" : "data-fechar"} aria-label="${voltar ? "Voltar" : "Fechar"}">${ic(voltar ? "chevron-left" : "x")}</button>
      <h3>${titulo}</h3><span class="dlg-topo-dir"></span></div>`;
  }
  function ligarCabecalho(voltar) {
    const f = $dlgAC.querySelector("[data-fechar]"); if (f) f.onclick = fecharAdicionar;
    const v = $dlgAC.querySelector("[data-voltar]"); if (v) v.onclick = voltar;
  }
  function chipsRefeicao() {
    return `<div class="chips-ref">${REFEICOES.map((r) =>
      `<button type="button" data-ref="${r.k}" class="${r.k === ad.refeicao ? "ativo" : ""}">${r.n}</button>`).join("")}</div>`;
  }
  function ligarChipsRefeicao() {
    $dlgAC.querySelectorAll("[data-ref]").forEach((b) => (b.onclick = () => {
      ad.refeicao = b.dataset.ref;
      $dlgAC.querySelectorAll("[data-ref]").forEach((x) => x.classList.toggle("ativo", x === b));
      desenharBandeja();
      if (!ad.al && !ad.busca) desenharResultados();
    }));
  }

  function passoBusca() {
    ad.al = null;
    $dlgAC.innerHTML = `${cabecalhoDlg(ad.destino === "dieta" ? "Adicionar à dieta" : "Adicionar alimento")}
      ${chipsRefeicao()}
      <label class="entrada busca-al">${ic("search")}<input id="inpBuscaAl" placeholder="Buscar alimento (ex: arroz, ovo, bolo)" autocomplete="off" value="${esc(ad.busca)}"></label>
      <div id="resultadosAl" class="resultados"></div>
      <div class="dlg-rodape">
        <button type="button" class="link" id="btnManual">${ic("flame")} Não achei — lançar só as calorias</button>
        <button type="button" class="link" id="btnNovoAl">${ic("plus")} Cadastrar alimento (pelo rótulo)</button>
      </div>
      <div id="bandeja"></div>`;
    ligarCabecalho(); ligarChipsRefeicao();
    const chipAtivo = $dlgAC.querySelector(".chips-ref .ativo");
    if (chipAtivo) requestAnimationFrame(() => { const c = chipAtivo.parentElement; c.scrollLeft = chipAtivo.offsetLeft - (c.clientWidth - chipAtivo.offsetWidth) / 2; });
    const inp = document.getElementById("inpBuscaAl");
    inp.oninput = () => { ad.busca = inp.value; desenharResultados(); };
    document.getElementById("btnManual").onclick = passoManual;
    document.getElementById("btnNovoAl").onclick = () => passoNovoAlimento(passoBusca);
    desenharResultados();
    desenharBandeja();
    if (matchMedia("(min-width: 761px)").matches) setTimeout(() => inp.focus(), 50);
  }
  // Prato montado: vários alimentos de uma vez, salvos juntos
  function desenharBandeja() {
    const el = document.getElementById("bandeja"); if (!el) return;
    const b = ad.bandeja;
    if (!b.length) { el.innerHTML = ""; return; }
    const nomeRef = REFEICOES.find((r) => r.k === ad.refeicao).n;
    el.innerHTML = `<div class="bandeja">
      <div class="bj-topo"><b>${ic("utensils")}Seu prato</b><span>${b.length} ${b.length === 1 ? "item" : "itens"} · ${n0(soma(b, "kcal"))} kcal</span></div>
      <div class="bj-itens">${b.map((x, i) => `<div class="bj-item"><span class="bj-emoji">${emojiItem(x)}</span>
        <span class="bj-txt"><b>${esc(nomeCurto(x.nome))}</b><small>${esc(x.quantidade || "")}</small></span>
        <span class="bj-kcal">${n0(x.kcal)}</span>
        <button type="button" class="bj-tirar" data-tirar="${i}" aria-label="Tirar do prato">${ic("x")}</button></div>`).join("")}</div>
      <button type="button" class="btn btn-primario largo" id="btnSalvarPrato">${ic("check")}Salvar no ${esc(nomeRef)} · ${n0(soma(b, "kcal"))} kcal</button>
    </div>`;
    el.querySelectorAll("[data-tirar]").forEach((x) => (x.onclick = () => { b.splice(Number(x.dataset.tirar), 1); desenharBandeja(); }));
    document.getElementById("btnSalvarPrato").onclick = salvarPrato;
  }
  async function salvarPrato() {
    const tabela = ad.destino === "dieta" ? "saude_dieta" : "saude_diario";
    const linhas = ad.bandeja.map((x) => { const l = { ...x, refeicao: ad.refeicao }; if (ad.destino !== "dieta") l.data = st.dia; else l.opcao = ad.opcao; return l; });
    const btn = document.getElementById("btnSalvarPrato"); if (btn) btn.disabled = true;
    const antes = ad.destino === "diario" ? { kcal: soma(st.diario, "kcal"), prot: soma(st.diario, "proteina") } : null;
    try {
      checar(await sb.from(tabela).insert(linhas), "salvar o prato");
      const total = soma(linhas, "kcal"), qtd = linhas.length;
      ad.bandeja = []; st.recentes = null;
      $dlgA.close();
      aviso(`${qtd} ${qtd === 1 ? "item salvo" : "itens salvos"} · ${n0(total)} kcal`);
      await recarregarRefeicoes(ad.destino);
      if (antes) avisarNaHora(antes);
    } catch (e) { if (btn) btn.disabled = false; }
  }
  function desenharResultados() {
    const el = document.getElementById("resultadosAl"); if (!el) return;
    if (!ad.busca.trim()) {
      const rec = st.recentes || [];
      const rep = ad.destino === "diario" && ad.linhasRep ? agruparRepetir(ad.linhasRep, ad.refeicao, st.dia) : [];
      const repHtml = rep.length ? `<div class="repetir-add">${repetirHtml(rep, "data-rep-add")}</div>` : "";
      const ops = ad.destino === "diario" && !st.diario.some((x) => x.refeicao === ad.refeicao) ? opcoesDe(ad.refeicao) : [];
      const copHtml = ops.length ? `<div class="repetir-add"><div class="qtd-rot">Copiar da minha dieta</div>${ops.map((o) => {
          const p = planoOp(ad.refeicao, o);
          return `<button type="button" class="item" data-copiar-add="${o}"><span class="tile">${ic("copy")}</span>
            <span class="item-txt"><b>${ops.length > 1 ? "Opção " + o : "Plano da refeição"}</b><small>${esc(p.map((x) => nomeCurto(x.nome)).join(", "))}</small></span>
            <span class="item-kcal">${n0(soma(p, "kcal"))}<small> kcal</small></span></button>`; }).join("")}</div>` : "";
      el.innerHTML = copHtml + repHtml + (rec.length ? `<div class="res-grupo">${ic("history")}Alimentos recentes — toque no + para lançar igual</div>` +
        rec.map((x, i) => `<div class="res-item">
          <span class="tile-emoji">${emojiItem(x)}</span>
          <span class="nome">${esc(x.nome)}<small>${esc(x.quantidade || "")} · ${n0(x.kcal)} kcal</small></span>
          <button type="button" class="res-mais" data-rec="${i}" aria-label="Lançar">${ic("plus")}</button></div>`).join("")
        : `<p class="vazio">Digite o nome do alimento. A tabela tem ${n0((window.ALIMENTOS_BASE || []).length)} alimentos brasileiros.</p>`);
      el.querySelectorAll("[data-copiar-add]").forEach((b) => (b.onclick = () => copiarDaDieta(ad.refeicao, Number(b.dataset.copiarAdd))));
      el.querySelectorAll("[data-rep-add]").forEach((b) => (b.onclick = () => repetirRefeicao(ad.refeicao, rep[b.dataset.repAdd].itens)));
      el.querySelectorAll("[data-rec]").forEach((b) => (b.onclick = () => lancarRecente(rec[b.dataset.rec])));
      return;
    }
    const achados = C.buscar(todosAlimentos(), ad.busca, 40);
    el.innerHTML = achados.length ? achados.map((a, i) => `<button type="button" class="res-item" data-al="${i}">
        <span class="tile-emoji">${emojiDe(a.n, a.c)}</span>
        <span class="nome">${esc(a.n)}<small>${a.u ? "Seu alimento" : a.f} · ${n0(a.k)} kcal em 100 g${a.m ? " · " + esc(a.m[0][0]) + " " + n1(a.m[0][1]) + " g" : ""}</small></span>
        ${ic("chevron-right")}</button>`).join("")
      : `<p class="vazio">Nada encontrado. Tente outra palavra, cadastre pelo rótulo ou lance só as calorias.</p>`;
    el.querySelectorAll("[data-al]").forEach((b) => (b.onclick = () => passoQuantidade(achados[b.dataset.al])));
  }
  async function lancarRecente(x) {
    await gravarItem({ nome: x.nome, ref: x.ref, quantidade: x.quantidade, gramas: x.gramas,
      kcal: x.kcal, proteina: x.proteina, carbo: x.carbo, gordura: x.gordura });
  }

  // Quantidade: Medida caseira | Tamanho (comparação) | Peso em gramas
  function passoQuantidade(al) {
    ad.al = al;
    ad.caseiras = (al.m || []).map(([nome, g]) => ({ id: "m:" + nome, nome, g, tipo: "caseira" }));
    ad.tamanhos = C.TAMANHOS.map(([nome, ml], i) => ({ id: "t:" + i, nome: NOME_TAMANHO[i], emoji: EMOJI_TAMANHO[i], g: C.gramasTamanho(al, ml), tipo: "tamanho" }));
    ad.modo = ad.caseiras.length ? "caseira" : "tamanho";
    ad.medida = ad.caseiras.length ? ad.caseiras[Math.min(1, ad.caseiras.length - 1)] : ad.tamanhos[3];
    ad.qtd = 1; ad.gramas = 100;
    desenharQuantidade();
  }
  function desenharQuantidade() {
    const al = ad.al;
    const abas = [ad.caseiras.length ? ["caseira", "Medida caseira"] : null, ["tamanho", "Tamanho"], ["peso", "Peso (g)"]].filter(Boolean);
    $dlgAC.innerHTML = `${cabecalhoDlg(ad.modo === "tamanho" ? "Estimar porção" : "Adicionar alimento", true)}
      <div class="al-cartao">
        <span class="al-foto">${emojiDe(al.n, al.c)}</span>
        <span class="al-txt"><b>${esc(al.n)}</b><small>1 porção (100 g)</small><em>≈ ${n0(al.k)} kcal</em></span>
      </div>
      ${chipsRefeicao()}
      <div class="seg seg-${abas.length}">${abas.map(([k, t]) => `<button type="button" data-modo="${k}" class="${ad.modo === k ? "ativo" : ""}">${t}</button>`).join("")}</div>
      <div id="qtdCorpo"></div>
      <div class="qtd-linha" id="qtdLinha">
        <span>Quantidade</span>
        <div class="stepper">
          <button type="button" data-passo="-0.5" aria-label="Menos">${ic("minus")}</button>
          <input id="inpQtd" inputmode="decimal" aria-label="Quantidade">
          <button type="button" data-passo="0.5" aria-label="Mais">${ic("plus")}</button>
        </div>
      </div>
      <div class="resultado" id="previa"></div>
      <button type="button" class="btn btn-primario largo" id="btnAddAl">${ic("plus")}Colocar no prato</button>`;
    ligarCabecalho(passoBusca); ligarChipsRefeicao();
    $dlgAC.querySelectorAll("[data-modo]").forEach((b) => (b.onclick = () => {
      const antes = gramasEscolhidas();
      ad.modo = b.dataset.modo;
      if (ad.modo === "peso") ad.gramas = Math.round(antes) || 100;
      else { ad.medida = ad.modo === "caseira" ? ad.caseiras[Math.min(1, ad.caseiras.length - 1)] : ad.tamanhos[3]; ad.qtd = 1; }
      desenharQuantidade();
    }));
    const corpo = document.getElementById("qtdCorpo");
    if (ad.modo === "caseira") {
      corpo.innerHTML = `<div class="qtd-rot">Selecione a medida</div><div class="lista-medidas">${ad.caseiras.map((o) =>
        `<button type="button" class="medida ${o.id === ad.medida.id ? "ativo" : ""}" data-med="${esc(o.id)}"><i class="radio"></i>
          <span>${esc(o.nome[0].toUpperCase() + o.nome.slice(1))}</span><b>${n1(o.g)} g</b></button>`).join("")}</div>`;
    } else if (ad.modo === "tamanho") {
      corpo.innerHTML = `<div class="qtd-rot">Compare o tamanho da porção<small>Escolha a referência mais próxima do que você comeu.</small></div>
        <div class="grade-tamanhos">${ad.tamanhos.map((o) =>
          `<button type="button" class="tamanho ${o.id === ad.medida.id ? "ativo" : ""}" data-med="${o.id}">
            <span class="tam-emoji">${o.emoji}</span><b>${o.nome}</b><small>≈ ${n0(o.g)} g</small>${ic("check", "tam-ok")}</button>`).join("")}</div>`;
    } else {
      corpo.innerHTML = `<label class="campo">Quanto você pesou (g)
        <span class="entrada entrada-grande">${ic("weight")}<input id="inpGramas" inputmode="decimal" value="${n0(ad.gramas)}"><span class="sufixo">g</span></span></label>`;
      const ig = document.getElementById("inpGramas");
      ig.oninput = () => { const v = lerNum(ig.value); if (v > 0) { ad.gramas = v; atualizarPrevia(); } };
    }
    document.getElementById("qtdLinha").hidden = ad.modo === "peso";
    $dlgAC.querySelectorAll("[data-med]").forEach((b) => (b.onclick = () => {
      ad.medida = [...ad.caseiras, ...ad.tamanhos].find((o) => o.id === b.dataset.med);
      $dlgAC.querySelectorAll("[data-med]").forEach((x) => x.classList.toggle("ativo", x === b));
      atualizarPrevia();
    }));
    const inp = document.getElementById("inpQtd");
    inp.value = n1(ad.qtd);
    inp.oninput = () => { const v = lerNum(inp.value); if (v > 0) { ad.qtd = v; atualizarPrevia(); } };
    $dlgAC.querySelectorAll("[data-passo]").forEach((b) => (b.onclick = () => {
      ad.qtd = Math.max(0.5, Math.round((ad.qtd + Number(b.dataset.passo)) * 2) / 2);
      inp.value = n1(ad.qtd); atualizarPrevia();
    }));
    document.getElementById("btnAddAl").onclick = adicionarAlimento;
    atualizarPrevia();
  }
  const gramasEscolhidas = () => (ad.modo === "peso" ? ad.gramas : ad.qtd * ad.medida.g);
  function textoQuantidade() {
    if (ad.modo === "peso") return `${n0(ad.gramas)} g`;
    const nome = ad.medida.tipo === "tamanho" ? "tamanho de " + ad.medida.nome.toLowerCase() : ad.medida.nome;
    return `${n1(ad.qtd)} × ${nome} (${n0(gramasEscolhidas())} g)`;
  }
  function atualizarPrevia() {
    const g = gramasEscolhidas(), v = C.nutrientes(ad.al, g);
    document.getElementById("previa").innerHTML = `
      ${ad.modo === "tamanho" ? `<span class="selo bom">Estimativa</span>` : ""}
      <span class="res-kcal">${ic("flame")}<b>${n0(v.kcal)} kcal</b> · ${n0(g)} g</span>
      <span class="res-macros">P ${n1(v.proteina)} · C ${n1(v.carbo)} · G ${n1(v.gordura)}</span>`;
  }
  async function adicionarAlimento() {
    const g = gramasEscolhidas();
    if (!(g > 0)) return aviso("Informe a quantidade", true);
    await gravarItem({ nome: ad.al.n, ref: ad.al.id, quantidade: textoQuantidade(), gramas: Math.round(g * 10) / 10, ...C.nutrientes(ad.al, g) });
  }

  function passoManual() {
    $dlgAC.innerHTML = `${cabecalhoDlg("Lançar calorias", true)}
      ${chipsRefeicao()}
      <form id="formManual" autocomplete="off">
        <label class="campo">O que você comeu
          <span class="entrada">${ic("pencil")}<input name="nome" maxlength="120" placeholder="Ex: 2 ovos cozidos e café preto" required></span></label>
        <label class="campo">Calorias (kcal)
          <span class="entrada">${ic("flame")}<input name="kcal" inputmode="numeric" placeholder="200" required></span></label>
        <div class="tripla">
          <label class="campo">Proteína (g)<span class="entrada"><input name="p" inputmode="decimal" placeholder="—"></span></label>
          <label class="campo">Carbo (g)<span class="entrada"><input name="c" inputmode="decimal" placeholder="—"></span></label>
          <label class="campo">Gordura (g)<span class="entrada"><input name="g" inputmode="decimal" placeholder="—"></span></label>
        </div>
        <p class="nota">Use quando não achar o alimento. Proteína, carbo e gordura são opcionais.</p>
        <button class="btn btn-primario largo" type="submit">${ic("plus")}Colocar no prato</button>
      </form>`;
    ligarCabecalho(passoBusca); ligarChipsRefeicao();
    const f = document.getElementById("formManual");
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const kcal = lerNum(f.kcal.value);
      if (!(kcal >= 0 && kcal < 10000)) return aviso("Confira as calorias", true);
      const opc = (x) => { const v = lerNum(x); return v > 0 ? Math.round(v * 10) / 10 : 0; };
      await gravarItem({ nome: f.nome.value.trim(), ref: null, quantidade: "", gramas: null, kcal: Math.round(kcal),
        proteina: opc(f.p.value), carbo: opc(f.c.value), gordura: opc(f.g.value) });
    };
  }

  // Coloca o alimento no prato e volta para a busca, pronto para o próximo
  function gravarItem(item) {
    ad.bandeja.push(item);
    ad.busca = "";
    aviso(`${nomeCurto(item.nome)} no prato · ${n0(item.kcal)} kcal`);
    passoBusca();
    const lista = document.querySelector(".bj-itens"); if (lista) lista.scrollTop = lista.scrollHeight;
  }

  // Cadastro de alimento pelo rótulo (valores da porção → guarda por 100 g)
  function formAlimentoHtml(m) {
    const fat = m && m.porcao_g ? Number(m.porcao_g) / 100 : 1;
    const v = (x) => (m ? n1(Number(x) * fat) : "");
    return `
      <label class="campo">Nome<span class="entrada">${ic("pencil")}<input name="nome" maxlength="80" value="${esc(m ? m.nome : "")}" placeholder="Ex: Whey protein baunilha" required></span></label>
      <div class="dupla">
        <label class="campo">Porção do rótulo<span class="entrada"><input name="porcaoNome" maxlength="30" value="${esc(m ? m.porcao_nome || "" : "")}" placeholder="Ex: 1 scoop"></span></label>
        <label class="campo">Peso da porção (g)<span class="entrada">${ic("weight")}<input name="porcaoG" inputmode="decimal" value="${m && m.porcao_g ? n1(m.porcao_g) : ""}" placeholder="Ex: 30" required></span></label>
      </div>
      <p class="nota" style="margin:0 0 10px">Copie os valores da tabela nutricional <b>para essa porção</b>.</p>
      <div class="dupla">
        <label class="campo">Calorias (kcal)<span class="entrada">${ic("flame")}<input name="kcal" inputmode="decimal" value="${v(m && m.kcal)}" required></span></label>
        <label class="campo">Proteína (g)<span class="entrada"><input name="p" inputmode="decimal" value="${v(m && m.proteina)}"></span></label>
      </div>
      <div class="dupla">
        <label class="campo">Carboidratos (g)<span class="entrada"><input name="c" inputmode="decimal" value="${v(m && m.carbo)}"></span></label>
        <label class="campo">Gorduras totais (g)<span class="entrada"><input name="g" inputmode="decimal" value="${v(m && m.gordura)}"></span></label>
      </div>`;
  }
  async function salvarAlimento(f, id) {
    const pg = lerNum(f.porcaoG.value), kcal = lerNum(f.kcal.value);
    if (!(pg > 0)) { aviso("Informe o peso da porção em gramas", true); return null; }
    if (!(kcal >= 0)) { aviso("Informe as calorias da porção", true); return null; }
    const por100 = (x) => { const v = lerNum(x); return v > 0 ? Math.round((v * 1000) / pg) / 10 : 0; };
    const dados = { nome: f.nome.value.trim(), porcao_nome: f.porcaoNome.value.trim() || null, porcao_g: pg,
      kcal: Math.round((kcal * 1000) / pg) / 10, proteina: por100(f.p.value), carbo: por100(f.c.value), gordura: por100(f.g.value) };
    const r = id ? await sb.from("saude_alimentos").update(dados).eq("id", id).select()
                 : await sb.from("saude_alimentos").insert(dados).select();
    checar(r, "salvar o alimento");
    const rm = await sb.from("saude_alimentos").select("*").order("nome");
    checar(rm, "carregar seus alimentos");
    st.meus = rm.data;
    return r.data[0];
  }
  function passoNovoAlimento(voltar) {
    $dlgAC.innerHTML = `${cabecalhoDlg("Cadastrar alimento", true)}
      <form id="formNovoAl" autocomplete="off">${formAlimentoHtml(null)}
        <button class="btn btn-primario largo" type="submit">Salvar e escolher quantidade</button></form>`;
    ligarCabecalho(voltar);
    const f = document.getElementById("formNovoAl");
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      try { const m = await salvarAlimento(f); if (m) { aviso("Alimento cadastrado"); passoQuantidade(meuParaAl(m)); } } catch (e) { /* aviso */ }
    };
  }

  // ---------------- Editar item ----------------
  const $dlgI = document.getElementById("dlgItem");
  const $fI = document.getElementById("formItem");
  $fI.refeicao.innerHTML = REFEICOES.map((r) => `<option value="${r.k}">${r.n}</option>`).join("");
  document.getElementById("btnItemCancelar").onclick = () => $dlgI.close();
  function editarItem(id, destino) {
    const lista = destino === "dieta" ? st.dieta : st.diario;
    const x = lista.find((i) => String(i.id) === String(id)); if (!x) return;
    const tabela = destino === "dieta" ? "saude_dieta" : "saude_diario";
    document.getElementById("itemTitulo").textContent = x.nome;
    document.getElementById("itemSub").textContent = x.quantidade || "";
    $fI.refeicao.value = x.refeicao;
    const temG = x.gramas > 0;
    document.getElementById("itemCampoG").hidden = !temG;
    $fI.gramas.value = temG ? n1(x.gramas) : "";
    $fI.kcal.value = n0(x.kcal);
    // ---- porções: + / − e atalhos (+1, +2, +3) ----
    const m = /^\s*([\d.,]+)\s*×\s*(.+?)\s*\(\s*[\d.,]+\s*g\s*\)\s*$/.exec(x.quantidade || "");
    const n0Porc = m ? lerNum(m[1]) : 1;
    const unidade = m ? m[2] : temG ? `${n0(x.gramas)} g` : `${n0(x.kcal)} kcal`;
    const porcao = { base: n0Porc > 0 ? n0Porc : 1, n: n0Porc > 0 ? n0Porc : 1 };
    const $P = document.getElementById("itemPorcoes");
    $P.hidden = !(x.kcal > 0);
    const desenharPorc = () => {
      document.getElementById("porcQtd").textContent = n1(porcao.n);
      document.getElementById("porcUn").textContent = "× " + unidade;
      const f = porcao.n / porcao.base;
      document.getElementById("porcTotal").textContent = (temG ? `${n0(x.gramas * f)} g · ` : "") + `${n0(x.kcal * f)} kcal`;
      document.getElementById("porcMenos").disabled = porcao.n <= 0.5;
    };
    const mudarPorc = (novo) => {
      porcao.n = Math.max(0.5, Math.round(novo * 10) / 10);
      const f = porcao.n / porcao.base;
      if (temG) $fI.gramas.value = n1(x.gramas * f);
      $fI.kcal.value = n0(x.kcal * f);
      desenharPorc();
    };
    document.getElementById("porcMenos").onclick = () => mudarPorc(porcao.n - 1);
    document.getElementById("porcMais").onclick = () => mudarPorc(porcao.n + 1);
    $P.querySelectorAll("[data-porc]").forEach((b) => (b.onclick = () => mudarPorc(porcao.n + Number(b.dataset.porc))));
    desenharPorc();
    $fI.gramas.oninput = () => {
      const g = lerNum($fI.gramas.value);
      if (g > 0) { $fI.kcal.value = n0((x.kcal * g) / x.gramas); porcao.n = Math.round((g / x.gramas) * porcao.base * 10) / 10; desenharPorc(); }
    };
    $fI.onsubmit = async (ev) => {
      ev.preventDefault();
      const kcal = lerNum($fI.kcal.value);
      if (!(kcal >= 0)) return aviso("Confira as calorias", true);
      const campos = { refeicao: $fI.refeicao.value, kcal: Math.round(kcal) };
      if (temG) {
        const g = lerNum($fI.gramas.value);
        if (!(g > 0)) return aviso("Confira as gramas", true);
        if (Math.abs(g - x.gramas) > 0.05) {
          const f = g / x.gramas, r = (v) => Math.round(v * f * 10) / 10;
          const pelaPorcao = m && Math.abs(g - (x.gramas * porcao.n) / porcao.base) < 0.6;
          Object.assign(campos, { gramas: g, proteina: r(x.proteina), carbo: r(x.carbo), gordura: r(x.gordura),
            quantidade: pelaPorcao ? `${n1(porcao.n)} × ${unidade} (${n0(g)} g)` : `${n0(g)} g` });
        }
      } else if (x.kcal > 0 && Math.round(kcal) !== Math.round(x.kcal)) {
        const f = kcal / x.kcal, r = (v) => Math.round(v * f * 10) / 10;
        Object.assign(campos, { proteina: r(x.proteina), carbo: r(x.carbo), gordura: r(x.gordura) });
      }
      try {
        checar(await sb.from(tabela).update(campos).eq("id", x.id), "salvar");
        $dlgI.close(); aviso("Salvo"); st.recentes = null; await recarregarRefeicoes(destino);
      } catch (e) { /* aviso */ }
    };
    document.getElementById("btnItemExcluir").onclick = async () => {
      try {
        checar(await sb.from(tabela).delete().eq("id", x.id), "excluir");
        $dlgI.close(); aviso("Excluído"); st.recentes = null; await recarregarRefeicoes(destino);
      } catch (e) { /* aviso */ }
    };
    $dlgI.showModal();
  }
  async function recarregarRefeicoes(destino) {
    if (destino === "dieta") { await carregarDieta(); telaDieta(); } else await telaHoje();
  }

  // ---------------- Gráfico de linhas (SVG + rótulos em HTML) ----------------
  let nGraf = 0;
  function graficoLinhas(series, { unidade = "", casas = 1, alvo = null, legenda = true, rotulosX = null } = {}) {
    const todos = series.flatMap((s) => s.pontos);
    if (todos.length < 2) return `<p class="vazio">Registre pelo menos duas vezes para ver o gráfico.</p>`;
    const t = todos.map((p) => Date.parse(p.data));
    const t0 = Math.min(...t), t1 = Math.max(...t), dt = Math.max(t1 - t0, 864e5);
    const vs = todos.map((p) => p.v); if (alvo !== null) vs.push(alvo);
    let lo = Math.min(...vs), hi = Math.max(...vs);
    const folga = Math.max((hi - lo) * 0.12, casas ? 0.5 : 5); lo -= folga; hi += folga;
    if (!casas) lo = Math.max(0, lo);
    const passo = escalaBonita((hi - lo) / 4); lo = Math.floor(lo / passo) * passo; hi = Math.ceil(hi / passo) * passo;
    const X = (d) => ((Date.parse(d) - t0) / dt) * 100, Y = (v) => (1 - (v - lo) / (hi - lo)) * 100;
    const linhasY = []; for (let v = lo; v <= hi + 1e-9; v += passo) linhasY.push(v);
    const fmtV = (v) => (casas ? n1(v) : n0(v));
    const rotX = rotulosX || Array.from({ length: 5 }, (_, i) => { const d = new Date(t0 + (dt * i) / 4); return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`; });
    const id = "gArea" + (++nGraf);
    return `<div class="gl">
      <div class="gl-eixo-y">${linhasY.map((v) => `<span style="top:${Y(v)}%">${fmtV(v)}</span>`).join("")}</div>
      <div class="gl-area">
        ${linhasY.map((v) => `<div class="gl-grade" style="top:${Y(v)}%"></div>`).join("")}
        ${alvo !== null ? `<div class="gl-alvo" style="top:${Y(alvo)}%"><span>Meta ${fmtV(alvo)}${unidade}</span></div>` : ""}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--lima)" stop-opacity=".35"/><stop offset="1" stop-color="var(--lima)" stop-opacity="0"/></linearGradient></defs>
          ${series.map((s) => {
            if (s.pontos.length < 2) return "";
            const pts = s.pontos.map((p) => `${X(p.data).toFixed(2)},${Y(p.v).toFixed(2)}`);
            return (s.area ? `<polygon fill="url(#${id})" points="${X(s.pontos[0].data).toFixed(2)},100 ${pts.join(" ")} ${X(s.pontos[s.pontos.length - 1].data).toFixed(2)},100"/>` : "") +
              `<polyline class="${s.classe}" vector-effect="non-scaling-stroke" points="${pts.join(" ")}"/>`;
          }).join("")}
        </svg>
        ${series.filter((s) => s.pontos.length <= 60 && s.pontosVisiveis).map((s) => s.pontos.map((p) =>
          `<i class="gl-ponto ${s.classe}" style="left:${X(p.data)}%;top:${Y(p.v)}%" title="${dataCurta(p.data)}: ${fmtV(p.v)}${unidade}"></i>`).join("")).join("")}
      </div>
      <div></div>
      <div class="gl-eixo-x">${rotX.map((r) => `<span>${r}</span>`).join("")}</div>
    </div>
    ${legenda ? `<div class="legenda">${series.map((s) => `<span><i class="${s.classe}"></i>${s.nome}</span>`).join("")}</div>` : ""}`;
  }
  function escalaBonita(bruto) {
    const p = Math.pow(10, Math.floor(Math.log10(bruto || 1))), f = bruto / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  }
  // Seção que abre e fecha (linha com seta)
  const sanfona = (id, icone, titulo, corpo, aberta = false, extra = "") => `<details class="sanfona" id="${id}" ${aberta ? "open" : ""}>
      <summary><span class="tile">${ic(icone)}</span><span class="sf-titulo">${titulo}</span>${extra}${ic("chevron-right", "sf-seta")}</summary>
      <div class="sf-corpo">${corpo}</div></details>`;

  // ---------------- Corpo ----------------
  async function telaCorpo(abertos = []) {
    const de = somarDias(hojeIso(), -13);
    const [porDia, tPorDia] = await Promise.all([caloriasPorDia(de, hojeIso()), treinosDoPeriodo(de, hojeIso())]);
    const metaDe = (d) => st.meta.meta + extraDoDia(tPorDia[d]);
    const m = st.meta, c = st.corpo, ult = c[c.length - 1], pri = c[0];
    const pesos = c.map((x) => ({ data: x.data, v: Number(x.peso) }));
    const corte = st.periodo ? somarDias(hojeIso(), -st.periodo) : "0000";
    const visiveis = pesos.filter((p) => p.data >= corte);
    const media = C.mediaMovel(pesos).filter((p) => p.data >= corte);
    const tend = C.tendencia(pesos.filter((p) => p.data >= somarDias(hojeIso(), -28)));
    const imc = Number(ult.peso) / (Number(st.perfil.altura_cm) / 100) ** 2;
    const variacao = Number(ult.peso) - Number(pri.peso);
    const comGord = c.filter((x) => x.gordura);
    const pesoMeta = st.perfil.peso_meta ? Number(st.perfil.peso_meta) : null;
    const gAt = gorduraAtual();

    let previsao = "";
    if (tend) {
      const ritmo = `${tend.porSemana < 0 ? "Perdendo" : "Ganhando"} ${n1(Math.abs(tend.porSemana))} kg por semana nas últimas 4 semanas.`;
      if (pesoMeta && Math.abs(tend.porSemana) >= 0.05 && Math.sign(pesoMeta - tend.base) === Math.sign(tend.porDia)) {
        const dias = (pesoMeta - tend.base) / tend.porDia;
        previsao = `${ritmo} Nesse ritmo você chega a ${n1(pesoMeta)} kg por volta de ${dataCurta(somarDias(hojeIso(), Math.round(dias)))}.`;
      } else previsao = ritmo;
    }
    const diasCal = Array.from({ length: 14 }, (_, i) => somarDias(de, i));
    const maxCal = Math.max(m.meta * 1.25, ...Object.values(porDia));
    const diasLancados = diasCal.filter((d) => porDia[d]);
    const mediaCal = diasLancados.length ? diasLancados.reduce((s, d) => s + porDia[d], 0) / diasLancados.length : 0;

    const formMedidas = `<form id="formCorpo" class="form-corpo" autocomplete="off">
        <label class="campo">Data<span class="entrada"><input name="data" type="date" value="${hojeIso()}" max="${hojeIso()}" required></span></label>
        <label class="campo">Peso (kg)<span class="entrada"><input name="peso" inputmode="decimal" placeholder="${n1(ult.peso)}" required></span></label>
        <label class="campo">% gordura<span class="entrada"><input name="gordura" inputmode="decimal" placeholder="opcional"></span></label>
        <label class="campo">Cintura (cm)<span class="entrada"><input name="cintura" inputmode="decimal" placeholder="opcional"></span></label>
        <button class="btn btn-primario" type="submit">Salvar medidas</button>
      </form>
      <p class="nota">Pese-se de manhã, em jejum e depois de ir ao banheiro. O peso varia com água e sal: olhe a linha da média.</p>`;
    const historico = `<div class="historico">${c.slice().reverse().slice(0, 60).map((x) => `<div class="hist-linha" data-corpo="${x.id}">
        <span class="nome">${dataCurta(x.data)}<small>${[x.gordura ? n1(x.gordura) + "% gordura" : "", x.cintura ? n1(x.cintura) + " cm cintura" : ""].filter(Boolean).join(" · ")}</small></span>
        <b>${n1(x.peso)} kg</b>
        <button class="lixo" data-apagar="${x.id}" aria-label="Excluir">${ic("trash-2")}</button></div>`).join("")}</div>`;

    $app.innerHTML = `
      <section class="kpis">
        <div class="kpi">${ic("scale")}<small>Peso atual</small><b>${n1(ult.peso)}<i>kg</i></b>
          <em>${c.length > 1 ? `${variacao <= 0 ? "−" : "+"}${n1(Math.abs(variacao))} kg desde ${dataCurta(pri.data)}` : "primeiro registro"}</em></div>
        <div class="kpi">${ic("calculator")}<small>IMC</small><b>${n1(imc)}</b><em>${n0(st.perfil.altura_cm)} cm</em></div>
        <div class="kpi">${ic(gAt ? "biceps-flexed" : "target")}<small>${gAt ? "Massa magra" : "Peso meta"}</small>
          <b>${gAt ? n1(Number(ult.peso) * (1 - gAt / 100)) : pesoMeta ? n1(pesoMeta) : "—"}<i>kg</i></b><em>${gAt ? n1(gAt) + "% de gordura" : pesoMeta ? "faltam " + n1(Math.max(0, Number(ult.peso) - pesoMeta)) + " kg" : "defina em Ajustes"}</em></div>
      </section>

      <div class="corpo-grade">
        <section class="cartao grafico-peso">
          <div class="cartao-cab"><h2>Histórico do peso</h2>
            <span class="chips-periodo">${[[7, "7 dias"], [30, "30 dias"], [90, "90 dias"], [0, "Tudo"]].map(([v, t]) =>
              `<button data-per="${v}" class="${st.periodo === v ? "ativo" : ""}">${t}</button>`).join("")}</span></div>
          ${graficoLinhas([
            { nome: "Média de 7 dias", classe: "s-lima", pontos: media, area: true },
            { nome: "Pesagens", classe: "s-pontos", pontos: visiveis, pontosVisiveis: true },
          ], { unidade: " kg", alvo: pesoMeta })}
          ${previsao ? `<p class="previsao">${ic(tend.porSemana < 0 ? "trending-down" : "trending-up")}${esc(previsao)}</p>` : ""}
        </section>

        <div class="corpo-lado">
          ${sanfona("sfMedidas", "ruler", "Registro de medidas", formMedidas, abertos.includes("sfMedidas"))}
          ${sanfona("sfHist", "chart-column", "Histórico", historico, abertos.includes("sfHist"), `<span class="sf-extra">${c.length}</span>`)}
          ${comGord.length >= 2 ? `<section class="cartao">
            <div class="cartao-cab"><h2>Gordura × massa magra</h2></div>
            ${graficoLinhas([
              { nome: "Massa magra", classe: "s-lima", pontos: comGord.map((x) => ({ data: x.data, v: x.peso * (1 - x.gordura / 100) })), pontosVisiveis: true },
              { nome: "Gordura", classe: "s-coral", pontos: comGord.map((x) => ({ data: x.data, v: (x.peso * x.gordura) / 100 })), pontosVisiveis: true },
            ], { unidade: " kg" })}
            <p class="nota">Massa magra estável e gordura caindo: você está perdendo gordura sem perder músculo.</p>
          </section>` : ""}
          <section class="cartao">
            <div class="cartao-cab"><h2>Calorias — 14 dias</h2></div>
            <div class="cal-barras">
              ${diasCal.map((d) => { const v = porDia[d] || 0; return `<div class="cal-col" title="${dataCurta(d)}: ${n0(v)} kcal · meta ${n0(metaDe(d))}${tPorDia[d] ? " (dia de treino)" : ""}">
                <div class="cal-bar ${v > metaDe(d) ? "acima" : ""} ${tPorDia[d] ? "treino" : ""}" style="height:${(v / maxCal) * 100}%"></div></div>`; }).join("")}
              <div class="cal-meta" style="bottom:${(m.meta / maxCal) * 100}%"><span>Meta ${n0(m.meta)}</span></div>
            </div>
            <div class="cal-dias">${diasCal.map((d) => `<span>${Number(d.slice(8))}</span>`).join("")}</div>
            <p class="nota">${diasLancados.length ? `Média de ${n0(mediaCal)} kcal nos ${diasLancados.length} dias lançados · ${diasLancados.filter((d) => porDia[d] <= metaDe(d)).length} dentro da meta (nos dias de treino a meta é maior).` : "Nenhum dia lançado nas últimas 2 semanas."}</p>
          </section>
        </div>
      </div>`;

    const f = document.getElementById("formCorpo");
    const abertasAgora = () => [...$app.querySelectorAll("details[open]")].map((d) => d.id);
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const peso = lerNum(f.peso.value), gord = lerNum(f.gordura.value), cint = lerNum(f.cintura.value);
      if (!(peso >= 30 && peso <= 300)) return aviso("Confira o peso (em kg)", true);
      if (gord !== null && !(gord >= 3 && gord <= 70)) return aviso("% de gordura entre 3 e 70", true);
      if (cint !== null && !(cint >= 40 && cint <= 200)) return aviso("Cintura em cm, entre 40 e 200", true);
      try {
        checar(await sb.from("saude_corpo").upsert({ user_id: st.user.id, data: f.data.value, peso, gordura: gord, cintura: cint }, { onConflict: "user_id,data" }), "salvar");
        await carregarBase(); aviso("Medidas salvas · meta recalculada"); telaCorpo();
      } catch (e) { /* aviso */ }
    };
    $app.querySelectorAll("[data-per]").forEach((b) => (b.onclick = () => { st.periodo = Number(b.dataset.per); telaCorpo(abertasAgora()); }));
    $app.querySelectorAll("[data-corpo]").forEach((el) => (el.onclick = (e) => {
      if (e.target.closest("[data-apagar]")) return;
      const x = c.find((i) => String(i.id) === el.dataset.corpo);
      document.getElementById("sfMedidas").open = true;
      f.data.value = x.data; f.peso.value = n1(x.peso); f.gordura.value = x.gordura ? n1(x.gordura) : ""; f.cintura.value = x.cintura ? n1(x.cintura) : "";
      f.scrollIntoView({ behavior: "smooth", block: "center" }); f.peso.focus();
    }));
    $app.querySelectorAll("[data-apagar]").forEach((b) => (b.onclick = async () => {
      if (c.length === 1) return aviso("Mantenha pelo menos um registro de peso", true);
      const x = c.find((i) => String(i.id) === b.dataset.apagar);
      if (!confirm(`Excluir o registro de ${dataCurta(x.data)} (${n1(x.peso)} kg)?`)) return;
      try { checar(await sb.from("saude_corpo").delete().eq("id", x.id), "excluir"); await carregarBase(); telaCorpo(abertasAgora()); } catch (e) { /* aviso */ }
    }));
  }

  // ---------------- Treino ----------------
  async function carregarTreinos() {
    const r = await sb.from("saude_treinos").select("*").order("data", { ascending: false }).order("criado_em", { ascending: false }).limit(200);
    checar(r, "carregar os treinos");
    st.treinos = r.data;
    const ids = st.treinos.map((t) => t.id);
    st.series = [];
    for (let i = 0; i < ids.length; i += 100) {
      const rs = await sb.from("saude_series").select("*").in("treino_id", ids.slice(i, i + 100)).order("ordem").order("serie");
      checar(rs, "carregar as séries");
      st.series.push(...rs.data);
    }
  }
  const seriesDe = (treinoId) => st.series.filter((s) => s.treino_id === treinoId);
  function exerciciosDe(treinoId) {
    const ex = [];
    for (const s of seriesDe(treinoId)) {
      let e = ex.find((x) => x.ordem === s.ordem && x.nome === s.exercicio);
      if (!e) ex.push((e = { nome: s.exercicio, ordem: s.ordem, series: [] }));
      e.series.push({ reps: s.reps, carga: s.carga });
    }
    return ex.sort((a, b) => a.ordem - b.ordem);
  }
  const volume = (treinoId) => seriesDe(treinoId).reduce((s, x) => s + (x.reps || 0) * (x.carga || 0), 0);
  function ultimaVez(exercicio, antesDe) {
    for (const t of st.treinos) {
      if (antesDe && t.id === antesDe) continue;
      const ex = exerciciosDe(t.id).find((e) => C.norm(e.nome) === C.norm(exercicio));
      if (ex) return { data: t.data, series: ex.series };
    }
    return null;
  }
  const resumoSeries = (series) => {
    const reps = [...new Set(series.map((s) => s.reps))], cargas = series.map((s) => Number(s.carga || 0));
    return `${series.length}×${reps.length === 1 ? reps[0] : reps.join("/")}${Math.max(...cargas) ? " · " + n1(Math.max(...cargas)) + " kg" : ""}`;
  };

  async function carregarFichas() {
    const r = await sb.from("saude_fichas").select("*").order("ordem").order("id");
    checar(r, "carregar as fichas");
    st.fichas = r.data;
  }
  // Próxima ficha da sequência: a que vem depois da última feita
  function proximaFicha() {
    if (!st.fichas.length) return null;
    const ult = st.treinos.find((t) => !ehCardio(t) && t.ficha_id && st.fichas.some((f) => f.id === t.ficha_id));
    if (!ult) return st.fichas[0];
    const i = st.fichas.findIndex((f) => f.id === ult.ficha_id);
    return st.fichas[(i + 1) % st.fichas.length];
  }
  async function telaTreino() {
    if (st.editor) return desenharEditor();
    if (st.fichaEd) return desenharFicha();
    if (st.cardioEd) return desenharCardio();
    await Promise.all([carregarTreinos(), carregarFichas()]);
    const musc = st.treinos.filter((t) => !ehCardio(t));
    const nomes = [];
    for (const t of musc) if (!nomes.some((n) => C.norm(n.nome) === C.norm(t.nome))) nomes.push(t);
    const prox = proximaFicha();
    const exercicios = [...new Set(st.series.map((s) => s.exercicio))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    if (!st.exercicioEvo || !exercicios.includes(st.exercicioEvo)) {
      const ult = st.treinos.length ? exerciciosDe(st.treinos[0].id)[0] : null;
      st.exercicioEvo = ult ? ult.nome : exercicios[0] || "";
    }
    const ultimo = musc[0];
    const semana = st.treinos.filter((t) => t.data >= somarDias(hojeIso(), -6)).length;
    const fichasHtml = st.fichas.length ? `<div class="lista-linhas fichas">${st.fichas.map((f) => {
        const ex = f.exercicios || [], ultF = musc.find((t) => t.ficha_id === f.id);
        return `<div class="linha ficha ${prox && prox.id === f.id ? "proxima" : ""}">
          <button class="ficha-info" data-ficha-editar="${f.id}"><span class="tile">${ic("clipboard-list")}</span>
            <span class="ln-txt"><b>${esc(f.nome)}${prox && prox.id === f.id ? ` <em class="selo bom">Próxima</em>` : ""}</b>
            <small>${ex.length} ${ex.length === 1 ? "exercício" : "exercícios"}${ultF ? " · última vez " + diaMes(ultF.data) : " · ainda não feita"}</small></span></button>
          <button class="btn btn-primario fiz" data-ficha-fiz="${f.id}">${ic("check")}Fiz hoje</button></div>`; }).join("")}</div>`
      : `<p class="vazio">Cadastre sua ficha (ex: Treino A, B e C) e marque com um toque o que fez em cada dia.</p>`;

    $app.innerHTML = `
      <div class="treino-grade">
        <div class="treino-col">
          <section class="treino-hero">
            <span class="th-halter">${ic("dumbbell")}</span>
            <div class="th-txt">${ultimo ? `<small>Último treino · ${diaSemana(ultimo.data).toLowerCase()}, ${diaMes(ultimo.data)}</small><b>${esc(ultimo.nome)}</b>`
              : `<small>Nenhum treino ainda</small><b>Comece seu primeiro treino</b>`}</div>
            ${ultimo ? `<button class="th-play" data-repetir="${ultimo.id}" aria-label="Repetir este treino" title="Repetir com as cargas da última vez">${ic("play")}</button>` : ""}
          </section>
          <section class="bloco">
            <div class="secao-titulo"><h2>Minha ficha</h2><button class="link" id="btnNovaFicha">${ic("plus")}Nova ficha</button></div>
            ${fichasHtml}
          </section>
          <div class="treino-botoes">
            <button class="btn btn-contorno grande" id="btnNovoTreino">${ic("plus")}Treino avulso</button>
            <button class="btn btn-contorno grande" id="btnCardio">${ic("heart-pulse")}Cardio</button>
          </div>
          ${nomes.length > 1 ? `<div class="repetir-outros"><span>Repetir:</span>${nomes.slice(1, 8).map((t) =>
            `<button data-repetir="${t.id}">${esc(t.nome)}</button>`).join("")}</div>` : ""}
          <section class="bloco">
            <div class="secao-titulo"><h2>Treinos recentes</h2><span class="contador">${semana} nos últimos 7 dias</span></div>
            <div class="lista-linhas">${st.treinos.length ? st.treinos.slice(0, 30).map((t) => {
              if (ehCardio(t)) { const ci = cardioInfo(t.cardio_tipo);
                return `<button class="linha" data-treino="${t.id}">${ic("heart-pulse")}
                <span class="ln-txt"><b>${ci[2]} ${esc(t.nome)}</b><small>Cardio · ${t.duracao_min || "?"} min · ${esc(t.intensidade || "")} · ${n0(t.kcal)} kcal</small></span>
                <span class="ln-dir">${diaMes(t.data)}</span>${ic("chevron-right")}</button>`; }
              const ex = exerciciosDe(t.id);
              return `<button class="linha" data-treino="${t.id}">${ic("calendar-days")}
                <span class="ln-txt"><b>${esc(t.nome)}</b><small>${ex.length} ${ex.length === 1 ? "exercício" : "exercícios"} · ${n0(volume(t.id))} kg de volume${t.duracao_min ? " · " + t.duracao_min + " min" : ""}</small></span>
                <span class="ln-dir">${diaMes(t.data)}</span>${ic("chevron-right")}</button>`;
            }).join("") : `<p class="vazio">Nenhum treino ainda. Marque “Fiz hoje” numa ficha, ou use “Treino avulso” ou “Cardio”.</p>`}</div>
          </section>
        </div>
        <section class="cartao evolucao">
          <div class="cartao-cab"><h2>${ic("chart-column", "lima")}Evolução</h2><span id="seloRecorde"></span></div>
          ${exercicios.length ? `<label class="entrada sel-ex">${ic("dumbbell")}<select id="selEvo">${exercicios.map((e) =>
            `<option ${e === st.exercicioEvo ? "selected" : ""}>${esc(e)}</option>`).join("")}</select>${ic("chevron-down", "seta-select")}</label>
            <div id="evo"></div>` : `<p class="vazio">Os gráficos aparecem depois dos primeiros treinos.</p>`}
        </section>
      </div>`;
    document.getElementById("btnNovoTreino").onclick = () => novoTreino(null);
    document.getElementById("btnCardio").onclick = () => abrirCardio(null);
    document.getElementById("btnNovaFicha").onclick = () => abrirFicha(null);
    $app.querySelectorAll("[data-ficha-editar]").forEach((b) => (b.onclick = () => abrirFicha(b.dataset.fichaEditar)));
    $app.querySelectorAll("[data-ficha-fiz]").forEach((b) => (b.onclick = () => treinoDaFicha(b.dataset.fichaFiz)));
    $app.querySelectorAll("[data-repetir]").forEach((b) => (b.onclick = () => novoTreino(b.dataset.repetir)));
    $app.querySelectorAll("[data-treino]").forEach((el) => (el.onclick = () => editarTreino(el.dataset.treino)));
    const sel = document.getElementById("selEvo");
    if (sel) { sel.onchange = () => { st.exercicioEvo = sel.value; desenharEvolucao(); }; desenharEvolucao(); }
  }
  function desenharEvolucao() {
    const alvo = C.norm(st.exercicioEvo), pontos = [], est = [];
    for (const t of st.treinos.slice().reverse()) {
      const ss = seriesDe(t.id).filter((s) => C.norm(s.exercicio) === alvo && s.carga > 0);
      if (!ss.length) continue;
      pontos.push({ data: t.data, v: Math.max(...ss.map((s) => Number(s.carga))) });
      est.push({ data: t.data, v: Math.max(...ss.map((s) => C.umaRep(Number(s.carga), s.reps || 1))) });
    }
    const el = document.getElementById("evo"), selo = document.getElementById("seloRecorde");
    if (!pontos.length) { el.innerHTML = `<p class="vazio">Sem cargas registradas para esse exercício.</p>`; selo.innerHTML = ""; return; }
    const recorde = pontos.reduce((a, b) => (b.v > a.v ? b : a));
    selo.innerHTML = `<span class="selo bom" title="Recorde em ${dataCurta(recorde.data)}">${n1(recorde.v)} kg</span>`;
    el.innerHTML = graficoLinhas([
      { nome: "Maior carga", classe: "s-lima", pontos, pontosVisiveis: true, area: true },
      { nome: "Força estimada (1 repetição)", classe: "s-tracejada", pontos: est },
    ], { unidade: " kg" }) + `<p class="previsao">${ic("target")}Recorde: ${n1(recorde.v)} kg em ${dataCurta(recorde.data)} · ${pontos.length} ${pontos.length === 1 ? "treino" : "treinos"}</p>`;
  }

  function novoTreino(baseId) {
    const base = baseId ? st.treinos.find((t) => String(t.id) === String(baseId)) : null;
    st.editor = {
      id: null, nome: base ? base.nome : "", data: hojeIso(), duracao: "", obs: "", abertos: null,
      ex: base ? exerciciosDe(base.id).map((e) => ({ nome: e.nome, series: e.series.map((s) => ({ ...s })) })) : [{ nome: "", series: [{ reps: 10, carga: "" }] }],
    };
    desenharEditor();
  }
  function editarTreino(id) {
    const t = st.treinos.find((x) => String(x.id) === String(id));
    if (ehCardio(t)) return abrirCardio(t);
    st.editor = { id: t.id, ficha_id: t.ficha_id || null, nome: t.nome, data: t.data, duracao: t.duracao_min || "", obs: t.obs || "", abertos: null,
      ex: exerciciosDe(t.id).map((e) => ({ nome: e.nome, series: e.series.map((s) => ({ ...s })) })) };
    desenharEditor();
  }
  function desenharEditor() {
    const E = st.editor;
    if (!E.abertos) E.abertos = E.ex.map(() => true);
    const nomesTreino = [...new Set(st.treinos.map((t) => t.nome))];
    const nomesEx = [...new Set((st.series || []).map((s) => s.exercicio))];
    $app.innerHTML = `
      <div class="editor-treino">
        <div class="ed-cab"><button class="btn-seta" id="edVoltar" aria-label="Voltar">${ic("chevron-left")}</button><h2>${E.id ? "Editar treino" : E.ficha_id ? "Treino de hoje" : "Novo treino"}</h2></div>
        <section class="ed-topo">
          <span class="tile grande">${ic("dumbbell")}</span>
          <div class="ed-topo-campos">
            <input id="edNome" class="ed-nome" list="dlNomesTreino" maxlength="60" placeholder="Nome (ex: Treino A · Peito)" value="${esc(E.nome)}">
            <div class="ed-topo-linha">
              <label><input id="edData" type="date" max="${hojeIso()}" value="${E.data}" aria-label="Data"></label>
              <label>${ic("clock")}<input id="edDur" inputmode="numeric" placeholder="60" value="${E.duracao}" aria-label="Duração em minutos"><span>min</span></label>
            </div>
          </div>
        </section>
        <datalist id="dlNomesTreino">${nomesTreino.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
        <datalist id="dlEx">${nomesEx.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
        <div id="edExercicios">
          ${E.ex.map((e, i) => {
            const u = e.nome ? ultimaVez(e.nome, E.id) : null;
            return `<details class="ed-ex" data-ex="${i}" ${E.abertos[i] ? "open" : ""}>
              <summary><span class="tile">${ic("dumbbell")}</span>
                <input class="ed-ex-nome" data-campo="nome" list="dlEx" maxlength="60" placeholder="Exercício (ex: Supino reto)" value="${esc(e.nome)}">
                ${ic("chevron-down", "sf-seta")}</summary>
              ${u ? `<p class="ed-ultima">${ic("history", "ic-mini")}Última vez (${dataCurta(u.data)}): ${resumoSeries(u.series)}</p>` : ""}
              <div class="ed-tabela">
                <div class="ed-serie ed-serie-cab"><span>Série</span><span>Repetições</span><span>Carga (kg)</span><span></span></div>
                ${e.series.map((s, j) => `<div class="ed-serie">
                  <span class="ed-n">${j + 1}</span>
                  <input inputmode="numeric" data-reps="${j}" value="${s.reps ?? ""}" aria-label="Repetições">
                  <input inputmode="decimal" data-carga="${j}" value="${s.carga !== "" && s.carga !== null && s.carga !== undefined ? n1(s.carga) : ""}" placeholder="0" aria-label="Carga em kg">
                  <button class="lixo" data-tirar-serie="${j}" aria-label="Remover série">${ic("x")}</button></div>`).join("")}
              </div>
              <div class="ed-acoes"><button class="link" data-mais-serie="${i}">${ic("plus")} Série</button>
                <button class="link perigo" data-tirar-ex="${i}">${ic("trash-2")} Remover exercício</button></div>
            </details>`;
          }).join("")}
        </div>
        <button class="btn btn-contorno largo" id="edMaisEx">${ic("plus")}Adicionar exercício</button>
        <label class="campo" style="margin-top:14px">Observações<span class="entrada"><input id="edObs" maxlength="500" placeholder="Opcional" value="${esc(E.obs)}"></span></label>
        ${E.ficha_id && !E.id ? `<p class="nota">Já veio com as cargas da última vez. Ajuste o que mudou e anote a duração — é ela que dá o gasto do treino.</p>` : ""}
        <button class="btn btn-primario largo grande" id="edSalvar">Salvar treino</button>
        ${E.id ? `<button class="btn btn-perigo largo" id="edExcluir">${ic("trash-2")}Excluir treino</button>` : ""}
      </div>`;

    const lerCampos = () => {
      E.nome = document.getElementById("edNome").value; E.data = document.getElementById("edData").value;
      E.duracao = document.getElementById("edDur").value; E.obs = document.getElementById("edObs").value;
      $app.querySelectorAll(".ed-ex").forEach((bloco) => {
        const i = Number(bloco.dataset.ex), e = E.ex[i];
        E.abertos[i] = bloco.open;
        e.nome = bloco.querySelector("[data-campo=nome]").value;
        bloco.querySelectorAll("[data-reps]").forEach((inp) => (e.series[inp.dataset.reps].reps = inp.value === "" ? null : Math.round(lerNum(inp.value))));
        bloco.querySelectorAll("[data-carga]").forEach((inp) => { const v = lerNum(inp.value); e.series[inp.dataset.carga].carga = v === null || Number.isNaN(v) ? "" : v; });
      });
    };
    // digitar no nome do exercício não deve abrir/fechar a seção
    $app.querySelectorAll(".ed-ex-nome").forEach((inp) => {
      inp.onclick = (e) => e.preventDefault();
      inp.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") e.stopPropagation(); if (e.key === "Enter") e.preventDefault(); };
      inp.onkeyup = (e) => { if (e.key === " ") e.preventDefault(); };
    });
    document.getElementById("edVoltar").onclick = () => { st.editor = null; telaTreino(); };
    document.getElementById("edMaisEx").onclick = () => { lerCampos(); E.ex.push({ nome: "", series: [{ reps: 10, carga: "" }] }); E.abertos.push(true); desenharEditor(); };
    $app.querySelectorAll("[data-mais-serie]").forEach((b) => (b.onclick = () => {
      lerCampos(); const e = E.ex[b.dataset.maisSerie]; const ult = e.series[e.series.length - 1] || { reps: 10, carga: "" };
      e.series.push({ ...ult }); desenharEditor();
    }));
    $app.querySelectorAll("[data-tirar-serie]").forEach((b) => (b.onclick = () => {
      lerCampos(); const e = E.ex[b.closest(".ed-ex").dataset.ex];
      if (e.series.length > 1) { e.series.splice(Number(b.dataset.tirarSerie), 1); desenharEditor(); }
    }));
    $app.querySelectorAll("[data-tirar-ex]").forEach((b) => (b.onclick = () => {
      lerCampos(); const i = Number(b.dataset.tirarEx); E.ex.splice(i, 1); E.abertos.splice(i, 1);
      if (!E.ex.length) { E.ex.push({ nome: "", series: [{ reps: 10, carga: "" }] }); E.abertos.push(true); }
      desenharEditor();
    }));
    $app.querySelectorAll("[data-campo=nome]").forEach((inp) => (inp.onchange = () => {
      lerCampos(); const e = E.ex[inp.closest(".ed-ex").dataset.ex];
      const u = e.nome ? ultimaVez(e.nome, E.id) : null;
      if (u && e.series.every((s) => s.carga === "" || s.carga === null)) e.series = u.series.map((s) => ({ ...s }));
      desenharEditor();
    }));
    document.getElementById("edSalvar").onclick = async () => {
      lerCampos();
      const nome = E.nome.trim(), dur = E.duracao === "" ? null : Math.round(lerNum(E.duracao));
      if (!nome) return aviso("Dê um nome ao treino (ex: Treino A)", true);
      if (!E.data || E.data > hojeIso()) return aviso("Confira a data", true);
      if (dur !== null && !(dur >= 1 && dur <= 600)) return aviso("Duração em minutos", true);
      const series = [];
      E.ex.forEach((e, i) => { const n = e.nome.trim(); if (!n) return;
        e.series.forEach((s, j) => series.push({ ordem: i, exercicio: n.slice(0, 60), serie: j + 1, reps: s.reps ?? null, carga: s.carga === "" ? null : s.carga })); });
      if (!series.length) return aviso("Adicione pelo menos um exercício", true);
      if (series.some((s) => (s.reps !== null && !(s.reps >= 0 && s.reps <= 1000)) || (s.carga !== null && !(s.carga >= 0 && s.carga <= 1000)))) return aviso("Confira repetições e cargas", true);
      const btn = document.getElementById("edSalvar"); btn.disabled = true;
      try {
        const dados = { nome: nome.slice(0, 60), data: E.data, duracao_min: dur, obs: E.obs.trim() || null, ficha_id: E.ficha_id || null };
        let id = E.id;
        if (id) {
          checar(await sb.from("saude_treinos").update(dados).eq("id", id), "salvar o treino");
          checar(await sb.from("saude_series").delete().eq("treino_id", id), "atualizar as séries");
        } else {
          const r = await sb.from("saude_treinos").insert(dados).select(); checar(r, "salvar o treino"); id = r.data[0].id;
        }
        checar(await sb.from("saude_series").insert(series.map((s) => ({ ...s, treino_id: id }))), "salvar as séries");
        aviso("Treino salvo"); st.editor = null; await telaTreino();
      } catch (e) { btn.disabled = false; }
    };
    const bx = document.getElementById("edExcluir");
    if (bx) bx.onclick = async () => {
      if (!confirm("Excluir este treino e todas as séries?")) return;
      try { checar(await sb.from("saude_treinos").delete().eq("id", E.id), "excluir o treino"); aviso("Treino excluído"); st.editor = null; await telaTreino(); } catch (e) { /* aviso */ }
    };
  }

  // ---------------- Ficha de treino ----------------
  function treinoDaFicha(id) {
    const f = st.fichas.find((x) => String(x.id) === String(id));
    if (!f) return;
    st.editor = {
      id: null, ficha_id: f.id, nome: f.nome, data: hojeIso(), duracao: "", obs: "", abertos: null,
      ex: (f.exercicios || []).map((e) => {
        const u = ultimaVez(e.nome), n = Math.max(1, Number(e.series) || (u ? u.series.length : 3));
        return { nome: e.nome, series: Array.from({ length: n }, (_, j) => {
          const us = u ? (u.series[j] || u.series[u.series.length - 1]) : null;
          return { reps: e.reps ? Number(e.reps) : (us ? us.reps : 10), carga: us && us.carga !== null ? us.carga : "" };
        }) };
      }),
    };
    if (!st.editor.ex.length) st.editor.ex = [{ nome: "", series: [{ reps: 10, carga: "" }] }];
    desenharEditor();
  }
  function abrirFicha(id) {
    const f = id ? st.fichas.find((x) => String(x.id) === String(id)) : null;
    const letra = "ABCDEFGH"[st.fichas.length] || String(st.fichas.length + 1);
    st.fichaEd = f ? { id: f.id, nome: f.nome, ex: (f.exercicios || []).map((e) => ({ ...e })) }
      : { id: null, nome: `Treino ${letra}`, ex: [{ nome: "", series: 3, reps: 10 }] };
    desenharFicha();
  }
  function desenharFicha() {
    const F = st.fichaEd;
    const nomesEx = [...new Set((st.series || []).map((s) => s.exercicio).concat(st.fichas.flatMap((f) => (f.exercicios || []).map((e) => e.nome))))];
    $app.innerHTML = `
      <div class="editor-treino">
        <div class="ed-cab"><button class="btn-seta" id="fcVoltar" aria-label="Voltar">${ic("chevron-left")}</button><h2>${F.id ? "Editar ficha" : "Nova ficha"}</h2></div>
        <section class="ed-topo"><span class="tile grande">${ic("clipboard-list")}</span>
          <div class="ed-topo-campos"><input id="fcNome" class="ed-nome" maxlength="60" placeholder="Nome (ex: Treino A · Peito e tríceps)" value="${esc(F.nome)}"></div></section>
        <datalist id="dlExF">${nomesEx.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>
        <div class="ficha-tabela">
          <div class="ficha-linha cab"><span>Exercício</span><span>Séries</span><span>Reps</span><span></span></div>
          ${F.ex.map((e, i) => `<div class="ficha-linha" data-fl="${i}">
            <input data-f="nome" list="dlExF" maxlength="60" placeholder="Ex: Supino reto" value="${esc(e.nome)}">
            <input data-f="series" inputmode="numeric" value="${e.series ?? ""}" aria-label="Séries">
            <input data-f="reps" inputmode="numeric" value="${e.reps ?? ""}" aria-label="Repetições">
            <button class="lixo" data-fl-tirar="${i}" aria-label="Remover exercício">${ic("x")}</button></div>`).join("")}
        </div>
        <button class="btn btn-contorno largo" id="fcMaisEx">${ic("plus")}Adicionar exercício</button>
        <p class="nota">A carga não fica na ficha: quando você marcar "Fiz hoje", o app usa a carga da última vez de cada exercício.</p>
        <button class="btn btn-primario largo grande" id="fcSalvar">Salvar ficha</button>
        ${F.id ? `<button class="btn btn-perigo largo" id="fcExcluir">${ic("trash-2")}Excluir ficha</button>` : ""}
      </div>`;
    const ler = () => {
      F.nome = document.getElementById("fcNome").value;
      $app.querySelectorAll("[data-fl]").forEach((l) => { const e = F.ex[l.dataset.fl];
        e.nome = l.querySelector("[data-f=nome]").value;
        const se = lerNum(l.querySelector("[data-f=series]").value), re = lerNum(l.querySelector("[data-f=reps]").value);
        e.series = se === null || Number.isNaN(se) ? null : Math.round(se); e.reps = re === null || Number.isNaN(re) ? null : Math.round(re); });
    };
    document.getElementById("fcVoltar").onclick = () => { st.fichaEd = null; telaTreino(); };
    document.getElementById("fcMaisEx").onclick = () => { ler(); const u = F.ex[F.ex.length - 1]; F.ex.push({ nome: "", series: u ? u.series : 3, reps: u ? u.reps : 10 }); desenharFicha();
      const ins = $app.querySelectorAll("[data-f=nome]"); ins[ins.length - 1].focus(); };
    $app.querySelectorAll("[data-fl-tirar]").forEach((b) => (b.onclick = () => { ler(); F.ex.splice(Number(b.dataset.flTirar), 1); if (!F.ex.length) F.ex.push({ nome: "", series: 3, reps: 10 }); desenharFicha(); }));
    document.getElementById("fcSalvar").onclick = async () => {
      ler();
      const nome = F.nome.trim(), ex = F.ex.filter((e) => e.nome.trim()).map((e) => ({ nome: e.nome.trim().slice(0, 60), series: e.series, reps: e.reps }));
      if (!nome) return aviso("Dê um nome à ficha (ex: Treino A)", true);
      if (!ex.length) return aviso("Adicione pelo menos um exercício", true);
      if (ex.some((e) => (e.series !== null && !(e.series >= 1 && e.series <= 20)) || (e.reps !== null && !(e.reps >= 1 && e.reps <= 200)))) return aviso("Confira séries (1 a 20) e repetições", true);
      const btn = document.getElementById("fcSalvar"); btn.disabled = true;
      try {
        const dados = { nome: nome.slice(0, 60), exercicios: ex };
        if (F.id) checar(await sb.from("saude_fichas").update(dados).eq("id", F.id), "salvar a ficha");
        else checar(await sb.from("saude_fichas").insert({ ...dados, ordem: st.fichas.length ? Math.max(...st.fichas.map((f) => f.ordem || 0)) + 1 : 0 }), "salvar a ficha");
        aviso("Ficha salva"); st.fichaEd = null; await telaTreino();
      } catch (e) { btn.disabled = false; }
    };
    const bx = document.getElementById("fcExcluir");
    if (bx) bx.onclick = async () => {
      if (!confirm(`Excluir a ficha "${F.nome}"? Os treinos já feitos continuam no histórico.`)) return;
      try { checar(await sb.from("saude_fichas").delete().eq("id", F.id), "excluir a ficha"); aviso("Ficha excluída"); st.fichaEd = null; await telaTreino(); } catch (e) { /* aviso */ }
    };
  }

  // ---------------- Cardio ----------------
  function abrirCardio(t) {
    const ult = st.treinos.find(ehCardio);
    st.cardioEd = t ? { id: t.id, tipo: t.cardio_tipo || "outro", dur: t.duracao_min || 30, int: t.intensidade || "moderada", data: t.data, obs: t.obs || "" }
      : { id: null, tipo: ult ? ult.cardio_tipo : "esteira", dur: ult ? ult.duracao_min : 30, int: ult ? ult.intensidade : "moderada", data: hojeIso(), obs: "" };
    desenharCardio();
  }
  function desenharCardio() {
    const K = st.cardioEd;
    const kcal = () => C.gastoCardio(K.tipo, K.int, K.dur, pesoAtual());
    $app.innerHTML = `
      <div class="editor-treino cardio-ed">
        <div class="ed-cab"><button class="btn-seta" id="cdVoltar" aria-label="Voltar">${ic("chevron-left")}</button><h2>${K.id ? "Editar cardio" : "Cardio"}</h2></div>
        <div class="grade-cardio">${C.CARDIO.map(([k, nome, emo]) =>
          `<button class="cardio-op ${k === K.tipo ? "ativo" : ""}" data-cd-tipo="${k}"><span>${emo}</span>${esc(nome)}</button>`).join("")}</div>
        <div class="cardio-campos">
          <label class="campo">Duração<span class="entrada">${ic("clock")}<input id="cdDur" inputmode="numeric" value="${K.dur ?? ""}"><span class="un">min</span></span></label>
          <label class="campo">Data<span class="entrada"><input id="cdData" type="date" max="${hojeIso()}" value="${K.data}"></span></label>
        </div>
        <div class="campo">Intensidade<div class="seg seg-3">${C.INTENSIDADES.map((i) =>
          `<button type="button" data-cd-int="${i}" class="${i === K.int ? "ativo" : ""}">${i[0].toUpperCase() + i.slice(1)}</button>`).join("")}</div>
          <small class="dica">Leve: dá para conversar normal · Moderada: fala com esforço · Forte: quase não dá para falar</small></div>
        <div class="resultado cardio-res">${ic("flame")}<span>Gasto estimado <b id="cdKcal">${n0(kcal())} kcal</b><small>entra na meta do dia, como o treino</small></span></div>
        <button class="btn btn-primario largo grande" id="cdSalvar">Salvar cardio</button>
        ${K.id ? `<button class="btn btn-perigo largo" id="cdExcluir">${ic("trash-2")}Excluir cardio</button>` : ""}
      </div>`;
    const atualizar = () => { const v = lerNum(document.getElementById("cdDur").value); K.dur = v === null || Number.isNaN(v) ? null : Math.round(v);
      document.getElementById("cdKcal").textContent = n0(K.dur ? kcal() : 0) + " kcal"; };
    document.getElementById("cdDur").oninput = atualizar;
    document.getElementById("cdData").onchange = (e) => (K.data = e.target.value);
    document.getElementById("cdVoltar").onclick = () => { st.cardioEd = null; telaTreino(); };
    $app.querySelectorAll("[data-cd-tipo]").forEach((b) => (b.onclick = () => { atualizar(); K.tipo = b.dataset.cdTipo; desenharCardio(); }));
    $app.querySelectorAll("[data-cd-int]").forEach((b) => (b.onclick = () => { atualizar(); K.int = b.dataset.cdInt; desenharCardio(); }));
    document.getElementById("cdSalvar").onclick = async () => {
      atualizar(); K.data = document.getElementById("cdData").value;
      if (!(K.dur >= 1 && K.dur <= 600)) return aviso("Duração em minutos (1 a 600)", true);
      if (!K.data || K.data > hojeIso()) return aviso("Confira a data", true);
      const dados = { tipo: "cardio", cardio_tipo: K.tipo, nome: cardioInfo(K.tipo)[1].split(" (")[0].split(" / ")[0], data: K.data,
        duracao_min: K.dur, intensidade: K.int, kcal: kcal() };
      const btn = document.getElementById("cdSalvar"); btn.disabled = true;
      try {
        if (K.id) checar(await sb.from("saude_treinos").update(dados).eq("id", K.id), "salvar o cardio");
        else checar(await sb.from("saude_treinos").insert(dados), "salvar o cardio");
        aviso(`Cardio salvo · +${n0(dados.kcal)} kcal na meta`); st.cardioEd = null; await telaTreino();
      } catch (e) { btn.disabled = false; }
    };
    const bx = document.getElementById("cdExcluir");
    if (bx) bx.onclick = async () => {
      if (!confirm("Excluir este cardio?")) return;
      try { checar(await sb.from("saude_treinos").delete().eq("id", K.id), "excluir o cardio"); aviso("Cardio excluído"); st.cardioEd = null; await telaTreino(); } catch (e) { /* aviso */ }
    };
  }

  // ---------------- Notificações ----------------
  const temPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  async function notificar(titulo, corpo, tag) {
    if (!("Notification" in window) || Notification.permission !== "granted" || !("serviceWorker" in navigator)) return false;
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(titulo, { body: corpo, icon: "icon-192.png", tag: tag || "saude", renotify: true });
      return true;
    } catch (e) { return false; }
  }
  // Depois de lançar comida no dia de hoje: avisa se chegou perto, passou da meta ou bateu a proteína
  function avisarNaHora(antes) {
    const hm = st.hojeMeta;
    if (!hm || hm.dia !== hojeIso() || st.dia !== hojeIso()) return;
    const depois = { kcal: soma(st.diario, "kcal"), prot: soma(st.diario, "proteina") };
    const msgs = [];
    if (depois.kcal > hm.meta && antes.kcal <= hm.meta) msgs.push(["Passou da meta 🚨", Mensagens.passou(depois.kcal - hm.meta), "meta"]);
    else if (depois.kcal >= hm.meta * 0.8 && antes.kcal < hm.meta * 0.8 && depois.kcal <= hm.meta) msgs.push(["Quase lá ⏳", Mensagens.quaseLa(hm.meta - depois.kcal), "meta"]);
    if (depois.prot >= hm.prot && antes.prot < hm.prot) msgs.push(["Proteína batida 💪", Mensagens.proteinaOk(depois.prot), "proteina"]);
    msgs.forEach(([titulo, corpo, tag], i) => setTimeout(async () => {
      aviso(corpo);
      if (st.perfil.notif_hora !== false) await notificar(titulo, corpo, tag);
    }, 2300 * (i + 1)));
  }
  const b64ParaBytes = (b64) => {
    const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  };
  async function inscricaoAtual() {
    if (!temPush()) return null;
    try { const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); } catch (e) { return null; }
  }
  async function desenharEstadoNotif() {
    const el = document.getElementById("notifEstado"); if (!el) return;
    const btnAt = document.getElementById("btnAtivarNotif"), btnDes = document.getElementById("btnDesativarNotif");
    let txt, classe = "", ativo = false;
    if (!temPush()) txt = "Este navegador não aceita notificações. No Android, abra o app pelo Chrome.";
    else if (Notification.permission === "denied") { txt = "As notificações estão bloqueadas para este site. Libere em: Chrome → ⋮ → Configurações → Configurações do site → Notificações."; classe = "ruim"; }
    else if (await inscricaoAtual()) { txt = "Ativadas neste celular ✅"; classe = "bom"; ativo = true; }
    else txt = "Ainda não ativadas neste celular.";
    el.textContent = txt; el.className = "notif-estado " + classe;
    btnAt.hidden = ativo || !temPush() || Notification.permission === "denied";
    btnDes.hidden = !ativo;
  }
  async function ativarNotificacoes() {
    const btn = document.getElementById("btnAtivarNotif"); btn.disabled = true;
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") { aviso("Sem permissão, não dá para mandar notificações", true); return; }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ParaBytes(cfg.VAPID_PUBLIC) });
      const j = sub.toJSON();
      checar(await sb.from("saude_push").upsert({ user_id: st.user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: "endpoint" }), "salvar este celular");
      try { localStorage.removeItem("saude_push_off"); } catch (e) {}
      aviso("Notificações ativadas 🔔");
      await notificar("Notificações ativadas 🔔", "É assim que os avisos do Minha Saúde vão aparecer. Bora pra cima! 💪", "teste");
    } catch (e) { console.error(e); if (!e.message?.includes("Erro ao")) aviso("Não consegui ativar neste navegador. No Android, abra pelo Chrome e tente de novo.", true); }
    finally { btn.disabled = false; desenharEstadoNotif(); }
  }
  // Toda vez que o app abre: se a permissão está dada, garante que este celular continua inscrito
  // (o Android às vezes derruba a inscrição) e que o banco tem o endereço atual.
  async function sincronizarPush() {
    try {
      if (!st.user || !temPush() || Notification.permission !== "granted" || localStorage.getItem("saude_push_off") === "1") return;
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ParaBytes(cfg.VAPID_PUBLIC) });
      const j = sub.toJSON();
      await sb.from("saude_push").upsert({ user_id: st.user.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: "endpoint" });
    } catch (e) { console.warn("push", e); }
  }
  async function desativarNotificacoes() {
    try {
      const sub = await inscricaoAtual();
      if (sub) { checar(await sb.from("saude_push").delete().eq("endpoint", sub.endpoint), "remover este celular"); await sub.unsubscribe(); }
      try { localStorage.setItem("saude_push_off", "1"); } catch (e) {}
      aviso("Notificações desativadas neste celular");
    } catch (e) { /* aviso */ }
    desenharEstadoNotif();
  }

  // ---------------- Ajustes ----------------
  function telaAjustes(abertos = ["sfAparencia"]) {
    const m = st.meta, p = st.perfil, ativ = ATIVIDADES.find(([v]) => Math.abs(v - p.atividade) < 0.001);
    const calc = `
      <div class="calc-linha"><span>Metabolismo basal (TMB)<small>${m.formula === "Katch-McArdle"
        ? `Fórmula de Katch-McArdle · usa sua massa magra (${n1(m.massaMagra)} kg)` : `Fórmula de Mifflin-St Jeor · ${n1(pesoAtual())} kg, ${n0(p.altura_cm)} cm, ${m.anos} anos`}</small></span><b>${n0(m.tmb)} kcal</b></div>
      <div class="calc-linha"><span>Gasto do dia sem treino<small>TMB × ${String(p.atividade).replace(".", ",")} (${ativ ? ativ[1].toLowerCase() : "atividade"} no dia a dia)</small></span><b>${n0(m.gasto)} kcal</b></div>
      <div class="calc-linha"><span>Déficit<small>${m.limitada ? "Limitado: a meta nunca fica abaixo da TMB" : "O que você deixa de comer por dia"}</small></span><b>− ${n0(m.deficitReal)} kcal</b></div>
      <div class="calc-linha total"><span>Meta em dia sem treino</span><b>${n0(m.meta)} kcal</b></div>
      <div class="calc-linha"><span>Dia com treino registrado<small>Soma o gasto estimado: ${n0(gastoTreino({ duracao_min: MIN_PADRAO }))} kcal por ${MIN_PADRAO} min de musculação (usa a duração que você anotar) e o cardio pelo tipo, tempo e intensidade</small></span><b>+ treino</b></div>
      <div class="calc-macros">
        <span><b>${n0(m.prot)} g</b>proteína<small>${n1(p.proteina_gkg)} g × ${n1(pesoAtual())} kg</small></span>
        <span><b>${n0(m.carb)} g</b>carboidrato<small>o restante</small></span>
        <span><b>${n0(m.gord)} g</b>gordura<small>25% das calorias</small></span>
      </div>
      <p class="nota">Um déficit de ${n0(m.deficitReal)} kcal por dia dá cerca de ${n1((m.deficitReal * 7) / 7700)} kg de gordura por semana. ${gorduraAtual() ? "" : "Registrando sua % de gordura em “Corpo”, o cálculo fica mais preciso. "}O app ajuda a acompanhar, mas não substitui nutricionista ou médico.</p>
      <form id="formMetas" autocomplete="off">${formPerfilHtml({ dados: false })}<button class="btn btn-primario largo" type="submit">Salvar metas</button></form>`;
    const meus = `<div id="listaMeus">${st.meus.length ? st.meus.map((x) => `<button class="linha" data-meu="${x.id}">
          <span class="tile-emoji">${emojiDe(x.nome)}</span>
          <span class="ln-txt"><b>${esc(x.nome)}</b><small>${x.porcao_g ? `${esc(x.porcao_nome || "porção")} (${n1(x.porcao_g)} g) = ${n0((x.kcal * x.porcao_g) / 100)} kcal` : n0(x.kcal) + " kcal em 100 g"}</small></span>
          ${ic("pencil")}</button>`).join("") : `<p class="vazio">Cadastre aqui o que não está na tabela, como whey, barrinhas e produtos de marca.</p>`}</div>
      <div id="formMeuWrap"></div>
      <button class="btn btn-contorno largo" id="btnNovoMeu">${ic("plus")}Cadastrar alimento</button>`;
    const opNotif = [["notif_hora", "Avisos na hora", "Ao lançar comida: quase na meta, passou da meta, proteína batida"],
      ["notif_dia", "Resumo do dia às 21h", "Se bateu o déficit e a proteína, sequência de dias e lembrete da balança"],
      ["notif_semana", "Resumo da semana", "Domingo às 21h: semana boa ou ruim (com recado sincero 😅)"]];
    const notif = `<div id="notifEstado" class="notif-estado">Verificando…</div>
      <button class="btn btn-primario largo" id="btnAtivarNotif" hidden>${ic("bell")}Ativar notificações neste celular</button>
      <div class="notif-ops">${opNotif.map(([k, t, d]) => `<label class="chave"><span><b>${t}</b><small>${d}</small></span>
        <input type="checkbox" data-notif="${k}" ${p[k] !== false ? "checked" : ""}><i></i></label>`).join("")}</div>
      <button class="btn btn-contorno largo" id="btnTesteNotif">${ic("bell")}Mandar uma notificação de teste</button>
      <button class="link perigo" id="btnDesativarNotif" hidden>Desativar neste celular</button>
      <p class="nota">O resumo das 21h é enviado por um robô e pode chegar alguns minutos depois. Ative em cada celular onde quiser receber.</p>`;
    const aparencia = `<div class="tema-op" id="temaOp">
        <button data-tema="claro">${ic("sun")}Claro</button>
        <button data-tema="escuro">${ic("moon")}Escuro</button>
        <button data-tema="auto">${ic("monitor")}Automático</button></div>`;
    const fontes = `<p class="nota" style="margin-top:0">Calorias e nutrientes: <b>Tabela Brasileira de Composição de Alimentos (TACO)</b>, 4ª ed., NEPA/UNICAMP, 2011. O que não está na TACO (sorvete, picolé, doces, salgados, pratos prontos, bebidas etc.) vem das <b>Tabelas de Composição Nutricional dos Alimentos Consumidos no Brasil – POF 2008-2009 do IBGE</b>. Na busca, a TACO aparece primeiro. Os valores do IBGE são da forma como o alimento costuma ser consumido (ex.: amido de milho como mingau).
      Medidas caseiras (colher, concha, fatia, unidade): <b>Faculdade de Nutrição da UFG</b>. Os tamanhos de comparação (bola de tênis, punho, palma) são estimativas aproximadas.</p>`;

    $app.innerHTML = `
      <div class="ajustes">
        <div class="ajustes-resumo"><span class="tile grande">${ic("target")}</span>
          <div><small>Sua meta em dia sem treino</small><b>${n0(m.meta)} kcal</b><em>${n0(m.prot)} g de proteína · déficit de ${n0(m.deficitReal)} kcal</em></div></div>
        ${sanfona("sfDados", "user", "Meus dados", `<form id="formDados" autocomplete="off">${formPerfilHtml({ metas: false })}
            <button class="btn btn-primario largo" type="submit">Salvar e recalcular</button></form>
            <p class="nota">Peso e % de gordura ficam na aba “Corpo”: a meta usa sempre o registro mais recente.</p>`, abertos.includes("sfDados"))}
        ${sanfona("sfMetas", "target", "Metas pessoais", calc, abertos.includes("sfMetas"))}
        ${sanfona("sfMeus", "utensils", "Meus alimentos", meus, abertos.includes("sfMeus"), st.meus.length ? `<span class="sf-extra">${st.meus.length}</span>` : "")}
        ${sanfona("sfNotif", "bell", "Notificações", notif, abertos.includes("sfNotif"))}
        ${sanfona("sfAparencia", "sun", "Aparência", aparencia, abertos.includes("sfAparencia"))}
        ${sanfona("sfFontes", "layers", "Fontes de dados", fontes, abertos.includes("sfFontes"))}
        <button class="sair" id="btnSair">${ic("log-out")}<span>Sair<small>${esc(st.user.email)}</small></span></button>
      </div>`;
    const abertasAgora = () => [...$app.querySelectorAll("details[open]")].map((d) => d.id);
    ligarFormPerfil(document.getElementById("formDados"), () => telaAjustes(abertasAgora()));
    desenharEstadoNotif();
    document.getElementById("btnAtivarNotif").onclick = ativarNotificacoes;
    document.getElementById("btnDesativarNotif").onclick = desativarNotificacoes;
    document.getElementById("btnTesteNotif").onclick = async () => {
      const ok = await notificar("Teste 🔔", "Se você está lendo isso no celular, as notificações estão funcionando! 🎉", "teste");
      if (!ok) aviso("Ative as notificações primeiro", true);
    };
    $app.querySelectorAll("[data-notif]").forEach((cx) => (cx.onchange = async () => {
      const campo = cx.dataset.notif;
      try {
        checar(await sb.from("saude_perfil").update({ [campo]: cx.checked }).eq("user_id", st.user.id), "salvar");
        st.perfil[campo] = cx.checked; aviso(cx.checked ? "Ligado" : "Desligado");
      } catch (e) { cx.checked = !cx.checked; }
    }));
    ligarFormPerfil(document.getElementById("formMetas"), () => telaAjustes(abertasAgora()));
    const temaAtual = () => { try { return localStorage.getItem("tema") || "escuro"; } catch (e) { return "escuro"; } };
    const marcarTema = () => document.querySelectorAll("#temaOp button").forEach((b) => b.classList.toggle("ativo", b.dataset.tema === temaAtual()));
    document.querySelectorAll("#temaOp button").forEach((b) => (b.onclick = () => {
      try { localStorage.setItem("tema", b.dataset.tema); } catch (e) { /* sem armazenamento */ }
      if (b.dataset.tema === "auto") delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = b.dataset.tema;
      marcarTema();
    }));
    marcarTema();
    const abrirFormMeu = (mm) => {
      document.getElementById("formMeuWrap").innerHTML = `<form id="formMeu" class="form-meu" autocomplete="off">
        <h3 class="sub-titulo">${mm ? "Editar alimento" : "Novo alimento"}</h3>
        ${formAlimentoHtml(mm)}
        <div class="dupla"><button class="btn btn-primario" type="submit">Salvar</button>
        ${mm ? `<button class="btn btn-perigo" type="button" id="btnApagarMeu">${ic("trash-2")}Excluir</button>` : `<button class="btn btn-claro" type="button" id="btnCancelarMeu">Cancelar</button>`}</div>
      </form>`;
      document.getElementById("btnNovoMeu").hidden = true;
      const f = document.getElementById("formMeu");
      f.scrollIntoView({ behavior: "smooth", block: "center" });
      f.onsubmit = async (ev) => { ev.preventDefault(); try { if (await salvarAlimento(f, mm && mm.id)) { aviso("Alimento salvo"); telaAjustes(abertasAgora()); } } catch (e) { /* aviso */ } };
      const bc = document.getElementById("btnCancelarMeu"); if (bc) bc.onclick = () => telaAjustes(abertasAgora());
      const ba = document.getElementById("btnApagarMeu");
      if (ba) ba.onclick = async () => {
        if (!confirm(`Excluir "${mm.nome}"? O que já foi lançado no diário continua lá.`)) return;
        try { checar(await sb.from("saude_alimentos").delete().eq("id", mm.id), "excluir"); st.meus = st.meus.filter((x) => x.id !== mm.id); telaAjustes(abertasAgora()); } catch (e) { /* aviso */ }
      };
    };
    document.getElementById("btnNovoMeu").onclick = () => abrirFormMeu(null);
    $app.querySelectorAll("[data-meu]").forEach((el) => (el.onclick = () => abrirFormMeu(st.meus.find((x) => String(x.id) === el.dataset.meu))));
    document.getElementById("btnSair").onclick = () => sb.auth.signOut();
  }

  // ---------------- Início ----------------
  async function entrar(user) {
    st.user = user;
    try { await carregarBase(); } catch (e) { return; }
    await abrir("hoje");
  }
  sb.auth.onAuthStateChange((evento, sessao) => {
    const user = sessao?.user || null;
    if (evento === "SIGNED_OUT" || !user) { st.user = null; st.perfil = null; st.corpo = []; telaLogin(); return; }
    if (!st.user || st.user.id !== user.id) setTimeout(() => entrar(user), 0);
  });
  // Virou o dia com o app aberto: volta para hoje
  let ultimoHoje = hojeIso();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (st.user && st.aba === "hoje" && ultimoHoje !== hojeIso() && st.dia === ultimoHoje) { st.dia = hojeIso(); abrir("hoje"); }
    ultimoHoje = hojeIso();
  });

  if ("serviceWorker" in navigator) {
    const tinhaControle = !!navigator.serviceWorker.controller;
    let recarregou = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!tinhaControle || recarregou) return;
      recarregou = true; location.reload();
    });
    navigator.serviceWorker.register("sw.js").then((r) => r.update()).catch(() => {});
  }
})();
