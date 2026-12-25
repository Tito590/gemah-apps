import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSummary,
  evaluateFinancialHealth,
  computeWalletBalances,
  computeCategoryBudgets,
  computeMonthlySeries,
  mergeTransactionsById,
  parseReceiptText,
  DEFAULT_CONFIG,
  DEFAULT_WALLETS,
} from './finance.js';

test('calculateSummary computes income, expense, saving recommendation, and safeToSpend', () => {
  const txs = [
    { type: 'income', category: 'salary', amount: 10000000, walletId: 'bank_main' },
    { type: 'expense', category: 'food', amount: 2000000, walletId: 'ewallet' },
    { type: 'expense', category: 'debt', amount: 1500000, walletId: 'bank_main' },
    { type: 'expense', category: 'lifestyle', amount: 1000000, walletId: 'ewallet' },
    { type: 'saving', category: 'emergency', amount: 2000000, walletId: 'bank_main', targetWalletId: 'bank_save' },
  ];
  const s = calculateSummary(txs, DEFAULT_CONFIG);
  assert.equal(s.totalIncome, 10000000);
  assert.equal(s.totalExpense, 4500000);
  assert.equal(s.totalSaving, 2000000);
  assert.equal(s.recommendedSaving, 2000000);
  assert.equal(s.savingGap, 0);
  assert.equal(s.cashflow, 3500000);
  assert.equal(s.safeToSpend, 3500000);
});

test('evaluateFinancialHealth flags SEHAT when ratios and emergency fund are healthy', () => {
  const summary = {
    totalIncome: 10000000,
    totalExpense: 5000000,
    needsTotal: 3500000,
    wantsTotal: 1500000,
    totalDebtPayment: 1000000,
    totalSaving: 2500000,
    savingGap: 0,
    cashflow: 2500000,
  };
  const health = evaluateFinancialHealth(summary, 25000000, DEFAULT_CONFIG);
  assert.equal(health.status, 'SEHAT');
  assert.equal(health.level, 'healthy');
  assert.ok(health.score >= 90);
});

test('evaluateFinancialHealth flags KRITIS on negative cashflow or zero saving', () => {
  const summary = {
    totalIncome: 5000000,
    totalExpense: 5500000,
    needsTotal: 3500000,
    wantsTotal: 2000000,
    totalDebtPayment: 2000000,
    totalSaving: 0,
    savingGap: 1000000,
    cashflow: -500000,
  };
  const health = evaluateFinancialHealth(summary, 1000000, DEFAULT_CONFIG);
  assert.equal(health.status, 'KRITIS');
  assert.equal(health.level, 'critical');
});

test('computeWalletBalances moves saving from source wallet to target wallet', () => {
  const txs = [
    { type: 'income', category: 'salary', amount: 5000000, walletId: 'bank_main' },
    { type: 'saving', category: 'emergency', amount: 1000000, walletId: 'bank_main', targetWalletId: 'bank_save' },
  ];
  const wallets = computeWalletBalances(DEFAULT_WALLETS, txs);
  const main = wallets.find((w) => w.id === 'bank_main');
  const save = wallets.find((w) => w.id === 'bank_save');
  assert.equal(main.balance, 8500000);
  assert.equal(save.balance, 19000000);
});

test('computeCategoryBudgets marks >=80% warning and >100% over', () => {
  const txs = [
    { type: 'expense', category: 'food', amount: 1700000 },
    { type: 'expense', category: 'lifestyle', amount: 1200000 },
  ];
  const budgets = computeCategoryBudgets(txs, DEFAULT_CONFIG.budgets);
  const food = budgets.find((b) => b.id === 'food');
  const lifestyle = budgets.find((b) => b.id === 'lifestyle');
  assert.equal(food.state, 'warning');
  assert.equal(lifestyle.state, 'over');
});

test('computeMonthlySeries returns 6 ordered months ending at target month', () => {
  const txs = [
    { date: '2026-10-05', type: 'income', amount: 8000000 },
    { date: '2026-10-10', type: 'expense', amount: 4000000 },
    { date: '2026-12-01', type: 'income', amount: 9000000 },
    { date: '2026-12-03', type: 'saving', amount: 2500000 },
  ];
  const series = computeMonthlySeries(txs, '2026-12', 6);
  assert.equal(series.length, 6);
  assert.equal(series[0].key, '2026-07');
  assert.equal(series[3].income, 8000000);
  assert.equal(series[3].spending, 4000000);
  assert.equal(series[5].key, '2026-12');
  assert.equal(series[5].saved, 2500000);
});

test('computeCategoryBudgets supports custom expenseCategories', () => {
  const customCats = [{ id: 'pet', label: 'Peliharaan', group: 'wants' }];
  const txs = [{ type: 'expense', category: 'pet', amount: 300000 }];
  const res = computeCategoryBudgets(txs, { pet: 500000 }, customCats);
  assert.equal(res.length, 1);
  assert.equal(res[0].label, 'Peliharaan');
  assert.equal(res[0].pct, 60);
});

test('parseReceiptText extracts item lines and total while ignoring tunai/kembali', () => {
  const sample = `
    INDOMARET
    Kopi Susu Gula Aren 25.000
    Roti Coklat Rp 14.500
    SUBTOTAL 39.500
    TOTAL 39.500
    TUNAI 50.000
    KEMBALI 10.500
  `;
  const parsed = parseReceiptText(sample);
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items[0].name, 'Kopi Susu Gula Aren');
  assert.equal(parsed.items[0].amount, 25000);
  assert.equal(parsed.items[1].amount, 14500);
  assert.equal(parsed.total, 39500);
});

test('evaluateFinancialHealth returns null emergencyRunwayMonths when expense is 0', () => {
  const summary = {
    totalIncome: 893596,
    totalExpense: 0,
    needsTotal: 0,
    wantsTotal: 0,
    totalDebtPayment: 0,
    totalSaving: 242620,
    savingGap: 0,
    cashflow: 650976,
  };
  const health = evaluateFinancialHealth(summary, 242620, DEFAULT_CONFIG);
  assert.equal(health.ratios.emergencyRunwayMonths, null);
});

test('parseReceiptText handles multi-line minimarket items, spaced digits, and trailing decimals', () => {
  const sample = `
    ALFAMART JL MERDEKA
    17/12/2026 19:10
    AQUA 600ML
    2 x 4.000 = 8.000,00
    ROTI TAWAR 18 500,-
    SUSU UHT Rp 14. 500*
    TOTAL 41.000,00
  `;
  const parsed = parseReceiptText(sample);
  assert.equal(parsed.items.length, 3);
  assert.equal(parsed.items[0].name, 'AQUA 600ML');
  assert.equal(parsed.items[0].amount, 8000);
  assert.equal(parsed.items[1].name, 'ROTI TAWAR');
  assert.equal(parsed.items[1].amount, 18500);
  assert.equal(parsed.items[2].name, 'SUSU UHT');
  assert.equal(parsed.items[2].amount, 14500);
  assert.equal(parsed.total, 41000);
});

test('parseReceiptText handles wholesale 2-line unit format and Subtotal fallback', () => {
  const sample = `
    TOKO ABANG
    Beras
    4.000 Kg X 12.500   Rp.   50.000.000
    Minyak Goreng
    1600 Kg X 27.500   Rp.   44.000.000
    Subtotal   Rp.   200.000.000
    Bayar      Rp.   200.000.000
  `;
  const parsed = parseReceiptText(sample);
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items[0].name, 'Beras');
  assert.equal(parsed.items[0].amount, 50000000);
  assert.equal(parsed.items[1].name, 'Minyak Goreng');
  assert.equal(parsed.items[1].amount, 44000000);
  assert.equal(parsed.total, 200000000);
});

test('mergeTransactionsById preserves unsynced local transactions when remote is older', () => {
  const remote = [
    { id: 'tx-1', date: '2026-12-20', type: 'income', amount: 1000000 },
  ];
  const local = [
    { id: 'tx-1', date: '2026-12-20', type: 'income', amount: 1000000 },
    { id: 'tx-2', date: '2026-12-24', type: 'expense', amount: 50000, note: 'Belum tersync' },
  ];
  const merged = mergeTransactionsById(local, remote);
  assert.equal(merged.length, 2);
  assert.equal(merged[1].id, 'tx-2');
  assert.equal(merged[1].amount, 50000);
});

test('mergeTransactionsById merges two devices and respects deletedIds tombstones', () => {
  const iphone = [{ id: 'tx-ip', date: '2026-12-25', type: 'expense', amount: 25000 }];
  const laptop = [
    { id: 'tx-lp', date: '2026-12-25', type: 'income', amount: 500000 },
    { id: 'tx-del', date: '2026-12-24', type: 'expense', amount: 10000 },
  ];
  const merged = mergeTransactionsById(iphone, laptop, ['tx-del']);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged.map((t) => t.id).sort(), ['tx-ip', 'tx-lp']);
});
