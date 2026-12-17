import {
  CATEGORIES,
  DEFAULT_CONFIG,
  DEFAULT_GOALS,
  DEFAULT_WALLETS,
  calculateSummary,
  computeCategoryBudgets,
  computeMonthlySeries,
  computeWalletBalances,
  evaluateFinancialHealth,
  filterByMonth,
  formatIDR,
} from './finance.js';

const STORAGE_KEY = 'gemah_apps_v1';
const THEME_KEY = 'aura_financetek_theme';
const SIDE_KEY = 'aura_financetek_side';
const GSHEET_KEY = 'aura_financetek_gsheet';
const AUTH_KEY = 'gemah_auth_v1';
// shortcut: client-side auth gate only, replace with server/OAuth when multi-user.
const AUTH_USER = 'cenditito@gmail.com';
const AUTH_PASS = '080826';
const DEFAULT_GSHEET_URL = 'https://script.google.com/macros/s/AKfycbx8LT5s0Z3d0nm9xKPf0a0PQEbdhonzFejCNWEu6W8JgXx_B8qDOn1kgmv7X6Qm6WE/exec';
const DEFAULT_GSHEET_TOKEN = 'aura-secret-2026';

const EMPTY_WALLETS = DEFAULT_WALLETS.map((w) => ({ ...w, initialBalance: 0 }));

const PAGE_META = {
  overview: ['Selamat datang', 'Ringkasan kondisi keuanganmu bulan ini'],
  income: ['Income & Saving', 'Catat pemasukan dan sisihkan target saving di awal'],
  spending: ['Expenses & History', 'Catat pengeluaran dan pantau riwayat transaksi'],
  budgets: ['Budgets', 'Batas budget bulanan per pos pengeluaran'],
  accounts: ['Accounts & Transfers', 'Kelola saldo dompet dan pindah dana antar rekening'],
  goals: ['Goals', 'Pantau dan tambah tabungan untuk tujuan keuanganmu'],
  reports: ['Health & Net worth', 'Evaluasi rasio kesehatan keuangan, ekspor CSV, dan backup'],
  settings: ['Settings', 'Atur tema, target saving, dan batas budget bulanan'],
};

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function currentMonthISO() {
  return todayISO().slice(0, 7);
}

function buildSampleTransactions() {
  const now = new Date();
  const [endY, endM] = currentMonthISO().split('-').map(Number);
  const ym = (offset) => {
    const d = new Date(endY, endM - 1 - offset, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const m0 = ym(0);
  const m1 = ym(1);
  const m2 = ym(2);
  const m3 = ym(3);
  const m4 = ym(4);
  const m5 = ym(5);

  return [
    // Previous 5 months for 6-month comparison chart
    { id: 'tx-h5-1', date: `${m5}-01`, type: 'income', category: 'salary', amount: 8500000, walletId: 'bank_main', note: 'Gaji Jul' },
    { id: 'tx-h5-2', date: `${m5}-10`, type: 'expense', category: 'food', amount: 5200000, walletId: 'ewallet', note: 'Pengeluaran Jul' },
    { id: 'tx-h5-3', date: `${m5}-02`, type: 'saving', category: 'emergency', amount: 2200000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Saving Jul' },

    { id: 'tx-h4-1', date: `${m4}-01`, type: 'income', category: 'salary', amount: 9800000, walletId: 'bank_main', note: 'Gaji & Bonus Agu' },
    { id: 'tx-h4-2', date: `${m4}-12`, type: 'expense', category: 'housing', amount: 6100000, walletId: 'bank_main', note: 'Pengeluaran Agu' },
    { id: 'tx-h4-3', date: `${m4}-03`, type: 'saving', category: 'investment', amount: 2700000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Saving Agu' },

    { id: 'tx-h3-1', date: `${m3}-01`, type: 'income', category: 'salary', amount: 9000000, walletId: 'bank_main', note: 'Gaji Sep' },
    { id: 'tx-h3-2', date: `${m3}-14`, type: 'expense', category: 'food', amount: 5800000, walletId: 'ewallet', note: 'Pengeluaran Sep' },
    { id: 'tx-h3-3', date: `${m3}-02`, type: 'saving', category: 'emergency', amount: 2100000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Saving Sep' },

    { id: 'tx-h2-1', date: `${m2}-01`, type: 'income', category: 'salary', amount: 8800000, walletId: 'bank_main', note: 'Gaji Okt' },
    { id: 'tx-h2-2', date: `${m2}-15`, type: 'expense', category: 'lifestyle', amount: 5400000, walletId: 'ewallet', note: 'Pengeluaran Okt' },
    { id: 'tx-h2-3', date: `${m2}-04`, type: 'saving', category: 'investment', amount: 2200000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Saving Okt' },

    { id: 'tx-h1-1', date: `${m1}-01`, type: 'income', category: 'salary', amount: 10200000, walletId: 'bank_main', note: 'Gaji & Proyek Nov' },
    { id: 'tx-h1-2', date: `${m1}-11`, type: 'expense', category: 'housing', amount: 6200000, walletId: 'bank_main', note: 'Pengeluaran Nov' },
    { id: 'tx-h1-3', date: `${m1}-02`, type: 'saving', category: 'emergency', amount: 2800000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Saving Nov' },

    // Current month
    { id: 'tx-1', date: `${m0}-01`, type: 'income', category: 'salary', amount: 9500000, walletId: 'bank_main', note: 'Gaji Bulanan' },
    { id: 'tx-2', date: `${m0}-02`, type: 'saving', category: 'emergency', amount: 1500000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Sisih Dana Darurat' },
    { id: 'tx-3', date: `${m0}-02`, type: 'saving', category: 'investment', amount: 1000000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Reksadana Pasar Uang' },
    { id: 'tx-4', date: `${m0}-03`, type: 'expense', category: 'housing', amount: 2100000, walletId: 'bank_main', note: 'Sewa & Listrik' },
    { id: 'tx-5', date: `${m0}-05`, type: 'expense', category: 'debt', amount: 1200000, walletId: 'bank_main', note: 'Cicilan Motor' },
    { id: 'tx-6', date: `${m0}-06`, type: 'transfer', category: 'transfer', amount: 1200000, walletId: 'bank_main', targetWalletId: 'ewallet', note: 'Top up QRIS harian' },
    { id: 'tx-7', date: `${m0}-08`, type: 'expense', category: 'food', amount: 1350000, walletId: 'ewallet', note: 'Belanja & makan' },
    { id: 'tx-8', date: `${m0}-10`, type: 'expense', category: 'transport', amount: 350000, walletId: 'ewallet', note: 'Bensin & tol' },
    { id: 'tx-9', date: `${m0}-12`, type: 'income', category: 'freelance', amount: 2000000, walletId: 'bank_main', note: 'Proyek Desain UI' },
    { id: 'tx-10', date: `${m0}-14`, type: 'expense', category: 'lifestyle', amount: 650000, walletId: 'ewallet', note: 'Kopi & streaming' },
    { id: 'tx-11', date: `${m0}-15`, type: 'expense', category: 'social', amount: 450000, walletId: 'bank_main', note: 'Sedekah & orang tua' },
  ];
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        config: { ...DEFAULT_CONFIG, ...(parsed.config || {}), budgets: { ...DEFAULT_CONFIG.budgets, ...(parsed.config?.budgets || {}) } },
        wallets: Array.isArray(parsed.wallets) ? parsed.wallets : structuredClone(DEFAULT_WALLETS),
        goals: Array.isArray(parsed.goals) ? parsed.goals : structuredClone(DEFAULT_GOALS),
      };
    }
  } catch {
    // Fallback to clean sample data.
  }
  return {
    transactions: [],
    config: structuredClone(DEFAULT_CONFIG),
    wallets: structuredClone(EMPTY_WALLETS),
    goals: [],
  };
}

function saveState(syncRemote = true) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  if (syncRemote) pushToGSheet(true);
}

function loadGSheetConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(GSHEET_KEY) || '{}');
    return {
      url: saved.url || DEFAULT_GSHEET_URL,
      token: saved.token !== undefined ? saved.token : DEFAULT_GSHEET_TOKEN,
    };
  } catch {
    return { url: DEFAULT_GSHEET_URL, token: DEFAULT_GSHEET_TOKEN };
  }
}

function saveGSheetConfig(url, token) {
  localStorage.setItem(GSHEET_KEY, JSON.stringify({ url: url.trim(), token: token.trim() }));
}

async function pushToGSheet(silent = false) {
  const { url, token } = loadGSheetConfig();
  if (!url) return;
  $('gsStatus').textContent = 'Status: Mengirim ke Google Sheets...';
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token, ...state }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Gagal sync');
    $('gsStatus').textContent = `Status: Tersinkron (${new Date().toLocaleTimeString('id-ID')})`;
    if (!silent) showToast('Data berhasil dikirim ke Google Sheets.', 'success');
  } catch (err) {
    $('gsStatus').textContent = `Status: Gagal sync (${err.message})`;
    if (!silent) showToast(`Gagal sync GSheet: ${err.message}`, 'error');
  }
}

async function pullFromGSheet(silent = false) {
  const { url, token } = loadGSheetConfig();
  if (!url) {
    if (!silent) showToast('Isi URL Web App Apps Script terlebih dahulu.', 'error');
    return;
  }
  $('gsStatus').textContent = 'Status: Mengambil data dari Google Sheets...';
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}token=${encodeURIComponent(token || '')}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Gagal mengambil data');
    if (Array.isArray(data.transactions) && (!silent || data.transactions.length > 0)) {
      state.transactions = data.transactions;
    }
    if (Array.isArray(data.wallets) && data.wallets.length > 0) state.wallets = data.wallets;
    if (Array.isArray(data.goals) && (!silent || data.goals.length > 0)) state.goals = data.goals;
    if (data.config && typeof data.config === 'object') {
      state.config = { ...DEFAULT_CONFIG, ...data.config, budgets: { ...DEFAULT_CONFIG.budgets, ...(data.config.budgets || {}) } };
    }
    saveState(false);
    populateSelects();
    renderSettingsInputs();
    renderAll();
    $('gsStatus').textContent = `Status: Terhubung (${new Date().toLocaleTimeString('id-ID')})`;
    if (!silent) showToast('Data berhasil ditarik dari Google Sheets.', 'success');
  } catch (err) {
    $('gsStatus').textContent = `Status: Gagal konek (${err.message})`;
    if (!silent) showToast(`Gagal konek GSheet: ${err.message}`, 'error');
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function parseRupiahInput(val) {
  const digits = String(val ?? '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function formatThousands(val) {
  const digits = String(val ?? '').replace(/\D/g, '');
  return digits ? Number(digits).toLocaleString('id-ID') : '';
}

function getExpenseCategories() {
  return state.config.expenseCategories?.length ? state.config.expenseCategories : CATEGORIES.expense;
}

function getCategoryLabel(type, categoryId) {
  if (type === 'transfer') return 'Transfer Antar Dompet';
  const list = type === 'expense' ? getExpenseCategories() : (CATEGORIES[type] || []);
  return list.find((c) => c.id === categoryId)?.label || categoryId;
}

const state = loadState();
let incMode = 'income';
let qMode = 'expense';
let historyFilter = 'all';
let currentSummary = null;
let toastTimer = null;

const $ = (id) => document.getElementById(id);

function showToast(msg, variant = 'success') {
  const el = $('toast');
  clearTimeout(toastTimer);
  el.textContent = msg;
  el.className = `toast ${variant}`;
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
}

function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
  $('themeLabel').textContent = next === 'dark' ? 'Mode: Gelap' : 'Mode: Terang';
  $('cfgTheme').value = next;
}

function switchPage(page) {
  document.querySelectorAll('[data-page]').forEach((b) => {
    if (b.classList.contains('nav-item') || b.classList.contains('mob-nav-btn')) {
      b.classList.toggle('active', b.dataset.page === page);
    }
  });
  document.querySelectorAll('.ft-page').forEach((p) => {
    p.classList.toggle('hidden', p.id !== `page-${page}`);
  });
  const [title, sub] = PAGE_META[page] || ['Overview', ''];
  $('pageTitle').textContent = title;
  $('pageSubtitle').textContent = sub;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openQuickModal(mode = 'expense') {
  qMode = mode;
  document.querySelectorAll('[data-qtype]').forEach((b) => {
    b.classList.toggle('active', b.dataset.qtype === qMode);
  });
  updateQuickModalSelects();
  $('addModal').showModal();
}

function populateSelects() {
  const walletOpts = state.wallets.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');
  ['incWallet', 'incTargetWallet', 'expWallet', 'trfFrom', 'trfTo', 'qWallet', 'qTargetWallet'].forEach((id) => {
    $(id).innerHTML = walletOpts;
  });
  $('incTargetWallet').value = state.wallets.find((w) => w.id === 'bank_save')?.id || state.wallets[0]?.id || '';
  $('expWallet').value = state.wallets.find((w) => w.id === 'ewallet')?.id || state.wallets[0]?.id || '';
  $('trfTo').value = state.wallets.find((w) => w.id === 'ewallet')?.id || state.wallets[1]?.id || state.wallets[0]?.id || '';
  $('qTargetWallet').value = state.wallets.find((w) => w.id === 'bank_save')?.id || state.wallets[0]?.id || '';

  $('expCategory').innerHTML = getExpenseCategories().map((c) => `<option value="${c.id}">${escapeHtml(c.label)}</option>`).join('');
  updateIncomeSelects();
  updateQuickModalSelects();
}

function updateIncomeSelects() {
  const cats = CATEGORIES[incMode] || [];
  $('incCategory').innerHTML = cats.map((c) => `<option value="${c.id}">${escapeHtml(c.label)}</option>`).join('');
  const isSave = incMode === 'saving';
  $('incTargetRow').classList.toggle('hidden', !isSave);
  $('incWalletLabel').textContent = isSave ? 'Ambil dari' : 'Masuk ke';
}

function updateQuickModalSelects() {
  if (qMode === 'transfer') {
    $('qCatRow').classList.add('hidden');
  } else {
    $('qCatRow').classList.remove('hidden');
    const cats = qMode === 'expense' ? getExpenseCategories() : (CATEGORIES[qMode] || []);
    $('qCategory').innerHTML = cats.map((c) => `<option value="${c.id}">${escapeHtml(c.label)}</option>`).join('');
  }
  const showTarget = qMode === 'transfer' || qMode === 'saving';
  $('qTargetRow').classList.toggle('hidden', !showTarget);
  $('qWalletLabel').textContent = qMode === 'income' ? 'Masuk ke' : 'Dari Dompet';
}

function renderResponsiveTxList(txs, emptyText = 'Belum ada transaksi.') {
  if (txs.length === 0) {
    return `<p class="muted-sm" style="text-align:center;padding:18px;">${emptyText}</p>`;
  }
  const walletNameMap = Object.fromEntries(state.wallets.map((w) => [w.id, w.name]));
  return txs.map((tx) => {
    const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '';
    const wText = tx.targetWalletId
      ? `${walletNameMap[tx.walletId] || tx.walletId} → ${walletNameMap[tx.targetWalletId] || tx.targetWalletId}`
      : (walletNameMap[tx.walletId] || tx.walletId);
    return `
      <div class="tx-row-item">
        <div>
          <div class="recent-name">${escapeHtml(tx.note || getCategoryLabel(tx.type, tx.category))}</div>
          <div class="recent-sub">${escapeHtml(tx.date)} • ${escapeHtml(getCategoryLabel(tx.type, tx.category))} • ${escapeHtml(wText)}</div>
        </div>
        <div class="tx-row-right">
          <span class="mono tx-amount-${tx.type}">${sign}${formatIDR(tx.amount)}</span>
          <button type="button" class="btn-icon-sm" data-delete-id="${escapeHtml(tx.id)}" title="Hapus">✕</button>
        </div>
      </div>
    `;
  }).join('');
}

function renderAll() {
  const monthKey = $('monthFilter').value;
  const monthTxs = filterByMonth(state.transactions, monthKey);
  const summary = calculateSummary(monthTxs, state.config);
  currentSummary = summary;

  const wallets = computeWalletBalances(state.wallets, state.transactions);
  const netBalance = wallets.reduce((a, w) => a + w.balance, 0);
  const emergencyBal = Math.max(0, wallets.find((w) => w.id === 'bank_save')?.balance || 0);
  const health = evaluateFinancialHealth(summary, emergencyBal, state.config);
  const budgets = computeCategoryBudgets(monthTxs, state.config.budgets, getExpenseCategories());
  const savePctTarget = Number(state.config.savingTargetPct) || 20;

  // Mobile Hero & Top Dot
  $('mobTotalBalance').textContent = formatIDR(netBalance);
  $('mobHeroSub').textContent = `Aman dipakai: ${formatIDR(summary.safeToSpend)} • Skor ${health.score}/100`;
  $('mobHealthBadge').textContent = health.status;
  $('mobHealthBadge').className = `status-pill ${health.level}`;
  $('mobHealthDot').className = `mob-dot ${health.level}`;

  $('mobAccountsStrip').innerHTML = wallets.map((w) => {
    const neg = w.balance < 0 ? ' negative' : '';
    return `
      <div class="mob-acc-card${neg}">
        <div class="wallet-name">${escapeHtml(w.name)}</div>
        <div class="wallet-balance mono${neg}">${formatIDR(w.balance)}</div>
      </div>
    `;
  }).join('');

  // Desktop 4 KPI Strip
  $('ovTotalBalance').textContent = formatIDR(netBalance);
  $('ovHealthBadge').textContent = health.status;
  $('ovHealthBadge').className = `status-pill ${health.level}`;
  $('ovAccountsCount').textContent = `${wallets.length} dompet • Skor ${health.score}/100`;
  $('navAccCount').textContent = String(wallets.length);

  $('ovIncome').textContent = formatIDR(summary.totalIncome);
  $('ovIncomeSub').textContent = `Tetap: ${formatIDR(summary.fixedIncome)}`;
  $('ovSpending').textContent = formatIDR(summary.totalExpense);
  $('ovSpendingSub').textContent = `Cashflow: ${formatIDR(summary.cashflow)}`;

  const saveRatio = summary.totalIncome > 0 ? Math.round((summary.totalSaving / summary.totalIncome) * 100) : 0;
  $('ovSavingPct').textContent = `${saveRatio}%`;
  $('ovSaved').textContent = formatIDR(summary.totalSaving);
  $('ovSafeHint').textContent = `Aman dipakai: ${formatIDR(summary.safeToSpend)}`;

  // Accounts stacked bar + mini list
  const colors = ['#2563eb', '#8b5cf6', '#10b981', '#f59e0b'];
  const posTotal = wallets.reduce((a, w) => a + Math.max(0, w.balance), 0) || 1;
  $('ovAccTotalHint').textContent = `${wallets.length} accounts • ${formatIDR(netBalance)}`;
  $('ovAccountsBar').innerHTML = wallets.map((w, i) => `
    <div class="multi-seg" style="width:${(Math.max(0, w.balance) / posTotal) * 100}%;background:${colors[i % colors.length]}"></div>
  `).join('');
  $('ovAccountsList').innerHTML = wallets.map((w) => {
    const pct = Math.round((Math.max(0, w.balance) / posTotal) * 100);
    return `
      <div class="acc-row">
        <span class="acc-name">${escapeHtml(w.name)}</span>
        <span class="mono ${w.balance < 0 ? 'text-rose' : ''}">${formatIDR(w.balance)} <small class="muted-sm">(${pct}%)</small></span>
      </div>
    `;
  }).join('');

  // Overview 6-Month Grouped Bar + Saved Line SVG Chart
  const series = computeMonthlySeries(state.transactions, monthKey, 6);
  const maxVal = Math.max(...series.flatMap((s) => [s.income, s.spending, s.saved]), 1000000);
  const ceilVal = Math.ceil(maxVal / 2000000) * 2000000;
  const W = 540;
  const H = 185;
  const padL = 42;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const stepX = plotW / series.length;
  const barW = 16;

  const yPos = (v) => padT + plotH - (Math.min(v, ceilVal) / ceilVal) * plotH;
  const fmtAxis = (v) => (v === 0 ? '0' : `${Math.round(v / 1000000)}jt`);

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const v = ceilVal * t;
    const y = yPos(v);
    return `
      <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" class="chart-grid-line" />
      <text x="${padL - 8}" y="${y + 3.5}" text-anchor="end" class="chart-axis-text">${fmtAxis(v)}</text>
    `;
  }).join('');

  const linePts = series.map((s, idx) => `${padL + idx * stepX + stepX / 2},${yPos(s.saved)}`).join(' ');

  const colsSvg = series.map((s, idx) => {
    const cx = padL + idx * stepX + stepX / 2;
    const incH = Math.max(2, (s.income / ceilVal) * plotH);
    const expH = Math.max(2, (s.spending / ceilVal) * plotH);
    const incY = padT + plotH - incH;
    const expY = padT + plotH - expH;
    return `
      <g>
        <rect x="${padL + idx * stepX}" y="${padT}" width="${stepX}" height="${plotH}" rx="6" class="chart-hover-col" data-chart-idx="${idx}" />
        <rect x="${cx - barW - 2}" y="${incY}" width="${barW}" height="${incH}" rx="4" class="chart-bar-inc" pointer-events="none" />
        <rect x="${cx + 2}" y="${expY}" width="${barW}" height="${expH}" rx="4" class="chart-bar-exp" pointer-events="none" />
        <text x="${cx}" y="${H - 6}" text-anchor="middle" class="chart-axis-text">${s.label}</text>
      </g>
    `;
  }).join('');

  const dotsSvg = series.map((s, idx) => {
    const cx = padL + idx * stepX + stepX / 2;
    const cy = yPos(s.saved);
    return `<circle cx="${cx}" cy="${cy}" r="3.8" class="chart-dot-saved" pointer-events="none" />`;
  }).join('');

  $('overviewChart').innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Grafik Pemasukan, Pengeluaran, dan Tabungan 6 Bulan Terakhir">
      ${gridLines}
      ${colsSvg}
      <polyline points="${linePts}" class="chart-line-saved" pointer-events="none" />
      ${dotsSvg}
    </svg>
    <div id="chartTooltip" class="chart-tooltip hidden"></div>
  `;

  $('overviewChart').querySelectorAll('[data-chart-idx]').forEach((rect) => {
    const showTip = () => {
      const s = series[Number(rect.dataset.chartIdx)];
      const tip = $('chartTooltip');
      tip.innerHTML = `<strong>${s.label}</strong> <span class="text-emerald">+${formatIDR(s.income)}</span> <span class="muted-sm">-${formatIDR(s.spending)}</span> <span class="text-amber">Save ${formatIDR(s.saved)}</span>`;
      tip.classList.remove('hidden');
    };
    rect.addEventListener('mouseenter', showTip);
    rect.addEventListener('click', showTip);
    rect.addEventListener('mouseleave', () => $('chartTooltip').classList.add('hidden'));
  });

  const totInc6 = series.reduce((a, s) => a + s.income, 0);
  const totExp6 = series.reduce((a, s) => a + s.spending, 0);
  const totSav6 = series.reduce((a, s) => a + s.saved, 0);
  const pct6 = totInc6 > 0 ? Math.round((totSav6 / totInc6) * 100) : 0;
  const best = [...series].sort((a, b) => b.saved - a.saved)[0];

  $('stIncome').textContent = formatIDR(totInc6);
  $('stSpending').textContent = formatIDR(totExp6);
  $('stSavedLabel').textContent = `Saved ${pct6}%`;
  $('stSaved').textContent = `+${formatIDR(totSav6)}`;
  $('stBestMonth').textContent = best && best.income > 0 ? best.label : '-';

  // This Month 2x2 + Income Goal
  $('tmNow').textContent = formatIDR(netBalance);
  $('tmSavingTarget').textContent = formatIDR(summary.recommendedSaving);
  $('tmOut').textContent = formatIDR(summary.totalExpense);
  $('tmSafe').textContent = formatIDR(summary.safeToSpend);

  $('ovGoalSaved').textContent = formatIDR(summary.totalSaving);
  $('ovGoalTarget').textContent = `Target ${savePctTarget}% (${formatIDR(summary.recommendedSaving)})`;
  const saveProg = summary.recommendedSaving > 0 ? Math.min(100, Math.round((summary.totalSaving / summary.recommendedSaving) * 100)) : 0;
  $('ovSavingBar').style.width = `${saveProg}%`;

  // Overview Goals & Budgets & Recent Activity
  $('ovGoalsList').innerHTML = state.goals.slice(0, 3).map((g) => {
    const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
    return `
      <div class="goal-item">
        <div class="goal-top"><span>${escapeHtml(g.name)}</span><span class="mono">${pct}%</span></div>
        <div class="progress-track"><div class="progress-fill ok" style="width:${pct}%"></div></div>
      </div>
    `;
  }).join('');

  $('ovBudgetsList').innerHTML = budgets.slice(0, 4).map((b) => `
    <div class="budget-item">
      <div class="budget-top">
        <span>${escapeHtml(b.label)}</span>
        <span class="mono">${b.pct}%</span>
      </div>
      <div class="progress-track"><div class="progress-fill ${b.state}" style="width:${Math.min(100, b.pct)}%"></div></div>
    </div>
  `).join('');

  const sortedMonth = [...monthTxs].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  $('ovRecentList').innerHTML = sortedMonth.length === 0
    ? '<p class="muted-sm">Belum ada aktivitas bulan ini.</p>'
    : sortedMonth.slice(0, 5).map((tx) => {
        const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '';
        return `
          <div class="recent-row">
            <div>
              <div class="recent-name">${escapeHtml(tx.note || getCategoryLabel(tx.type, tx.category))}</div>
              <div class="recent-sub">${escapeHtml(tx.date)} • ${escapeHtml(getCategoryLabel(tx.type, tx.category))}</div>
            </div>
            <span class="mono tx-amount-${tx.type}">${sign}${formatIDR(tx.amount)}</span>
          </div>
        `;
      }).join('');

  // Income & Saving Page
  $('incTotal').textContent = formatIDR(summary.totalIncome);
  $('incTargetPct').textContent = String(savePctTarget);
  $('incRecommended').textContent = formatIDR(summary.recommendedSaving);
  $('incSaved').textContent = formatIDR(summary.totalSaving);
  $('incGap').textContent = formatIDR(summary.savingGap);
  $('btnQuickSaveGap').classList.toggle('hidden', summary.savingGap <= 0);
  $('incHistoryList').innerHTML = renderResponsiveTxList(sortedMonth.filter((t) => t.type === 'income' || t.type === 'saving'));

  // Spending & Budgets Page
  $('spTotalExpense').textContent = `Total: ${formatIDR(summary.totalExpense)}`;
  $('spBudgetList').innerHTML = budgets.map((b) => `
    <div class="budget-item">
      <div class="budget-top">
        <span>${escapeHtml(b.label)}</span>
        <span class="mono muted-sm">${formatIDR(b.spent)} / ${formatIDR(b.limit)} (${b.pct}%)</span>
      </div>
      <div class="progress-track"><div class="progress-fill ${b.state}" style="width:${Math.min(100, b.pct)}%"></div></div>
    </div>
  `).join('');
  const histTxs = sortedMonth.filter((t) => historyFilter === 'all' || t.type === historyFilter);
  $('allHistoryList').innerHTML = renderResponsiveTxList(histTxs);

  // Accounts Page
  $('accTotalBalance').textContent = `Total: ${formatIDR(netBalance)}`;
  $('accGrid').innerHTML = wallets.map((w) => {
    const neg = w.balance < 0 ? ' negative' : '';
    return `
      <div class="wallet-card${neg}">
        <div class="wallet-top">
          <div class="wallet-name">${escapeHtml(w.name)}</div>
          <button type="button" class="btn-icon-sm" data-del-wallet="${escapeHtml(w.id)}" title="Hapus Akun">✕</button>
        </div>
        <div class="wallet-balance mono${neg}">${formatIDR(w.balance)}</div>
      </div>
    `;
  }).join('');

  // Goals Page
  $('goalsList').innerHTML = state.goals.map((g) => {
    const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
    return `
      <div class="goal-item">
        <div class="goal-top">
          <strong>${escapeHtml(g.name)}</strong>
          <span class="mono">${formatIDR(g.saved)} / ${formatIDR(g.target)} (${pct}%)</span>
        </div>
        <div class="progress-track"><div class="progress-fill ok" style="width:${pct}%"></div></div>
        <div class="goal-actions">
          <span>Sisa: ${formatIDR(Math.max(0, g.target - g.saved))}</span>
          <div>
            <button type="button" class="btn btn-secondary btn-sm" data-add-goal="${escapeHtml(g.id)}">+ Rp 500.000</button>
            <button type="button" class="btn-icon-sm" data-del-goal="${escapeHtml(g.id)}" title="Hapus Goal">✕</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Reports & Health Page
  $('repHealthBadge').textContent = `${health.status} • ${health.score}/100`;
  $('repHealthBadge').className = `status-pill ${health.level}`;
  const ratioItems = [
    { name: 'Saving Ratio', val: `${health.ratios.savingRatio}%`, target: `Target ≥ ${savePctTarget}%` },
    { name: 'Rasio Cicilan Utang', val: `${health.ratios.debtRatio}%`, target: 'Batas aman ≤ 30%' },
    { name: 'Needs vs Wants', val: `${health.ratios.needsRatio}% / ${health.ratios.wantsRatio}%`, target: 'Ideal ≤ 50% / ≤ 30%' },
    { name: 'Dana Darurat Runway', val: `${health.ratios.emergencyRunwayMonths} bln`, target: `Target ${state.config.emergencyTargetMonths} bln` },
  ];
  $('repRatiosGrid').innerHTML = ratioItems.map((r) => `
    <div class="ratio-item">
      <div class="ratio-top"><span>${r.name}</span><strong class="mono">${r.val}</strong></div>
      <div class="muted-sm">${r.target}</div>
    </div>
  `).join('');
  $('repInsightsBox').innerHTML = health.insights.map((m) => `<div class="insight-item">${escapeHtml(m)}</div>`).join('');
}

function addTransaction(tx) {
  state.transactions.push({ id: `tx-${Date.now()}`, ...tx });
  saveState();
  $('monthFilter').value = tx.date.slice(0, 7);
  renderAll();

  const wallets = computeWalletBalances(state.wallets, state.transactions);
  const src = wallets.find((w) => w.id === tx.walletId);
  if (src && src.balance < 0) {
    showToast(`Tersimpan. Peringatan: saldo ${src.name} minus (${formatIDR(src.balance)}).`, 'warning');
  } else {
    showToast('Transaksi berhasil disimpan.', 'success');
  }
}

function renderSettingsInputs() {
  $('cfgSavingPct').value = state.config.savingTargetPct;
  $('cfgEmergencyMonths').value = state.config.emergencyTargetMonths;
  const cats = getExpenseCategories();
  $('budgetInputs').innerHTML = cats.map((cat) => `
    <div class="form-row">
      <label for="cfg-b-${cat.id}">${escapeHtml(cat.label)}</label>
      <input type="text" inputmode="numeric" id="cfg-b-${cat.id}" data-budget-cat="${cat.id}" class="ft-input mono rupiah-input" value="${formatThousands(state.config.budgets[cat.id] || 0)}" />
    </div>
  `).join('');

  $('budgetPageInputs').innerHTML = cats.map((cat) => `
    <div class="budget-edit-row">
      <div class="form-row">
        <label for="page-b-${cat.id}">${escapeHtml(cat.label)} <span class="muted-sm">(${cat.group})</span></label>
        <input type="text" inputmode="numeric" id="page-b-${cat.id}" data-budget-cat="${cat.id}" class="ft-input mono rupiah-input" value="${formatThousands(state.config.budgets[cat.id] || 0)}" />
      </div>
      <button type="button" class="btn-icon-sm" data-del-cat="${escapeHtml(cat.id)}" title="Hapus Kategori">✕</button>
    </div>
  `).join('');
}

function setAuthenticated(isAuthed) {
  $('loginView').classList.toggle('hidden', isAuthed);
  $('appLayout').classList.toggle('hidden', !isAuthed);
}

// Init
applyTheme(localStorage.getItem(THEME_KEY) || 'light');
if (localStorage.getItem(SIDE_KEY) === 'mini') $('appLayout').classList.add('side-mini');
setAuthenticated(localStorage.getItem(AUTH_KEY) === '1');

$('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const u = $('loginUser').value.trim();
  const p = $('loginPass').value;
  if (u === AUTH_USER && p === AUTH_PASS) {
    localStorage.setItem(AUTH_KEY, '1');
    $('loginError').classList.add('hidden');
    $('loginPass').value = '';
    setAuthenticated(true);
    if (loadGSheetConfig().url) pullFromGSheet(true);
  } else {
    $('loginError').classList.remove('hidden');
  }
});

$('btnLogout').addEventListener('click', () => {
  localStorage.removeItem(AUTH_KEY);
  setAuthenticated(false);
  showToast('Berhasil keluar.', 'success');
});
$('monthFilter').value = currentMonthISO();
['incDate', 'expDate', 'qDate'].forEach((id) => { $(id).value = todayISO(); });
populateSelects();
renderSettingsInputs();
renderAll();

const gsCfg = loadGSheetConfig();
if (gsCfg.url) {
  $('gsUrl').value = gsCfg.url;
  $('gsToken').value = gsCfg.token || '';
  pullFromGSheet(true);
}

$('btnGsPull').addEventListener('click', () => {
  saveGSheetConfig($('gsUrl').value, $('gsToken').value);
  pullFromGSheet(false);
});

$('btnGsPush').addEventListener('click', () => {
  saveGSheetConfig($('gsUrl').value, $('gsToken').value);
  pushToGSheet(false);
});

document.addEventListener('input', (e) => {
  if (!e.target.classList?.contains('rupiah-input')) return;
  e.target.value = formatThousands(e.target.value);
});

$('btnToggleSide').addEventListener('click', () => {
  $('appLayout').classList.toggle('side-mini');
  localStorage.setItem(SIDE_KEY, $('appLayout').classList.contains('side-mini') ? 'mini' : 'full');
});

$('btnQuickTheme').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  applyTheme(cur === 'dark' ? 'light' : 'dark');
});

document.querySelectorAll('[data-page]').forEach((btn) => {
  btn.addEventListener('click', () => switchPage(btn.dataset.page));
});

document.querySelectorAll('[data-goto]').forEach((btn) => {
  btn.addEventListener('click', () => switchPage(btn.dataset.goto));
});

document.querySelectorAll('[data-open-modal]').forEach((btn) => {
  btn.addEventListener('click', () => openQuickModal(btn.dataset.openModal));
});

$('btnAddIncomeTop').addEventListener('click', () => openQuickModal('income'));
$('btnAddExpenseTop').addEventListener('click', () => openQuickModal('expense'));
$('btnMobFab').addEventListener('click', () => openQuickModal('expense'));
$('closeAddModal').addEventListener('click', () => $('addModal').close());

$('monthFilter').addEventListener('change', renderAll);

document.querySelectorAll('[data-inc-type]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-inc-type]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    incMode = btn.dataset.incType;
    updateIncomeSelects();
  });
});

$('incomeForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = parseRupiahInput($('incAmount').value);
  if (!amount) return showToast('Masukkan nominal lebih dari 0.', 'error');
  addTransaction({
    date: $('incDate').value || todayISO(),
    type: incMode,
    category: $('incCategory').value,
    amount,
    walletId: $('incWallet').value,
    targetWalletId: incMode === 'saving' ? $('incTargetWallet').value : undefined,
    note: $('incNote').value.trim(),
  });
  $('incAmount').value = '';
  $('incNote').value = '';
});

$('btnQuickSaveGap').addEventListener('click', () => {
  if (!currentSummary || currentSummary.savingGap <= 0) return;
  addTransaction({
    date: todayISO(),
    type: 'saving',
    category: 'emergency',
    amount: currentSummary.savingGap,
    walletId: 'bank_main',
    targetWalletId: 'bank_save',
    note: 'Pelunasan target saving bulan ini',
  });
});

$('expenseForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = parseRupiahInput($('expAmount').value);
  if (!amount) return showToast('Masukkan nominal lebih dari 0.', 'error');
  addTransaction({
    date: $('expDate').value || todayISO(),
    type: 'expense',
    category: $('expCategory').value,
    amount,
    walletId: $('expWallet').value,
    note: $('expNote').value.trim(),
  });
  $('expAmount').value = '';
  $('expNote').value = '';
});

$('transferForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = parseRupiahInput($('trfAmount').value);
  if (!amount) return showToast('Masukkan nominal lebih dari 0.', 'error');
  if ($('trfFrom').value === $('trfTo').value) return showToast('Pilih dompet tujuan yang berbeda.', 'error');
  addTransaction({
    date: todayISO(),
    type: 'transfer',
    category: 'transfer',
    amount,
    walletId: $('trfFrom').value,
    targetWalletId: $('trfTo').value,
    note: 'Transfer antar dompet',
  });
  $('trfAmount').value = '';
});

document.querySelectorAll('[data-qtype]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-qtype]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    qMode = btn.dataset.qtype;
    updateQuickModalSelects();
  });
});

$('quickAddForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = parseRupiahInput($('qAmount').value);
  if (!amount) return showToast('Masukkan nominal lebih dari 0.', 'error');
  if (qMode === 'transfer' && $('qWallet').value === $('qTargetWallet').value) {
    return showToast('Pilih dompet tujuan yang berbeda.', 'error');
  }
  addTransaction({
    date: $('qDate').value || todayISO(),
    type: qMode,
    category: qMode === 'transfer' ? 'transfer' : $('qCategory').value,
    amount,
    walletId: $('qWallet').value,
    targetWalletId: (qMode === 'transfer' || qMode === 'saving') ? $('qTargetWallet').value : undefined,
    note: $('qNote').value.trim(),
  });
  $('qAmount').value = '';
  $('qNote').value = '';
  $('addModal').close();
});

document.querySelectorAll('.filter-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    historyFilter = btn.dataset.filter;
    renderAll();
  });
});

document.addEventListener('click', (e) => {
  const delTx = e.target.closest('[data-delete-id]');
  if (delTx) {
    state.transactions = state.transactions.filter((tx) => tx.id !== delTx.dataset.deleteId);
    saveState();
    renderAll();
    showToast('Transaksi dihapus.', 'success');
    return;
  }

  const addGoal = e.target.closest('[data-add-goal]');
  if (addGoal) {
    const goal = state.goals.find((g) => g.id === addGoal.dataset.addGoal);
    if (goal) {
      goal.saved += 500000;
      saveState();
      renderAll();
      showToast(`+Rp 500.000 ditambahkan ke ${goal.name}.`, 'success');
    }
    return;
  }

  const delGoal = e.target.closest('[data-del-goal]');
  if (delGoal) {
    state.goals = state.goals.filter((g) => g.id !== delGoal.dataset.delGoal);
    saveState();
    renderAll();
    showToast('Goal dihapus.', 'success');
    return;
  }

  const delWallet = e.target.closest('[data-del-wallet]');
  if (delWallet) {
    if (state.wallets.length <= 1) {
      return showToast('Minimal harus ada 1 akun dompet.', 'error');
    }
    state.wallets = state.wallets.filter((w) => w.id !== delWallet.dataset.delWallet);
    saveState();
    populateSelects();
    renderAll();
    showToast('Akun dompet dihapus.', 'success');
    return;
  }

  const delCat = e.target.closest('[data-del-cat]');
  if (delCat) {
    const cats = getExpenseCategories();
    if (cats.length <= 1) return showToast('Minimal harus ada 1 kategori budget.', 'error');
    const id = delCat.dataset.delCat;
    state.config.expenseCategories = cats.filter((c) => c.id !== id);
    delete state.config.budgets[id];
    saveState();
    populateSelects();
    renderSettingsInputs();
    renderAll();
    showToast('Kategori budget dihapus.', 'success');
  }
});

$('addCategoryForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const label = $('newCatLabel').value.trim();
  if (!label) return;
  const group = $('newCatGroup').value;
  const limit = parseRupiahInput($('newCatLimit').value);
  const id = `cat-${Date.now()}`;
  const cats = [...getExpenseCategories(), { id, label, group }];
  state.config.expenseCategories = cats;
  state.config.budgets[id] = limit;
  saveState();
  populateSelects();
  renderSettingsInputs();
  renderAll();
  $('newCatLabel').value = '';
  $('newCatLimit').value = '';
  showToast(`Kategori "${label}" ditambahkan.`, 'success');
});

$('budgetPageForm').addEventListener('submit', (e) => {
  e.preventDefault();
  $('budgetPageInputs').querySelectorAll('[data-budget-cat]').forEach((input) => {
    state.config.budgets[input.dataset.budgetCat] = Math.max(0, parseRupiahInput(input.value));
  });
  saveState();
  renderSettingsInputs();
  renderAll();
  showToast('Batas budget diperbarui.', 'success');
});

$('accountForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('accName').value.trim();
  if (!name) return;
  const initialBalance = parseRupiahInput($('accInit').value);
  state.wallets.push({ id: `w-${Date.now()}`, name, initialBalance });
  saveState();
  populateSelects();
  renderAll();
  $('accName').value = '';
  $('accInit').value = '';
  showToast(`Akun "${name}" ditambahkan.`, 'success');
});

$('goalForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const target = parseRupiahInput($('goalTarget').value);
  const saved = parseRupiahInput($('goalSaved').value);
  if (!target) return showToast('Target dana harus lebih dari 0.', 'error');
  state.goals.push({
    id: `goal-${Date.now()}`,
    name: $('goalName').value.trim(),
    target,
    saved,
  });
  saveState();
  $('goalName').value = '';
  $('goalTarget').value = '';
  $('goalSaved').value = '';
  renderAll();
  showToast('Goal baru ditambahkan.', 'success');
});

$('btnExportCSV').addEventListener('click', () => {
  const monthTxs = filterByMonth(state.transactions, $('monthFilter').value);
  const rows = [['Tanggal', 'Tipe', 'Kategori', 'Dompet', 'Tujuan', 'Nominal', 'Catatan']];
  for (const tx of monthTxs) {
    rows.push([tx.date, tx.type, getCategoryLabel(tx.type, tx.category), tx.walletId, tx.targetWalletId || '', tx.amount, `"${String(tx.note || '').replaceAll('"', '""')}"`]);
  }
  const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `gemah-apps-${$('monthFilter').value || 'all'}.csv`;
  a.click();
});

$('btnBackupJSON').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `gemah-apps-backup-${todayISO()}.json`;
  a.click();
});

$('settingsForm').addEventListener('submit', (e) => {
  e.preventDefault();
  applyTheme($('cfgTheme').value);
  state.config.savingTargetPct = Math.max(5, Math.min(80, Number($('cfgSavingPct').value) || 20));
  state.config.emergencyTargetMonths = Math.max(1, Math.min(24, Number($('cfgEmergencyMonths').value) || 6));
  $('budgetInputs').querySelectorAll('[data-budget-cat]').forEach((input) => {
    state.config.budgets[input.dataset.budgetCat] = Math.max(0, parseRupiahInput(input.value));
  });
  saveState();
  renderSettingsInputs();
  renderAll();
  showToast('Pengaturan disimpan.', 'success');
});

$('btnResetSample').addEventListener('click', () => {
  state.transactions = buildSampleTransactions();
  state.config = structuredClone(DEFAULT_CONFIG);
  state.wallets = structuredClone(DEFAULT_WALLETS);
  state.goals = structuredClone(DEFAULT_GOALS);
  saveState();
  renderSettingsInputs();
  renderAll();
  showToast('Data contoh dimuat ulang.', 'success');
});

$('btnClearData').addEventListener('click', () => {
  state.transactions = [];
  state.goals = [];
  state.wallets = structuredClone(EMPTY_WALLETS);
  saveState();
  renderAll();
  showToast('Semua data dikosongkan ke Rp 0.', 'warning');
});
