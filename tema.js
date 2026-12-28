// Aplica o tema antes de desenhar a página, para não piscar. Padrão: escuro.
(function () {
  var t = "escuro";
  try { t = localStorage.getItem("tema") || "escuro"; } catch (e) {}
  if (t === "claro" || t === "escuro") document.documentElement.dataset.tema = t;
})();
