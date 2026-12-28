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
})(typeof window !== "undefined" ? window : globalThis);
