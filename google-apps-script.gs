// Tempel script ini di Google Sheets: Extensions -> Apps Script -> Save -> Deploy -> Web App
// Set: Execute as = Me | Who has access = Anyone
// PENTING: Tidak perlu klik "Run" pada doGet/doPost. Jika ingin tes manual, pilih fungsi "setupSheets" lalu klik Run.

const SECRET_TOKEN = 'aura-secret-2026';
const SPREADSHEET_ID = ''; // Kosongkan jika script dibuka dari Extensions -> Apps Script di dalam Google Sheets

function getSpreadsheet() {
  const ss = SPREADSHEET_ID
    ? SpreadsheetApp.openById(SPREADSHEET_ID)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet tidak ditemukan. Buka script lewat Extensions -> Apps Script di dalam Google Sheets, atau isi SPREADSHEET_ID.');
  }
  return ss;
}

function setupSheets() {
  const ss = getSpreadsheet();
  getOrCreateSheet(ss, 'Transactions', ['id', 'date', 'type', 'category', 'amount', 'walletId', 'targetWalletId', 'note']);
  getOrCreateSheet(ss, 'Wallets', ['id', 'name', 'initialBalance']);
  getOrCreateSheet(ss, 'Goals', ['id', 'name', 'target', 'saved']);
  getOrCreateSheet(ss, 'Config', ['key', 'value']);
  return 'Semua sheet berhasil disiapkan!';
}

function getOrCreateSheet(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  }
  return sheet;
}

function readRows(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const headers = values[0];
  return values.slice(1).map((row) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = row[i];
    });
    return obj;
  });
}

function writeRows(sheet, headers, items) {
  sheet.clearContents();
  sheet.appendRow(headers);
  if (!items || items.length === 0) return;
  const rows = items.map((item) => headers.map((h) => (item[h] !== undefined ? item[h] : '')));
  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const token = e && e.parameter ? e.parameter.token : '';
  if (SECRET_TOKEN && token !== SECRET_TOKEN) {
    return jsonResponse({ ok: false, error: 'Token tidak valid' });
  }

  const ss = getSpreadsheet();
  const txSheet = getOrCreateSheet(ss, 'Transactions', ['id', 'date', 'type', 'category', 'amount', 'walletId', 'targetWalletId', 'note']);
  const walletSheet = getOrCreateSheet(ss, 'Wallets', ['id', 'name', 'initialBalance']);
  const goalSheet = getOrCreateSheet(ss, 'Goals', ['id', 'name', 'target', 'saved']);
  const cfgSheet = getOrCreateSheet(ss, 'Config', ['key', 'value']);

  const transactions = readRows(txSheet).map((t) => ({
    ...t,
    amount: Number(t.amount) || 0,
    targetWalletId: t.targetWalletId || undefined,
  }));

  const wallets = readRows(walletSheet).map((w) => ({
    ...w,
    initialBalance: Number(w.initialBalance) || 0,
  }));

  const goals = readRows(goalSheet).map((g) => ({
    ...g,
    target: Number(g.target) || 0,
    saved: Number(g.saved) || 0,
  }));

  let config = null;
  const cfgRows = readRows(cfgSheet);
  const cfgEntry = cfgRows.find((r) => r.key === 'config_json');
  if (cfgEntry && cfgEntry.value) {
    try {
      config = JSON.parse(cfgEntry.value);
    } catch (err) {
      config = null;
    }
  }

  return jsonResponse({ ok: true, transactions, wallets, goals, config });
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Payload JSON tidak valid' });
  }

  if (SECRET_TOKEN && body.token !== SECRET_TOKEN) {
    return jsonResponse({ ok: false, error: 'Token tidak valid' });
  }

  const ss = getSpreadsheet();
  const txSheet = getOrCreateSheet(ss, 'Transactions', ['id', 'date', 'type', 'category', 'amount', 'walletId', 'targetWalletId', 'note']);
  const walletSheet = getOrCreateSheet(ss, 'Wallets', ['id', 'name', 'initialBalance']);
  const goalSheet = getOrCreateSheet(ss, 'Goals', ['id', 'name', 'target', 'saved']);
  const cfgSheet = getOrCreateSheet(ss, 'Config', ['key', 'value']);

  writeRows(txSheet, ['id', 'date', 'type', 'category', 'amount', 'walletId', 'targetWalletId', 'note'], body.transactions || []);
  writeRows(walletSheet, ['id', 'name', 'initialBalance'], body.wallets || []);
  writeRows(goalSheet, ['id', 'name', 'target', 'saved'], body.goals || []);
  writeRows(cfgSheet, ['key', 'value'], [{ key: 'config_json', value: JSON.stringify(body.config || {}) }]);

  return jsonResponse({ ok: true, syncedAt: new Date().toISOString() });
}
