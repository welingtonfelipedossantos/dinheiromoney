/* =========================================================
   NEXUS PAY — PAINEL DE VENDAS (DEMONSTRAÇÃO VISUAL)
   Todos os dados são simulados. Nenhuma transação é real.
   ========================================================= */

(() => {
  "use strict";

  /* ---------------------------------------------------------
     ESTADO GLOBAL DA SIMULAÇÃO
     --------------------------------------------------------- */
  const state = {
    balance: 18420.55,
    totalRevenue: 284390.10,
    todayRevenue: 0,
    todaySalesCount: 0,
    dailyGoal: 5000,
    growthPercent: 0,
    chartPoints: [],     // pontos do gráfico (faturamento acumulado por intervalo)
    sales: [],           // histórico completo de vendas simuladas
  };

  const NAMES = [
    "Ana Beatriz", "Carlos Eduardo", "Mariana Costa", "João Pedro", "Fernanda Lima",
    "Rafael Souza", "Juliana Alves", "Bruno Martins", "Camila Rocha", "Lucas Pereira",
    "Patrícia Gomes", "Diego Fernandes", "Larissa Ribeiro", "Thiago Carvalho", "Beatriz Santos",
    "Gabriel Nunes", "Isabela Teixeira", "Felipe Araújo", "Letícia Barros", "Rodrigo Cardoso"
  ];

  const PRODUCTS = [
    "Plano Premium Anual", "Curso Avançado", "Consultoria Express", "Assinatura Pro",
    "Pacote Black", "Mentoria Individual", "Plano Empresarial", "Upgrade VIP",
    "Licença Anual", "Kit Completo"
  ];

  /* ---------------------------------------------------------
     HELPERS
     --------------------------------------------------------- */
  const fmtBRL = (value) =>
    value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fmtBRLFull = (value) => `R$ ${fmtBRL(value)}`;

  const randomBetween = (min, max) => Math.random() * (max - min) + min;
  const randomInt = (min, max) => Math.floor(randomBetween(min, max + 1));
  const pick = (arr) => arr[randomInt(0, arr.length - 1)];

  const initials = (name) =>
    name.split(" ").filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join("");

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  /* ---------------------------------------------------------
     SOM DE DINHEIRO (gerado via Web Audio API — sem arquivos externos)
     --------------------------------------------------------- */
  let audioCtx = null;
  function ensureAudioContext() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        audioCtx = null;
      }
    }
    return audioCtx;
  }

  function playCashSound() {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();

    const now = ctx.currentTime;
    // Dois "tings" curtos e brilhantes, simulando moeda/caixa registradora
    const freqs = [1318.5, 1760]; // E6, A6
    freqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.0001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.09 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.34);
    });

    // Pequeno "clique" metálico para textura
    const noiseDur = 0.05;
    const bufferSize = Math.floor(ctx.sampleRate * noiseDur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = "highpass";
    noiseFilter.frequency.value = 3500;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.12, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + noiseDur);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
  }

  /* ---------------------------------------------------------
     RELÓGIO EM TEMPO REAL
     --------------------------------------------------------- */
  const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    $("#clock-time").textContent = `${hh}:${mm}:${ss}`;
    $("#clock-date").textContent = `${WEEKDAYS[now.getDay()]}, ${now.getDate()} ${MONTHS[now.getMonth()]}`;
  }

  /* ---------------------------------------------------------
     RENDERIZAÇÃO DOS NÚMEROS PRINCIPAIS
     --------------------------------------------------------- */
  function renderBalance(flash = false) {
    const el = $("#balance-value");
    el.textContent = fmtBRL(state.balance);
    if (flash) {
      el.classList.remove("flash");
      requestAnimationFrame(() => el.classList.add("flash"));
    }
    $("#sacar-saldo").textContent = fmtBRLFull(state.balance);
  }

  function renderStats() {
    $("#stat-total").textContent = fmtBRLFull(state.totalRevenue);
    $("#stat-today").textContent = fmtBRLFull(state.todayRevenue);
    $("#stat-today-foot").textContent =
      `${state.todaySalesCount} venda${state.todaySalesCount === 1 ? "" : "s"} no dia`;
    $("#stat-sales-count").textContent = state.todaySalesCount;

    const pct = Math.min(100, (state.todayRevenue / state.dailyGoal) * 100);
    $("#goal-percent").textContent = `${pct.toFixed(0)}%`;
    $("#goal-target").textContent = `de ${fmtBRLFull(state.dailyGoal)}`;
    $("#goal-fill").style.width = `${pct}%`;

    renderGrowth();
  }

  function renderGrowth() {
    const pill = $("#growth-pill");
    const valueEl = $("#growth-value");
    const positive = state.growthPercent >= 0;
    pill.classList.toggle("negative", !positive);
    valueEl.textContent = `${positive ? "+" : ""}${state.growthPercent.toFixed(1)}%`;
  }

  function bumpUpdatedLabel() {
    $("#balance-updated").textContent = "agora mesmo";
  }

  /* ---------------------------------------------------------
     GRÁFICO SVG ANIMADO (sem bibliotecas externas)
     --------------------------------------------------------- */
  const CHART_W = 640, CHART_H = 220, CHART_PAD = 14;

  function buildChartGrid() {
    const grid = $("#chart-grid");
    grid.innerHTML = "";
    for (let i = 0; i <= 3; i++) {
      const y = CHART_PAD + (i * (CHART_H - CHART_PAD * 2)) / 3;
      const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", 0);
      line.setAttribute("x2", CHART_W);
      line.setAttribute("y1", y.toFixed(1));
      line.setAttribute("y2", y.toFixed(1));
      grid.appendChild(line);
    }
  }

  function pointsToPath(points) {
    if (points.length < 2) return { line: "", area: "" };
    const min = Math.min(...points);
    const max = Math.max(...points);
    const range = Math.max(max - min, 1);
    const stepX = CHART_W / (points.length - 1);

    const coords = points.map((v, i) => {
      const x = i * stepX;
      const y = CHART_H - CHART_PAD - ((v - min) / range) * (CHART_H - CHART_PAD * 2);
      return [x, y];
    });

    let line = `M ${coords[0][0].toFixed(1)} ${coords[0][1].toFixed(1)}`;
    for (let i = 1; i < coords.length; i++) {
      line += ` L ${coords[i][0].toFixed(1)} ${coords[i][1].toFixed(1)}`;
    }
    const area = `${line} L ${coords[coords.length - 1][0].toFixed(1)} ${CHART_H} L 0 ${CHART_H} Z`;
    return { line, area, lastPoint: coords[coords.length - 1] };
  }

  function renderChart() {
    const { line, area, lastPoint } = pointsToPath(state.chartPoints);
    if (!line) return;
    $("#chart-line").setAttribute("d", line);
    $("#chart-area").setAttribute("d", area);
    if (lastPoint) {
      $("#chart-dot").setAttribute("cx", lastPoint[0].toFixed(1));
      $("#chart-dot").setAttribute("cy", lastPoint[1].toFixed(1));
    }
  }

  function seedChart() {
    // Gera histórico simulado das últimas 12 horas com tendência de crescimento
    const points = [];
    let value = state.totalRevenue * 0.86;
    for (let i = 0; i < 13; i++) {
      value += randomBetween(800, 2600);
      points.push(value);
    }
    points[points.length - 1] = state.totalRevenue;
    state.chartPoints = points;
    buildChartGrid();
    renderChart();
  }

  function pushChartPoint(value) {
    state.chartPoints.push(value);
    if (state.chartPoints.length > 24) state.chartPoints.shift();
    renderChart();
  }

  /* ---------------------------------------------------------
     FEED DE VENDAS
     --------------------------------------------------------- */
  function timeAgoLabel(date) {
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function createSaleItemEl(sale) {
    const li = document.createElement("li");
    li.className = "sale-item";
    li.innerHTML = `
      <div class="sale-avatar">${initials(sale.name)}</div>
      <div class="sale-info">
        <div class="sale-name">${sale.name}</div>
        <div class="sale-meta">${sale.product} · ${timeAgoLabel(sale.date)}</div>
      </div>
      <div class="sale-amount">+ ${fmtBRLFull(sale.amount)}</div>
    `;
    return li;
  }

  function prependSaleToFeed(sale) {
    const feed = $("#sales-feed");
    const el = createSaleItemEl(sale);
    feed.prepend(el);
    while (feed.children.length > 18) feed.removeChild(feed.lastChild);

    const feedModal = $("#sales-feed-modal");
    if (feedModal) {
      feedModal.prepend(createSaleItemEl(sale));
    }
  }

  function renderFullHistoryInModal() {
    const feedModal = $("#sales-feed-modal");
    feedModal.innerHTML = "";
    state.sales.slice().reverse().forEach(sale => {
      feedModal.appendChild(createSaleItemEl(sale));
    });
    if (state.sales.length === 0) {
      feedModal.innerHTML = `<li class="sale-meta" style="padding:20px 4px; text-align:center;">Nenhuma venda registrada ainda.</li>`;
    }
  }

  /* ---------------------------------------------------------
     TOASTS DE NOTIFICAÇÃO
     --------------------------------------------------------- */
  function showToast(sale) {
    const stack = $("#toast-stack");
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `
      <div class="toast-icon">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
      </div>
      <div class="toast-body">
        <div class="toast-title">Nova venda recebida!</div>
        <div class="toast-text">${sale.name} · ${fmtBRLFull(sale.amount)}</div>
      </div>
    `;
    stack.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("leaving");
      setTimeout(() => toast.remove(), 360);
    }, 4200);
  }

  /* ---------------------------------------------------------
     GERAÇÃO DE VENDAS SIMULADAS
     --------------------------------------------------------- */
  function generateSale() {
    const amount = randomBetween(35, 890);
    const sale = {
      name: pick(NAMES),
      product: pick(PRODUCTS),
      amount,
      date: new Date(),
    };

    state.sales.push(sale);
    state.balance += amount;
    state.totalRevenue += amount;
    state.todayRevenue += amount;
    state.todaySalesCount += 1;

    // crescimento simulado em torno do dia anterior
    state.growthPercent = Math.min(99.9, (state.todayRevenue / (state.dailyGoal * 0.62)) * 9.4 - 4 + randomBetween(-1.2, 1.2));

    renderBalance(true);
    renderStats();
    bumpUpdatedLabel();
    pushChartPoint(state.totalRevenue);
    prependSaleToFeed(sale);
    showToast(sale);
    playCashSound();
  }

  function scheduleNextSale() {
    const delay = randomBetween(4500, 11000);
    setTimeout(() => {
      generateSale();
      scheduleNextSale();
    }, delay);
  }

  /* ---------------------------------------------------------
     MODAIS
     --------------------------------------------------------- */
  let lastFocusedEl = null;

  function openModal(id) {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    lastFocusedEl = document.activeElement;
    overlay.classList.add("open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (id === "modal-historico") renderFullHistoryInModal();

    const firstInput = overlay.querySelector("input");
    if (firstInput) setTimeout(() => firstInput.focus(), 350);
  }

  function closeModal(overlay) {
    overlay.classList.remove("open");
    overlay.setAttribute("aria-hidden", "true");
    const anyOpen = document.querySelector(".modal-overlay.open");
    if (!anyOpen) document.body.style.overflow = "";
    if (lastFocusedEl) lastFocusedEl.focus();
  }

  function closeAllModals() {
    $$(".modal-overlay.open").forEach(closeModal);
  }

  function setupModalTriggers() {
    $$("[data-modal]").forEach(btn => {
      btn.addEventListener("click", () => openModal(btn.dataset.modal));
    });

    $$(".modal-overlay").forEach(overlay => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeModal(overlay);
      });
      overlay.querySelectorAll("[data-close]").forEach(btn => {
        btn.addEventListener("click", () => closeModal(overlay));
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllModals();
    });
  }

  function showConfirmModal({ title, text, isError = false }) {
    $("#confirm-title").textContent = title;
    $("#confirm-text").textContent = text;
    const iconWrap = $("#confirm-icon");
    iconWrap.classList.toggle("error", isError);
    iconWrap.innerHTML = isError
      ? `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`
      : `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    openModal("modal-confirm");
  }

  /* ---------------------------------------------------------
     VALIDAÇÃO E PARSE DE VALORES MONETÁRIOS (formato BR)
     --------------------------------------------------------- */
  function parseBRLInput(raw) {
    if (!raw) return NaN;
    const cleaned = raw.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
    return parseFloat(cleaned);
  }

  function markFieldError(input, hasError) {
    input.classList.toggle("input-error", hasError);
  }

  /* ---------------------------------------------------------
     FORMULÁRIO: PIX
     --------------------------------------------------------- */
  function setupPixForm() {
    const form = $("#form-pix");
    const valorInput = $("#pix-valor");
    const chaveInput = $("#pix-chave");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const valor = parseBRLInput(valorInput.value);
      const chave = chaveInput.value.trim();

      let hasError = false;
      if (isNaN(valor) || valor <= 0) { markFieldError(valorInput, true); hasError = true; }
      else markFieldError(valorInput, false);

      if (chave.length < 3) { markFieldError(chaveInput, true); hasError = true; }
      else markFieldError(chaveInput, false);

      if (hasError) return;

      if (valor > state.balance) {
        closeModal($("#modal-pix"));
        showConfirmModal({
          title: "Saldo insuficiente",
          text: `Você tentou enviar ${fmtBRLFull(valor)}, mas seu saldo disponível é de ${fmtBRLFull(state.balance)}. (Demonstração)`,
          isError: true,
        });
        return;
      }

      state.balance -= valor;
      renderBalance(true);
      bumpUpdatedLabel();

      closeModal($("#modal-pix"));
      form.reset();
      showConfirmModal({
        title: "PIX enviado com sucesso",
        text: `${fmtBRLFull(valor)} enviado para a chave "${chave}". Esta é uma simulação — nenhum valor real foi transferido.`,
      });
    });

    valorInput.addEventListener("input", () => markFieldError(valorInput, false));
    chaveInput.addEventListener("input", () => markFieldError(chaveInput, false));
  }

  /* ---------------------------------------------------------
     FORMULÁRIO: SACAR DINHEIRO
     --------------------------------------------------------- */
  function setupSacarForm() {
    const form = $("#form-sacar");
    const valorInput = $("#sacar-valor");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const valor = parseBRLInput(valorInput.value);

      if (isNaN(valor) || valor <= 0) {
        markFieldError(valorInput, true);
        return;
      }
      markFieldError(valorInput, false);

      if (valor > state.balance) {
        closeModal($("#modal-sacar"));
        showConfirmModal({
          title: "Saque não autorizado",
          text: `O valor solicitado (${fmtBRLFull(valor)}) é maior que seu saldo disponível (${fmtBRLFull(state.balance)}). (Demonstração)`,
          isError: true,
        });
        return;
      }

      state.balance -= valor;
      renderBalance(true);
      bumpUpdatedLabel();

      closeModal($("#modal-sacar"));
      form.reset();
      showConfirmModal({
        title: "Saque solicitado",
        text: `Solicitação de saque de ${fmtBRLFull(valor)} enviada. Em um cenário real, o valor cairia em até 1 dia útil. (Demonstração)`,
      });
    });

    valorInput.addEventListener("input", () => markFieldError(valorInput, false));
  }

  /* ---------------------------------------------------------
     BOTÃO: ATUALIZAR DADOS
     --------------------------------------------------------- */
  function setupRefreshButtons() {
    const handler = (btn) => {
      btn.classList.add("spinning");
      setTimeout(() => btn.classList.remove("spinning"), 700);
      generateSale();
      bumpUpdatedLabel();
    };
    $("#refresh-btn").addEventListener("click", () => handler($("#refresh-btn")));
    $("#refresh-btn-2").addEventListener("click", () => handler($("#refresh-btn-2")));
  }

  /* ---------------------------------------------------------
     TELA DE CARREGAMENTO
     --------------------------------------------------------- */
  function runLoadingScreen() {
    const screen = $("#loading-screen");
    const statusEl = $("#loader-status");
    const messages = [
      "Conectando ao servidor seguro…",
      "Sincronizando carteira digital…",
      "Carregando painel de vendas…",
    ];
    let i = 0;
    const interval = setInterval(() => {
      i++;
      if (i < messages.length) statusEl.textContent = messages[i];
    }, 550);

    setTimeout(() => {
      clearInterval(interval);
      screen.classList.add("hidden");
      document.body.style.overflow = "";
    }, 1900);
  }

  /* ---------------------------------------------------------
     INICIALIZAÇÃO
     --------------------------------------------------------- */
  function init() {
    document.body.style.overflow = "hidden";

    // Render inicial dos números
    renderBalance(false);
    renderStats();
    seedChart();

    // Histórico inicial simulado (algumas vendas "anteriores")
for (let i = 0; i < 5; i++) {
    const amount = randomBetween(35, 890);
    const date = new Date(Date.now() - randomInt(2, 40) * 60000);

    state.sales.push({
        name: pick(NAMES),
        product: pick(PRODUCTS),
        amount,
        date
    });
}
    state.sales.sort((a, b) => a.date - b.date);
    state.sales.forEach(sale => prependSaleToFeed(sale));

    // Relógio
    updateClock();
    setInterval(updateClock, 1000);

    // Interações
    setupModalTriggers();
    setupPixForm();
    setupSacarForm();
    setupRefreshButtons();

    // Tela de carregamento
    runLoadingScreen();

    // Início do fluxo automático de vendas
    setTimeout(scheduleNextSale, 3200);

    // Desbloqueia o áudio no primeiro toque/clique (requisito dos navegadores)
    const unlockAudio = () => {
    ensureAudioContext();
};

document.addEventListener("click", unlockAudio, { once: true });
}

document.addEventListener("DOMContentLoaded", init);
})();