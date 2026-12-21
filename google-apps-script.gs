// Tempel script ini di Google Sheets: Extensions -> Apps Script -> Save -> Deploy -> Web App
// Set: Execute as = Me | Who has access = Anyone
// PENTING: Tidak perlu klik "Run" pada doGet/doPost. Jika ingin tes manual, pilih fungsi "setupSheets" lalu klik Run.

const SECRET_TOKEN = 'aura-secret-2026';
const SPREADSHEET_ID = ''; // Kosongkan jika script dibuka dari Extensions -> Apps Script di dalam Google Sheets
const GEMINI_API_KEY = ''; // Tempel API Key Gemini dari https://aistudio.google.com/apikey di sini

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

  const tz = ss.getSpreadsheetTimeZone() || 'Asia/Jakarta';
  const transactions = readRows(txSheet).map((t) => {
    let dateStr = t.date;
    if (Object.prototype.toString.call(t.date) === '[object Date]' && !isNaN(t.date.getTime())) {
      dateStr = Utilities.formatDate(t.date, tz, 'yyyy-MM-dd');
    } else if (typeof t.date === 'string' && t.date.indexOf('T') !== -1) {
      const parsed = new Date(t.date);
      if (!isNaN(parsed.getTime())) dateStr = Utilities.formatDate(parsed, tz, 'yyyy-MM-dd');
    }
    return {
      ...t,
      date: String(dateStr || ''),
      amount: Number(t.amount) || 0,
      targetWalletId: t.targetWalletId || undefined,
    };
  });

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

  if (body.action === 'scan_receipt') {
    return scanReceiptWithGemini(body.imageBase64, body.mimeType);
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

function scanReceiptWithGemini(imageBase64, mimeType) {
  const apiKey = GEMINI_API_KEY || PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) {
    return jsonResponse({ ok: false, error: 'GEMINI_API_KEY belum diisi di Apps Script' });
  }
  if (!imageBase64) {
    return jsonResponse({ ok: false, error: 'Gambar struk kosong' });
  }

  const models = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
  const prompt = [
    'Baca struk/nota belanja Indonesia pada gambar ini (termasuk tulisan tangan, struk minimarket, grosir, atau screenshot).',
    'Ekstrak semua item belanja dan total akhirnya dalam Rupiah (angka bulat tanpa titik/koma).',
    'Jangan masukkan baris subtotal, total, tunai, bayar, kembalian, atau diskon sebagai item belanja.',
    'Jika tidak ada baris bertuliskan Total, gunakan angka Subtotal atau Bayar sebagai total.',
    'Balas HANYA JSON valid dengan format:',
    '{"items":[{"name":"Nama Item","amount":15000}],"total":15000}',
  ].join(' ');

  const payload = {
    contents: [{
      parts: [
        { text: prompt },
        { inline_data: { mime_type: mimeType || 'image/jpeg', data: imageBase64 } },
      ],
    }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
    },
  };

  try {
    let raw = '';
    let lastErr = '';
    for (let i = 0; i < models.length; i += 1) {
      const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent?key=' + encodeURIComponent(apiKey);
      const res = UrlFetchApp.fetch(endpoint, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(payload),
        muteHttpExceptions: true,
      });
      const code = res.getResponseCode();
      raw = res.getContentText();
      if (code >= 200 && code < 300) {
        lastErr = '';
        break;
      }
      lastErr = 'Gemini HTTP ' + code + ' (' + models[i] + '): ' + raw.slice(0, 180);
      if (code !== 404) break;
    }
    if (lastErr) {
      return jsonResponse({ ok: false, error: lastErr });
    }
    const json = JSON.parse(raw);
    const text = json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts && json.candidates[0].content.parts[0]
      ? json.candidates[0].content.parts[0].text
      : '';
    const cleaned = String(text).replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    const items = Array.isArray(parsed.items)
      ? parsed.items
        .map((it) => ({ name: String(it.name || '').trim(), amount: Math.round(Number(it.amount) || 0) }))
        .filter((it) => it.name && it.amount > 0)
      : [];
    const sum = items.reduce((a, it) => a + it.amount, 0);
    const total = Math.round(Number(parsed.total) || 0) || sum;
    return jsonResponse({ ok: true, items, total });
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Gagal proses Gemini: ' + err.message });
  }
}
