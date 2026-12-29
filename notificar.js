/* Minha Saúde — robô das notificações (roda no GitHub Actions todo dia às 21h de Brasília)
 * Lê os dados pelo Supabase com um token próprio (só leitura do resumo), calcula o dia e a semana
 * e manda a notificação para os celulares cadastrados.
 * Variáveis: SAUDE_TOKEN, VAPID_PRIVATE_KEY (segredos do GitHub) e MODO = auto | dia | semana | teste.
 * Para testar sem enviar nada: SIMULAR=arquivo.json node notificar.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
require(path.join(__dirname, "calculos.js"));
require(path.join(__dirname, "mensagens.js"));
const C = globalThis.Calc, M = globalThis.Mensagens;

const cfg = fs.readFileSync(path.join(__dirname, "config.js"), "utf8");
const lerCfg = (nome) => (cfg.match(new RegExp(nome + ':\\s*"([^"]+)"')) || [])[1];
const URL_SB = lerCfg("SUPABASE_URL"), CHAVE = lerCfg("SUPABASE_KEY"), VAPID_PUBLICA = lerCfg("VAPID_PUBLIC");
const MODO = (process.env.MODO || "auto").trim();
const SIMULAR = process.env.SIMULAR;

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
  const metaDe = (d) => base.meta + (treinos[d] || []).reduce((s, t) => s + C.gastoTreino(t.duracao_min, peso), 0);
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

async function main() {
  const usuarios = SIMULAR ? JSON.parse(fs.readFileSync(SIMULAR, "utf8")) : await rpc("saude_notificacoes", { p_token: process.env.SAUDE_TOKEN });
  let webpush = null;
  if (!SIMULAR) {
    webpush = require("web-push");
    webpush.setVapidDetails("https://tkwesllen.github.io/saude/", VAPID_PUBLICA, process.env.VAPID_PRIVATE_KEY);
  }
  for (const u of usuarios) {
    const p = u.perfil, r = calcular(u);
    if (!r) continue;
    const msgs = [];
    const domingo = new Date(u.hoje + "T12:00:00Z").getUTCDay() === 0;
    if (MODO === "teste") msgs.push({ titulo: "Notificações funcionando ✅", corpo: "O robô das 21h consegue falar com o seu celular. Até mais tarde! 👋", tag: "teste" });
    if ((MODO === "auto" && p.notif_dia !== false) || MODO === "dia") msgs.push({ ...M.resumoDia(r.dia), tag: "dia" });
    if ((MODO === "auto" && domingo && p.notif_semana !== false) || MODO === "semana") msgs.push({ ...M.resumoSemana(r.semana), tag: "semana" });
    console.log(`Usuário ${String(u.user_id).slice(0, 8)}… dia=${JSON.stringify(r.dia)} semana=${JSON.stringify(r.semana)}`);
    for (const m of msgs) {
      console.log(`  → [${m.tag}] ${m.titulo} — ${m.corpo}`);
      if (SIMULAR) continue;
      for (const s of u.inscricoes || []) {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ titulo: m.titulo, corpo: m.corpo, tag: m.tag, url: "./" }), { TTL: 6 * 3600 });
          console.log("    enviado");
        } catch (e) {
          console.log(`    falhou: ${e.statusCode || ""} ${e.body || e.message}`);
          if (e.statusCode === 404 || e.statusCode === 410) await rpc("saude_push_remover", { p_token: process.env.SAUDE_TOKEN, p_endpoint: s.endpoint });
        }
      }
    }
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
