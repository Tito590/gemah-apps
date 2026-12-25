export const CATEGORIES = {
  income: [
    { id: 'salary', label: 'Gaji Tetap', group: 'fixed' },
    { id: 'allowance', label: 'Tunjangan Rutin', group: 'fixed' },
    { id: 'freelance', label: 'Freelance / Proyek', group: 'variable' },
    { id: 'bonus', label: 'Bonus / Komisi / Lainnya', group: 'variable' },
  ],
  expense: [
    { id: 'housing', label: 'Sewa / KPR / Listrik / Air', group: 'needs' },
    { id: 'food', label: 'Makan & Kebutuhan Harian', group: 'needs' },
    { id: 'transport', label: 'Transportasi & Bensin', group: 'needs' },
    { id: 'debt', label: 'Cicilan Utang / Kartu Kredit', group: 'needs', isDebt: true },
    { id: 'lifestyle', label: 'Jajan, Kopi & Hiburan', group: 'wants' },
    { id: 'shopping', label: 'Belanja Non-Primer / Hobi', group: 'wants' },
    { id: 'social', label: 'Sedekah / Orang Tua / Sosial', group: 'social' },
    { id: 'sinking', label: 'Sinking Fund (Pajak / Servis)', group: 'sinking' },
  ],
  saving: [
    { id: 'emergency', label: 'Dana Darurat', group: 'emergency' },
    { id: 'investment', label: 'Investasi (Saham / Emas)', group: 'investment' },
    { id: 'goal', label: 'Tabungan Tujuan (Goals)', group: 'goal' },
  ],
};

export const DEFAULT_WALLETS = [
  { id: 'bank_main', name: 'Bank Utama', initialBalance: 4500000 },
  { id: 'bank_save', name: 'Rekening Tabungan', initialBalance: 18000000 },
  { id: 'ewallet', name: 'E-Wallet / QRIS', initialBalance: 850000 },
  { id: 'cash', name: 'Uang Tunai', initialBalance: 400000 },
];

export const DEFAULT_GOALS = [
  { id: 'goal-emergency', name: 'Dana Darurat (6 Bln)', target: 30000000, saved: 18000000 },
  { id: 'goal-laptop', name: 'Upgrade Gadget / Kerja', target: 12000000, saved: 4500000 },
  { id: 'goal-trip', name: 'Liburan Akhir Tahun', target: 8000000, saved: 2000000 },
];

export const DEFAULT_CONFIG = {
  savingTargetPct: 20,
  emergencyTargetMonths: 6,
  expenseCategories: CATEGORIES.expense,
  budgets: {
    housing: 2500000,
    food: 2000000,
    transport: 700000,
    debt: 1500000,
    lifestyle: 1000000,
    shopping: 750000,
    social: 600000,
    sinking: 500000,
  },
};

const EXPENSE_META = Object.fromEntries(CATEGORIES.expense.map((c) => [c.id, c]));
const INCOME_META = Object.fromEntries(CATEGORIES.income.map((c) => [c.id, c]));

export function formatIDR(amount) {
  const num = Number(amount) || 0;
  const sign = num < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(Math.round(num)).toLocaleString('id-ID')}`;
}

export function filterByMonth(transactions, monthKey) {
  if (!monthKey || monthKey === 'all') return transactions;
  return transactions.filter((t) => String(t.date || '').startsWith(monthKey));
}

export function calculateSummary(transactions, config = DEFAULT_CONFIG) {
  const expenseCats = config.expenseCategories?.length ? config.expenseCategories : CATEGORIES.expense;
  const expenseMeta = Object.fromEntries(expenseCats.map((c) => [c.id, c]));
  let fixedIncome = 0;
  let variableIncome = 0;
  let needsTotal = 0;
  let wantsTotal = 0;
  let socialTotal = 0;
  let sinkingTotal = 0;
  let totalDebtPayment = 0;
  let totalSaving = 0;
  let emergencyAdded = 0;

  for (const tx of transactions) {
    const amount = Math.max(0, Number(tx.amount) || 0);
    if (tx.type === 'income') {
      const meta = INCOME_META[tx.category];
      if (meta?.group === 'fixed') fixedIncome += amount;
      else variableIncome += amount;
    } else if (tx.type === 'expense') {
      const meta = expenseMeta[tx.category] || EXPENSE_META[tx.category];
      const group = meta?.group || 'wants';
      if (group === 'needs' || group === 'debt') needsTotal += amount;
      else if (group === 'social') socialTotal += amount;
      else if (group === 'sinking') sinkingTotal += amount;
      else wantsTotal += amount;
      if (meta?.isDebt || group === 'debt') totalDebtPayment += amount;
    } else if (tx.type === 'saving') {
      totalSaving += amount;
      if (tx.category === 'emergency') emergencyAdded += amount;
    }
  }

  const totalIncome = fixedIncome + variableIncome;
  const totalExpense = needsTotal + wantsTotal + socialTotal + sinkingTotal;
  const cashflow = totalIncome - totalExpense - totalSaving;
  const recommendedSaving = Math.round(totalIncome * ((Number(config.savingTargetPct) || 20) / 100));
  const savingGap = Math.max(0, recommendedSaving - totalSaving);

  // Safe-to-Spend: remaining income after actual expenses and target saving (or actual saving if higher).
  const reservedSaving = Math.max(totalSaving, recommendedSaving);
  const safeToSpend = totalIncome - totalExpense - reservedSaving;

  return {
    totalIncome,
    fixedIncome,
    variableIncome,
    totalExpense,
    needsTotal,
    wantsTotal,
    socialTotal,
    sinkingTotal,
    totalDebtPayment,
    totalSaving,
    emergencyAdded,
    cashflow,
    recommendedSaving,
    savingGap,
    safeToSpend,
  };
}

export function evaluateFinancialHealth(summary, totalEmergencyFund, config = DEFAULT_CONFIG) {
  const { totalIncome, totalExpense, needsTotal, wantsTotal, totalDebtPayment, totalSaving, cashflow } = summary;

  if (totalIncome <= 0) {
    return {
      status: 'BELUM ADA DATA',
      level: 'neutral',
      score: 0,
      ratios: { savingRatio: 0, debtRatio: 0, needsRatio: 0, wantsRatio: 0, emergencyRunwayMonths: 0 },
      insights: ['Catat pemasukan bulan ini untuk melihat analisis kesehatan keuangan.'],
    };
  }

  const savingRatio = (totalSaving / totalIncome) * 100;
  const debtRatio = (totalDebtPayment / totalIncome) * 100;
  const needsRatio = (needsTotal / totalIncome) * 100;
  const wantsRatio = (wantsTotal / totalIncome) * 100;
  const hasExpenseBaseline = needsTotal > 0 || totalExpense > 0;
  const monthlyBaseline = hasExpenseBaseline ? Math.max(needsTotal, totalExpense * 0.6) : 0;
  const emergencyRunwayMonths = monthlyBaseline > 0 ? totalEmergencyFund / monthlyBaseline : null;

  const insights = [];
  let criticalFlags = 0;
  let warningFlags = 0;

  if (cashflow < 0) {
    criticalFlags += 1;
    insights.push(`Arus kas defisit ${formatIDR(cashflow)} (pengeluaran + saving melebihi pemasukan).`);
  }

  if (debtRatio > 35) {
    criticalFlags += 1;
    insights.push(`Rasio cicilan ${debtRatio.toFixed(1)}% terlalu tinggi (batas aman <= 30%).`);
  } else if (debtRatio > 30) {
    warningFlags += 1;
    insights.push(`Rasio cicilan ${debtRatio.toFixed(1)}% mendekati batas atas 30%.`);
  }

  const targetSave = Number(config.savingTargetPct) || 20;
  if (savingRatio === 0) {
    warningFlags += 1;
    insights.push(`Belum ada alokasi saving bulan ini (target minimal ${targetSave}%).`);
  } else if (savingRatio < targetSave) {
    warningFlags += 1;
    insights.push(`Saving baru ${savingRatio.toFixed(1)}%, kurang ${formatIDR(summary.savingGap)} dari target ${targetSave}%.`);
  }

  if (wantsRatio > 30) {
    warningFlags += 1;
    insights.push(`Pos gaya hidup ${wantsRatio.toFixed(1)}% melebihi batas ideal 30%.`);
  }

  const targetMonths = Number(config.emergencyTargetMonths) || 6;
  if (emergencyRunwayMonths !== null && emergencyRunwayMonths < 3) {
    warningFlags += 1;
    insights.push(`Dana darurat baru cukup ${emergencyRunwayMonths.toFixed(1)} bulan (ideal ${targetMonths} bulan).`);
  }

  let status = 'SEHAT';
  let level = 'healthy';
  if (criticalFlags > 0) {
    status = 'KRITIS';
    level = 'critical';
  } else if (warningFlags > 0) {
    status = 'WASPADA';
    level = 'warning';
  }

  if (insights.length === 0) {
    insights.push('Arus kas positif, saving memenuhi target, dan rasio utang dalam batas aman.');
  }

  // Score 0-100 weighted across cashflow, saving, debt, emergency fund.
  let score = 100;
  if (cashflow < 0) score -= 35;
  if (savingRatio < targetSave) score -= Math.min(25, (targetSave - savingRatio) * 1.2);
  if (debtRatio > 30) score -= Math.min(25, (debtRatio - 30) * 1.5);
  if (wantsRatio > 30) score -= Math.min(10, wantsRatio - 30);
  if (emergencyRunwayMonths !== null && emergencyRunwayMonths < targetMonths) score -= Math.min(15, (targetMonths - emergencyRunwayMonths) * 2.5);
  score = Math.max(0, Math.min(100, Math.round(score)));

  return {
    status,
    level,
    score,
    ratios: {
      savingRatio: Number(savingRatio.toFixed(1)),
      debtRatio: Number(debtRatio.toFixed(1)),
      needsRatio: Number(needsRatio.toFixed(1)),
      wantsRatio: Number(wantsRatio.toFixed(1)),
      emergencyRunwayMonths: emergencyRunwayMonths === null ? null : Number(emergencyRunwayMonths.toFixed(1)),
    },
    insights,
  };
}

export function computeWalletBalances(wallets, allTransactions) {
  const map = Object.fromEntries(wallets.map((w) => [w.id, { ...w, balance: Number(w.initialBalance) || 0 }]));
  for (const tx of allTransactions) {
    const amount = Number(tx.amount) || 0;
    if (tx.type === 'income' && map[tx.walletId]) {
      map[tx.walletId].balance += amount;
    } else if ((tx.type === 'expense' || tx.type === 'saving') && map[tx.walletId]) {
      map[tx.walletId].balance -= amount;
      if (tx.type === 'saving' && tx.targetWalletId && map[tx.targetWalletId]) {
        map[tx.targetWalletId].balance += amount;
      }
    } else if (tx.type === 'transfer') {
      if (map[tx.walletId]) map[tx.walletId].balance -= amount;
      if (tx.targetWalletId && map[tx.targetWalletId]) map[tx.targetWalletId].balance += amount;
    }
  }
  return Object.values(map);
}

export function computeCategoryBudgets(monthTransactions, budgets = DEFAULT_CONFIG.budgets, expenseCategories = CATEGORIES.expense) {
  const spentByCat = {};
  for (const tx of monthTransactions) {
    if (tx.type !== 'expense') continue;
    spentByCat[tx.category] = (spentByCat[tx.category] || 0) + (Number(tx.amount) || 0);
  }

  return expenseCategories.map((cat) => {
    const limit = Number(budgets[cat.id]) || 0;
    const spent = spentByCat[cat.id] || 0;
    const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
    const state = pct > 100 ? 'over' : pct >= 80 ? 'warning' : 'ok';
    return { ...cat, limit, spent, pct, state };
  });
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function computeMonthlySeries(allTransactions, endMonthKey, count = 6) {
  const [yStr, mStr] = String(endMonthKey || '2026-12').split('-');
  const endYear = Number(yStr) || 2026;
  const endMonth = Number(mStr) || 12;

  const series = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(endYear, endMonth - 1 - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = SHORT_MONTHS[d.getMonth()];
    const txs = filterByMonth(allTransactions, key);
    let income = 0;
    let spending = 0;
    let saving = 0;
    for (const tx of txs) {
      const amt = Math.max(0, Number(tx.amount) || 0);
      if (tx.type === 'income') income += amt;
      else if (tx.type === 'expense') spending += amt;
      else if (tx.type === 'saving') saving += amt;
    }
    const netSaved = saving > 0 ? saving : Math.max(0, income - spending);
    series.push({ key, label, income, spending, saved: netSaved });
  }
  return series;
}

const IGNORE_RECEIPT_KEYWORDS = /\b(subtotal|sub\s*total|total|grand\s*total|tunai|cash|kembali|kembalian|change|ppn|tax|pajak|diskon|discount|potongan|hemat|bayar|debit|kredit|qris|ovo|gopay|dana|shopeepay|bca|bri|mandiri|bni|anda\s+hemat)\b/i;
const HEADER_SKIP_KEYWORDS = /\b(indomaret|alfamart|alfamidi|superindo|hypermart|transmart|kasir|struk|nota|npwp|telp|fax|terima\s*kasih|thank\s*you|selamat\s*datang|jl\.|jalan|kec\.|kab\.|kota|ig:|wa:)\b/i;

function normalizeReceiptLine(raw) {
  let s = String(raw || '').trim();
  // Strip trailing receipt symbols like ",-", "*", "(T)" first so digits sit at end of line
  s = s.replace(/(?:,-|\/-|\*+|\([A-Za-z]\))+$/g, '').trim();
  // Strip trailing decimals like ",00" or ".00" after thousands
  s = s.replace(/(\d{1,3}(?:[.,]\d{3}|\s+\d{3})+)[.,]00\b/g, '$1');
  // Join OCR-broken thousands like "25. 000" or "25 000" -> "25.000"
  s = s.replace(/(\d)[.,]\s+(\d{3})\b/g, '$1.$2');
  s = s.replace(/(\d{1,3})\s+(\d{3})(?=\s|$)/g, '$1.$2');
  return s;
}

export function parseReceiptText(rawText) {
  const lines = String(rawText || '').split(/\r?\n/).map(normalizeReceiptLine).filter(Boolean);
  const items = [];
  let detectedTotal = 0;
  let pendingName = '';

  for (const line of lines) {
    // Skip dates/times/phones/long IDs that aren't prices
    if (/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/.test(line) && !/total/i.test(line)) continue;

    // Match trailing price like 25.000, 25,000, Rp25.000, 25000
    const m = line.match(/^(.*?)(?:\s+|[=:]\s*|rp\.?\s*)(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{4,})$/i);
    if (!m) {
      // Save potential multi-line item name (e.g. Indomaret/Alfamart: name on line 1, qty+price on line 2)
      if (/[A-Za-z]{2,}/.test(line) && !IGNORE_RECEIPT_KEYWORDS.test(line) && !HEADER_SKIP_KEYWORDS.test(line)) {
        pendingName = line.replace(/^[\d\sxX*.-]+(?=[A-Za-z])/, '').trim();
      } else {
        pendingName = '';
      }
      continue;
    }

    let rawName = m[1].replace(/^[\d\sxX*@.-]+(?=[A-Za-z])/, '').replace(/[=:*@]+$/g, '').trim();
    const amount = Number(m[2].replace(/[.,]/g, '')) || 0;
    if (amount <= 0 || amount > 10000000000) continue;

    if (/\b(total|subtotal|sub\s*total)\b/i.test(line)) {
      if (!/sub\s*total/i.test(line) || detectedTotal === 0) detectedTotal = amount;
      pendingName = '';
      continue;
    }
    if (IGNORE_RECEIPT_KEYWORDS.test(line)) {
      pendingName = '';
      continue;
    }

    // If line is qty/unit/price only (e.g. "4.000 Kg X 12.500" or "2 x 12.500 ="), use pendingName
    const isQtyOnly = /^[\d\s.,xX*@=+-]+(?:kg|gr|g|pcs|box|klg|btl|ltr|l|pack|unit)?(?:\s*[xX*@=+-]\s*[\d.,]+)*$/i.test(m[1].trim());
    if ((rawName.length < 2 || isQtyOnly) && pendingName.length >= 2) {
      rawName = pendingName;
    }
    pendingName = '';

    if (rawName.length < 2 || !/[A-Za-z]/.test(rawName)) continue;

    items.push({ name: rawName, amount });
  }

  const sumItems = items.reduce((a, it) => a + it.amount, 0);
  return {
    items,
    total: detectedTotal > 0 ? detectedTotal : sumItems,
  };
}

export function mergeTransactionsById(localTxs = [], remoteTxs = [], deletedIds = []) {
  const deleted = new Set((deletedIds || []).map(String));
  const byId = new Map();
  for (const tx of remoteTxs) {
    if (tx && tx.id && !deleted.has(String(tx.id))) byId.set(String(tx.id), tx);
  }
  for (const tx of localTxs) {
    if (tx && tx.id && !deleted.has(String(tx.id))) byId.set(String(tx.id), tx);
  }
  return Array.from(byId.values());
}
