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
  mergeTransactionsById,
  parseReceiptText,
} from './finance.js';

const STORAGE_KEY = 'gemah_apps_v1';
const PENDING_SYNC_KEY = 'gemah_pending_sync_v1';
const GSHEET_KEY = 'aura_financetek_gsheet';
const AUTH_KEY = 'gemah_auth_v1';
const DEFAULT_GSHEET_URL = 'https://script.google.com/macros/s/AKfycbx8LT5s0Z3d0nm9xKPf0a0PQEbdhonzFejCNWEu6W8JgXx_B8qDOn1kgmv7X6Qm6WE/exec';
const DEFAULT_GSHEET_TOKEN = 'aura-secret-2026';
// shortcut: client-side auth gate only, replace with server/OAuth when multi-user.
const AUTH_USER = 'cenditito@gmail.com';
const AUTH_PASS = '080826';
const EMPTY_WALLETS = DEFAULT_WALLETS.map((w) => ({ ...w, initialBalance: 0 }));

const GROUP_OPTIONS = [
  { id: 'debt', label: 'Cicilan / Utang' },
  { id: 'needs', label: 'Fix Cost (Rutin Bulanan)' },
  { id: 'wants', label: 'Gaya Hidup' },
  { id: 'social', label: 'Sosial / Arisan' },
  { id: 'sinking', label: 'Sinking Fund' },
];

const CAT_ICONS = {
  salary: { type: 'image', icon: './assets/icons/pixar/salary.png', bg: 'linear-gradient(135deg,#dcfce7,#bbf7d0)' },
  allowance: { type: 'image', icon: './assets/icons/pixar/gift.png', bg: 'linear-gradient(135deg,#fef3c7,#fde68a)' },
  freelance: { type: 'image', icon: './assets/icons/pixar/laptop.png', bg: 'linear-gradient(135deg,#dbeafe,#bfdbfe)' },
  bonus: { type: 'image', icon: './assets/icons/pixar/gift.png', bg: 'linear-gradient(135deg,#fae8ff,#f5d0fe)' },
  housing: { type: 'image', icon: './assets/icons/pixar/house.png', bg: 'linear-gradient(135deg,#ffedd5,#fed7aa)' },
  food: { type: 'image', icon: './assets/icons/pixar/food.png', bg: 'linear-gradient(135deg,#fee2e2,#fecaca)' },
  transport: { type: 'image', icon: './assets/icons/pixar/spbu.png', bg: 'linear-gradient(135deg,#fee2e2,#fecaca)' },
  debt: { type: 'image', icon: './assets/icons/pixar/card.png', bg: 'linear-gradient(135deg,#f3e8ff,#e9d5ff)' },
  lifestyle: { type: 'image', icon: './assets/icons/pixar/entertainment.png', bg: 'linear-gradient(135deg,#fce7f3,#fbcfe8)' },
  shopping: { type: 'image', icon: './assets/icons/pixar/shopping.png', bg: 'linear-gradient(135deg,#fef9c3,#fef08a)' },
  social: { type: 'image', icon: './assets/icons/pixar/social.png', bg: 'linear-gradient(135deg,#d1fae5,#a7f3d0)' },
  sinking: { type: 'image', icon: './assets/icons/pixar/sinking.png', bg: 'linear-gradient(135deg,#e0e7ff,#c7d2fe)' },
  emergency: { type: 'image', icon: './assets/icons/pixar/emergency.png', bg: 'linear-gradient(135deg,#dcfce7,#bbf7d0)' },
  investment: { type: 'image', icon: './assets/icons/pixar/invest.png', bg: 'linear-gradient(135deg,#dbeafe,#bfdbfe)' },
  goal: { type: 'image', icon: './assets/icons/pixar/goal.png', bg: 'linear-gradient(135deg,#ffedd5,#fed7aa)' },
};

const PIXAR_ICON_PRESETS = [
  './assets/icons/pixar/ojek.png',
  './assets/icons/pixar/spbu.png',
  './assets/icons/pixar/daycare.png',
  './assets/icons/pixar/entertainment.png',
  './assets/icons/pixar/snack.png',
  './assets/icons/pixar/house.png',
  './assets/icons/pixar/car.png',
  './assets/icons/pixar/card.png',
  './assets/icons/pixar/piggy.png',
  './assets/icons/pixar/utility.png',
  './assets/icons/pixar/wifi.png',
  './assets/icons/pixar/food.png',
  './assets/icons/pixar/shopping.png',
  './assets/icons/pixar/social.png',
  './assets/icons/pixar/sinking.png',
  './assets/icons/pixar/emergency.png',
  './assets/icons/pixar/invest.png',
  './assets/icons/pixar/goal.png',
  './assets/icons/pixar/salary.png',
  './assets/icons/pixar/gift.png',
  './assets/icons/pixar/laptop.png',
];

const ICON_BG_PALETTE = [
  'linear-gradient(135deg,#ffedd5,#fed7aa)',
  'linear-gradient(135deg,#dcfce7,#bbf7d0)',
  'linear-gradient(135deg,#e0f2fe,#bae6fd)',
  'linear-gradient(135deg,#f3e8ff,#e9d5ff)',
  'linear-gradient(135deg,#fce7f3,#fbcfe8)',
  'linear-gradient(135deg,#fef3c7,#fde68a)',
  'linear-gradient(135deg,#fee2e2,#fecaca)',
];

const ICON_PRESETS = [
  // Uang, Gaji & Investasi (25)
  '💵', '💴', '💶', '💷', '💰', '💳', '🏦', '📈', '📉', '📊',
  '🪙', '💎', '🧾', '💼', '🧑‍💻', '💻', '🏆', '🎁', '🌟', '🧧',
  '🪪', '🏧', '💸', '🏛️', '📋',
  // Rumah, Tagihan & Cicilan (25)
  '🏠', '🏡', '🏢', '🛋️', '🛏️', '🪑', '🚪', '🔑', '🔒', '⚡',
  '💡', '💧', '🚿', '📶', '📡', '📱', '☎️', '📺', '❄️', '🧺',
  '🧹', '🧻', '🛠️', '🧰', '🔧',
  // Transportasi & Kendaraan (25)
  '🚗', '🚘', '🚙', '🚕', '🚌', '🚆', '🚇', '🛵', '🏍️', '🚲',
  '⛽', '🛞', '🅿️', '🛣️', '✈️', '🛫', '🚢', '🚐', '🚚', '🚧',
  '🗺️', '🧭', '🧳', '🚦', '🚀',
  // Makan, Minum & Dapur (35)
  '🍽️', '🍚', '🍜', '🍝', '🍲', '🍛', '🍣', '🍱', '🍔', '🍟',
  '🍕', '🥪', '🌮', '🍗', '🍖', '🥩', '🥗', '🍳', '🍞', '🥐',
  '🧁', '🍰', '🍩', '🍪', '🍫', '☕', '🍵', '🧋', '🥤', '🧃',
  '🥛', '🍺', '🍎', '🍌', '🥑',
  // Belanja & Kebutuhan Harian (20)
  '🛒', '🛍️', '🏪', '🏬', '👕', '👖', '👗', '👟', '👠', '👜',
  '🎒', '🕶️', '⌚', '💍', '💄', '🧴', '🧼', '🪥', '🪒', '📦',
  // Keluarga, Anak & Sosial (25)
  '👶', '🍼', '🧸', '🧷', '👪', '👨', '👩', '👴', '👵', '❤️',
  '🫶', '🤝', '🙏', '🎉', '🎂', '🎈', '💐', '🕌', '⛪', '🛕',
  '🤲', '💌', '🎗️', '🕊️', '🥳',
  // Kesehatan & Olahraga (20)
  '🏥', '💊', '💉', '🩺', '🩹', '🦷', '👓', '🧘', '🏃', '🏋️',
  '🚴', '🏊', '⚽', '🏀', '🏸', '🎾', '⛳', '💆', '🫀', '🧬',
  // Hobi, Hiburan, Edukasi & Lainnya (25)
  '🎬', '🎮', '🎧', '🎵', '🎤', '🎸', '📸', '🎨', '📚', '📖',
  '🎓', '✏️', '🖊️', '🗂️', '📅', '⏰', '🐾', '🐶', '🐱', '🌱',
  '🪴', '🏖️', '🏕️', '⛰️', '✨',
];

function getDefaultCatIconSpec(cat) {
  const lbl = String(cat?.label || '').toLowerCase();
  if (/ojek|ojol|gojek|grab/.test(lbl)) return { type: 'image', icon: './assets/icons/pixar/ojek.png', bg: 'linear-gradient(135deg,#dcfce7,#bbf7d0)' };
  if (/transport|bensin|spbu|pertamina|bbm/.test(lbl)) return { type: 'image', icon: './assets/icons/pixar/spbu.png', bg: 'linear-gradient(135deg,#fee2e2,#fecaca)' };
  if (/mobil|car|bri/.test(lbl)) return { type: 'image', icon: './assets/icons/pixar/car.png', bg: 'linear-gradient(135deg,#e0f2fe,#bae6fd)' };
  if (/rumah|kpr|sewa|btn/.test(lbl)) return CAT_ICONS.housing;
  if (/koperasi|tabung|simpan/.test(lbl)) return { type: 'image', icon: './assets/icons/pixar/piggy.png', bg: 'linear-gradient(135deg,#fef3c7,#fde68a)' };
  if (/kartu kredit|kredit|cicilan|utang/.test(lbl)) return CAT_ICONS.debt;
  if (/daycare|anak|bayi|susu/.test(lbl)) return { type: 'image', icon: './assets/icons/pixar/daycare.png', bg: 'linear-gradient(135deg,#fce7f3,#fbcfe8)' };
  if (/listrik|air|pln|pdam/.test(lbl)) return { type: 'image', icon: './assets/icons/pixar/utility.png', bg: 'linear-gradient(135deg,#fef3c7,#fde68a)' };
  if (/wifi|internet|pulsa|kuota/.test(lbl)) return { type: 'image', icon: './assets/icons/pixar/wifi.png', bg: 'linear-gradient(135deg,#e0f2fe,#bae6fd)' };
  if (/jajan|kopi|hiburan|entertainment|nonton/.test(lbl)) return CAT_ICONS.lifestyle;
  if (/arisan|sedekah|sosial|ortu|orang tua/.test(lbl)) return CAT_ICONS.social;
  if (/makan|kuliner/.test(lbl)) return CAT_ICONS.food;
  if (cat && CAT_ICONS[cat.id]) return CAT_ICONS[cat.id];
  return { type: 'image', icon: './assets/icons/pixar/piggy.png', bg: 'linear-gradient(135deg,#ffedd5,#fed7aa)' };
}

function getCategoryIconSpec(cat) {
  const custom = state.config?.customIcons?.[String(cat?.id)];
  if (custom && custom.value) return custom;
  const def = getDefaultCatIconSpec(cat);
  return { type: def.type || 'emoji', value: def.icon, bg: def.bg };
}

function renderCatIconContent(spec) {
  if (spec.type === 'image') return `<img src="${escapeHtml(spec.value)}" alt="" />`;
  return escapeHtml(spec.value || '✨');
}

function normalizeDateISO(val) {
  const s = String(val ?? '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (s.includes('T')) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
  }
  return s.slice(0, 10);
}

const DISPLAY_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function formatDateDisplay(val) {
  const iso = normalizeDateISO(val);
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso || '-';
  const mon = DISPLAY_MONTHS[Number(m[2]) - 1] || m[2];
  return `${Number(m[3])} ${mon} ${m[1]}`;
}

function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function currentMonthISO() {
  return todayISO().slice(0, 7);
}

function buildSampleTransactions() {
  const [endY, endM] = currentMonthISO().split('-').map(Number);
  const ym = (off) => {
    const d = new Date(endY, endM - 1 - off, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const [m0, m1, m2, m3, m4, m5] = [0, 1, 2, 3, 4, 5].map(ym);
  return [
    { id: 'tx-h5-1', date: `${m5}-01`, type: 'income', category: 'salary', amount: 8500000, walletId: 'bank_main', note: 'Gaji' },
    { id: 'tx-h5-2', date: `${m5}-10`, type: 'expense', category: 'food', amount: 5200000, walletId: 'ewallet', note: 'Belanja' },
    { id: 'tx-h5-3', date: `${m5}-02`, type: 'saving', category: 'emergency', amount: 2200000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Saving' },
    { id: 'tx-h4-1', date: `${m4}-01`, type: 'income', category: 'salary', amount: 9800000, walletId: 'bank_main', note: 'Gaji & Bonus' },
    { id: 'tx-h4-2', date: `${m4}-12`, type: 'expense', category: 'housing', amount: 6100000, walletId: 'bank_main', note: 'Pengeluaran' },
    { id: 'tx-h4-3', date: `${m4}-03`, type: 'saving', category: 'investment', amount: 2700000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Investasi' },
    { id: 'tx-h3-1', date: `${m3}-01`, type: 'income', category: 'salary', amount: 9000000, walletId: 'bank_main', note: 'Gaji' },
    { id: 'tx-h3-2', date: `${m3}-14`, type: 'expense', category: 'food', amount: 5800000, walletId: 'ewallet', note: 'Belanja' },
    { id: 'tx-h3-3', date: `${m3}-02`, type: 'saving', category: 'emergency', amount: 2100000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Saving' },
    { id: 'tx-h2-1', date: `${m2}-01`, type: 'income', category: 'salary', amount: 8800000, walletId: 'bank_main', note: 'Gaji' },
    { id: 'tx-h2-2', date: `${m2}-15`, type: 'expense', category: 'lifestyle', amount: 5400000, walletId: 'ewallet', note: 'Pengeluaran' },
    { id: 'tx-h2-3', date: `${m2}-04`, type: 'saving', category: 'investment', amount: 2200000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Investasi' },
    { id: 'tx-h1-1', date: `${m1}-01`, type: 'income', category: 'salary', amount: 10200000, walletId: 'bank_main', note: 'Gaji & Proyek' },
    { id: 'tx-h1-2', date: `${m1}-11`, type: 'expense', category: 'housing', amount: 6200000, walletId: 'bank_main', note: 'Pengeluaran' },
    { id: 'tx-h1-3', date: `${m1}-02`, type: 'saving', category: 'emergency', amount: 2800000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Saving' },
    { id: 'tx-1', date: `${m0}-01`, type: 'income', category: 'salary', amount: 9500000, walletId: 'bank_main', note: 'Gaji Bulanan' },
    { id: 'tx-2', date: `${m0}-02`, type: 'saving', category: 'emergency', amount: 2500000, walletId: 'bank_main', targetWalletId: 'bank_save', note: 'Dana Darurat & Reksadana' },
    { id: 'tx-4', date: `${m0}-03`, type: 'expense', category: 'housing', amount: 2100000, walletId: 'bank_main', note: 'Sewa & Listrik' },
    { id: 'tx-5', date: `${m0}-05`, type: 'expense', category: 'debt', amount: 1200000, walletId: 'bank_main', note: 'Cicilan Motor' },
    { id: 'tx-7', date: `${m0}-08`, type: 'expense', category: 'food', amount: 1350000, walletId: 'ewallet', note: 'Makan & harian' },
    { id: 'tx-9', date: `${m0}-12`, type: 'income', category: 'freelance', amount: 2000000, walletId: 'bank_main', note: 'Proyek Desain' },
    { id: 'tx-10', date: `${m0}-14`, type: 'expense', category: 'lifestyle', amount: 650000, walletId: 'ewallet', note: 'Kopi & hiburan' },
  ];
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions.map((t) => ({ ...t, date: normalizeDateISO(t.date) })) : [],
        config: { ...DEFAULT_CONFIG, ...(parsed.config || {}), budgets: { ...DEFAULT_CONFIG.budgets, ...(parsed.config?.budgets || {}) } },
        wallets: Array.isArray(parsed.wallets) ? parsed.wallets : structuredClone(EMPTY_WALLETS),
        goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      };
    }
  } catch {
    // Fallback to empty state.
  }
  return { transactions: [], config: structuredClone(DEFAULT_CONFIG), wallets: structuredClone(EMPTY_WALLETS), goals: [] };
}

function hasPendingSync() {
  try {
    return localStorage.getItem(PENDING_SYNC_KEY) === '1';
  } catch {
    return false;
  }
}

function setPendingSync(flag) {
  try {
    if (flag) localStorage.setItem(PENDING_SYNC_KEY, '1');
    else localStorage.removeItem(PENDING_SYNC_KEY);
  } catch {
    // Ignore storage error.
  }
}

function saveState(syncRemote = true) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('localStorage save failed:', err);
  }
  if (syncRemote) {
    setPendingSync(true);
    pushToGSheet(true);
  }
}

function loadGSheetConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(GSHEET_KEY) || '{}');
    return { url: saved.url || DEFAULT_GSHEET_URL, token: saved.token !== undefined ? saved.token : DEFAULT_GSHEET_TOKEN };
  } catch {
    return { url: DEFAULT_GSHEET_URL, token: DEFAULT_GSHEET_TOKEN };
  }
}

function saveGSheetConfig(url, token) {
  localStorage.setItem(GSHEET_KEY, JSON.stringify({ url: url.trim(), token: token.trim() }));
}

function escapeHtml(str) {
  return String(str ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function parseRupiahInput(val) {
  const digits = String(val ?? '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function formatThousands(val) {
  const digits = String(val ?? '').replace(/\D/g, '');
  return digits ? Number(digits).toLocaleString('id-ID') : '';
}

const state = loadState();
let qMode = 'expense';
let qCatId = '';
let historyFilter = 'all';
let toastTimer = null;
let currentBabyMode = 'sleep';
let babyFrame = 0;
let babyDir = 1;
let lastHealth = null;
const $ = (id) => document.getElementById(id);

// Preload all 24 individual baby frames so animation is instant and flicker-free
['cry', 'happy', 'sleep'].forEach((m) => {
  for (let i = 0; i < 8; i += 1) {
    const img = new Image();
    img.src = `./assets/baby/${m}-${i}.png`;
  }
});

setInterval(() => {
  babyFrame += babyDir;
  if (babyFrame >= 7) { babyFrame = 7; babyDir = -1; }
  else if (babyFrame <= 0) { babyFrame = 0; babyDir = 1; }
  const src = `./assets/baby/${currentBabyMode}-${babyFrame}.png`;
  document.querySelectorAll('.baby-img').forEach((el) => {
    if (!el.src.endsWith(`/${currentBabyMode}-${babyFrame}.png`)) el.src = src;
  });
}, 190);

function getExpenseCategories() {
  return state.config.expenseCategories?.length ? state.config.expenseCategories : CATEGORIES.expense;
}

function isCicilanItem(item) {
  if (item?.isDebt || item?.group === 'debt') return true;
  const lbl = String(item?.label || '').toLowerCase();
  return /cicilan|kredit|kartu kredit|koperasi|pinjaman|kpr|angsuran/.test(lbl);
}

function getCategoryLabel(type, categoryId) {
  if (type === 'transfer') return 'Transfer Antar Dompet';
  const list = type === 'expense' ? getExpenseCategories() : (CATEGORIES[type] || []);
  return list.find((c) => c.id === categoryId)?.label || categoryId;
}

function renderBabyAvatar(level) {
  const mode = level === 'healthy' ? 'happy' : level === 'critical' ? 'cry' : 'sleep';
  currentBabyMode = mode;
  const label = mode === 'happy' ? 'Bayi Ketawa (Sehat)' : mode === 'cry' ? 'Bayi Menangis (Kritis)' : 'Bayi Tidur (Normal)';
  return `<img class="baby-img" src="./assets/baby/${mode}-${babyFrame}.png" alt="${label}" />`;
}

function openHealthModal() {
  if (!lastHealth) return;
  const titles = {
    healthy: 'Positif / SEHAT (Bayi Ketawa)',
    warning: 'Normal / WASPADA (Bayi Tidur)',
    neutral: 'Belum Ada Data (Bayi Tidur)',
    critical: 'Negatif / KRITIS (Bayi Menangis)',
  };
  $('hmBabyWidget').innerHTML = renderBabyAvatar(lastHealth.level);
  $('hmBadge').textContent = lastHealth.status;
  $('hmBadge').className = `status-pill ${lastHealth.level}`;
  $('hmTitle').textContent = titles[lastHealth.level] || lastHealth.status;
  $('hmReasonList').innerHTML = lastHealth.insights.map((m) => `<div>• ${escapeHtml(m)}</div>`).join('');
  $('healthModal').showModal();
}

function showToast(msg, variant = 'success') {
  const el = $('toast');
  clearTimeout(toastTimer);
  el.textContent = msg;
  el.className = `toast ${variant}`;
  toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
}

function switchTab(tabName) {
  document.querySelectorAll('.bnav-item[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
  document.querySelectorAll('.tab-view').forEach((v) => {
    const active = v.id === `tab-${tabName}`;
    v.classList.toggle('hidden', !active);
    v.classList.remove('tab-enter');
    if (active) {
      void v.offsetWidth;
      v.classList.add('tab-enter');
    }
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openAddSheet(mode = 'expense') {
  qMode = mode;
  const titles = { expense: 'Catat Pengeluaran', income: 'Catat Pemasukan', saving: 'Sisihkan Tabungan', transfer: 'Transfer Dompet' };
  $('addSheetTitle').textContent = titles[mode] || 'Catat Transaksi';
  document.querySelectorAll('[data-qtype]').forEach((b) => b.classList.toggle('active', b.dataset.qtype === mode));
  renderAddSheetOptions();
  $('addSheet').classList.remove('hidden');
  setTimeout(() => $('qAmount').focus(), 50);
}

function renderAddSheetOptions() {
  const walletOpts = state.wallets.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');
  $('qWallet').innerHTML = walletOpts;
  $('qTargetWallet').innerHTML = walletOpts;
  $('qTargetWallet').value = state.wallets.find((w) => w.id === 'bank_save')?.id || state.wallets[0]?.id || '';
  if (qMode === 'expense') {
    $('qWallet').value = state.wallets.find((w) => w.id === 'ewallet')?.id || state.wallets[0]?.id || '';
  }

  const showTarget = qMode === 'transfer' || qMode === 'saving';
  $('qTargetRow').classList.toggle('hidden', !showTarget);
  $('qWalletLabel').textContent = qMode === 'income' ? 'Masuk ke Dompet' : 'Dari Dompet';
  renderQuickCategories();
  updateSaveButtonLabel();
}

function renderQuickCategories() {
  if (qMode === 'transfer') {
    $('qCatSection').classList.add('hidden');
    qCatId = 'transfer';
  } else {
    $('qCatSection').classList.remove('hidden');
    const cats = qMode === 'expense' ? getExpenseCategories() : (CATEGORIES[qMode] || []);
    if (!cats.some((c) => c.id === qCatId)) qCatId = cats[0]?.id || '';
    $('btnToggleCatIconEdit').textContent = isEditingCatIcons ? '✓ Selesai Edit' : '✎ Edit Icon';
    $('btnToggleCatIconEdit').className = isEditingCatIcons ? 'btn-gradient' : 'btn-soft';
    $('catEditBanner').classList.toggle('hidden', !isEditingCatIcons);
    $('qCatGrid').innerHTML = cats.map((c) => {
      const spec = getCategoryIconSpec(c);
      return `
        <button type="button" class="cat-tile${c.id === qCatId && !isEditingCatIcons ? ' active' : ''}${isEditingCatIcons ? ' editing-icons' : ''}" data-pick-cat="${escapeHtml(c.id)}">
          ${isEditingCatIcons ? '<span class="cat-tile-edit-tag">✎</span>' : ''}
          <span class="cat-tile-ico" style="background:${escapeHtml(spec.bg || ICON_BG_PALETTE[0])};">${renderCatIconContent(spec)}</span>
          <span class="cat-tile-lbl">${escapeHtml(c.label)}</span>
        </button>
      `;
    }).join('');
  }
}

function updateSaveButtonLabel() {
  const amt = parseRupiahInput($('qAmount').value);
  $('btnSaveTx').textContent = amt > 0 ? `Simpan Transaksi • ${formatIDR(amt)}` : 'Simpan Transaksi';
}

function populateWalletSelects() {
  const opts = state.wallets.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');
  $('trfFrom').innerHTML = opts;
  $('trfTo').innerHTML = opts;
  $('trfTo').value = state.wallets[1]?.id || state.wallets[0]?.id || '';
}

function renderTxItems(txs, allowDelete = false) {
  if (txs.length === 0) return '<p class="m-muted" style="text-align:center;padding:14px 0;">Belum ada catatan di bulan ini. Tekan + di bawah untuk mulai.</p>';
  const wMap = Object.fromEntries(state.wallets.map((w) => [w.id, w.name]));
  return txs.map((tx) => {
    const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : '';
    const wText = tx.targetWalletId ? `${wMap[tx.walletId] || tx.walletId} → ${wMap[tx.targetWalletId] || tx.targetWalletId}` : (wMap[tx.walletId] || tx.walletId);
    const delBtn = allowDelete ? `<button type="button" class="btn-icon-sm" data-delete-id="${escapeHtml(tx.id)}" title="Hapus">✕</button>` : '';
    return `
      <div class="tx-item">
        <div class="tx-left">
          <div class="tx-title">${escapeHtml(tx.note || getCategoryLabel(tx.type, tx.category))}</div>
          <div class="tx-sub">${escapeHtml(formatDateDisplay(tx.date))} • ${escapeHtml(getCategoryLabel(tx.type, tx.category))} • ${escapeHtml(wText)}</div>
        </div>
        <div class="tx-right">
          <span class="mono tx-amt-${tx.type}">${sign}${formatIDR(tx.amount)}</span>
          ${delBtn}
        </div>
      </div>
    `;
  }).join('');
}

function renderTrendLineSvg(series) {
  const id = 'homeTrendCanvas';
  setTimeout(() => drawCanvasTrend(id, series), 0);
  return `<canvas id="${id}" class="chart-canvas" width="380" height="145"></canvas>`;
}

function renderBarChartSvg(series) {
  const id = 'insBarCanvas';
  setTimeout(() => drawCanvasBars(id, series), 0);
  return `<canvas id="${id}" class="chart-canvas" width="380" height="145"></canvas>`;
}

function prepareHiDpiCanvas(id, fallbackW = 380, fallbackH = 145) {
  const cv = document.getElementById(id);
  if (!cv) return null;
  const W = cv.clientWidth || fallbackW;
  const H = fallbackH;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  cv.style.width = '100%';
  cv.style.height = `${H}px`;
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  return { ctx, W, H };
}

function drawCanvasTrend(id, series) {
  const ready = prepareHiDpiCanvas(id, 380, 145);
  if (!ready) return;
  const { ctx, W, H } = ready;
  const padL = 36; const padR = 12; const padT = 14; const padB = 24;
  const pW = W - padL - padR; const pH = H - padT - padB;
  const maxV = Math.max(...series.flatMap((s) => [s.income, s.spending, s.saved]), 1000000);
  const ceilV = Math.ceil(maxV / 2000000) * 2000000;
  const stepX = pW / Math.max(1, series.length - 1);
  const yOf = (v) => padT + pH - (Math.min(v, ceilV) / ceilV) * pH;

  ctx.font = '600 10px Inter, Plus Jakarta Sans, sans-serif';
  [0, 0.5, 1].forEach((t) => {
    const v = ceilV * t; const yy = yOf(v);
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(W - padR, yy); ctx.stroke();
    ctx.fillStyle = '#6b7280'; ctx.textAlign = 'right';
    ctx.fillText(v === 0 ? '0' : `${Math.round(v / 1000000)}jt`, padL - 6, yy + 3);
  });

  ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
  ctx.beginPath();
  series.forEach((s, i) => { i === 0 ? ctx.moveTo(padL + i * stepX, yOf(s.spending)) : ctx.lineTo(padL + i * stepX, yOf(s.spending)); });
  ctx.stroke(); ctx.setLineDash([]);

  ctx.strokeStyle = '#f96815'; ctx.lineWidth = 3;
  ctx.beginPath();
  series.forEach((s, i) => { i === 0 ? ctx.moveTo(padL + i * stepX, yOf(s.saved)) : ctx.lineTo(padL + i * stepX, yOf(s.saved)); });
  ctx.stroke();

  series.forEach((s, i) => {
    const x = padL + i * stepX; const y = yOf(s.saved);
    ctx.fillStyle = '#f96815'; ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#6b7280'; ctx.textAlign = 'center'; ctx.fillText(s.label, x, H - 6);
  });
}

function drawCanvasBars(id, series) {
  const ready = prepareHiDpiCanvas(id, 380, 145);
  if (!ready) return;
  const { ctx, W, H } = ready;
  const padL = 36; const padR = 10; const padT = 12; const padB = 24;
  const pW = W - padL - padR; const pH = H - padT - padB;
  const maxV = Math.max(...series.flatMap((s) => [s.income, s.spending, s.saved]), 1000000);
  const ceilV = Math.ceil(maxV / 2000000) * 2000000;
  const stepX = pW / series.length;
  const yOf = (v) => padT + pH - (Math.min(v, ceilV) / ceilV) * pH;

  ctx.font = '600 10px Inter, Plus Jakarta Sans, sans-serif';
  [0, 0.5, 1].forEach((t) => {
    const v = ceilV * t; const yy = yOf(v);
    ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, yy); ctx.lineTo(W - padR, yy); ctx.stroke();
    ctx.fillStyle = '#6b7280'; ctx.textAlign = 'right';
    ctx.fillText(v === 0 ? '0' : `${Math.round(v / 1000000)}jt`, padL - 6, yy + 3);
  });

  series.forEach((s, i) => {
    const cx = padL + i * stepX + stepX / 2;
    const ih = Math.max(2, (s.income / ceilV) * pH);
    const eh = Math.max(2, (s.spending / ceilV) * pH);
    const gInc = ctx.createLinearGradient(0, padT + pH - ih, 0, padT + pH);
    gInc.addColorStop(0, '#18181b');
    gInc.addColorStop(1, '#f1602a');
    ctx.fillStyle = gInc;
    ctx.fillRect(cx - 12, padT + pH - ih, 11, ih);
    ctx.fillStyle = '#fbd9c7';
    ctx.fillRect(cx + 1, padT + pH - eh, 11, eh);
    ctx.fillStyle = '#71717a'; ctx.textAlign = 'center'; ctx.fillText(s.label, cx, H - 6);
  });
}

function renderAll() {
  const monthKey = $('monthFilter').value;
  const monthTxs = filterByMonth(state.transactions, monthKey);
  const summary = calculateSummary(monthTxs, state.config);
  const wallets = computeWalletBalances(state.wallets, state.transactions);
  const netBalance = wallets.reduce((a, w) => a + w.balance, 0);
  const emergencyBal = Math.max(0, wallets.find((w) => w.id === 'bank_save')?.balance || 0);
  const health = evaluateFinancialHealth(summary, emergencyBal, state.config);
  lastHealth = health;
  const budgets = computeCategoryBudgets(monthTxs, state.config.budgets, getExpenseCategories());
  const series = computeMonthlySeries(state.transactions, monthKey, 6);
  const savePctTarget = Number(state.config.savingTargetPct) || 20;

  // Baby Avatar
  const babyHtml = renderBabyAvatar(health.level);
  $('homeBabyWidget').innerHTML = babyHtml;
  $('insBabyWidget').innerHTML = babyHtml;

  // Home Hero (Human-friendly greeting & status copy)
  $('heroGreeting').textContent = 'Hallo Cendidi';
  $('homeSafeSpend').textContent = formatIDR(netBalance);
  const moodSub = health.level === 'healthy'
    ? 'Keuangan sehat, tabungan aman'
    : health.level === 'critical'
    ? 'Pengeluaran melebihi batas, rem dulu ya'
    : summary.totalIncome <= 0
    ? 'Belum ada pemasukan tercatat bulan ini'
    : 'Cashflow aman, tinggal sisihkan tabungan';
  $('homeHeroSub').textContent = `Total saldo semua dompet • ${moodSub}`;
  const walletIds = new Set(state.wallets.map((w) => w.id));
  const totalInitialBalance = state.wallets.reduce((a, w) => a + (Number(w.initialBalance) || 0), 0);
  const allIncomeTxs = state.transactions.filter((t) => t.type === 'income' && (!t.walletId || walletIds.has(t.walletId)));
  const allTimeIncome = allIncomeTxs.reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const totalUangMasuk = totalInitialBalance + allTimeIncome;
  $('homeIncome').textContent = `+${formatIDR(totalUangMasuk)}`;
  $('homeExpense').textContent = `-${formatIDR(summary.totalExpense)}`;
  $('homeTxCount').textContent = `${monthTxs.length}`;
  $('homeSaving').textContent = formatIDR(summary.totalSaving);
  const saveProg = summary.recommendedSaving > 0 ? Math.min(100, Math.round((summary.totalSaving / summary.recommendedSaving) * 100)) : 0;
  $('homeSavingPct').textContent = `${saveProg}% target`;
  $('homeStatusText').textContent = health.level === 'healthy' ? 'Sehat' : health.level === 'critical' ? 'Kritis' : 'Normal';
  $('homeCashflowTag').textContent = `Sisa kas: ${formatIDR(summary.cashflow)}`;

  // Home Charts & Sections
  $('homeTrendChart').innerHTML = renderTrendLineSvg(series);
  $('homeCatCards').innerHTML = budgets.slice(0, 4).map((b) => {
    const isCicilan = isCicilanItem(b);
    return `
      <div class="cat-mini-card">
        <div class="cat-mini-name">${escapeHtml(b.label)}</div>
        <div class="cat-mini-val mono">${formatIDR(b.spent)}</div>
        ${isCicilan ? `<div class="progress-track"><div class="progress-fill ${b.state}" style="width:${Math.min(100, b.pct)}%"></div></div>` : ''}
        <div class="cat-mini-meta"><span>${isCicilan ? `${b.pct}%` : 'Fix Cost'}</span><span>dari ${formatIDR(b.limit)}</span></div>
      </div>
    `;
  }).join('');

  $('homeWalletsStrip').innerHTML = wallets.map((w) => `
    <div class="wallet-pill-card${w.balance < 0 ? ' negative' : ''}">
      <div class="m-muted">${escapeHtml(w.name)}</div>
      <strong class="mono" style="font-size:0.95rem;">${formatIDR(w.balance)}</strong>
    </div>
  `).join('');

  const sortedMonth = [...monthTxs].reverse().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  $('homeLatestList').innerHTML = renderTxItems(sortedMonth.slice(0, 4), false);

  // Insight Tab
  $('insHealthBadge').textContent = `${health.status} ⓘ`;
  $('insHealthBadge').className = `status-pill clickable ${health.level}`;
  $('insBabyTitle').textContent = health.level === 'healthy' ? 'Keuangan Sehat (Ketawa)' : health.level === 'critical' ? 'Kondisi Kritis (Menangis)' : 'Normal / Waspada (Tidur)';
  $('insBabyDesc').textContent = health.insights[0] || '';
  $('insScoreChip').textContent = `Skor: ${health.score}/100 • Tap untuk info`;

  const ratioCards = [
    {
      id: 'saving',
      name: 'Saving Ratio',
      val: `${health.ratios.savingRatio}%`,
      sub: `Target ≥ ${savePctTarget}%`,
      desc: 'Mengukur seberapa besar porsi pemasukan bulan ini yang berhasil kamu sisihkan ke tabungan atau investasi.',
      formula: `Rumus: (Total Saving ÷ Total Pemasukan) × 100%. Ideal minimal ${savePctTarget}% setiap bulan agar aset terus bertumbuh.`,
    },
    {
      id: 'debt',
      name: 'Rasio Cicilan',
      val: `${health.ratios.debtRatio}%`,
      sub: 'Batas ≤ 30%',
      desc: 'Mengukur beban cicilan utang bulanan (KPR, motor, kartu kredit, pinjaman) dibandingkan pemasukan.',
      formula: 'Rumus: (Total Cicilan Utang ÷ Total Pemasukan) × 100%. Batas aman ≤ 30%. Jika > 35%, status menjadi KRITIS.',
    },
    {
      id: 'needs',
      name: 'Needs / Wants',
      val: `${health.ratios.needsRatio}% / ${health.ratios.wantsRatio}%`,
      sub: 'Ideal ≤50 / ≤30',
      desc: 'Membandingkan porsi kebutuhan wajib (Needs: makan, rumah, cicilan, transport) dengan gaya hidup (Wants: jajan, hiburan, hobi).',
      formula: 'Usahakan Needs ≤ 50% dan Wants ≤ 30% dari pemasukan agar tetap ada ruang untuk menabung.',
    },
    {
      id: 'emergency',
      name: 'Dana Darurat',
      val: health.ratios.emergencyRunwayMonths === null ? 'Belum dihitung' : `${health.ratios.emergencyRunwayMonths} bln`,
      sub: health.ratios.emergencyRunwayMonths === null ? 'Catat pengeluaran dulu' : `Target ${state.config.emergencyTargetMonths} bln`,
      desc: 'Menunjukkan berapa bulan tabungan daruratmu bisa menutup pengeluaran wajib bulanan jika tidak ada pemasukan.',
      formula: `Rumus: Saldo Rekening Tabungan ÷ Pengeluaran Wajib Bulanan. Target aman minimal 3–${state.config.emergencyTargetMonths} bulan. Jika pengeluaran bulan ini masih Rp 0, rasio belum bisa dihitung.`,
    },
  ];
  const bulbPng = '<img class="ico-png-sm" src="./assets/icons/bulb.png" alt="" />';
  $('insRatiosGrid').innerHTML = ratioCards.map((r) => `
    <button type="button" class="ratio-tile" data-ratio-id="${r.id}">
      <div class="ratio-top">
        <span class="m-muted">${r.name}</span>
        <span class="ratio-bulb" aria-hidden="true">${bulbPng}</span>
      </div>
      <strong class="mono">${r.val}</strong>
      <span class="m-muted">${r.sub}</span>
    </button>
  `).join('');
  window.__ratioCardsMap = Object.fromEntries(ratioCards.map((r) => [r.id, r]));

  const best = [...series].sort((a, b) => b.saved - a.saved)[0];
  $('insBestMonth').textContent = best && best.income > 0 ? `Terbaik: ${best.label}` : 'Terbaik: -';
  $('insBarChart').innerHTML = renderBarChartSvg(series);

  $('insTotalExp').textContent = formatIDR(summary.totalExpense);
  $('insBreakdown').innerHTML = budgets.map((b) => `
    <div>
      <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:4px;"><span>${escapeHtml(b.label)}</span><strong class="mono">${formatIDR(b.spent)}</strong></div>
      <div class="progress-track"><div class="progress-fill ${b.state}" style="width:${Math.min(100, b.pct)}%"></div></div>
    </div>
  `).join('');

  $('insGoalsList').innerHTML = state.goals.length === 0
    ? '<p class="m-muted">Belum ada goal tabungan.</p>'
    : state.goals.map((g) => {
        const pct = g.target > 0 ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
        return `
          <div style="display:flex;flex-direction:column;gap:5px;">
            <div style="display:flex;justify-content:space-between;font-size:0.82rem;"><strong>${escapeHtml(g.name)}</strong><span class="mono">${formatIDR(g.saved)} / ${formatIDR(g.target)}</span></div>
            <div class="progress-track"><div class="progress-fill ok" style="width:${pct}%"></div></div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="m-muted">${pct}% tercapai</span>
              <div><button type="button" class="btn-soft" style="padding:4px 10px;font-size:0.72rem;" data-add-goal="${escapeHtml(g.id)}">+500rb</button> <button type="button" class="btn-icon-sm" data-del-goal="${escapeHtml(g.id)}">✕</button></div>
            </div>
          </div>
        `;
      }).join('');

  const filteredHist = sortedMonth.filter((t) => historyFilter === 'all' || t.type === historyFilter);
  $('insHistoryList').innerHTML = renderTxItems(filteredHist, true);

  // Budget Tab (Separated: Tanggungan Cicilan vs Tanggungan Fix Cost)
  const paidMap = state.config.paidByMonth?.[monthKey] || {};
  $('budTotalTop').textContent = `Terpakai: ${formatIDR(summary.totalExpense)}`;
  const cicilanItems = budgets.filter((b) => isCicilanItem(b));
  const fixCostItems = budgets.filter((b) => !isCicilanItem(b));
  const renderBudgetRow = (b, idx, withPct) => {
    const isPaid = Boolean(paidMap[b.id]);
    return `
      <div class="budget-numbered-item${isPaid ? ' paid' : ''}">
        <div class="budget-num-head">
          <div class="budget-num-title">
            <span>${idx + 1}.</span>
            <span>${escapeHtml(b.label)}</span>
            <button type="button" class="pencil-btn" data-edit-item="${escapeHtml(b.id)}" title="Edit & Urutkan" aria-label="Edit ${escapeHtml(b.label)}">✎</button>
          </div>
          <button type="button" class="paid-toggle${isPaid ? ' is-paid' : ''}" data-toggle-paid="${escapeHtml(b.id)}">${isPaid ? '✓ Lunas' : 'Tandai Lunas'}</button>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;color:var(--text-secondary);">
          <span class="mono">Terpakai: ${formatIDR(b.spent)}</span>
          <span class="mono">Budget: <strong>${formatIDR(b.limit)}</strong>${withPct ? ` (${b.pct}%)` : ''}</span>
        </div>
        ${withPct ? `<div class="progress-track"><div class="progress-fill ${b.state}" style="width:${Math.min(100, b.pct)}%"></div></div>` : ''}
      </div>
    `;
  };
  const cicilanTotal = cicilanItems.reduce((a, b) => a + b.limit, 0);
  const fixTotal = fixCostItems.reduce((a, b) => a + b.limit, 0);
  const cicilanHtml = cicilanItems.length
    ? `<div style="display:flex;justify-content:space-between;align-items:center;margin:4px 0 6px;"><strong style="font-size:0.82rem;color:var(--coral);">Tanggungan Cicilan (Dengan %)</strong><span class="m-muted mono">${formatIDR(cicilanTotal)}</span></div>`
      + cicilanItems.map((b, i) => renderBudgetRow(b, i, true)).join('')
    : '';
  const fixHtml = fixCostItems.length
    ? `<div style="display:flex;justify-content:space-between;align-items:center;margin:${cicilanItems.length ? '14px' : '4px'} 0 6px;"><strong style="font-size:0.82rem;color:var(--text-primary);">Tanggungan Fix Cost (Rutin Bulanan)</strong><span class="m-muted mono">${formatIDR(fixTotal)}</span></div>`
      + fixCostItems.map((b, i) => renderBudgetRow(b, i, false)).join('')
    : '';
  $('budNumberedList').innerHTML = cicilanHtml + fixHtml;

  const totBud = budgets.reduce((a, b) => a + b.limit, 0);
  const totPaid = budgets.filter((b) => paidMap[b.id]).reduce((a, b) => a + b.limit, 0);
  $('budTotalBar').innerHTML = `<span>Total: <span class="mono">${formatIDR(totBud)}</span></span><span style="color:var(--emerald)">Lunas: <span class="mono">${formatIDR(totPaid)}</span></span>`;

  // Budget Edit & Reorder
  const cats = getExpenseCategories();
  $('budgetPageInputs').innerHTML = cats.map((cat, idx) => {
    const grp = cat.isDebt ? 'debt' : (cat.group || 'needs');
    const grpOpts = GROUP_OPTIONS.map((g) => `<option value="${g.id}"${g.id === grp ? ' selected' : ''}>${g.label}</option>`).join('');
    return `
      <div class="budget-edit-card" draggable="true" data-cat-card="${escapeHtml(cat.id)}">
        <div class="budget-edit-top">
          <span class="budget-edit-num">${idx + 1}.</span>
          <input type="text" class="m-input" data-edit-label="${escapeHtml(cat.id)}" value="${escapeHtml(cat.label)}" required />
          <div class="budget-order-btns">
            <button type="button" class="btn-icon-sm" data-move-cat="up" data-cat-id="${escapeHtml(cat.id)}" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="btn-icon-sm" data-move-cat="down" data-cat-id="${escapeHtml(cat.id)}" ${idx === cats.length - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" class="btn-icon-sm" data-del-cat="${escapeHtml(cat.id)}">✕</button>
          </div>
        </div>
        <div class="budget-edit-bottom">
          <select class="m-input" data-edit-group="${escapeHtml(cat.id)}">${grpOpts}</select>
          <input type="text" inputmode="numeric" data-budget-cat="${cat.id}" class="m-input mono rupiah-input" value="${formatThousands(state.config.budgets[cat.id] || 0)}" />
        </div>
      </div>
    `;
  }).join('');

  // Settings Wallets
  $('setTotalBalance').textContent = formatIDR(netBalance);
  $('setWalletsList').innerHTML = wallets.map((w) => `
    <div class="tx-item">
      <div class="tx-left"><div class="tx-title">${escapeHtml(w.name)}</div></div>
      <div class="tx-right">
        <span class="mono" style="font-weight:700;${w.balance < 0 ? 'color:var(--rose);' : ''}">${formatIDR(w.balance)}</span>
        <button type="button" class="pencil-btn" data-edit-wallet="${escapeHtml(w.id)}" title="Edit Dompet" aria-label="Edit ${escapeHtml(w.name)}">✎</button>
        <button type="button" class="btn-icon-sm" data-del-wallet="${escapeHtml(w.id)}" title="Hapus">✕</button>
      </div>
    </div>
  `).join('');

  const transferTxs = [...state.transactions]
    .filter((t) => t.type === 'transfer')
    .reverse()
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  $('transferCount').textContent = `${transferTxs.length}x`;
  $('transferHistoryList').innerHTML = transferTxs.length
    ? renderTxItems(transferTxs, true)
    : '<p class="m-muted" style="text-align:center;padding:8px 0;">Belum ada riwayat pemindahan antar dompet.</p>';

  $('cfgSavingPct').value = state.config.savingTargetPct;
  $('cfgEmergencyMonths').value = state.config.emergencyTargetMonths;
}

function addTransaction(tx) {
  state.transactions.push({ id: `tx-${Date.now()}`, ...tx });
  saveState();
  $('monthFilter').value = tx.date.slice(0, 7);
  renderAll();
  const wallets = computeWalletBalances(state.wallets, state.transactions);
  const src = wallets.find((w) => w.id === tx.walletId);
  if (src && src.balance < 0) showToast(`Tersimpan. Saldo ${src.name} minus (${formatIDR(src.balance)}).`, 'warning');
  else showToast('Transaksi disimpan.', 'success');
}

let isPushingGSheet = false;
let pushQueued = false;

async function fetchGSheetJson(url, options = {}) {
  const res = await fetch(url, options);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Respons Google Sheets tidak valid');
  }
}

async function pushToGSheet(silent = false, { skipMerge = false } = {}) {
  const { url, token } = loadGSheetConfig();
  if (!url) return false;
  if (isPushingGSheet) {
    pushQueued = true;
    return false;
  }
  isPushingGSheet = true;
  $('gsStatus').textContent = 'Status: Mengirim ke Google Sheets...';
  try {
    // Merge with latest remote transactions before pushing so multi-device edits (iPhone/Android/Laptop) never overwrite each other.
    if (!skipMerge) {
      try {
        const sep = url.includes('?') ? '&' : '?';
        const remote = await fetchGSheetJson(`${url}${sep}token=${encodeURIComponent(token || '')}`, { cache: 'no-store' });
        if (remote && remote.ok && Array.isArray(remote.transactions)) {
          const remoteTxs = remote.transactions.map((t) => ({ ...t, date: normalizeDateISO(t.date) }));
          const remoteDeleted = Array.isArray(remote.config?.deletedTxIds) ? remote.config.deletedTxIds : [];
          const mergedDeleted = [...new Set([...(state.config.deletedTxIds || []), ...remoteDeleted])].slice(-150);
          state.config.deletedTxIds = mergedDeleted;
          state.transactions = mergeTransactionsById(state.transactions, remoteTxs, mergedDeleted);
          saveState(false);
          renderAll();
        }
      } catch {
        // If pre-merge GET fails, still proceed to push local state.
      }
    }

    // Do NOT use keepalive:true here — iOS Safari drops/fails keepalive POSTs across 302 redirects or >64KB bodies.
    const data = await fetchGSheetJson(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token, ...state }),
    });
    if (!data.ok) throw new Error(data.error || 'Gagal sync');
    setPendingSync(false);
    $('gsStatus').textContent = `Status: Tersinkron (${new Date().toLocaleTimeString('id-ID')})`;
    if (!silent) showToast('Terkirim ke Google Sheets.', 'success');
    return true;
  } catch (err) {
    setPendingSync(true);
    $('gsStatus').textContent = `Status: Menunggu sync (${err.message})`;
    if (!silent) showToast(`Gagal sync: ${err.message}`, 'error');
    return false;
  } finally {
    isPushingGSheet = false;
    if (pushQueued) {
      pushQueued = false;
      pushToGSheet(true);
    }
  }
}

async function pullFromGSheet(silent = false) {
  const { url, token } = loadGSheetConfig();
  if (!url) return;
  if (silent && hasPendingSync()) {
    await pushToGSheet(true);
    return;
  }
  $('gsStatus').textContent = 'Status: Mengambil data...';
  try {
    const sep = url.includes('?') ? '&' : '?';
    const data = await fetchGSheetJson(`${url}${sep}token=${encodeURIComponent(token || '')}`, { cache: 'no-store' });
    if (!data.ok) throw new Error(data.error || 'Gagal tarik data');
    const remoteDeleted = Array.isArray(data.config?.deletedTxIds) ? data.config.deletedTxIds : [];
    const mergedDeleted = [...new Set([...(state.config.deletedTxIds || []), ...remoteDeleted])].slice(-150);
    if (Array.isArray(data.transactions) && (!silent || data.transactions.length > 0)) {
      const remoteTxs = data.transactions.map((t) => ({ ...t, date: normalizeDateISO(t.date) }));
      state.transactions = silent
        ? mergeTransactionsById(state.transactions, remoteTxs, mergedDeleted)
        : remoteTxs;
    }
    if (Array.isArray(data.wallets) && data.wallets.length > 0) state.wallets = data.wallets;
    if (Array.isArray(data.goals) && (!silent || data.goals.length > 0)) state.goals = data.goals;
    if (data.config && typeof data.config === 'object') {
      state.config = {
        ...DEFAULT_CONFIG,
        ...data.config,
        budgets: { ...DEFAULT_CONFIG.budgets, ...(data.config.budgets || {}) },
        deletedTxIds: mergedDeleted,
      };
    }
    saveState(false);
    populateWalletSelects();
    renderAll();
    $('gsStatus').textContent = `Status: Terhubung (${new Date().toLocaleTimeString('id-ID')})`;
    if (!silent) showToast('Data ditarik dari Google Sheets.', 'success');
  } catch (err) {
    $('gsStatus').textContent = `Status: Gagal konek (${err.message})`;
    if (!silent) showToast(`Gagal konek: ${err.message}`, 'error');
  }
}

function setAuthenticated(isAuthed) {
  $('loginView').classList.toggle('hidden', isAuthed);
  $('appShell').classList.toggle('hidden', !isAuthed);
}

// Init
if ('serviceWorker' in navigator) {
  let swReloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swReloading) return;
    swReloading = true;
    window.location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => reg.update().catch(() => {}))
    .catch(() => {});
}

window.addEventListener('online', () => {
  if (localStorage.getItem(AUTH_KEY) !== '1') return;
  if (hasPendingSync()) pushToGSheet(true);
  else pullFromGSheet(true);
});
document.addEventListener('visibilitychange', () => {
  if (localStorage.getItem(AUTH_KEY) !== '1') return;
  if (document.visibilityState === 'visible') {
    if (hasPendingSync()) pushToGSheet(true);
    else pullFromGSheet(true);
  }
});

let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  $('btnInstallPwa')?.classList.remove('hidden');
});

$('btnInstallPwa')?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  $('btnInstallPwa').classList.add('hidden');
});

try {
  if (typeof window.LocomotiveScroll === 'function') {
    window.__locoScroll = new window.LocomotiveScroll({ lenisOptions: { lerp: 0.12, duration: 1.0 } });
  }
} catch {
  // Fallback to native smooth scroll if offline.
}
$('monthFilter').value = currentMonthISO();
$('qDate').value = todayISO();
populateWalletSelects();
renderAll();
setAuthenticated(localStorage.getItem(AUTH_KEY) === '1');

const gsCfg = loadGSheetConfig();
$('gsUrl').value = gsCfg.url || '';
$('gsToken').value = gsCfg.token || '';
if (gsCfg.url && localStorage.getItem(AUTH_KEY) === '1') pullFromGSheet(true);

// Event Listeners
document.addEventListener('input', (e) => {
  if (!e.target.classList?.contains('rupiah-input')) return;
  e.target.value = formatThousands(e.target.value);
  if (e.target.id === 'qAmount') updateSaveButtonLabel();
});

$('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('loginUser').value.trim() === AUTH_USER && $('loginPass').value === AUTH_PASS) {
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

document.querySelectorAll('.bnav-item[data-tab]').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.goto)));
document.querySelectorAll('[data-open-health]').forEach((b) => b.addEventListener('click', openHealthModal));
$('closeHealthModal').addEventListener('click', () => $('healthModal').close());
$('btnOpenTips').addEventListener('click', () => $('tipsModal').showModal());
$('btnRefreshApp').addEventListener('click', async () => {
  const btn = $('btnRefreshApp');
  btn.disabled = true;
  showToast('Menyinkronkan & memuat ulang...', 'success');
  try {
    if (loadGSheetConfig().url) {
      if (hasPendingSync()) await pushToGSheet(true);
      else await pullFromGSheet(true);
    }
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update().catch(() => {});
    }
  } finally {
    window.location.reload();
  }
});
$('closeTipsModal').addEventListener('click', () => $('tipsModal').close());
$('closeRatioModal').addEventListener('click', () => $('ratioModal').close());
$('homeIncomeCol').addEventListener('click', () => {
  const walletIds = new Set(state.wallets.map((w) => w.id));
  const initItems = state.wallets
    .filter((w) => (Number(w.initialBalance) || 0) !== 0)
    .map((w) => `• Saldo awal ${w.name}: ${formatIDR(Number(w.initialBalance) || 0)}`);
  const incItems = state.transactions
    .filter((t) => t.type === 'income' && (!t.walletId || walletIds.has(t.walletId)))
    .map((t) => `• ${t.date || '-'} (${t.note || getCategoryLabel('income', t.category)}): ${formatIDR(t.amount)}`);
  const initSum = state.wallets.reduce((a, w) => a + (Number(w.initialBalance) || 0), 0);
  const incSum = state.transactions
    .filter((t) => t.type === 'income' && (!t.walletId || walletIds.has(t.walletId)))
    .reduce((a, t) => a + (Number(t.amount) || 0), 0);
  $('rmTitle').textContent = 'Rincian Uang Masuk';
  $('rmValue').textContent = `Total: +${formatIDR(initSum + incSum)}`;
  $('rmTarget').textContent = 'Saldo Awal + Transaksi Masuk';
  $('rmDesc').textContent = `Saldo Awal Dompet: ${formatIDR(initSum)} | Transaksi Masuk: ${formatIDR(incSum)}`;
  $('rmFormula').textContent = [...initItems, ...incItems].join('\n') || 'Belum ada saldo awal atau transaksi masuk.';
  $('ratioModal').showModal();
});
$('insRatiosGrid').addEventListener('click', (e) => {
  const tile = e.target.closest('[data-ratio-id]');
  if (!tile) return;
  const info = window.__ratioCardsMap?.[tile.dataset.ratioId];
  if (!info) return;
  $('rmTitle').textContent = info.name;
  $('rmValue').textContent = `Nilai Saat Ini: ${info.val}`;
  $('rmTarget').textContent = info.sub;
  $('rmDesc').textContent = info.desc;
  $('rmFormula').textContent = info.formula;
  $('ratioModal').showModal();
});

let editingBudgetId = null;

function openEditBudgetModal(catId) {
  const cats = getExpenseCategories();
  const idx = cats.findIndex((c) => c.id === catId);
  if (idx < 0) return;
  const cat = cats[idx];
  editingBudgetId = catId;
  $('ebOrderLabel').textContent = `#${idx + 1} dari ${cats.length}`;
  $('ebMoveUp').disabled = idx === 0;
  $('ebMoveDown').disabled = idx === cats.length - 1;
  $('ebLabel').value = cat.label;
  $('ebGroup').value = cat.isDebt ? 'debt' : (cat.group || 'needs');
  $('ebLimit').value = formatThousands(state.config.budgets[catId] || 0);
  if (!$('editBudgetModal').open) $('editBudgetModal').showModal();
}

$('closeEditBudgetModal').addEventListener('click', () => $('editBudgetModal').close());

$('ebMoveUp').addEventListener('click', () => {
  const cats = [...getExpenseCategories()];
  const idx = cats.findIndex((c) => c.id === editingBudgetId);
  if (idx > 0) {
    [cats[idx - 1], cats[idx]] = [cats[idx], cats[idx - 1]];
    state.config.expenseCategories = cats;
    saveState(); renderAll(); openEditBudgetModal(editingBudgetId);
  }
});

$('ebMoveDown').addEventListener('click', () => {
  const cats = [...getExpenseCategories()];
  const idx = cats.findIndex((c) => c.id === editingBudgetId);
  if (idx >= 0 && idx < cats.length - 1) {
    [cats[idx], cats[idx + 1]] = [cats[idx + 1], cats[idx]];
    state.config.expenseCategories = cats;
    saveState(); renderAll(); openEditBudgetModal(editingBudgetId);
  }
});

$('editBudgetForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!editingBudgetId) return;
  const newLabel = $('ebLabel').value.trim();
  const newGroup = $('ebGroup').value;
  const newLimit = Math.max(0, parseRupiahInput($('ebLimit').value));
  state.config.expenseCategories = getExpenseCategories().map((c) => (
    c.id === editingBudgetId ? { ...c, label: newLabel || c.label, group: newGroup, isDebt: newGroup === 'debt' } : c
  ));
  state.config.budgets[editingBudgetId] = newLimit;
  saveState(); renderAll();
  $('editBudgetModal').close();
  showToast('Pos budget diperbarui.', 'success');
});

$('ebDelete').addEventListener('click', () => {
  const cats = getExpenseCategories();
  if (cats.length <= 1) return showToast('Minimal harus ada 1 pos.', 'error');
  const targetCat = cats.find((c) => c.id === editingBudgetId);
  openDoubleConfirm({
    title: 'Hapus Pos Budget',
    message1: `Yakin ingin menghapus pos "${targetCat?.label || 'ini'}"?`,
    confirmBtnText: 'Ya, Hapus Pos',
    onConfirm: () => {
      state.config.expenseCategories = getExpenseCategories().filter((c) => c.id !== editingBudgetId);
      delete state.config.budgets[editingBudgetId];
      saveState(); renderAll();
      $('editBudgetModal').close();
      showToast('Pos budget dihapus.', 'success');
    },
  });
});

// Receipt Photo OCR Scanner (on-demand Tesseract.js)
let tesseractLoader = null;
function loadTesseract() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!tesseractLoader) {
    tesseractLoader = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
      s.onload = () => resolve(window.Tesseract);
      s.onerror = () => reject(new Error('Gagal memuat OCR (cek internet)'));
      document.head.appendChild(s);
    });
  }
  return tesseractLoader;
}

async function preprocessReceiptImage(file, grayscale = true) {
  const bmp = typeof createImageBitmap === 'function'
    ? await createImageBitmap(file)
    : await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  const maxW = 1400;
  const scale = bmp.width > maxW ? maxW / bmp.width : (bmp.width < 800 ? 800 / bmp.width : 1);
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (grayscale) ctx.filter = 'grayscale(1) contrast(1.45)';
  ctx.drawImage(bmp, 0, 0, w, h);
  if (typeof bmp.close === 'function') bmp.close();
  return canvas;
}

async function scanReceiptViaGemini(file) {
  const { url, token } = loadGSheetConfig();
  if (!url) return null;
  const canvas = await preprocessReceiptImage(file, false);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
  const imageBase64 = dataUrl.split(',')[1] || '';
  if (!imageBase64) return null;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ token, action: 'scan_receipt', imageBase64, mimeType: 'image/jpeg' }),
  });
  const data = await res.json();
  if (!data || !data.ok || !Array.isArray(data.items)) {
    throw new Error(data?.error || 'Gemini belum aktif di Apps Script');
  }
  return { items: data.items, total: Number(data.total) || 0, source: 'Gemini AI' };
}

function renderReceiptItems(items, rawText = '', geminiError = '') {
  if (!items.length) {
    const snippet = String(rawText || '').trim().slice(0, 180);
    $('receiptItemsList').innerHTML = `
      <p class="m-muted">Tidak ada baris harga terbaca. Pastikan foto struk terang, tegak, dan tulisan harga jelas.</p>
      ${geminiError ? `<p class="m-muted" style="color:var(--rose);font-size:0.74rem;">Info Gemini: ${escapeHtml(geminiError)}</p>` : ''}
      ${snippet ? `<details style="font-size:0.72rem;color:var(--text-muted);margin-top:4px;"><summary>Lihat teks hasil OCR</summary><pre style="white-space:pre-wrap;margin:4px 0 0;">${escapeHtml(snippet)}</pre></details>` : ''}
    `;
    $('receiptActions').classList.add('hidden');
    return;
  }
  $('receiptActions').classList.remove('hidden');
  $('receiptItemsList').innerHTML = items.map((it, idx) => `
    <div class="receipt-item-row">
      <input type="checkbox" data-rc-check="${idx}" checked />
      <input type="text" class="m-input" data-rc-name="${idx}" value="${escapeHtml(it.name)}" />
      <input type="text" inputmode="numeric" class="m-input mono rupiah-input" data-rc-amt="${idx}" value="${formatThousands(it.amount)}" />
    </div>
  `).join('');
}

$('btnScanReceipt').addEventListener('click', () => $('receiptInput').click());

$('receiptInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  $('receiptPreviewImg').src = URL.createObjectURL(file);
  $('receiptPreviewWrap').classList.remove('hidden');
  $('receiptItemsList').innerHTML = '<p class="m-muted">Sedang membaca teks struk...</p>';
  $('receiptActions').classList.add('hidden');
  $('receiptScanStatus').textContent = 'Memproses OCR...';

  try {
    let parsed = null;
    let geminiError = '';
    try {
      parsed = await scanReceiptViaGemini(file);
    } catch (gErr) {
      geminiError = gErr?.message || 'Gagal konek Gemini';
      parsed = null;
    }
    let rawText = '';
    if (!parsed) {
      const Tesseract = await loadTesseract();
      const canvas = await preprocessReceiptImage(file, true);
      const { data } = await Tesseract.recognize(canvas, 'ind+eng');
      rawText = data.text || '';
      parsed = { ...parseReceiptText(rawText), source: 'OCR Lokal' };
    }
    renderReceiptItems(parsed.items, rawText, geminiError);
    if (parsed.total > 0) {
      $('qAmount').value = formatThousands(parsed.total);
      updateSaveButtonLabel();
    }
    $('receiptScanStatus').textContent = `${parsed.items.length} item (${parsed.source})`;
  } catch (err) {
    $('receiptScanStatus').textContent = 'Gagal baca struk';
    $('receiptItemsList').innerHTML = `<p class="m-muted">${escapeHtml(err.message)}</p>`;
  }
});

function collectCheckedReceiptItems() {
  const rows = [];
  $('receiptItemsList').querySelectorAll('[data-rc-check]').forEach((chk) => {
    if (!chk.checked) return;
    const idx = chk.dataset.rcCheck;
    const name = $('receiptItemsList').querySelector(`[data-rc-name="${idx}"]`)?.value.trim() || 'Item Struk';
    const amount = parseRupiahInput($('receiptItemsList').querySelector(`[data-rc-amt="${idx}"]`)?.value);
    if (amount > 0) rows.push({ name, amount });
  });
  return rows;
}

$('btnApplyReceiptTotal').addEventListener('click', () => {
  const items = collectCheckedReceiptItems();
  const sum = items.reduce((a, it) => a + it.amount, 0);
  if (sum <= 0) return showToast('Pilih minimal 1 item.', 'error');
  $('qAmount').value = formatThousands(sum);
  $('qNote').value = items.map((i) => i.name).join(', ').slice(0, 80);
  updateSaveButtonLabel();
  showToast('Total & daftar item dimasukkan ke form.', 'success');
});

$('btnSaveReceiptItems').addEventListener('click', () => {
  const items = collectCheckedReceiptItems();
  if (!items.length) return showToast('Pilih minimal 1 item.', 'error');
  const date = $('qDate').value || todayISO();
  const walletId = $('qWallet').value;
  items.forEach((it, idx) => {
    state.transactions.push({
      id: `tx-${Date.now()}-${idx}`,
      date,
      type: 'expense',
      category: qCatId || getExpenseCategories()[0]?.id || 'food',
      amount: it.amount,
      walletId,
      note: it.name,
    });
  });
  saveState();
  $('monthFilter').value = date.slice(0, 7);
  renderAll();
  $('addSheet').classList.add('hidden');
  showToast(`${items.length} item struk tersimpan.`, 'success');
});
$('monthFilter').addEventListener('change', renderAll);

$('btnCenterAdd').addEventListener('click', () => { isEditingCatIcons = false; openAddSheet('expense'); });
$('btnCloseAdd').addEventListener('click', () => { isEditingCatIcons = false; $('addSheet').classList.add('hidden'); });

document.querySelectorAll('[data-qtype]').forEach((b) => b.addEventListener('click', () => openAddSheet(b.dataset.qtype)));

let isEditingCatIcons = false;
let editingIconCat = null;
let iconDraft = { type: 'emoji', value: '✨', bg: ICON_BG_PALETTE[0] };

function renderIconPickerModal() {
  $('ipPreview').style.background = iconDraft.bg || ICON_BG_PALETTE[0];
  $('ipPreview').innerHTML = renderCatIconContent(iconDraft);
  const pixarHtml = PIXAR_ICON_PRESETS.map((src) => (
    `<button type="button" class="icon-preset-btn${iconDraft.type === 'image' && iconDraft.value === src ? ' active' : ''}" data-ip-img="${escapeHtml(src)}"><img src="${escapeHtml(src)}" alt="" /></button>`
  )).join('');
  const emojiHtml = ICON_PRESETS.map((ic) => (
    `<button type="button" class="icon-preset-btn${iconDraft.type === 'emoji' && iconDraft.value === ic ? ' active' : ''}" data-ip-emoji="${ic}">${ic}</button>`
  )).join('');
  $('ipPresetGrid').innerHTML = pixarHtml + emojiHtml;
  $('ipBgRow').innerHTML = ICON_BG_PALETTE.map((bg) => (
    `<button type="button" class="icon-bg-dot${iconDraft.bg === bg ? ' active' : ''}" data-ip-bg="${escapeHtml(bg)}" style="background:${escapeHtml(bg)};"></button>`
  )).join('');
}

function openIconPickerModal(catId) {
  const cats = qMode === 'expense' ? getExpenseCategories() : (CATEGORIES[qMode] || []);
  const cat = cats.find((c) => String(c.id) === String(catId));
  if (!cat) return;
  editingIconCat = cat;
  const spec = getCategoryIconSpec(cat);
  iconDraft = { ...spec };
  $('ipCatName').textContent = cat.label;
  $('ipCustomText').value = spec.type === 'emoji' ? spec.value : '';
  renderIconPickerModal();
  if (!$('iconPickerModal').open) $('iconPickerModal').showModal();
}

$('btnToggleCatIconEdit').addEventListener('click', () => {
  isEditingCatIcons = !isEditingCatIcons;
  renderQuickCategories();
  if (isEditingCatIcons) showToast('Tap kategori yang ingin diganti iconnya.', 'success');
});

$('closeIconPickerModal').addEventListener('click', () => $('iconPickerModal').close());

$('ipPresetGrid').addEventListener('click', (e) => {
  const imgBtn = e.target.closest('[data-ip-img]');
  if (imgBtn) {
    iconDraft = { ...iconDraft, type: 'image', value: imgBtn.dataset.ipImg };
    $('ipCustomText').value = '';
    renderIconPickerModal();
    return;
  }
  const btn = e.target.closest('[data-ip-emoji]');
  if (!btn) return;
  iconDraft = { ...iconDraft, type: 'emoji', value: btn.dataset.ipEmoji };
  $('ipCustomText').value = btn.dataset.ipEmoji;
  renderIconPickerModal();
});

$('ipBgRow').addEventListener('click', (e) => {
  const dot = e.target.closest('[data-ip-bg]');
  if (!dot) return;
  iconDraft = { ...iconDraft, bg: dot.dataset.ipBg };
  renderIconPickerModal();
});

$('ipCustomText').addEventListener('input', (e) => {
  const val = e.target.value.trim();
  if (!val) return;
  iconDraft = { ...iconDraft, type: 'emoji', value: val };
  renderIconPickerModal();
});

$('ipUploadBtn').addEventListener('click', () => $('ipUploadInput').click());
$('ipUploadInput').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const bmp = typeof createImageBitmap === 'function'
      ? await createImageBitmap(file)
      : await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
      });
    const size = 96;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d');
    const minSide = Math.min(bmp.width, bmp.height);
    const sx = (bmp.width - minSide) / 2;
    const sy = (bmp.height - minSide) / 2;
    ctx.drawImage(bmp, sx, sy, minSide, minSide, 0, 0, size, size);
    if (typeof bmp.close === 'function') bmp.close();
    iconDraft = { ...iconDraft, type: 'image', value: cv.toDataURL('image/webp', 0.85) };
    $('ipCustomText').value = '';
    renderIconPickerModal();
  } catch {
    showToast('Gagal memuat gambar icon.', 'error');
  }
});

$('ipResetBtn').addEventListener('click', () => {
  if (!editingIconCat) return;
  if (state.config?.customIcons) delete state.config.customIcons[editingIconCat.id];
  isEditingCatIcons = false;
  renderQuickCategories();
  if ($('iconPickerModal').open) $('iconPickerModal').close();
  saveState();
  showToast('Icon dikembalikan ke default.', 'success');
});

$('ipSaveBtn').addEventListener('click', () => {
  if (!editingIconCat) return;
  if (!state.config || typeof state.config !== 'object') state.config = structuredClone(DEFAULT_CONFIG);
  if (!state.config.customIcons || typeof state.config.customIcons !== 'object') state.config.customIcons = {};
  state.config.customIcons[String(editingIconCat.id)] = {
    type: iconDraft.type || 'emoji',
    value: iconDraft.value,
    bg: iconDraft.bg || ICON_BG_PALETTE[0],
  };
  const savedLabel = editingIconCat.label;
  isEditingCatIcons = false;
  renderQuickCategories();
  if ($('iconPickerModal').open) $('iconPickerModal').close();
  saveState();
  showToast(`Icon "${savedLabel}" disimpan.`, 'success');
});

$('qCatGrid').addEventListener('click', (e) => {
  const tile = e.target.closest('[data-pick-cat]');
  if (!tile) return;
  if (isEditingCatIcons) {
    openIconPickerModal(tile.dataset.pickCat);
    return;
  }
  qCatId = tile.dataset.pickCat;
  $('qCatGrid').querySelectorAll('.cat-tile').forEach((t) => t.classList.toggle('active', t === tile));
});

$('quickAddForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = parseRupiahInput($('qAmount').value);
  if (!amount) return showToast('Masukkan nominal lebih dari 0.', 'error');
  if (qMode === 'transfer' && $('qWallet').value === $('qTargetWallet').value) {
    return showToast('Pilih dompet tujuan berbeda.', 'error');
  }
  addTransaction({
    date: $('qDate').value || todayISO(),
    type: qMode,
    category: qMode === 'transfer' ? 'transfer' : qCatId,
    amount,
    walletId: $('qWallet').value,
    targetWalletId: (qMode === 'transfer' || qMode === 'saving') ? $('qTargetWallet').value : undefined,
    note: $('qNote').value.trim(),
  });
  $('qAmount').value = '';
  $('qNote').value = '';
  $('addSheet').classList.add('hidden');
});

document.querySelectorAll('.f-pill').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.f-pill').forEach((x) => x.classList.remove('active'));
    b.classList.add('active');
    historyFilter = b.dataset.filter;
    renderAll();
  });
});

document.addEventListener('click', (e) => {
  const delTx = e.target.closest('[data-delete-id]');
  if (delTx) {
    const txId = delTx.dataset.deleteId;
    const tx = state.transactions.find((t) => t.id === txId);
    openDoubleConfirm({
      title: 'Hapus Transaksi',
      message1: `Yakin ingin menghapus transaksi "${tx?.note || getCategoryLabel(tx?.type, tx?.category) || 'ini'}" (${formatIDR(tx?.amount || 0)})?`,
      confirmBtnText: 'Ya, Hapus Transaksi',
      onConfirm: () => {
        if (!Array.isArray(state.config.deletedTxIds)) state.config.deletedTxIds = [];
        state.config.deletedTxIds = [...new Set([...state.config.deletedTxIds, String(txId)])].slice(-150);
        state.transactions = state.transactions.filter((item) => item.id !== txId);
        saveState(); renderAll(); showToast('Transaksi dihapus.', 'success');
      },
    });
    return;
  }
  const addGoal = e.target.closest('[data-add-goal]');
  if (addGoal) {
    const g = state.goals.find((x) => x.id === addGoal.dataset.addGoal);
    if (g) { g.saved += 500000; saveState(); renderAll(); showToast(`+Rp 500.000 ke ${g.name}`, 'success'); }
    return;
  }
  const delGoal = e.target.closest('[data-del-goal]');
  if (delGoal) {
    const goalId = delGoal.dataset.delGoal;
    const g = state.goals.find((x) => x.id === goalId);
    openDoubleConfirm({
      title: 'Hapus Goal',
      message1: `Yakin ingin menghapus target tabungan "${g?.name || 'ini'}"?`,
      confirmBtnText: 'Ya, Hapus Goal',
      onConfirm: () => {
        state.goals = state.goals.filter((x) => x.id !== goalId);
        saveState(); renderAll(); showToast('Goal dihapus.', 'success');
      },
    });
    return;
  }
  const editItemBtn = e.target.closest('[data-edit-item]');
  if (editItemBtn) {
    openEditBudgetModal(editItemBtn.dataset.editItem);
    return;
  }
  const togglePaid = e.target.closest('[data-toggle-paid]');
  if (togglePaid) {
    const mk = $('monthFilter').value;
    if (!state.config.paidByMonth) state.config.paidByMonth = {};
    if (!state.config.paidByMonth[mk]) state.config.paidByMonth[mk] = {};
    state.config.paidByMonth[mk][togglePaid.dataset.togglePaid] = !state.config.paidByMonth[mk][togglePaid.dataset.togglePaid];
    saveState(); renderAll(); return;
  }
  const moveBtn = e.target.closest('[data-move-cat]');
  if (moveBtn) {
    const cats = [...getExpenseCategories()];
    const idx = cats.findIndex((c) => c.id === moveBtn.dataset.catId);
    const swap = moveBtn.dataset.moveCat === 'up' ? idx - 1 : idx + 1;
    if (idx >= 0 && swap >= 0 && swap < cats.length) {
      [cats[idx], cats[swap]] = [cats[swap], cats[idx]];
      state.config.expenseCategories = cats;
      saveState(); renderAll();
    }
    return;
  }
  const delCat = e.target.closest('[data-del-cat]');
  if (delCat) {
    const cats = getExpenseCategories();
    if (cats.length <= 1) return showToast('Minimal harus ada 1 pos.', 'error');
    const id = delCat.dataset.delCat;
    const targetCat = cats.find((c) => c.id === id);
    openDoubleConfirm({
      title: 'Hapus Pos Budget',
      message1: `Yakin ingin menghapus pos "${targetCat?.label || 'ini'}"?`,
      confirmBtnText: 'Ya, Hapus Pos',
      onConfirm: () => {
        state.config.expenseCategories = getExpenseCategories().filter((c) => c.id !== id);
        delete state.config.budgets[id];
        saveState(); renderAll(); showToast('Pos dihapus.', 'success');
      },
    });
    return;
  }
  const editWalletBtn = e.target.closest('[data-edit-wallet]');
  if (editWalletBtn) {
    openEditWalletModal(editWalletBtn.dataset.editWallet);
    return;
  }
  const delWallet = e.target.closest('[data-del-wallet]');
  if (delWallet) {
    if (state.wallets.length <= 1) return showToast('Minimal harus ada 1 dompet.', 'error');
    const walletId = delWallet.dataset.delWallet;
    const target = state.wallets.find((w) => w.id === walletId);
    openDoubleConfirm({
      title: 'Hapus Dompet',
      message1: `Yakin ingin menghapus dompet "${target?.name || 'ini'}"?`,
      confirmBtnText: 'Ya, Hapus Dompet',
      onConfirm: () => {
        state.wallets = state.wallets.filter((w) => w.id !== walletId);
        saveState(); populateWalletSelects(); renderAll(); showToast('Akun dihapus.', 'success');
      },
    });
  }
});

let dragCatId = null;
$('budgetPageInputs').addEventListener('dragstart', (e) => { dragCatId = e.target.closest('[data-cat-card]')?.dataset.catCard || null; });
$('budgetPageInputs').addEventListener('dragover', (e) => { if (dragCatId) e.preventDefault(); });
$('budgetPageInputs').addEventListener('drop', (e) => {
  const target = e.target.closest('[data-cat-card]');
  if (!dragCatId || !target || target.dataset.catCard === dragCatId) return;
  const cats = [...getExpenseCategories()];
  const from = cats.findIndex((c) => c.id === dragCatId);
  const to = cats.findIndex((c) => c.id === target.dataset.catCard);
  if (from >= 0 && to >= 0) {
    const [m] = cats.splice(from, 1);
    cats.splice(to, 0, m);
    state.config.expenseCategories = cats;
    saveState(); renderAll();
  }
  dragCatId = null;
});

$('addCategoryForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const label = $('newCatLabel').value.trim();
  if (!label) return;
  const id = `cat-${Date.now()}`;
  state.config.expenseCategories = [...getExpenseCategories(), { id, label, group: $('newCatGroup').value }];
  state.config.budgets[id] = parseRupiahInput($('newCatLimit').value);
  saveState(); renderAll();
  $('newCatLabel').value = ''; $('newCatLimit').value = '';
  showToast(`Pos "${label}" ditambahkan.`, 'success');
});

$('budgetPageForm').addEventListener('submit', (e) => {
  e.preventDefault();
  state.config.expenseCategories = getExpenseCategories().map((cat) => {
    const lbl = $('budgetPageInputs').querySelector(`[data-edit-label="${cat.id}"]`)?.value.trim() || cat.label;
    const grp = $('budgetPageInputs').querySelector(`[data-edit-group="${cat.id}"]`)?.value || cat.group;
    const lim = $('budgetPageInputs').querySelector(`[data-budget-cat="${cat.id}"]`)?.value;
    if (lim !== undefined) state.config.budgets[cat.id] = Math.max(0, parseRupiahInput(lim));
    return { ...cat, label: lbl, group: grp, isDebt: grp === 'debt' };
  });
  saveState(); renderAll(); showToast('Perubahan budget & urutan disimpan.', 'success');
});

$('goalForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const target = parseRupiahInput($('goalTarget').value);
  if (!target) return showToast('Target harus > 0.', 'error');
  state.goals.push({ id: `goal-${Date.now()}`, name: $('goalName').value.trim(), target, saved: 0 });
  saveState(); renderAll(); $('goalName').value = ''; $('goalTarget').value = '';
  showToast('Goal ditambahkan.', 'success');
});

$('accountForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('accName').value.trim();
  if (!name) return;
  state.wallets.push({ id: `w-${Date.now()}`, name, initialBalance: parseRupiahInput($('accInit').value) });
  saveState(); populateWalletSelects(); renderAll();
  $('accName').value = ''; $('accInit').value = '';
  showToast(`Akun "${name}" ditambahkan.`, 'success');
});

$('transferForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = parseRupiahInput($('trfAmount').value);
  if (!amount) return showToast('Masukkan nominal > 0.', 'error');
  if ($('trfFrom').value === $('trfTo').value) return showToast('Pilih dompet berbeda.', 'error');
  addTransaction({ date: todayISO(), type: 'transfer', category: 'transfer', amount, walletId: $('trfFrom').value, targetWalletId: $('trfTo').value, note: 'Transfer antar dompet' });
  $('trfAmount').value = '';
});

$('settingsForm').addEventListener('submit', (e) => {
  e.preventDefault();
  state.config.savingTargetPct = Math.max(5, Math.min(80, Number($('cfgSavingPct').value) || 20));
  state.config.emergencyTargetMonths = Math.max(1, Math.min(24, Number($('cfgEmergencyMonths').value) || 6));
  saveState(); renderAll(); showToast('Target disimpan.', 'success');
});

$('btnGsPull').addEventListener('click', () => { saveGSheetConfig($('gsUrl').value, $('gsToken').value); pullFromGSheet(false); });
$('btnGsPush').addEventListener('click', () => { saveGSheetConfig($('gsUrl').value, $('gsToken').value); pushToGSheet(false); });

$('btnExportCSV').addEventListener('click', () => {
  const rows = [['Tanggal', 'Tipe', 'Kategori', 'Dompet', 'Tujuan', 'Nominal', 'Catatan']];
  for (const tx of filterByMonth(state.transactions, $('monthFilter').value)) {
    rows.push([tx.date, tx.type, getCategoryLabel(tx.type, tx.category), tx.walletId, tx.targetWalletId || '', tx.amount, `"${String(tx.note || '').replaceAll('"', '""')}"`]);
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' }));
  a.download = `gemah-apps-${$('monthFilter').value || 'all'}.csv`;
  a.click();
});

$('btnBackupJSON').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  a.download = `gemah-apps-backup-${todayISO()}.json`;
  a.click();
});

$('btnResetSample').addEventListener('click', () => {
  openDoubleConfirm({
    title: 'Muat Data Contoh',
    message1: 'Semua transaksi, goal, dan pengaturan saat ini akan diganti dengan data contoh.',
    confirmWord: 'RESET',
    confirmBtnText: 'Ya, Muat Contoh',
    onConfirm: () => {
      state.transactions = buildSampleTransactions();
      state.config = structuredClone(DEFAULT_CONFIG);
      state.wallets = structuredClone(DEFAULT_WALLETS);
      state.goals = structuredClone(DEFAULT_GOALS);
      saveState(); populateWalletSelects(); renderAll(); showToast('Data contoh dimuat.', 'success');
    },
  });
});

let editingWalletId = null;
function openEditWalletModal(walletId) {
  const wallets = computeWalletBalances(state.wallets, state.transactions);
  const w = wallets.find((item) => item.id === walletId);
  if (!w) return;
  editingWalletId = walletId;
  $('ewName').value = w.name;
  $('ewBalance').value = formatThousands(Math.round(w.balance));
  if (!$('editWalletModal').open) $('editWalletModal').showModal();
}

$('closeEditWalletModal').addEventListener('click', () => $('editWalletModal').close());

$('editWalletForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!editingWalletId) return;
  const newName = $('ewName').value.trim();
  if (!newName) return;
  const desiredBalance = parseRupiahInput($('ewBalance').value);
  const computed = computeWalletBalances(state.wallets, state.transactions);
  const current = computed.find((w) => w.id === editingWalletId);
  const currentBalance = current ? current.balance : 0;
  state.wallets = state.wallets.map((w) => (
    w.id === editingWalletId
      ? { ...w, name: newName, initialBalance: (Number(w.initialBalance) || 0) + (desiredBalance - currentBalance) }
      : w
  ));
  saveState(); populateWalletSelects(); renderAll();
  $('editWalletModal').close();
  showToast(`Dompet "${newName}" diperbarui.`, 'success');
});

let doubleConfirmState = { confirmWord: 'HAPUS', onConfirm: null };

function openDoubleConfirm({ title, message1, confirmWord = 'HAPUS', confirmBtnText = 'Ya, Hapus', onConfirm }) {
  doubleConfirmState = { confirmWord: String(confirmWord).toUpperCase(), onConfirm };
  $('dcTitle').textContent = title;
  $('dcMessage1').textContent = message1;
  $('dcMessage2').innerHTML = `Ketik <b>${escapeHtml(doubleConfirmState.confirmWord)}</b> di bawah ini untuk konfirmasi akhir.`;
  $('resetConfirmInput').placeholder = `Ketik ${doubleConfirmState.confirmWord}`;
  $('resetConfirmInput').value = '';
  $('resetFinalBtn').textContent = confirmBtnText;
  $('resetFinalBtn').disabled = true;
  $('resetFinalBtn').style.opacity = '0.5';
  $('resetStep1').classList.remove('hidden');
  $('resetStep2').classList.add('hidden');
  if (!$('confirmResetModal').open) $('confirmResetModal').showModal();
}

$('closeConfirmResetModal').addEventListener('click', () => $('confirmResetModal').close());
$('resetCancelBtn1').addEventListener('click', () => $('confirmResetModal').close());
$('resetNextBtn').addEventListener('click', () => {
  $('resetStep1').classList.add('hidden');
  $('resetStep2').classList.remove('hidden');
  $('resetConfirmInput').focus();
});
$('resetBackBtn').addEventListener('click', () => {
  $('resetStep2').classList.add('hidden');
  $('resetStep1').classList.remove('hidden');
});
$('resetConfirmInput').addEventListener('input', (e) => {
  const ok = e.target.value.trim().toUpperCase() === doubleConfirmState.confirmWord;
  $('resetFinalBtn').disabled = !ok;
  $('resetFinalBtn').style.opacity = ok ? '1' : '0.5';
});
$('resetFinalBtn').addEventListener('click', () => {
  if ($('resetConfirmInput').value.trim().toUpperCase() !== doubleConfirmState.confirmWord) return;
  const cb = doubleConfirmState.onConfirm;
  $('confirmResetModal').close();
  if (typeof cb === 'function') cb();
});

$('btnClearData').addEventListener('click', () => {
  openDoubleConfirm({
    title: 'Konfirmasi Reset Data',
    message1: 'Semua catatan transaksi, goal, dan saldo dompet akan dihapus menjadi Rp 0. Pastikan sudah backup jika masih diperlukan.',
    confirmWord: 'HAPUS',
    confirmBtnText: 'Ya, Reset Rp 0',
    onConfirm: () => {
      state.transactions = [];
      state.goals = [];
      state.wallets = structuredClone(EMPTY_WALLETS);
      state.config.deletedTxIds = [];
      saveState(false);
      setPendingSync(true);
      pushToGSheet(true, { skipMerge: true });
      populateWalletSelects(); renderAll();
      showToast('Data direset ke Rp 0.', 'warning');
    },
  });
});
