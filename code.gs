/**
 * Catalyst - Backend Google Apps Script
 *
 * Endpoint Web App untuk:
 * 1. Menerima POST transaksi dari aplikasi Android
 * 2. Menulis ke Sheet "Transaksi"
 * 3. Mengirim notifikasi ke Telegram (token & chat_id dari payload Android,
 *    fallback ke Script Properties untuk kompat lama)
 * 4. Endpoint list untuk pull data saat install ulang / ganti HP
 * 5. Endpoint transfer (action: "transfer") untuk pindah saldo antar akun
 *
 * Deploy: Deploy > New deployment > Web app
 *   - Execute as: Me
 *   - Who has access: Anyone
 *
 * Skema kolom Sheet "Transaksi":
 *   A Tanggal | B Tipe | C Kategori | D Merchant | E Deskripsi
 *   F Jumlah  | G Sumber | H ID | I Akun | J Jam
 */

const SHEET_NAME = 'Transaksi';
const HEADERS = ['Tanggal', 'Tipe', 'Kategori', 'Merchant', 'Deskripsi', 'Jumlah', 'Sumber', 'ID', 'Akun', 'Jam', 'FotoID'];

const BUDGET_SHEET = 'Budgets';
const BUDGET_HEADERS = ['ID', 'Kategori', 'Bulan', 'Limit', 'Aktif', 'UpdatedAt'];

const GOAL_SHEET = 'Goals';
const GOAL_HEADERS = ['ID', 'Nama', 'Target', 'Deadline', 'AlokasiBulanan', 'AutoDebit', 'Terkumpul', 'AkunSumber', 'AkunGoal', 'Aktif', 'UpdatedAt'];

const RECURRING_SHEET = 'Recurring';
const RECURRING_HEADERS = ['ID', 'Tipe', 'Kategori', 'Merchant', 'Deskripsi', 'Jumlah', 'Akun', 'Frekuensi', 'TglBulan', 'HariMinggu', 'BulanTahun', 'MulaiTgl', 'SelesaiTgl', 'Aktif', 'NextRun', 'UpdatedAt'];

const DEBT_SHEET = 'Hutang';
const DEBT_HEADERS = ['ID', 'Tipe', 'Pihak', 'Jumlah', 'Dibayar', 'Sisa', 'Tanggal', 'JatuhTempo', 'Akun', 'Catatan', 'Lunas', 'UpdatedAt'];

const DEBT_PAYMENT_SHEET = 'RiwayatHutang';
const DEBT_PAYMENT_HEADERS = ['ID', 'DebtID', 'Tipe', 'Pihak', 'Jumlah', 'Tanggal', 'Jam', 'Akun', 'Catatan', 'LinkedTxID', 'UpdatedAt'];

const ENVELOPE_SHEET = 'AmplopResepsi';
const ENVELOPE_HEADERS = ['ID', 'Nama', 'Alamat', 'Nominal', 'Tanggal', 'Jam', 'Catatan', 'UpdatedAt', 'SudahDibalas', 'TanggalBalas', 'RefKadoID'];

const GIFT_SHEET = 'KadoDiberikan';
const GIFT_HEADERS = ['ID', 'NamaPenerima', 'Alamat', 'Acara', 'Jenis', 'Nominal', 'DetailKado', 'Tanggal', 'Jam', 'Catatan', 'StatusBalas', 'RefAmplopID', 'UpdatedAt'];

const CRYPTO_SHEET = 'Crypto';
const CRYPTO_HEADERS = ['ID', 'CoinID', 'Symbol', 'Nama', 'Jumlah', 'HargaBeliIDR', 'Catatan', 'TargetNaikIDR', 'TargetTurunIDR', 'AlertAktif', 'UpdatedAt'];

const POCKET_SHEET = 'KantongBank';
const POCKET_HEADERS = ['ID', 'Bank', 'NamaKantong', 'Tipe', 'Ikon', 'BungaPA', 'PajakPersen', 'TglBunga', 'AutoBunga', 'BungaTerakhir', 'AutoDebitAktif', 'AutoDebitNominal', 'AutoDebitTgl', 'AutoDebitSumber', 'AutoDebitTerakhir', 'Target', 'AutoRouteCashback', 'Aktif', 'UpdatedAt'];

const DEPOSIT_SHEET = 'Deposito';
const DEPOSIT_HEADERS = ['ID', 'Bank', 'Judul', 'RekeningSumber', 'Pokok', 'BungaPA', 'PajakPersen', 'TenorHari', 'TenorLabel', 'TglMulai', 'JatuhTempo', 'ModeRollover', 'Status', 'TotalBungaBersih', 'UpdatedAt'];

const BUSINESS_SHEET = 'TransaksiBisnis';
const BUSINESS_HEADERS = ['ID', 'Tanggal', 'Jam', 'Jenis', 'Kategori', 'Deskripsi', 'Pihak', 'Jumlah', 'AkunKas', 'Sumber', 'UpdatedAt'];

const CREDIT_CARD_SHEET = 'KartuKredit';
const CREDIT_CARD_HEADERS = ['ID', 'Nama', 'Penerbit', 'Tipe', 'EmpatDigit', 'Limit', 'TglCetak', 'TglJatuhTempo', 'AkunTerkait', 'WarnaHex', 'Aktif', 'UpdatedAt'];

const CREDIT_INSTALLMENT_SHEET = 'CicilanKredit';
const CREDIT_INSTALLMENT_HEADERS = ['ID', 'CardID', 'Judul', 'TotalNominal', 'TenorBulan', 'SudahBayarBulan', 'CicilanBulanan', 'BungaBulanan', 'TglMulai', 'Catatan', 'Aktif', 'UpdatedAt'];

const RECEIPT_DRIVE_FOLDER = 'Catalyst Struk';

const STREAK_NO_SPEND_PROP = 'STREAK_NO_SPEND_DATES';
const ACCOUNT_PREFS_PROP = 'ACCOUNT_LAYOUT_PREFS';
const DEFAULT_MONEY_ORDER = ['debt', 'credit', 'vault', 'crypto', 'budget', 'goal', 'recurring', 'envelope'];

const CATALYST_API_VERSION = 14;

function doGet(e) {
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, message: 'Catalyst API is running' });
}

function safeReadList(fn, key, warnings) {
  try {
    return fn();
  } catch (err) {
    warnings[key] = String(err);
    return [];
  }
}

function doPost(e) {
  try {
    if (!e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Empty body' });
    }

    const body = JSON.parse(e.postData.contents);
    const action = body.action || 'save';
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty('WEBHOOK_SECRET');

    // ---- Telegram inbound: pesan dari user ke bot (punya update_id) ----
    // Tidak butuh secret; diverifikasi lewat chat_id yang cocok.
    if (body.update_id !== undefined || body.message !== undefined || body.edited_message !== undefined) {
      return handleTelegramUpdate(body);
    }

    // setSecret: bootstrap mode (no secret yet) atau rotate dengan oldSecret yang cocok
    if (action === 'setSecret') {
      const newSecret = String(body.newSecret || '').trim();
      if (!newSecret) return jsonResponse({ ok: false, error: 'newSecret kosong' });
      if (newSecret.length < 8) return jsonResponse({ ok: false, error: 'newSecret minimal 8 karakter' });

      if (expectedSecret) {
        // Sudah ada secret — wajib oldSecret cocok
        const oldSecret = String(body.oldSecret || body.secret || '').trim();
        if (oldSecret !== expectedSecret) {
          return jsonResponse({ ok: false, error: 'Unauthorized: oldSecret tidak cocok' });
        }
      }
      props.setProperty('WEBHOOK_SECRET', newSecret);
      return jsonResponse({ ok: true, message: expectedSecret ? 'Secret diperbarui' : 'Secret diset (bootstrap)' });
    }

    // Untuk semua action lain: secret wajib cocok
    if (!expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized: Secret belum diset di Apps Script (tekan Sync ke Apps Script).' });
    }
    if (body.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized: Webhook Secret tidak cocok.' });
    }

    if (action === 'list') {
      return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, transactions: listTransactions() });
    }

    if (action === 'dashboardData') {
      var warnings = {};
      return jsonResponse({
        ok: true,
        apiVersion: CATALYST_API_VERSION,
        transactions: safeReadList(listTransactions, 'transactions', warnings),
        budgets: safeReadList(listBudgets, 'budgets', warnings),
        goals: safeReadList(listGoals, 'goals', warnings),
        recurring: safeReadList(listRecurring, 'recurring', warnings),
        debts: safeReadList(listDebts, 'debts', warnings),
        debtPayments: safeReadList(listDebtPayments, 'debtPayments', warnings),
        envelopes: safeReadList(listEnvelopes, 'envelopes', warnings),
        gifts: safeReadList(listGifts, 'gifts', warnings),
        crypto: safeReadList(listCrypto, 'crypto', warnings),
        bankPockets: safeReadList(listPockets, 'bankPockets', warnings),
        bankDeposits: safeReadList(listDeposits, 'bankDeposits', warnings),
        businessTransactions: safeReadList(listBusinessTransactions, 'businessTransactions', warnings),
        creditCards: safeReadList(listCreditCards, 'creditCards', warnings),
        creditInstallments: safeReadList(listCreditInstallments, 'creditInstallments', warnings),
        noSpendCheckIns: safeReadList(listStreakNoSpendDates, 'noSpendCheckIns', warnings),
        accountPrefs: safeReadAccountPrefs(warnings),
        warnings: warnings
      });
    }

    if (action === 'pushAllData') {
      return handlePushAllData(body);
    }

    if (action === 'transfer') {
      return handleTransfer(body);
    }

    if (action === 'update') {
      return handleUpdate(body);
    }

    if (action === 'delete') {
      return handleDelete(body);
    }

    if (action === 'budgetUpsert') {
      return handleBudgetUpsert(body);
    }
    if (action === 'budgetDelete') {
      return handleBudgetDelete(body);
    }
    if (action === 'budgetList') {
      return jsonResponse({ ok: true, budgets: listBudgets() });
    }
    if (action === 'goalUpsert') {
      return handleGoalUpsert(body);
    }
    if (action === 'goalDelete') {
      return handleGoalDelete(body);
    }
    if (action === 'goalList') {
      return jsonResponse({ ok: true, goals: listGoals() });
    }
    if (action === 'recurringUpsert') {
      return handleRecurringUpsert(body);
    }
    if (action === 'recurringDelete') {
      return handleRecurringDelete(body);
    }
    if (action === 'recurringList') {
      return jsonResponse({ ok: true, recurring: listRecurring() });
    }
    if (action === 'debtUpsert') {
      return handleDebtUpsert(body);
    }
    if (action === 'debtDelete') {
      return handleDebtDelete(body);
    }
    if (action === 'debtList') {
      return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, debts: listDebts() });
    }
    if (action === 'debtPaymentUpsert') {
      return handleDebtPaymentUpsert(body);
    }
    if (action === 'debtPaymentDelete') {
      return handleDebtPaymentDelete(body);
    }
    if (action === 'debtPaymentList') {
      return jsonResponse({ ok: true, payments: listDebtPayments() });
    }
    if (action === 'envelopeUpsert') {
      return handleEnvelopeUpsert(body);
    }
    if (action === 'envelopeBatchUpsert') {
      return handleEnvelopeBatchUpsert(body);
    }
    if (action === 'envelopeDelete') {
      return handleEnvelopeDelete(body);
    }
    if (action === 'envelopeList') {
      return jsonResponse({ ok: true, envelopes: listEnvelopes() });
    }
    if (action === 'giftUpsert') {
      return handleGiftUpsert(body);
    }
    if (action === 'giftBatchUpsert') {
      return handleGiftBatchUpsert(body);
    }
    if (action === 'giftDelete') {
      return handleGiftDelete(body);
    }
    if (action === 'giftList') {
      return jsonResponse({ ok: true, gifts: listGifts() });
    }
    if (action === 'cryptoUpsert') {
      return handleCryptoUpsert(body);
    }
    if (action === 'cryptoDelete') {
      return handleCryptoDelete(body);
    }
    if (action === 'cryptoList') {
      return jsonResponse({ ok: true, crypto: listCrypto() });
    }
    if (action === 'pocketUpsert') {
      return handlePocketUpsert(body);
    }
    if (action === 'pocketDelete') {
      return handlePocketDelete(body);
    }
    if (action === 'pocketList') {
      return jsonResponse({ ok: true, bankPockets: listPockets() });
    }
    if (action === 'depositUpsert') {
      return handleDepositUpsert(body);
    }
    if (action === 'depositDelete') {
      return handleDepositDelete(body);
    }
    if (action === 'depositList') {
      return jsonResponse({ ok: true, bankDeposits: listDeposits() });
    }
    if (action === 'businessUpsert') {
      return handleBusinessUpsert(body);
    }
    if (action === 'businessBatchUpsert') {
      return handleBusinessBatchUpsert(body);
    }
    if (action === 'businessDelete') {
      return handleBusinessDelete(body);
    }
    if (action === 'businessList') {
      return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, businessTransactions: listBusinessTransactions() });
    }
    if (action === 'creditCardUpsert') {
      return handleCreditCardUpsert(body);
    }
    if (action === 'creditCardDelete') {
      return handleCreditCardDelete(body);
    }
    if (action === 'creditCardList') {
      return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, creditCards: listCreditCards() });
    }
    if (action === 'creditInstallmentUpsert') {
      return handleCreditInstallmentUpsert(body);
    }
    if (action === 'creditInstallmentDelete') {
      return handleCreditInstallmentDelete(body);
    }
    if (action === 'creditInstallmentList') {
      return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, creditInstallments: listCreditInstallments() });
    }
    if (action === 'uploadReceiptPhoto') {
      return handleUploadReceiptPhoto(body);
    }
    if (action === 'getReceiptPhoto') {
      return handleGetReceiptPhoto(body);
    }
    if (action === 'deleteReceiptPhoto') {
      return handleDeleteReceiptPhoto(body);
    }
    if (action === 'streakNoSpendToggle') {
      return handleStreakNoSpendToggle(body);
    }
    if (action === 'streakNoSpendSync') {
      return handleStreakNoSpendSync(body);
    }
    if (action === 'accountPrefsSync') {
      return handleAccountPrefsSync(body);
    }
    if (action === 'resetAllData') {
      return handleResetAllData(body);
    }

    // Endpoint MacroDroid HTTP POST (menerima notifikasi bank/e-wallet langsung ke Sheet)
    if (action === 'ingestNotification') {
      return handleIngestNotification(body);
    }

    // Setup bot cek-saldo: simpan token & chat id + daftarkan webhook bot ke Web App ini
    if (action === 'setupTelegramBot') {
      return handleSetupTelegramBot(body);
    }

    const tx = body.transaction;
    if (!tx) {
      return jsonResponse({ ok: false, error: 'Missing transaction' });
    }

    const id = tx.id || Utilities.getUuid();
    const normalized = {
      id: id,
      tanggal: sanitizeIsoDateServer(tx.tanggal),
      tipe: tx.tipe,
      kategori: tx.kategori || '',
      merchant: tx.merchant || '',
      deskripsi: tx.deskripsi || '',
      jumlah: Number(tx.jumlah) || 0,
      sumber: tx.sumber || 'manual',
      akun: tx.akun || 'Tunai',
      jam: tx.jam || nowHHmm(),
      receiptCloudId: String(tx.receiptCloudId || '').trim()
    };
    // Idempoten: kalau ID sudah ada, update baris (hindari duplikat saat re-sync)
    upsertTransaction(normalized);

    // notify default true; balances diambil dari payload aplikasi kalau ada (lebih akurat)
    var notify = body.notify !== false;
    if (notify) {
      var balances = body.balances && body.balances.byAccount
        ? body.balances
        : computeBalances();
      sendTelegramNotification(normalized, balances, body.telegram);
    }

    return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, id: id });
  } catch (err) {
    return jsonResponse({ ok: false, apiVersion: CATALYST_API_VERSION, error: String(err) });
  }
}

function clearSheetDataRows(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return 0;
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return 0;
  const count = lastRow - 1;
  const cols = Math.max(1, sheet.getLastColumn());
  sheet.getRange(2, 1, count, cols).clearContent();
  if (sheet.getMaxRows() - count >= 2) {
    try { sheet.deleteRows(2, count); } catch (e) { /* clearContent sudah membersihkan seluruh baris data */ }
  }
  return count;
}

/**
 * Reset semua data keuangan di Spreadsheet ke 0 tanpa mengubah WEBHOOK_SECRET / link Web App.
 * Secara default Buku Resepsi (Amplop & Kado) TIDAK ikut dihapus kecuali body.includeReception === true.
 */
function handleResetAllData(body) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const includeReception = body.includeReception === true;
  const includeBusiness = body.includeBusiness === true;
  const resetAccountPrefs = body.resetAccountPrefs === true;

  const cleared = {
    transactions: clearSheetDataRows(ss, SHEET_NAME),
    budgets: clearSheetDataRows(ss, BUDGET_SHEET),
    goals: clearSheetDataRows(ss, GOAL_SHEET),
    recurring: clearSheetDataRows(ss, RECURRING_SHEET),
    debts: clearSheetDataRows(ss, DEBT_SHEET),
    debtPayments: clearSheetDataRows(ss, DEBT_PAYMENT_SHEET),
    crypto: clearSheetDataRows(ss, CRYPTO_SHEET),
    bankPockets: clearSheetDataRows(ss, POCKET_SHEET),
    bankDeposits: clearSheetDataRows(ss, DEPOSIT_SHEET),
    creditCards: clearSheetDataRows(ss, CREDIT_CARD_SHEET),
    creditInstallments: clearSheetDataRows(ss, CREDIT_INSTALLMENT_SHEET),
    envelopes: includeReception ? clearSheetDataRows(ss, ENVELOPE_SHEET) : 0,
    gifts: includeReception ? clearSheetDataRows(ss, GIFT_SHEET) : 0,
    businessTransactions: includeBusiness ? clearSheetDataRows(ss, BUSINESS_SHEET) : 0
  };

  const props = PropertiesService.getScriptProperties();
  props.deleteProperty(STREAK_NO_SPEND_PROP);
  if (resetAccountPrefs) {
    props.deleteProperty(ACCOUNT_PREFS_PROP);
  }

  let totalCleared = 0;
  Object.keys(cleared).forEach(function (k) { totalCleared += cleared[k]; });

  return jsonResponse({
    ok: true,
    apiVersion: CATALYST_API_VERSION,
    includeReception: includeReception,
    cleared: cleared,
    totalCleared: totalCleared
  });
}

function handleUpdate(body) {
  const tx = body.transaction;
  if (!tx || !tx.id) return jsonResponse({ ok: false, error: 'Missing transaction.id' });

  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return jsonResponse({ ok: false, error: 'Sheet kosong' });

  const ids = sheet.getRange(2, 8, lastRow - 1, 1).getValues();
  let foundRow = -1;
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(tx.id)) {
      foundRow = i + 2;
      break;
    }
  }
  if (foundRow === -1) return jsonResponse({ ok: false, error: 'ID tidak ditemukan' });

  writeTransactionRowSafe(sheet, foundRow, [
    sanitizeIsoDateServer(tx.tanggal),
    tx.tipe,
    tx.kategori || '',
    tx.merchant || '',
    tx.deskripsi || '',
    Number(tx.jumlah) || 0,
    tx.sumber || 'manual',
    tx.id,
    tx.akun || 'Tunai',
    tx.jam || '',
    String(tx.receiptCloudId || '').trim()
  ]);

  return jsonResponse({ ok: true, id: tx.id });
}

function handleDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });

  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return jsonResponse({ ok: false, error: 'Sheet kosong' });

  const ids = sheet.getRange(2, 8, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === id) {
      sheet.deleteRow(i + 2);
      return jsonResponse({ ok: true, id: id });
    }
  }
  return jsonResponse({ ok: false, error: 'ID tidak ditemukan' });
}

function handleTransfer(body) {
  const t = body.transfer;
  if (!t) return jsonResponse({ ok: false, error: 'Missing transfer' });

  const fromAkun = String(t.fromAkun || '').trim();
  const toAkun = String(t.toAkun || '').trim();
  const jumlah = Number(t.jumlah) || 0;
  const tanggal = String(t.tanggal || '').trim() || formatDate(new Date());
  const deskripsi = String(t.deskripsi || '').trim();

  if (!fromAkun || !toAkun) return jsonResponse({ ok: false, error: 'Akun asal/tujuan kosong' });
  if (fromAkun === toAkun)  return jsonResponse({ ok: false, error: 'Akun asal dan tujuan harus berbeda' });
  if (jumlah <= 0)          return jsonResponse({ ok: false, error: 'Jumlah harus > 0' });

  const outId = t.outId || Utilities.getUuid();
  const inId  = t.inId  || Utilities.getUuid();
  const jam   = String(t.jam || '').trim() || nowHHmm();

  // Idempoten: pakai upsert by ID supaya re-sync tidak bikin baris ganda
  upsertTransaction({
    id: outId,
    tanggal: tanggal,
    tipe: 'Pengeluaran',
    kategori: 'Transfer',
    merchant: 'Transfer ke ' + toAkun,
    deskripsi: deskripsi,
    jumlah: jumlah,
    sumber: 'transfer',
    akun: fromAkun,
    jam: jam
  });
  upsertTransaction({
    id: inId,
    tanggal: tanggal,
    tipe: 'Pemasukan',
    kategori: 'Transfer',
    merchant: 'Transfer dari ' + fromAkun,
    deskripsi: deskripsi,
    jumlah: jumlah,
    sumber: 'transfer',
    akun: toAkun,
    jam: jam
  });

  var notify = body.notify !== false;
  if (notify) {
    var balances = body.balances && body.balances.byAccount
      ? body.balances
      : computeBalances();
    sendTelegramTransferNotification({
      fromAkun: fromAkun,
      toAkun: toAkun,
      jumlah: jumlah,
      tanggal: tanggal,
      deskripsi: deskripsi,
      jam: jam
    }, balances, body.telegram);
  }

  return jsonResponse({ ok: true, outId: outId, inId: inId });
}

// ---------------- Budget sync ----------------

function safeSetTextFormat(sheet, rangeA1) {
  try {
    sheet.getRange(rangeA1).setNumberFormat('@');
  } catch (_) {
    // Abaikan jika sheet telah diformat user menjadi Google Sheets Table dengan Typed Column
  }
}

function writeSheetRowSafe(sheet, rowIndex, row) {
  try {
    sheet.getRange(rowIndex, 1, 1, row.length).setValues([row]);
  } catch (err) {
    try {
      sheet.getRange(rowIndex, 1, 1, row.length).clearDataValidations();
    } catch (_) {}
    sheet.getRange(rowIndex, 1, 1, row.length).setValues([row]);
  }
}

function appendSheetRowSafe(sheet, row) {
  try {
    sheet.appendRow(row);
  } catch (err) {
    var nextRow = sheet.getLastRow() + 1;
    writeSheetRowSafe(sheet, nextRow, row);
  }
}

function getOrCreateBudgetSheet() {
  const ss = getSpreadsheet();
  if (!ss) throw new Error('Spreadsheet tidak ditemukan.');
  let sheet = ss.getSheetByName(BUDGET_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(BUDGET_SHEET);
    sheet.appendRow(BUDGET_HEADERS);
    safeSetTextFormat(sheet, 'C:C');
  }
  return sheet;
}

function budgetRowOf(b) {
  return [
    b.id,
    b.kategori || '',
    b.bulan || '',
    Number(b.limitAmount) || 0,
    b.enabled === false ? 'Tidak' : 'Ya',
    formatDateTime(new Date())
  ];
}

function handleBudgetUpsert(body) {
  const b = body.budget;
  if (!b || !b.id) return jsonResponse({ ok: false, error: 'Missing budget.id' });
  const sheet = getOrCreateBudgetSheet();
  const row = budgetRowOf(b);
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(b.id)) {
        writeSheetRowSafe(sheet, i + 2, row);
        return jsonResponse({ ok: true, id: b.id });
      }
    }
  }
  appendSheetRowSafe(sheet, row);
  return jsonResponse({ ok: true, id: b.id });
}

function handleBudgetDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  const sheet = getOrCreateBudgetSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return jsonResponse({ ok: true, id: id });
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === id) {
      sheet.deleteRow(i + 2);
      return jsonResponse({ ok: true, id: id });
    }
  }
  return jsonResponse({ ok: true, id: id });
}

function listBudgets() {
  const sheet = getOrCreateBudgetSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), BUDGET_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], BUDGET_HEADERS);
  return all.slice(1).map(function (r) {
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      kategori: String(cellByHeader(r, idx, 'Kategori', 1) || ''),
      bulan: asYearMonth(cellByHeader(r, idx, 'Bulan', 2)),
      limitAmount: parseSheetNumber(cellByHeader(r, idx, 'Limit', 3)),
      enabled: String(cellByHeader(r, idx, 'Aktif', 4) || 'Ya') !== 'Tidak'
    };
  }).filter(function (x) { return x.id && x.bulan; });
}

// ---------------- Goal sync ----------------

function getOrCreateGoalSheet() {
  const ss = getSpreadsheet();
  if (!ss) throw new Error('Spreadsheet tidak ditemukan.');
  let sheet = ss.getSheetByName(GOAL_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(GOAL_SHEET);
    sheet.appendRow(GOAL_HEADERS);
    safeSetTextFormat(sheet, 'D:D');
  }
  return sheet;
}

function goalRowOf(g) {
  return [
    g.id,
    g.name || '',
    Number(g.targetAmount) || 0,
    g.deadline || '',
    Number(g.monthlyAllocation) || 0,
    g.autoDebit ? 'Ya' : 'Tidak',
    Number(g.currentAmount) || 0,
    g.sourceAkun || '',
    g.goalAkun || '',
    g.enabled === false ? 'Tidak' : 'Ya',
    formatDateTime(new Date())
  ];
}

function handleGoalUpsert(body) {
  const g = body.goal;
  if (!g || !g.id) return jsonResponse({ ok: false, error: 'Missing goal.id' });
  const sheet = getOrCreateGoalSheet();
  const row = goalRowOf(g);
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(g.id)) {
        writeSheetRowSafe(sheet, i + 2, row);
        return jsonResponse({ ok: true, id: g.id });
      }
    }
  }
  appendSheetRowSafe(sheet, row);
  return jsonResponse({ ok: true, id: g.id });
}

function handleGoalDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  const sheet = getOrCreateGoalSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return jsonResponse({ ok: true, id: id });
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === id) {
      sheet.deleteRow(i + 2);
      return jsonResponse({ ok: true, id: id });
    }
  }
  return jsonResponse({ ok: true, id: id });
}

function listGoals() {
  const sheet = getOrCreateGoalSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), GOAL_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], GOAL_HEADERS);
  return all.slice(1).map(function (r) {
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      name: String(cellByHeader(r, idx, 'Nama', 1) || ''),
      targetAmount: parseSheetNumber(cellByHeader(r, idx, 'Target', 2)),
      deadline: asIsoDate(cellByHeader(r, idx, 'Deadline', 3)),
      monthlyAllocation: parseSheetNumber(cellByHeader(r, idx, 'AlokasiBulanan', 4)),
      autoDebit: String(cellByHeader(r, idx, 'AutoDebit', 5) || 'Tidak') === 'Ya',
      currentAmount: parseSheetNumber(cellByHeader(r, idx, 'Terkumpul', 6)),
      sourceAkun: String(cellByHeader(r, idx, 'AkunSumber', 7) || ''),
      goalAkun: String(cellByHeader(r, idx, 'AkunGoal', 8) || ''),
      enabled: String(cellByHeader(r, idx, 'Aktif', 9) || 'Ya') !== 'Tidak'
    };
  }).filter(function (x) { return x.id; });
}

// ---------------- Recurring sync ----------------

function getOrCreateRecurringSheet() {
  const ss = getSpreadsheet();
  if (!ss) throw new Error('Spreadsheet tidak ditemukan.');
  let sheet = ss.getSheetByName(RECURRING_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(RECURRING_SHEET);
    sheet.appendRow(RECURRING_HEADERS);
    safeSetTextFormat(sheet, 'L:M');
    safeSetTextFormat(sheet, 'O:O');
  }
  return sheet;
}

function recurringRowOf(r) {
  return [
    r.id,
    r.tipe || '',
    r.kategori || '',
    r.merchant || '',
    r.deskripsi || '',
    Number(r.jumlah) || 0,
    r.akun || 'Tunai',
    r.frequency || '',
    Number(r.dayOfMonth) || 1,
    Number(r.dayOfWeek) || 1,
    Number(r.monthOfYear) || 1,
    r.startDate || '',
    r.endDate || '',
    r.enabled === false ? 'Tidak' : 'Ya',
    r.nextRunDate || '',
    formatDateTime(new Date())
  ];
}

function handleRecurringUpsert(body) {
  const r = body.recurring;
  if (!r || !r.id) return jsonResponse({ ok: false, error: 'Missing recurring.id' });
  const sheet = getOrCreateRecurringSheet();
  const row = recurringRowOf(r);
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(r.id)) {
        writeSheetRowSafe(sheet, i + 2, row);
        return jsonResponse({ ok: true, id: r.id });
      }
    }
  }
  appendSheetRowSafe(sheet, row);
  return jsonResponse({ ok: true, id: r.id });
}

function handleRecurringDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  const sheet = getOrCreateRecurringSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return jsonResponse({ ok: true, id: id });
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === id) {
      sheet.deleteRow(i + 2);
      return jsonResponse({ ok: true, id: id });
    }
  }
  return jsonResponse({ ok: true, id: id });
}

function listRecurring() {
  const sheet = getOrCreateRecurringSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), RECURRING_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], RECURRING_HEADERS);
  return all.slice(1).map(function (r) {
    var startRaw = cellByHeader(r, idx, 'MulaiTgl', 11);
    var endRaw = cellByHeader(r, idx, 'SelesaiTgl', 12);
    var nextRaw = cellByHeader(r, idx, 'NextRun', 14);
    var aktifRaw = cellByHeader(r, idx, 'Aktif', 13);
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      tipe: String(cellByHeader(r, idx, 'Tipe', 1) || ''),
      kategori: String(cellByHeader(r, idx, 'Kategori', 2) || ''),
      merchant: String(cellByHeader(r, idx, 'Merchant', 3) || ''),
      deskripsi: String(cellByHeader(r, idx, 'Deskripsi', 4) || ''),
      jumlah: parseSheetNumber(cellByHeader(r, idx, 'Jumlah', 5)),
      akun: String(cellByHeader(r, idx, 'Akun', 6) || 'Tunai'),
      frequency: String(cellByHeader(r, idx, 'Frekuensi', 7) || ''),
      dayOfMonth: parseBoundedInt(cellByHeader(r, idx, 'TglBulan', 8), 1, 31, 1),
      dayOfWeek: parseBoundedInt(cellByHeader(r, idx, 'HariMinggu', -1), 1, 7, 1),
      monthOfYear: parseBoundedInt(cellByHeader(r, idx, 'BulanTahun', -1), 1, 12, 1),
      startDate: asIsoDate(startRaw),
      endDate: endRaw ? asIsoDate(endRaw) : null,
      enabled: String(aktifRaw || 'Ya') !== 'Tidak',
      nextRunDate: asIsoDate(nextRaw)
    };
  }).filter(function (x) { return x.id; });
}

// ---------------- Debt & Receivable (Hutang & Piutang) sync ----------------

function getOrCreateDebtSheet() {
  const ss = getSpreadsheet();
  if (!ss) throw new Error('Spreadsheet tidak ditemukan.');
  let sheet = ss.getSheetByName(DEBT_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(DEBT_SHEET);
    sheet.appendRow(DEBT_HEADERS);
    safeSetTextFormat(sheet, 'G:H');
  }
  return sheet;
}

function normalizeDebtTipeLabel(raw) {
  var s = String(raw || '').trim().toUpperCase();
  return s.indexOf('PIUTANG') !== -1 ? 'Piutang' : 'Hutang';
}

function normalizeDebtTipeCode(raw) {
  var s = String(raw || '').trim().toUpperCase();
  return s.indexOf('PIUTANG') !== -1 ? 'PIUTANG' : 'HUTANG';
}

function debtRowOf(d) {
  var amount = Number(d.amount) || 0;
  var paid = Number(d.paidAmount) || 0;
  var remaining = Math.max(0, amount - paid);
  var settled = d.settled === true || (amount > 0 && paid >= amount);
  return [
    d.id,
    normalizeDebtTipeLabel(d.tipe),
    d.personName || '',
    amount,
    paid,
    remaining,
    d.tanggal || '',
    d.dueDate || '',
    d.akun || 'Tunai',
    d.catatan || '',
    settled ? 'Ya' : 'Tidak',
    formatDateTime(new Date())
  ];
}

function handleDebtUpsert(body) {
  const d = body.debt;
  if (!d || !d.id) return jsonResponse({ ok: false, error: 'Missing debt.id' });
  const sheet = getOrCreateDebtSheet();
  const row = debtRowOf(d);
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(d.id)) {
        writeSheetRowSafe(sheet, i + 2, row);
        return jsonResponse({ ok: true, id: d.id });
      }
    }
  }
  appendSheetRowSafe(sheet, row);
  return jsonResponse({ ok: true, id: d.id });
}

function handleDebtDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  const sheet = getOrCreateDebtSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0] || '').trim() === id) {
        sheet.deleteRow(i + 2);
      }
    }
  }
  deleteDebtPaymentsByDebtId(id);
  return jsonResponse({ ok: true, id: id });
}

function listDebts() {
  const sheet = getOrCreateDebtSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), DEBT_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], DEBT_HEADERS);
  return all.slice(1).map(function (r) {
    var amount = parseSheetNumber(cellByHeader(r, idx, 'Jumlah', 3));
    var paid = parseSheetNumber(cellByHeader(r, idx, 'Dibayar', 4));
    var lunasCell = cellByHeader(r, idx, 'Lunas', 10);
    var lunas = String(lunasCell || '').trim().toLowerCase();
    var settled = isTruthyFlag(lunasCell) || lunas === 'lunas' || (amount > 0 && paid >= amount);
    var dueRaw = cellByHeader(r, idx, 'JatuhTempo', 7);
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      tipe: normalizeDebtTipeCode(cellByHeader(r, idx, 'Tipe', 1)),
      personName: String(cellByHeader(r, idx, 'Pihak', 2) || '').trim(),
      amount: amount,
      paidAmount: paid,
      tanggal: asIsoDate(cellByHeader(r, idx, 'Tanggal', 6)),
      dueDate: dueRaw ? asIsoDate(dueRaw) : '',
      akun: String(cellByHeader(r, idx, 'Akun', 8) || 'Tunai').trim() || 'Tunai',
      catatan: String(cellByHeader(r, idx, 'Catatan', 9) || ''),
      settled: settled
    };
  }).filter(function (x) { return x.id && x.personName; });
}

// ---------------- Debt Payment History (RiwayatHutang) sync ----------------

function getOrCreateDebtPaymentSheet() {
  const ss = getSpreadsheet();
  if (!ss) throw new Error('Spreadsheet tidak ditemukan.');
  let sheet = ss.getSheetByName(DEBT_PAYMENT_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(DEBT_PAYMENT_SHEET);
    sheet.appendRow(DEBT_PAYMENT_HEADERS);
    safeSetTextFormat(sheet, 'F:G');
  }
  return sheet;
}

function debtPaymentRowOf(p) {
  return [
    p.id,
    p.debtId || '',
    normalizeDebtTipeLabel(p.tipe),
    p.personName || '',
    Number(p.amount) || 0,
    p.tanggal || '',
    p.jam || '',
    p.akun || 'Tunai',
    p.catatan || '',
    p.linkedTxId || '',
    formatDateTime(new Date())
  ];
}

function handleDebtPaymentUpsert(body) {
  const p = body.payment;
  if (!p || !p.id || !p.debtId) return jsonResponse({ ok: false, error: 'Missing payment.id or debtId' });
  const sheet = getOrCreateDebtPaymentSheet();
  const row = debtPaymentRowOf(p);
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(p.id)) {
        writeSheetRowSafe(sheet, i + 2, row);
        return jsonResponse({ ok: true, id: p.id });
      }
    }
  }
  appendSheetRowSafe(sheet, row);
  return jsonResponse({ ok: true, id: p.id });
}

function handleDebtPaymentDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  const sheet = getOrCreateDebtPaymentSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0] || '').trim() === id) {
        sheet.deleteRow(i + 2);
      }
    }
  }
  return jsonResponse({ ok: true, id: id });
}

function deleteDebtPaymentsByDebtId(debtId) {
  const target = String(debtId || '').trim();
  if (!target) return;
  const sheet = getOrCreateDebtPaymentSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const debtIds = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
  for (var i = debtIds.length - 1; i >= 0; i--) {
    if (String(debtIds[i][0] || '').trim() === target) {
      sheet.deleteRow(i + 2);
    }
  }
}

function listDebtPayments() {
  const sheet = getOrCreateDebtPaymentSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), DEBT_PAYMENT_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], DEBT_PAYMENT_HEADERS);
  return all.slice(1).map(function (r) {
    var jamRaw = cellByHeader(r, idx, 'Jam', 6);
    var linkedRaw = cellByHeader(r, idx, 'LinkedTxID', 9);
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      debtId: String(cellByHeader(r, idx, 'DebtID', 1) || '').trim(),
      tipe: normalizeDebtTipeCode(cellByHeader(r, idx, 'Tipe', 2)),
      personName: String(cellByHeader(r, idx, 'Pihak', 3) || '').trim(),
      amount: parseSheetNumber(cellByHeader(r, idx, 'Jumlah', 4)),
      tanggal: asIsoDate(cellByHeader(r, idx, 'Tanggal', 5)),
      jam: jamRaw ? formatTime(jamRaw) : '',
      akun: String(cellByHeader(r, idx, 'Akun', 7) || 'Tunai').trim() || 'Tunai',
      catatan: String(cellByHeader(r, idx, 'Catatan', 8) || ''),
      linkedTxId: linkedRaw ? String(linkedRaw).trim() : null
    };
  }).filter(function (x) { return x.id && x.debtId && x.amount > 0; });
}

// ---------------- Amplop Resepsi & Kasih Kado (terpisah dari transaksi keuangan) ----------------

function ensureReceptionSheet(sheetName, headers, textRanges) {
  const ss = getSpreadsheet();
  if (!ss) throw new Error('Spreadsheet tidak ditemukan.');
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow(headers);
    (textRanges || []).forEach(function (rng) {
      safeSetTextFormat(sheet, rng);
    });
  } else if (sheet.getLastColumn() < headers.length) {
    try {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    } catch (_) {}
  }
  return sheet;
}

function upsertReceptionRowById(sheet, id, row, colCount) {
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(id)) {
        writeSheetRowSafe(sheet, i + 2, row);
        return;
      }
    }
  }
  appendSheetRowSafe(sheet, row);
}

function batchUpsertReceptionRows(sheet, items, rowFn, colCount) {
  return batchUpsertSheetRows(sheet, items, rowFn, colCount, 1);
}

function batchUpsertSheetRows(sheet, items, rowFn, colCount, idCol1Based) {
  if (!items || !items.length) return 0;
  const lastRow = sheet.getLastRow();
  const idToRow = {};
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, idCol1Based, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      var k = String(ids[i][0] || '').trim();
      if (k) idToRow[k] = i + 2;
    }
  }
  const toAppend = [];
  var count = 0;
  items.forEach(function (item) {
    if (!item || !item.id) return;
    var row = rowFn(item);
    var existingRow = idToRow[String(item.id)];
    if (existingRow) {
      writeSheetRowSafe(sheet, existingRow, row);
    } else {
      toAppend.push(row);
    }
    count++;
  });
  if (toAppend.length) {
    var startRow = sheet.getLastRow() + 1;
    try {
      sheet.getRange(startRow, 1, toAppend.length, colCount).setValues(toAppend);
    } catch (_) {
      for (var j = 0; j < toAppend.length; j++) {
        appendSheetRowSafe(sheet, toAppend[j]);
      }
    }
  }
  return count;
}

function deleteReceptionRowById(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0] || '').trim() === id) {
      sheet.deleteRow(i + 2);
    }
  }
}

function getOrCreateEnvelopeSheet() {
  return ensureReceptionSheet(ENVELOPE_SHEET, ENVELOPE_HEADERS, ['E:F', 'J:J']);
}

function envelopeRowOf(env) {
  return [
    env.id,
    env.personName || '',
    env.address || '',
    Number(env.amount) || 0,
    env.tanggal || '',
    env.jam || '',
    env.catatan || '',
    formatDateTime(new Date()),
    env.replied ? 'Ya' : '',
    env.repliedAt || '',
    env.linkedGiftId || ''
  ];
}

function handleEnvelopeUpsert(body) {
  const env = body.envelope;
  if (!env || !env.id) return jsonResponse({ ok: false, error: 'Missing envelope.id' });
  const sheet = getOrCreateEnvelopeSheet();
  upsertReceptionRowById(sheet, env.id, envelopeRowOf(env), ENVELOPE_HEADERS.length);
  return jsonResponse({ ok: true, id: env.id });
}

function handleEnvelopeBatchUpsert(body) {
  const sheet = getOrCreateEnvelopeSheet();
  const count = batchUpsertReceptionRows(sheet, body.envelopes || [], envelopeRowOf, ENVELOPE_HEADERS.length);
  return jsonResponse({ ok: true, count: count });
}

function handleEnvelopeDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  deleteReceptionRowById(getOrCreateEnvelopeSheet(), id);
  return jsonResponse({ ok: true, id: id });
}

function isTruthyFlag(v) {
  if (v === true || v === 1) return true;
  const s = String(v || '').trim().toLowerCase();
  return s === 'ya' || s === 'true' || s === '1' || s === 'sudah';
}

function listEnvelopes() {
  const sheet = getOrCreateEnvelopeSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), ENVELOPE_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], ENVELOPE_HEADERS);
  return all.slice(1).map(function (r) {
    var jamRaw = cellByHeader(r, idx, 'Jam', 5);
    var repliedAtRaw = cellByHeader(r, idx, 'TanggalBalas', 9);
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      personName: String(cellByHeader(r, idx, 'Nama', 1) || '').trim(),
      address: String(cellByHeader(r, idx, 'Alamat', 2) || ''),
      amount: parseSheetNumber(cellByHeader(r, idx, 'Nominal', 3)),
      tanggal: asIsoDate(cellByHeader(r, idx, 'Tanggal', 4)),
      jam: jamRaw ? formatTime(jamRaw) : '',
      catatan: String(cellByHeader(r, idx, 'Catatan', 6) || ''),
      replied: isTruthyFlag(cellByHeader(r, idx, 'SudahDibalas', 8)),
      repliedAt: repliedAtRaw ? asIsoDate(repliedAtRaw) : '',
      linkedGiftId: String(cellByHeader(r, idx, 'RefKadoID', 10) || '').trim()
    };
  }).filter(function (x) { return x.id && x.personName; });
}

// ---------------- Kasih Kado / Kondangan ke Manten atau Teman ----------------

function getOrCreateGiftSheet() {
  return ensureReceptionSheet(GIFT_SHEET, GIFT_HEADERS, ['H:I']);
}

function giftRowOf(g) {
  return [
    g.id,
    g.recipientName || '',
    g.address || '',
    g.eventName || 'Pernikahan',
    g.giftType || 'UANG',
    Number(g.amount) || 0,
    g.giftDetail || '',
    g.tanggal || '',
    g.jam || '',
    g.catatan || '',
    g.isReply ? 'Balas' : 'Baru',
    g.linkedEnvelopeId || '',
    formatDateTime(new Date())
  ];
}

function handleGiftUpsert(body) {
  const g = body.gift;
  if (!g || !g.id) return jsonResponse({ ok: false, error: 'Missing gift.id' });
  const sheet = getOrCreateGiftSheet();
  upsertReceptionRowById(sheet, g.id, giftRowOf(g), GIFT_HEADERS.length);
  return jsonResponse({ ok: true, id: g.id });
}

function handleGiftBatchUpsert(body) {
  const sheet = getOrCreateGiftSheet();
  const count = batchUpsertReceptionRows(sheet, body.gifts || [], giftRowOf, GIFT_HEADERS.length);
  return jsonResponse({ ok: true, count: count });
}

function handleGiftDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  deleteReceptionRowById(getOrCreateGiftSheet(), id);
  return jsonResponse({ ok: true, id: id });
}

function listGifts() {
  const sheet = getOrCreateGiftSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), GIFT_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], GIFT_HEADERS);
  return all.slice(1).map(function (r) {
    const flag = String(cellByHeader(r, idx, 'StatusBalas', 10) || '').trim().toLowerCase();
    const jamRaw = cellByHeader(r, idx, 'Jam', 8);
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      recipientName: String(cellByHeader(r, idx, 'NamaPenerima', 1) || '').trim(),
      address: String(cellByHeader(r, idx, 'Alamat', 2) || ''),
      eventName: String(cellByHeader(r, idx, 'Acara', 3) || 'Pernikahan'),
      giftType: String(cellByHeader(r, idx, 'Jenis', 4) || 'UANG'),
      amount: parseSheetNumber(cellByHeader(r, idx, 'Nominal', 5)),
      giftDetail: String(cellByHeader(r, idx, 'DetailKado', 6) || ''),
      tanggal: asIsoDate(cellByHeader(r, idx, 'Tanggal', 7)),
      jam: jamRaw ? formatTime(jamRaw) : '',
      catatan: String(cellByHeader(r, idx, 'Catatan', 9) || ''),
      isReply: flag === 'balas' || flag === 'ya' || flag === 'true' || flag === 'sudah',
      linkedEnvelopeId: String(cellByHeader(r, idx, 'RefAmplopID', 11) || '').trim()
    };
  }).filter(function (x) { return x.id && x.recipientName; });
}

function getOrCreateCryptoSheet() {
  return ensureReceptionSheet(CRYPTO_SHEET, CRYPTO_HEADERS, []);
}

function cryptoRowOf(c) {
  return [
    c.id,
    String(c.coinId || '').trim().toLowerCase(),
    String(c.symbol || '').trim().toUpperCase(),
    String(c.name || '').trim(),
    Number(c.quantity) || 0,
    Number(c.avgBuyPriceIdr) || 0,
    String(c.catatan || ''),
    Number(c.alertHighIdr) || 0,
    Number(c.alertLowIdr) || 0,
    c.alertEnabled ? 'Ya' : 'Tidak',
    formatDateTime(new Date())
  ];
}

function handleCryptoUpsert(body) {
  const c = body.crypto;
  if (!c || !c.id) return jsonResponse({ ok: false, error: 'Missing crypto.id' });
  const sheet = getOrCreateCryptoSheet();
  upsertReceptionRowById(sheet, c.id, cryptoRowOf(c), CRYPTO_HEADERS.length);
  return jsonResponse({ ok: true, id: c.id });
}

function handleCryptoDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  deleteReceptionRowById(getOrCreateCryptoSheet(), id);
  return jsonResponse({ ok: true, id: id });
}

function listCrypto() {
  const sheet = getOrCreateCryptoSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), CRYPTO_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], CRYPTO_HEADERS);
  return all.slice(1).map(function (r) {
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      coinId: String(cellByHeader(r, idx, 'CoinID', 1) || '').trim().toLowerCase(),
      symbol: String(cellByHeader(r, idx, 'Symbol', 2) || '').trim().toUpperCase(),
      name: String(cellByHeader(r, idx, 'Nama', 3) || '').trim(),
      quantity: parseSheetNumber(cellByHeader(r, idx, 'Jumlah', 4)),
      avgBuyPriceIdr: parseSheetNumber(cellByHeader(r, idx, 'HargaBeliIDR', 5)),
      catatan: String(cellByHeader(r, idx, 'Catatan', 6) || ''),
      alertHighIdr: parseSheetNumber(cellByHeader(r, idx, 'TargetNaikIDR', 7)),
      alertLowIdr: parseSheetNumber(cellByHeader(r, idx, 'TargetTurunIDR', 8)),
      alertEnabled: isTruthyFlag(cellByHeader(r, idx, 'AlertAktif', 9))
    };
  }).filter(function (x) { return x.id && x.coinId; });
}

function getOrCreatePocketSheet() {
  return ensureReceptionSheet(POCKET_SHEET, POCKET_HEADERS, ['J:J', 'O:O']);
}

function pocketRowOf(p) {
  return [
    p.id,
    String(p.bankName || '').trim(),
    String(p.name || '').trim(),
    String(p.pocketType || 'CUSTOM').trim().toUpperCase(),
    String(p.icon || '💰'),
    Number(p.interestRatePa) || 0,
    p.taxRate !== undefined && p.taxRate !== null ? Number(p.taxRate) : 20,
    parseBoundedInt(p.payoutDay, 1, 28, 28),
    p.autoPostInterest !== false ? 'Ya' : 'Tidak',
    String(p.lastInterestMonth || ''),
    p.autoTransferEnabled ? 'Ya' : 'Tidak',
    Number(p.autoTransferAmount) || 0,
    parseBoundedInt(p.autoTransferDay, 1, 28, 1),
    String(p.autoTransferSourceAccount || p.bankName || '').trim(),
    String(p.lastAutoTransferMonth || ''),
    Number(p.targetAmount) || 0,
    p.autoRouteCashback ? 'Ya' : 'Tidak',
    p.active !== false ? 'Ya' : 'Tidak',
    formatDateTime(new Date())
  ];
}

function handlePocketUpsert(body) {
  const p = body.pocket;
  if (!p || !p.id) return jsonResponse({ ok: false, error: 'Missing pocket.id' });
  const sheet = getOrCreatePocketSheet();
  upsertReceptionRowById(sheet, p.id, pocketRowOf(p), POCKET_HEADERS.length);
  return jsonResponse({ ok: true, id: p.id });
}

function handlePocketDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  deleteReceptionRowById(getOrCreatePocketSheet(), id);
  return jsonResponse({ ok: true, id: id });
}

function listPockets() {
  const sheet = getOrCreatePocketSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), POCKET_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], POCKET_HEADERS);
  return all.slice(1).map(function (r) {
    const bankName = String(cellByHeader(r, idx, 'Bank', 1) || '').trim();
    const autoBungaRaw = cellByHeader(r, idx, 'AutoBunga', 8);
    const activeRaw = cellByHeader(r, idx, 'Aktif', 17);
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      bankName: bankName,
      name: String(cellByHeader(r, idx, 'NamaKantong', 2) || '').trim(),
      pocketType: String(cellByHeader(r, idx, 'Tipe', 3) || 'CUSTOM').trim().toUpperCase(),
      icon: String(cellByHeader(r, idx, 'Ikon', 4) || '💰'),
      interestRatePa: parseSheetNumber(cellByHeader(r, idx, 'BungaPA', 5)),
      taxRate: parseSheetNumber(cellByHeader(r, idx, 'PajakPersen', 6)),
      payoutDay: parseBoundedInt(cellByHeader(r, idx, 'TglBunga', 7), 1, 28, 28),
      autoPostInterest: autoBungaRaw === '' ? true : isTruthyFlag(autoBungaRaw),
      lastInterestMonth: asYearMonth(cellByHeader(r, idx, 'BungaTerakhir', 9)),
      autoTransferEnabled: isTruthyFlag(cellByHeader(r, idx, 'AutoDebitAktif', 10)),
      autoTransferAmount: parseSheetNumber(cellByHeader(r, idx, 'AutoDebitNominal', 11)),
      autoTransferDay: parseBoundedInt(cellByHeader(r, idx, 'AutoDebitTgl', 12), 1, 28, 1),
      autoTransferSourceAccount: String(cellByHeader(r, idx, 'AutoDebitSumber', 13) || bankName).trim(),
      lastAutoTransferMonth: asYearMonth(cellByHeader(r, idx, 'AutoDebitTerakhir', 14)),
      targetAmount: parseSheetNumber(cellByHeader(r, idx, 'Target', 15)),
      autoRouteCashback: isTruthyFlag(cellByHeader(r, idx, 'AutoRouteCashback', 16)),
      active: activeRaw === '' ? true : isTruthyFlag(activeRaw)
    };
  }).filter(function (x) { return x.id && x.bankName && x.name; });
}

function getOrCreateDepositSheet() {
  return ensureReceptionSheet(DEPOSIT_SHEET, DEPOSIT_HEADERS, ['J:J', 'K:K']);
}

function depositRowOf(d) {
  return [
    d.id,
    String(d.bankName || '').trim(),
    String(d.title || '').trim(),
    String(d.sourceAccount || d.bankName || '').trim(),
    Number(d.principal) || 0,
    Number(d.interestRatePa) || 0,
    d.taxRate !== undefined && d.taxRate !== null ? Number(d.taxRate) : 20,
    parseBoundedInt(d.tenorDays, 1, 3650, 90),
    String(d.tenorLabel || ''),
    asIsoDate(d.startDate),
    asIsoDate(d.maturityDate),
    String(d.rolloverMode || 'LIQUIDATE').trim().toUpperCase(),
    String(d.status || 'ACTIVE').trim().toUpperCase(),
    Number(d.earnedInterestNet) || 0,
    formatDateTime(new Date())
  ];
}

function handleDepositUpsert(body) {
  const d = body.deposit;
  if (!d || !d.id) return jsonResponse({ ok: false, error: 'Missing deposit.id' });
  const sheet = getOrCreateDepositSheet();
  upsertReceptionRowById(sheet, d.id, depositRowOf(d), DEPOSIT_HEADERS.length);
  return jsonResponse({ ok: true, id: d.id });
}

function handleDepositDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  deleteReceptionRowById(getOrCreateDepositSheet(), id);
  return jsonResponse({ ok: true, id: id });
}

function listDeposits() {
  const sheet = getOrCreateDepositSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), DEPOSIT_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], DEPOSIT_HEADERS);
  return all.slice(1).map(function (r) {
    const bankName = String(cellByHeader(r, idx, 'Bank', 1) || '').trim();
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      bankName: bankName,
      title: String(cellByHeader(r, idx, 'Judul', 2) || '').trim(),
      sourceAccount: String(cellByHeader(r, idx, 'RekeningSumber', 3) || bankName).trim(),
      principal: parseSheetNumber(cellByHeader(r, idx, 'Pokok', 4)),
      interestRatePa: parseSheetNumber(cellByHeader(r, idx, 'BungaPA', 5)),
      taxRate: parseSheetNumber(cellByHeader(r, idx, 'PajakPersen', 6)),
      tenorDays: parseBoundedInt(cellByHeader(r, idx, 'TenorHari', 7), 1, 3650, 90),
      tenorLabel: String(cellByHeader(r, idx, 'TenorLabel', 8) || ''),
      startDate: asIsoDate(cellByHeader(r, idx, 'TglMulai', 9)),
      maturityDate: asIsoDate(cellByHeader(r, idx, 'JatuhTempo', 10)),
      rolloverMode: String(cellByHeader(r, idx, 'ModeRollover', 11) || 'LIQUIDATE').trim().toUpperCase(),
      status: String(cellByHeader(r, idx, 'Status', 12) || 'ACTIVE').trim().toUpperCase(),
      earnedInterestNet: parseSheetNumber(cellByHeader(r, idx, 'TotalBungaBersih', 13))
    };
  }).filter(function (x) { return x.id && x.bankName && x.title; });
}

// ---------------- Mode Bisnis (TransaksiBisnis - terpisah dari keuangan pribadi) ----------------

function normalizeBusinessJenis(raw) {
  var s = String(raw || '').trim().toUpperCase();
  if (s === 'PENJUALAN' || s === 'OMZET' || s === 'PENDAPATAN' || s === 'PEMASUKAN') return 'PENJUALAN';
  if (s === 'MODAL' || s === 'CAPITAL') return 'MODAL';
  if (s === 'PRIVE' || s === 'DIVIDEN' || s === 'DRAWING') return 'PRIVE';
  return 'BIAYA';
}

function getOrCreateBusinessSheet() {
  return ensureReceptionSheet(BUSINESS_SHEET, BUSINESS_HEADERS, ['B:C']);
}

function businessTxRowOf(b) {
  return [
    String(b.id || '').trim(),
    asIsoDate(b.tanggal) || formatDate(new Date()),
    String(b.jam || '').trim(),
    normalizeBusinessJenis(b.jenis),
    String(b.kategori || '').trim(),
    String(b.deskripsi || '').trim(),
    String(b.pihak || '').trim(),
    Number(b.jumlah) || 0,
    String(b.akunKas || 'Kas Tunai Toko').trim() || 'Kas Tunai Toko',
    String(b.sumber || 'manual').trim() || 'manual',
    formatDateTime(new Date())
  ];
}

function handleBusinessUpsert(body) {
  const b = body.businessTransaction || body.transaction;
  if (!b || !b.id) return jsonResponse({ ok: false, error: 'Missing businessTransaction.id' });
  const sheet = getOrCreateBusinessSheet();
  upsertReceptionRowById(sheet, b.id, businessTxRowOf(b), BUSINESS_HEADERS.length);
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, id: b.id });
}

function handleBusinessBatchUpsert(body) {
  const sheet = getOrCreateBusinessSheet();
  const count = batchUpsertReceptionRows(
    sheet,
    body.businessTransactions || [],
    businessTxRowOf,
    BUSINESS_HEADERS.length
  );
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, count: count });
}

function handleBusinessDelete(body) {
  const id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  deleteReceptionRowById(getOrCreateBusinessSheet(), id);
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, id: id });
}

function listBusinessTransactions() {
  const sheet = getOrCreateBusinessSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const colCount = Math.max(sheet.getLastColumn(), BUSINESS_HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], BUSINESS_HEADERS);
  return all.slice(1).map(function (r) {
    var jamRaw = cellByHeader(r, idx, 'Jam', 2);
    return {
      id: String(cellByHeader(r, idx, 'ID', 0) || '').trim(),
      tanggal: asIsoDate(cellByHeader(r, idx, 'Tanggal', 1)),
      jam: jamRaw ? formatTime(jamRaw) : '',
      jenis: normalizeBusinessJenis(cellByHeader(r, idx, 'Jenis', 3)),
      kategori: String(cellByHeader(r, idx, 'Kategori', 4) || '').trim(),
      deskripsi: String(cellByHeader(r, idx, 'Deskripsi', 5) || '').trim(),
      pihak: String(cellByHeader(r, idx, 'Pihak', 6) || '').trim(),
      jumlah: parseSheetNumber(cellByHeader(r, idx, 'Jumlah', 7)),
      akunKas: String(cellByHeader(r, idx, 'AkunKas', 8) || 'Kas Tunai Toko').trim() || 'Kas Tunai Toko',
      sumber: String(cellByHeader(r, idx, 'Sumber', 9) || 'manual').trim() || 'manual'
    };
  }).filter(function (x) { return x.id && x.jumlah > 0; });
}

function getSpreadsheet() {
  const props = PropertiesService.getScriptProperties();
  var rawId = String(props.getProperty('SHEET_ID') || '').trim();
  if (rawId) {
    // Jika user menempelkan URL penuh Google Sheet ke SHEET_ID, ambil bagian ID-nya saja
    var urlMatch = rawId.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    var cleanId = urlMatch ? urlMatch[1] : rawId;
    return SpreadsheetApp.openById(cleanId);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getOrCreateSheet() {
  const ss = getSpreadsheet();
  if (!ss) throw new Error('Spreadsheet tidak ditemukan. Set SHEET_ID di Script Properties.');
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    safeSetTextFormat(sheet, 'A:A');
    safeSetTextFormat(sheet, 'J:J');
  } else {
    const lastCol = sheet.getLastColumn();
    if (lastCol < HEADERS.length) {
      try {
        sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
      } catch (_) {}
    }
  }
  return sheet;
}

function transactionRowOf(tx) {
  return [
    tx.tanggal || '',
    tx.tipe || '',
    tx.kategori || '',
    tx.merchant || '',
    tx.deskripsi || '',
    Number(tx.jumlah) || 0,
    tx.sumber || 'manual',
    tx.id,
    tx.akun || 'Tunai',
    tx.jam || '',
    String(tx.receiptCloudId || '').trim()
  ];
}

function handlePushAllData(body) {
  var counts = {
    transactions: batchUpsertSheetRows(getOrCreateSheet(), body.transactions || [], transactionRowOf, HEADERS.length, 8),
    budgets: batchUpsertSheetRows(getOrCreateBudgetSheet(), body.budgets || [], budgetRowOf, BUDGET_HEADERS.length, 1),
    goals: batchUpsertSheetRows(getOrCreateGoalSheet(), body.goals || [], goalRowOf, GOAL_HEADERS.length, 1),
    recurring: batchUpsertSheetRows(getOrCreateRecurringSheet(), body.recurring || [], recurringRowOf, RECURRING_HEADERS.length, 1),
    debts: batchUpsertSheetRows(getOrCreateDebtSheet(), body.debts || [], debtRowOf, DEBT_HEADERS.length, 1),
    debtPayments: batchUpsertSheetRows(getOrCreateDebtPaymentSheet(), body.debtPayments || [], debtPaymentRowOf, DEBT_PAYMENT_HEADERS.length, 1),
    envelopes: batchUpsertSheetRows(getOrCreateEnvelopeSheet(), body.envelopes || [], envelopeRowOf, ENVELOPE_HEADERS.length, 1),
    gifts: batchUpsertSheetRows(getOrCreateGiftSheet(), body.gifts || [], giftRowOf, GIFT_HEADERS.length, 1),
    crypto: batchUpsertSheetRows(getOrCreateCryptoSheet(), body.crypto || [], cryptoRowOf, CRYPTO_HEADERS.length, 1),
    bankPockets: batchUpsertSheetRows(getOrCreatePocketSheet(), body.bankPockets || [], pocketRowOf, POCKET_HEADERS.length, 1),
    bankDeposits: batchUpsertSheetRows(getOrCreateDepositSheet(), body.bankDeposits || [], depositRowOf, DEPOSIT_HEADERS.length, 1),
    businessTransactions: batchUpsertSheetRows(getOrCreateBusinessSheet(), body.businessTransactions || [], businessTxRowOf, BUSINESS_HEADERS.length, 1),
    creditCards: batchUpsertSheetRows(getOrCreateCreditCardSheet(), body.creditCards || [], creditCardRowOf, CREDIT_CARD_HEADERS.length, 1),
    creditInstallments: batchUpsertSheetRows(getOrCreateCreditInstallmentSheet(), body.creditInstallments || [], creditInstallmentRowOf, CREDIT_INSTALLMENT_HEADERS.length, 1),
    noSpendCheckIns: Array.isArray(body.noSpendCheckIns) ? mergeStreakNoSpendDates(body.noSpendCheckIns).length : listStreakNoSpendDates().length
  };
  var savedAccountPrefs = body.accountPrefs ? saveAccountPrefs(body.accountPrefs, false) : readAccountPrefs();
  return jsonResponse({
    ok: true,
    apiVersion: CATALYST_API_VERSION,
    counts: counts,
    noSpendCheckIns: listStreakNoSpendDates(),
    accountPrefs: savedAccountPrefs
  });
}

// =========================================================================
//  API STREAK: CHECK-IN HARI TANPA BELANJA (Rp 0) - SINKRON 2 ARAH CLOUD
// =========================================================================

function sanitizeNoSpendDates(rawList) {
  if (!Array.isArray(rawList)) return [];
  var seen = {};
  var out = [];
  for (var i = 0; i < rawList.length; i++) {
    var s = String(rawList[i] || '').trim().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s) && !seen[s]) {
      seen[s] = true;
      out.push(s);
    }
  }
  out.sort();
  if (out.length > 400) out = out.slice(out.length - 400);
  return out;
}

function listStreakNoSpendDates() {
  var props = PropertiesService.getScriptProperties();
  var raw = String(props.getProperty(STREAK_NO_SPEND_PROP) || '').trim();
  if (!raw) return [];
  try {
    return sanitizeNoSpendDates(JSON.parse(raw));
  } catch (e) {
    return sanitizeNoSpendDates(raw.split('|'));
  }
}

function saveStreakNoSpendDates(dates) {
  var clean = sanitizeNoSpendDates(dates);
  PropertiesService.getScriptProperties().setProperty(STREAK_NO_SPEND_PROP, JSON.stringify(clean));
  return clean;
}

function mergeStreakNoSpendDates(incoming) {
  var current = listStreakNoSpendDates();
  return saveStreakNoSpendDates(current.concat(Array.isArray(incoming) ? incoming : []));
}

function handleStreakNoSpendToggle(body) {
  var date = String(body.date || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return jsonResponse({ ok: false, error: 'Format tanggal check-in tidak valid (yyyy-MM-dd).' });
  }
  var current = listStreakNoSpendDates();
  var idx = current.indexOf(date);
  var enabled = body.enabled !== undefined ? !!body.enabled : (idx < 0);
  if (enabled && idx < 0) {
    current.push(date);
  } else if (!enabled && idx >= 0) {
    current.splice(idx, 1);
  }
  var updated = saveStreakNoSpendDates(current);
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, noSpendCheckIns: updated });
}

function handleStreakNoSpendSync(body) {
  var mode = String(body.mode || 'merge').trim().toLowerCase();
  var dates = Array.isArray(body.dates) ? body.dates : [];
  var updated = mode === 'replace' ? saveStreakNoSpendDates(dates) : mergeStreakNoSpendDates(dates);
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, noSpendCheckIns: updated });
}

// =========================================================================
//  TATA LETAK DOMPET / AKUN - SINKRON 2 ARAH ANDROID <-> WEB
// =========================================================================

function sanitizeAccountNameList(rawList) {
  if (!Array.isArray(rawList)) return [];
  var seen = {};
  var out = [];
  for (var i = 0; i < rawList.length; i++) {
    var s = String(rawList[i] || '').trim().slice(0, 60);
    if (!s) continue;
    var key = s.toLowerCase();
    if (!seen[key]) {
      seen[key] = true;
      out.push(s);
    }
  }
  return out.slice(0, 120);
}

function sanitizeAccountGroupMap(rawMap) {
  var out = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
  var keys = Object.keys(rawMap);
  for (var i = 0; i < keys.length && i < 120; i++) {
    var k = String(keys[i] || '').trim().slice(0, 60);
    var v = String(rawMap[keys[i]] || '').trim().toUpperCase().slice(0, 24);
    if (k && v) out[k] = v;
  }
  return out;
}

function sanitizeMoneyOrder(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  var valid = {};
  for (var i = 0; i < DEFAULT_MONEY_ORDER.length; i++) valid[DEFAULT_MONEY_ORDER[i]] = true;
  var seen = {};
  var out = [];
  for (var j = 0; j < rawList.length; j++) {
    var id = String(rawList[j] || '').trim().toLowerCase();
    if (!id || !valid[id] || seen[id]) continue;
    seen[id] = true;
    out.push(id);
  }
  if (out.length === 0) return [];
  for (var k = 0; k < DEFAULT_MONEY_ORDER.length; k++) {
    var defId = DEFAULT_MONEY_ORDER[k];
    if (!seen[defId]) {
      seen[defId] = true;
      out.push(defId);
    }
  }
  return out;
}

function sanitizeHiddenMoneySections(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  var valid = {};
  for (var i = 0; i < DEFAULT_MONEY_ORDER.length; i++) valid[DEFAULT_MONEY_ORDER[i]] = true;
  var seen = {};
  var out = [];
  for (var j = 0; j < rawList.length; j++) {
    var id = String(rawList[j] || '').trim().toLowerCase();
    if (!id || !valid[id] || seen[id]) continue;
    seen[id] = true;
    out.push(id);
  }
  // Selalu sisakan minimal 1 kartu Money agar halaman tidak kosong total
  if (out.length >= DEFAULT_MONEY_ORDER.length) {
    out.pop();
  }
  return out;
}

function sanitizeCustomCategories(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  var seen = {};
  var out = [];
  var safeSvgRe = /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s+\-]+$/;
  var safeHexRe = /^#[0-9A-Fa-f]{6}$/;
  for (var i = 0; i < rawList.length && out.length < 60; i++) {
    var item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    var name = String(item.name || '').trim().slice(0, 32);
    if (!name) continue;
    var key = name.toLowerCase();
    if (seen[key]) continue;
    seen[key] = true;
    var svgPath = String(item.svgPath || '').trim();
    if (svgPath.length > 1200 || (svgPath && !safeSvgRe.test(svgPath))) svgPath = '';
    var iconKey = String(item.iconKey || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32);
    var emoji = String(item.emoji || '').trim().slice(0, 8);
    var tintHex = String(item.tintHex || '').trim();
    if (!safeHexRe.test(tintHex)) tintHex = '#7C3AED';
    var bgHex = String(item.bgHex || '').trim();
    if (!safeHexRe.test(bgHex)) bgHex = '#EDE9FE';
    out.push({
      name: name,
      svgPath: svgPath,
      iconKey: iconKey,
      emoji: emoji,
      tintHex: tintHex,
      bgHex: bgHex,
      createdAt: Number(item.createdAt) || 0
    });
  }
  return out;
}

function sanitizeCustomBlockRules(rawList) {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  var seen = {};
  var out = [];
  for (var i = 0; i < rawList.length && out.length < 120; i++) {
    var item = rawList[i];
    if (!item || typeof item !== 'object') continue;
    var pattern = String(item.pattern || '').trim().replace(/\s+/g, ' ').slice(0, 120);
    if (pattern.length < 2) continue;
    var appFilter = String(item.appFilter || '').trim().slice(0, 60);
    var key = pattern.toLowerCase() + '||' + appFilter.toLowerCase();
    if (seen[key]) continue;
    seen[key] = true;
    var id = String(item.id || '').trim().slice(0, 64) || ('blk_' + (i + 1) + '_' + Date.now());
    out.push({
      id: id,
      pattern: pattern,
      appFilter: appFilter,
      createdAt: Number(item.createdAt) || 0
    });
  }
  return out;
}

function readAccountPrefs() {
  var raw = String(PropertiesService.getScriptProperties().getProperty(ACCOUNT_PREFS_PROP) || '').trim();
  if (!raw) {
    return { accountOrder: [], addedAccounts: [], customAccountGroups: {}, moneyOrder: [], hiddenMoneySections: [], customCategories: [], customBlockRules: [], updatedAt: 0 };
  }
  try {
    var obj = JSON.parse(raw);
    return {
      accountOrder: sanitizeAccountNameList(obj.accountOrder),
      addedAccounts: sanitizeAccountNameList(obj.addedAccounts),
      customAccountGroups: sanitizeAccountGroupMap(obj.customAccountGroups),
      moneyOrder: sanitizeMoneyOrder(obj.moneyOrder),
      hiddenMoneySections: sanitizeHiddenMoneySections(obj.hiddenMoneySections),
      customCategories: sanitizeCustomCategories(obj.customCategories),
      customBlockRules: sanitizeCustomBlockRules(obj.customBlockRules),
      updatedAt: Number(obj.updatedAt) || 0
    };
  } catch (e) {
    return { accountOrder: [], addedAccounts: [], customAccountGroups: {}, moneyOrder: [], hiddenMoneySections: [], customCategories: [], customBlockRules: [], updatedAt: 0 };
  }
}

function safeReadAccountPrefs(warnings) {
  try {
    return readAccountPrefs();
  } catch (err) {
    if (warnings) warnings.accountPrefs = String(err);
    return { accountOrder: [], addedAccounts: [], customAccountGroups: {}, moneyOrder: [], hiddenMoneySections: [], customCategories: [], customBlockRules: [], updatedAt: 0 };
  }
}

function saveAccountPrefs(incoming, forceOverwrite) {
  var current = readAccountPrefs();
  var incOrder = sanitizeAccountNameList(incoming && incoming.accountOrder);
  var incAdded = sanitizeAccountNameList(incoming && incoming.addedAccounts);
  var incGroups = sanitizeAccountGroupMap(incoming && incoming.customAccountGroups);
  var incMoneyOrder = sanitizeMoneyOrder(incoming && incoming.moneyOrder);
  var hasHiddenField = !!(incoming && Array.isArray(incoming.hiddenMoneySections));
  var incHidden = hasHiddenField ? sanitizeHiddenMoneySections(incoming.hiddenMoneySections) : current.hiddenMoneySections;
  var hasCustomCatField = !!(incoming && Array.isArray(incoming.customCategories));
  var incCustomCats = hasCustomCatField ? sanitizeCustomCategories(incoming.customCategories) : current.customCategories;
  var hasCustomBlockField = !!(incoming && Array.isArray(incoming.customBlockRules));
  var incCustomBlocks = hasCustomBlockField ? sanitizeCustomBlockRules(incoming.customBlockRules) : current.customBlockRules;
  var incAt = Number(incoming && incoming.updatedAt) || Date.now();

  if (!forceOverwrite && current.updatedAt > 0 && incAt < current.updatedAt) {
    return current;
  }
  var next = {
    accountOrder: incOrder.length > 0 ? incOrder : current.accountOrder,
    addedAccounts: (incoming && Array.isArray(incoming.addedAccounts)) ? incAdded : current.addedAccounts,
    customAccountGroups: (incoming && incoming.customAccountGroups && typeof incoming.customAccountGroups === 'object')
      ? incGroups : current.customAccountGroups,
    moneyOrder: incMoneyOrder.length > 0 ? incMoneyOrder : current.moneyOrder,
    hiddenMoneySections: incHidden,
    customCategories: incCustomCats,
    customBlockRules: incCustomBlocks,
    updatedAt: Math.max(incAt, current.updatedAt)
  };
  PropertiesService.getScriptProperties().setProperty(ACCOUNT_PREFS_PROP, JSON.stringify(next));
  return next;
}

function handleAccountPrefsSync(body) {
  var prefs = body.accountPrefs || {
    accountOrder: body.accountOrder,
    addedAccounts: body.addedAccounts,
    customAccountGroups: body.customAccountGroups,
    moneyOrder: body.moneyOrder,
    hiddenMoneySections: body.hiddenMoneySections,
    customCategories: body.customCategories,
    customBlockRules: body.customBlockRules,
    updatedAt: body.updatedAt
  };
  var saved = saveAccountPrefs(prefs, !!body.force);
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, accountPrefs: saved });
}

function appendTransaction(tx) {
  const sheet = getOrCreateSheet();
  sheet.appendRow([
    tx.tanggal,
    tx.tipe,
    tx.kategori,
    tx.merchant,
    tx.deskripsi,
    tx.jumlah,
    tx.sumber,
    tx.id,
    tx.akun,
    tx.jam || '',
    String(tx.receiptCloudId || '').trim()
  ]);
}

function writeTransactionRowSafe(sheet, rowIndex, row) {
  try {
    sheet.getRange(rowIndex, 1, 1, HEADERS.length).setValues([row]);
  } catch (err) {
    // Jika sheet Transaksi diformat sebagai Google Sheets Table dengan dropdown ketat pada kolom Sumber (G),
    // bersihkan validasi pada sel Sumber baris tersebut atau fallback ke 'manual' agar transaksi hutang/rutin tetap masuk.
    try {
      sheet.getRange(rowIndex, 7).clearDataValidations();
      sheet.getRange(rowIndex, 1, 1, HEADERS.length).setValues([row]);
    } catch (_) {
      var fallbackRow = row.slice();
      fallbackRow[6] = 'manual';
      sheet.getRange(rowIndex, 1, 1, HEADERS.length).setValues([fallbackRow]);
    }
  }
}

/** Tulis transaksi by ID: update kalau sudah ada, append kalau belum. Mencegah duplikat. */
function upsertTransaction(tx) {
  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  const safeTanggal = sanitizeIsoDateServer(tx.tanggal);
  const row = [
    safeTanggal, tx.tipe, tx.kategori, tx.merchant, tx.deskripsi,
    tx.jumlah, tx.sumber, tx.id, tx.akun, tx.jam || '', String(tx.receiptCloudId || '').trim()
  ];
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 8, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(tx.id)) {
        writeTransactionRowSafe(sheet, i + 2, row);
        return;
      }
    }
  }
  try {
    sheet.appendRow(row);
  } catch (err) {
    writeTransactionRowSafe(sheet, lastRow + 1, row);
  }
}

function listTransactions() {
  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const colCount = Math.max(sheet.getLastColumn(), HEADERS.length);
  const all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  const idx = buildHeaderIndexMap(all[0], HEADERS);
  return all.slice(1).map(function (row) {
    return {
      tanggal: asIsoDate(cellByHeader(row, idx, 'Tanggal', 0)),
      tipe: String(cellByHeader(row, idx, 'Tipe', 1) || ''),
      kategori: String(cellByHeader(row, idx, 'Kategori', 2) || ''),
      merchant: String(cellByHeader(row, idx, 'Merchant', 3) || ''),
      deskripsi: String(cellByHeader(row, idx, 'Deskripsi', 4) || ''),
      jumlah: parseSheetNumber(cellByHeader(row, idx, 'Jumlah', 5)),
      sumber: String(cellByHeader(row, idx, 'Sumber', 6) || ''),
      id: String(cellByHeader(row, idx, 'ID', 7) || '').trim(),
      akun: String(cellByHeader(row, idx, 'Akun', 8) || 'Tunai').trim() || 'Tunai',
      jam: formatTime(cellByHeader(row, idx, 'Jam', 9)),
      receiptCloudId: String(cellByHeader(row, idx, 'FotoID', 10) || '').trim()
    };
  }).filter(function (t) { return t.id; });
}

function computeBalances() {
  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { total: 0, byAccount: {} };

  const rows = sheet.getRange(2, 2, lastRow - 1, 8).getValues(); // Tipe..Akun (B..I)
  let total = 0;
  const byAccount = {};
  for (var i = 0; i < rows.length; i++) {
    var tipe = String(rows[i][0] || '').toLowerCase();
    var jumlah = Number(rows[i][4]) || 0;
    var akun = String(rows[i][7] || 'Tunai').trim() || 'Tunai';
    var delta = tipe === 'pemasukan' ? jumlah : (tipe === 'pengeluaran' ? -jumlah : 0);
    total += delta;
    byAccount[akun] = (byAccount[akun] || 0) + delta;
  }
  return { total: total, byAccount: byAccount };
}

/**
 * Cari kredensial Telegram. Prioritas:
 *   1. override (dari payload aplikasi)
 *   2. Script Properties (kompat dengan setup lama)
 */
function resolveTelegram(override) {
  if (override && override.token && override.chatId) {
    return { token: String(override.token), chatId: String(override.chatId) };
  }
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('TELEGRAM_BOT_TOKEN');
  const chatId = props.getProperty('TELEGRAM_CHAT_ID');
  if (token && chatId) return { token: token, chatId: chatId };
  return null;
}

function sendTelegramNotification(tx, balances, override) {
  const tg = resolveTelegram(override);
  if (!tg) return;

  const isIncome = (tx.tipe || '').toLowerCase() === 'pemasukan';
  const tipeEmoji = isIncome ? '🟢' : '🔴';
  const tandaJumlah = isIncome ? '+' : '-';
  const jumlahFmt = formatRupiah(Number(tx.jumlah) || 0);

  const safeDate = sanitizeIsoDateServer(tx.tanggal);
  const lines = [
    tipeEmoji + ' *Transaksi Baru*',
    '',
    '*Tanggal:* ' + safeDate + (tx.jam ? ' ' + tx.jam : ''),
    '*Tipe:* ' + (tx.tipe || '-'),
    '*Kategori:* ' + (tx.kategori || '-'),
    '*Akun:* ' + (tx.akun || 'Tunai'),
    '*Merchant:* ' + (tx.merchant || '-'),
    '*Jumlah:* ' + tandaJumlah + ' ' + jumlahFmt,
  ];
  if (tx.deskripsi) lines.push('*Catatan:* ' + tx.deskripsi);

  if (balances) {
    var fromBal = balances.byAccount && balances.byAccount[tx.akun] != null
      ? balances.byAccount[tx.akun] : 0;

    lines.push('');
    lines.push('💰 *Saldo Total:* ' + formatRupiah(balances.total));
    lines.push('🏷 Sisa ' + (tx.akun || 'Tunai') + ': ' + formatRupiah(fromBal));

    var keys = Object.keys(balances.byAccount).sort();
    var others = [];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k === tx.akun) continue;
      if (Number(balances.byAccount[k]) === 0) continue;
      others.push('   ' + k + ': ' + formatRupiah(balances.byAccount[k]));
    }
    if (others.length > 0) {
      lines.push('');
      lines.push('*Akun Lain:*');
      for (var j = 0; j < others.length; j++) lines.push(others[j]);
    }
  }

  if (tx.sumber) {
    lines.push('');
    lines.push('_sumber: ' + tx.sumber + '_');
  }

  postTelegram(tg, lines);
}

function sendTelegramTransferNotification(t, balances, override) {
  const tg = resolveTelegram(override);
  if (!tg) return;

  const fromBal = balances && balances.byAccount ? (balances.byAccount[t.fromAkun] || 0) : 0;
  const toBal   = balances && balances.byAccount ? (balances.byAccount[t.toAkun]   || 0) : 0;
  const total   = balances ? balances.total : 0;

  const lines = [
    '🔁 *Pemindahan Saldo*',
    '',
    '*Tanggal:* ' + (t.tanggal || '-') + (t.jam ? ' ' + t.jam : ''),
    '*Pindah dari:* ' + t.fromAkun + ' ➜ ' + t.toAkun,
    '*Nominal:* ' + formatRupiah(t.jumlah),
  ];
  if (t.deskripsi) lines.push('*Catatan:* ' + t.deskripsi);

  lines.push('');
  lines.push('🔻 Sisa ' + t.fromAkun + ': ' + formatRupiah(fromBal));
  lines.push('🔺 Saldo ' + t.toAkun + ': ' + formatRupiah(toBal));
  lines.push('💰 *Saldo Total:* ' + formatRupiah(total));

  // Rincian saldo akun lain (selain akun asal & tujuan, skip yang 0)
  if (balances && balances.byAccount) {
    var keys = Object.keys(balances.byAccount).sort();
    var others = [];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k === t.fromAkun || k === t.toAkun) continue;
      if (Number(balances.byAccount[k]) === 0) continue;
      others.push('   ' + k + ': ' + formatRupiah(balances.byAccount[k]));
    }
    if (others.length > 0) {
      lines.push('');
      lines.push('*Akun Lain:*');
      for (var j = 0; j < others.length; j++) lines.push(others[j]);
    }
  }

  postTelegram(tg, lines);
}

function postTelegram(tg, lines) {
  const url = 'https://api.telegram.org/bot' + tg.token + '/sendMessage';
  UrlFetchApp.fetch(url, {
    method: 'post',
    muteHttpExceptions: true,
    payload: {
      chat_id: tg.chatId,
      text: lines.join('\n'),
      parse_mode: 'Markdown'
    }
  });
}

// ============================================================================
// MODE POLLING (getUpdates) — alternatif andal untuk webhook.
//
// KENAPA: Apps Script Web App SELALU membalas POST dengan redirect 302. Telegram
// tidak mengikuti redirect untuk webhook, jadi menganggap tiap kiriman GAGAL,
// lalu macet meretry update yang sama dan menahan update berikutnya. Akibatnya
// bot hanya membalas sekali tiap kali webhook di-set ulang, lalu diam.
//
// SOLUSI: jangan pakai webhook. Pasang time-driven trigger (tiap 1 menit) yang
// memanggil pollTelegram(): Apps Script MENARIK update via getUpdates dengan
// offset, proses, lalu acknowledge. Ini melewati masalah 302 sepenuhnya.
//
// Cara pakai (jalankan sekali dari editor Apps Script):
//   enableTelegramPolling()   → hapus webhook + buat trigger 1 menit
//   disableTelegramPolling()  → hapus trigger
// ============================================================================

/** Setup polling: hapus webhook, buang antrian, lalu pasang trigger tiap 1 menit. */
function enableTelegramPolling() {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('TELEGRAM_BOT_TOKEN');
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN belum diset di Script Properties.');

  // Lepas webhook + buang antrian lama (kalau sebelumnya pakai webhook)
  UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + token + '/deleteWebhook?drop_pending_updates=true',
    { muteHttpExceptions: true }
  );

  // Hapus trigger lama supaya tidak dobel
  disableTelegramPolling();

  ScriptApp.newTrigger('pollTelegram')
    .timeBased()
    .everyMinutes(1)
    .create();

  // Mulai dari update terbaru (skip backlog) agar tidak membalas pesan lama
  props.deleteProperty('TG_UPDATE_OFFSET');
  return 'Polling aktif: bot akan cek pesan tiap ~1 menit.';
}

/** Matikan polling: hapus semua trigger pollTelegram. */
function disableTelegramPolling() {
  const triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'pollTelegram') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  return 'Polling dimatikan.';
}

/**
 * Dipanggil oleh time-trigger. Tarik update via getUpdates memakai offset
 * tersimpan, proses tiap update, lalu majukan offset (acknowledge).
 * LockService mencegah dua eksekusi trigger jalan bersamaan.
 */
function pollTelegram() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return; // eksekusi lain sedang jalan

  try {
    const props = PropertiesService.getScriptProperties();
    const token = props.getProperty('TELEGRAM_BOT_TOKEN');
    if (!token) return;

    var offset = Number(props.getProperty('TG_UPDATE_OFFSET') || 0);
    const url = 'https://api.telegram.org/bot' + token + '/getUpdates' +
      '?timeout=0&allowed_updates=' + encodeURIComponent('["message","edited_message"]') +
      (offset > 0 ? '&offset=' + offset : '');

    const resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    const data = JSON.parse(resp.getContentText());
    if (!data.ok || !data.result || data.result.length === 0) return;

    var maxId = offset - 1;
    for (var i = 0; i < data.result.length; i++) {
      const upd = data.result[i];
      dispatchTelegramUpdate(upd, props);
      if (Number(upd.update_id) > maxId) maxId = Number(upd.update_id);
    }
    // Offset = update_id terakhir + 1 → acknowledge ke Telegram (tak dikirim lagi)
    props.setProperty('TG_UPDATE_OFFSET', String(maxId + 1));
  } finally {
    lock.releaseLock();
  }
}

/**
 * Dedup update Telegram berbasis himpunan id yang sudah diproses.
 * Disimpan di Script Property TG_PROCESSED_IDS sebagai daftar dipisah koma,
 * dibatasi 300 id terakhir agar tidak melebihi batas ukuran property (~9KB).
 * Mengembalikan true kalau id sudah pernah diproses (harus diabaikan).
 */
function isUpdateProcessed(props, updateId) {
  const raw = props.getProperty('TG_PROCESSED_IDS') || '';
  const ids = raw ? raw.split(',') : [];
  const idStr = String(updateId);
  if (ids.indexOf(idStr) !== -1) return true;
  ids.push(idStr);
  // Simpan hanya 300 id terakhir
  const trimmed = ids.length > 300 ? ids.slice(ids.length - 300) : ids;
  props.setProperty('TG_PROCESSED_IDS', trimmed.join(','));
  return false;
}

/**
 * Tangani pesan masuk dari Telegram (set webhook bot ke URL Web App ini).
 * Perintah:
 *   /saldo  → ringkasan saldo total + per akun
 *   /bulan  → ringkasan pemasukan/pengeluaran bulan ini
 *   /help   → daftar perintah
 * Keamanan: hanya membalas kalau chat_id == TELEGRAM_CHAT_ID (atau ke chat pengirim).
 */
function handleTelegramUpdate(update) {
  const props = PropertiesService.getScriptProperties();
  dispatchTelegramUpdate(update, props);
  return jsonResponse({ ok: true });
}

/**
 * Inti pemrosesan satu update Telegram. Dipakai bersama oleh:
 *   - handleTelegramUpdate (mode webhook / doPost)
 *   - pollTelegram (mode polling getUpdates via time-trigger)
 * Mengembalikan true kalau update diproses (untuk keperluan offset polling).
 */
function dispatchTelegramUpdate(update, props) {
  const msg = update.message || update.edited_message;
  if (!msg || !msg.chat) return false;

  // Dedup berbasis HIMPUNAN update_id yang sudah diproses (maks 300 terakhir),
  // supaya update yang datang tidak berurutan tidak terblokir permanen.
  const updateId = Number(update.update_id || 0);
  if (updateId > 0 && isUpdateProcessed(props, updateId)) {
    return false; // sudah pernah diproses → abaikan
  }

  const chatId = String(msg.chat.id);
  const text = String(msg.text || '').trim().toLowerCase();
  const token = props.getProperty('TELEGRAM_BOT_TOKEN');
  if (!token) return false;

  // Batasi hanya chat yang diizinkan (kalau TELEGRAM_CHAT_ID diset)
  const allowedChat = props.getProperty('TELEGRAM_CHAT_ID');
  if (allowedChat && chatId !== String(allowedChat)) {
    replyTelegram(token, chatId, ['⚠️ Chat ini tidak diizinkan.']);
    return true;
  }

  const cmd = text.split(/\s+/)[0].replace(/@.*$/, ''); // buang @namabot

  if (cmd === '/saldo' || cmd === 'saldo') {
    replyTelegram(token, chatId, buildSaldoLines());
  } else if (cmd === '/bulan' || cmd === 'bulan') {
    replyTelegram(token, chatId, buildBulanLines());
  } else if (cmd === '/hutang' || cmd === 'hutang') {
    replyTelegram(token, chatId, buildHutangLines());
  } else if (cmd === '/start' || cmd === '/help' || cmd === 'help') {
    replyTelegram(token, chatId, [
      '🤖 *Catalyst Bot*',
      '',
      'Perintah tersedia:',
      '/saldo — saldo total & per akun',
      '/bulan — ringkasan bulan ini',
      '/hutang — ringkasan hutang & piutang aktif',
      '/help — bantuan'
    ]);
  } else {
    replyTelegram(token, chatId, [
      'Perintah tidak dikenal. Ketik /help untuk daftar perintah.'
    ]);
  }
  return true;
}

function buildSaldoLines() {
  const balances = computeBalances();
  const lines = ['💰 *Info Saldo*', '', '*Saldo Total:* ' + formatRupiah(balances.total)];
  const keys = Object.keys(balances.byAccount).sort();
  var any = false;
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (Number(balances.byAccount[k]) === 0) continue;
    if (!any) { lines.push(''); lines.push('*Per Akun:*'); any = true; }
    lines.push('   ' + k + ': ' + formatRupiah(balances.byAccount[k]));
  }
  lines.push('');
  lines.push('_per ' + formatDateTime(new Date()) + '_');
  return lines;
}

function buildBulanLines() {
  const sheet = getOrCreateSheet();
  const lastRow = sheet.getLastRow();
  const now = new Date();
  const ym = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2);
  var income = 0, expense = 0, count = 0;
  if (lastRow >= 2) {
    const rows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
    for (var i = 0; i < rows.length; i++) {
      var tgl = formatDate(rows[i][0]);
      if (tgl.indexOf(ym) !== 0) continue;
      var tipe = String(rows[i][1] || '').toLowerCase();
      var kategori = String(rows[i][2] || '');
      if (kategori.toLowerCase() === 'transfer') continue;
      var jumlah = Number(rows[i][5]) || 0;
      if (tipe === 'pemasukan') income += jumlah;
      else if (tipe === 'pengeluaran') expense += jumlah;
      count++;
    }
  }
  return [
    '📅 *Ringkasan ' + ym + '*',
    '',
    '🟢 Pemasukan: ' + formatRupiah(income),
    '🔴 Pengeluaran: ' + formatRupiah(expense),
    '💵 Selisih: ' + formatRupiah(income - expense),
    '🧾 Transaksi: ' + count
  ];
}

function buildHutangLines() {
  const debts = listDebts();
  const activeHutang = debts.filter(function (d) { return !d.settled && d.tipe === 'HUTANG'; });
  const activePiutang = debts.filter(function (d) { return !d.settled && d.tipe === 'PIUTANG'; });
  const totalHutang = activeHutang.reduce(function (s, d) { return s + Math.max(0, d.amount - d.paidAmount); }, 0);
  const totalPiutang = activePiutang.reduce(function (s, d) { return s + Math.max(0, d.amount - d.paidAmount); }, 0);

  const lines = [
    '📋 *Ringkasan Hutang & Piutang*',
    '',
    '🔴 *Hutang Saya:* ' + formatRupiah(totalHutang) + ' (' + activeHutang.length + ' aktif)',
    '🟢 *Hutang Orang ke Kita:* ' + formatRupiah(totalPiutang) + ' (' + activePiutang.length + ' aktif)'
  ];

  if (activeHutang.length > 0) {
    lines.push('');
    lines.push('*Daftar Hutang Saya:*');
    for (var i = 0; i < Math.min(activeHutang.length, 5); i++) {
      var h = activeHutang[i];
      lines.push('   • ' + h.personName + ': ' + formatRupiah(Math.max(0, h.amount - h.paidAmount)));
    }
  }
  if (activePiutang.length > 0) {
    lines.push('');
    lines.push('*Daftar Hutang Orang ke Kita:*');
    for (var j = 0; j < Math.min(activePiutang.length, 5); j++) {
      var p = activePiutang[j];
      lines.push('   • ' + p.personName + ': ' + formatRupiah(Math.max(0, p.amount - p.paidAmount)));
    }
  }
  return lines;
}

function replyTelegram(token, chatId, lines) {
  const url = 'https://api.telegram.org/bot' + token + '/sendMessage';
  UrlFetchApp.fetch(url, {
    method: 'post',
    muteHttpExceptions: true,
    payload: {
      chat_id: chatId,
      text: lines.join('\n'),
      parse_mode: 'Markdown'
    }
  });
}

/**
 * Simpan kredensial Telegram ke Script Properties dan daftarkan webhook bot
 * supaya bot bisa menerima & membalas perintah /saldo.
 * body: { token, chatId, webAppUrl }
 */
function handleSetupTelegramBot(body) {
  const token = String(body.token || '').trim();
  const chatId = String(body.chatId || '').trim();
  const webAppUrl = String(body.webAppUrl || '').trim();

  if (!token) return jsonResponse({ ok: false, error: 'Bot token kosong' });
  if (!webAppUrl) return jsonResponse({ ok: false, error: 'URL Web App kosong' });

  const props = PropertiesService.getScriptProperties();
  props.setProperty('TELEGRAM_BOT_TOKEN', token);
  if (chatId) props.setProperty('TELEGRAM_CHAT_ID', chatId);

  // Daftarkan webhook bot ke Web App ini.
  // drop_pending_updates=true: buang antrian update lama yang nyangkut di Telegram,
  //   supaya bot tidak membalas ulang pesan/perintah lama saat webhook (re)aktif.
  // allowed_updates: cukup pesan, kurangi jenis update yang tidak dipakai.
  const setUrl = 'https://api.telegram.org/bot' + token +
    '/setWebhook?url=' + encodeURIComponent(webAppUrl) +
    '&drop_pending_updates=true' +
    '&allowed_updates=' + encodeURIComponent('["message","edited_message"]');
  var ok = false, desc = '';
  try {
    const resp = UrlFetchApp.fetch(setUrl, { muteHttpExceptions: true });
    const parsed = JSON.parse(resp.getContentText());
    ok = parsed.ok === true;
    desc = parsed.description || '';
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Gagal set webhook: ' + err });
  }

  if (!ok) return jsonResponse({ ok: false, error: 'Telegram menolak setWebhook: ' + desc });

  // Kirim pesan konfirmasi ke chat (best-effort)
  if (chatId) {
    replyTelegram(token, chatId, [
      '✅ *Bot Cek Saldo aktif!*',
      '',
      'Kirim /saldo untuk cek saldo, /bulan untuk ringkasan bulan ini.'
    ]);
  }
  return jsonResponse({ ok: true, message: 'Bot aktif. Kirim /saldo ke bot.' });
}

function formatRupiah(n) {
  return 'Rp ' + Math.round(n).toLocaleString('id-ID');
}

function isDateValue(v) {
  return v instanceof Date || Object.prototype.toString.call(v) === '[object Date]';
}

function formatDate(v) {
  if (isDateValue(v)) {
    var y = v.getFullYear();
    var m = ('0' + (v.getMonth() + 1)).slice(-2);
    var d = ('0' + v.getDate()).slice(-2);
    return y + '-' + m + '-' + d;
  }
  return String(v || '');
}

function formatTime(v) {
  if (isDateValue(v)) {
    var h = ('0' + v.getHours()).slice(-2);
    var m = ('0' + v.getMinutes()).slice(-2);
    var s = ('0' + v.getSeconds()).slice(-2);
    return h + ':' + m + ':' + s;
  }
  return String(v || '');
}

function nowHHmm() {
  var d = new Date();
  return ('0' + d.getHours()).slice(-2) + ':' +
         ('0' + d.getMinutes()).slice(-2) + ':' +
         ('0' + d.getSeconds()).slice(-2);
}

function formatDateTime(d) {
  return formatDate(d) + ' ' +
         ('0' + d.getHours()).slice(-2) + ':' +
         ('0' + d.getMinutes()).slice(-2) + ':' +
         ('0' + d.getSeconds()).slice(-2);
}

function buildHeaderIndexMap(headerRow, expectedHeaders) {
  var map = {};
  for (var i = 0; i < (headerRow || []).length; i++) {
    var h = String(headerRow[i] || '').trim().toLowerCase();
    if (h && map[h] === undefined) map[h] = i;
  }
  return map;
}

function cellByHeader(row, map, name, fallbackIdx) {
  var key = String(name || '').toLowerCase();
  if (map && map[key] !== undefined) return row[map[key]];
  return fallbackIdx >= 0 ? row[fallbackIdx] : '';
}

function parseBoundedInt(v, min, max, fallback) {
  if (isDateValue(v) || v === null || v === undefined || v === '') return fallback;
  var n = Math.trunc(Number(v));
  if (!isFinite(n) || n < min || n > max) return fallback;
  return n;
}

function parseSheetNumber(v) {
  if (isDateValue(v)) return 0;
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  var s = String(v || '').trim();
  if (!s) return 0;
  var direct = Number(s);
  if (isFinite(direct)) return direct;
  var cleaned = s.replace(/[^0-9,.-]/g, '').replace(/\./g, '').replace(',', '.');
  var n = Number(cleaned);
  return isFinite(n) ? n : 0;
}

/** Normalisasi nilai jadi "YYYY-MM" (tahan kalau Sheets terlanjur mengubahnya jadi Date). */
function asYearMonth(v) {
  if (isDateValue(v)) {
    return v.getFullYear() + '-' + ('0' + (v.getMonth() + 1)).slice(-2);
  }
  var s = String(v || '').trim();
  // ambil bagian YYYY-MM dari string apa pun (mis. "2026-05-01")
  var m = s.match(/(\d{4})[-\/](\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2);
  return s;
}

/** Normalisasi nilai jadi "YYYY-MM-DD" (tahan kalau Sheets mengubahnya jadi Date atau DD/MM/YYYY). */
function asIsoDate(v) {
  if (v === null || v === undefined) return '';
  if (isDateValue(v)) return formatDate(v);
  var s = String(v || '').trim();
  if (!s || /^(null|undefined|nan|n\/a|-)$/i.test(s)) return '';
  var m = s.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  var dmy = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);
  if (dmy) return dmy[3] + '-' + ('0' + dmy[2]).slice(-2) + '-' + ('0' + dmy[1]).slice(-2);
  return s;
}

/** Pastikan tanggal selalu YYYY-MM-DD yang valid; fallback ke hari ini jika kosong/"null"/rusak. */
function sanitizeIsoDateServer(v, fallbackDate) {
  var norm = asIsoDate(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(norm)) return norm;
  return formatDate(fallbackDate || new Date());
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// =====================================================================
// MACRODROID HTTP POST ENDPOINT (ingestNotification)
// =====================================================================
function parseIndonesianNotificationServer(appName, pkg, title, text, explicitAkun) {
  var combined = [appName || '', title || '', text || ''].join(' ').trim();
  var lower = combined.toLowerCase();
  if (!combined) return { ignored: true, reason: 'empty' };

  var noiseKeys = [
    'otp', 'kode verifikasi', 'verification code', 'kode rahasia', 'kode keamanan',
    'jangan bagikan', 'do not share', 'kode pin', 'reset password',
    'promo', 'diskon s/d', 'diskon hingga', 'cashback s/d', 'voucher',
    'klaim sekarang', 'serbu sekarang', 'penawaran spesial', 'gratis ongkir'
  ];
  for (var n = 0; n < noiseKeys.length; n++) {
    if (lower.indexOf(noiseKeys[n]) !== -1) {
      return { ignored: true, reason: 'non-transaction' };
    }
  }

  var rawBody = ((title || '') + ' ' + (text || '')).trim();
  var amount = 0;
  var amtPatterns = [
    /(?:Rp\.?\s*|IDR\s*)([\d.,]+)/i,
    /(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?)/,
    /(\d{4,})/
  ];
  for (var p = 0; p < amtPatterns.length; p++) {
    var m = rawBody.match(amtPatterns[p]);
    if (m && m[1]) {
      var rawNum = String(m[1]).trim();
      var cleaned;
      if (/.*,\d{2}$/.test(rawNum)) cleaned = rawNum.replace(/\./g, '').replace(',', '.');
      else if (/.*\.\d{2}$/.test(rawNum)) cleaned = rawNum.replace(/,/g, '');
      else cleaned = rawNum.replace(/[.,]/g, '');
      var val = Number(cleaned);
      if (isFinite(val) && val > 0) { amount = Math.round(val); break; }
    }
  }
  if (!(amount > 0)) return { ignored: true, reason: 'no-amount' };

  var incomeKeys = ['masuk', 'terima', 'menerima', 'diterima', 'nerima', 'received', 'credit', 'transfer masuk', 'dana masuk', 'saldo masuk', 'pemasukan', 'incoming', 'top up berhasil', 'berhasil top up', 'berhasil topup', 'top up saldo', 'topup saldo', 'topup berhasil', 'isi saldo berhasil', 'berhasil isi saldo', 'saldo bertambah', 'cashback', 'refund', 'pengembalian', 'gaji', 'bonus', 'hadiah'];
  var expenseKeys = ['keluar', 'bayar', 'payment', 'debit', 'transfer keluar', 'kirim', 'sent', 'pembelian', 'purchase', 'tarik tunai', 'withdraw', 'berhasil dibayar', 'pembayaran', 'qris', 'trx berhasil', 'transaksi berhasil'];
  var hasInc = incomeKeys.some(function (k) { return lower.indexOf(k) !== -1; });
  var hasExp = expenseKeys.some(function (k) { return lower.indexOf(k) !== -1; });
  var tipe = (hasInc && !hasExp) ? 'Pemasukan' : 'Pengeluaran';

  var pkgMap = {
    'id.dana': 'DANA', 'com.gojek.app': 'GoPay', 'com.gopay.app': 'GoPay', 'com.gojek.gopay': 'GoPay',
    'ovo.id': 'OVO', 'com.shopee.id': 'ShopeePay', 'com.shopeepay.id': 'ShopeePay',
    'com.telkom.mwallet': 'LinkAja', 'com.indomaret.isaku': 'i.Saku',
    'com.finaccel.android': 'Kredivo', 'com.emasdigi': 'Pluang',
    'com.bca': 'BCA', 'com.bca.mybca.omni.android': 'BCA', 'com.bcadigital.blu': 'Blu by BCA',
    'id.bmri.livin': 'Mandiri', 'com.bankmandiri.mandirionline': 'Mandiri',
    'id.co.bri.brimo': 'BRI', 'id.bni.wondr': 'BNI', 'src.com.bni': 'BNI',
    'com.bsm.activity2': 'BSI', 'id.co.bankbsi.superapp': 'BSI',
    'com.jago.digitalbanking': 'Bank Jago', 'id.co.bankbkemobile.digitalbank': 'SeaBank',
    'id.krom.mobile': 'Krom Bank', 'com.krom.android': 'Krom Bank', 'com.bnc.finance': 'Bank Neo (BNC)',
    'com.allo.bank': 'Allo Bank', 'com.allobank.app': 'Allo Bank',
    'id.co.superbank.app': 'Superbank', 'com.btpn.dc': 'Jenius',
    'id.co.cimbniaga.mobile.android': 'CIMB Niaga', 'net.myinfosys.permatamobilex': 'Permata',
    'id.co.bankdanamon.dbank': 'Danamon', 'com.ocbc.onemobile': 'OCBC',
    'id.co.btn.mobilebanking.android': 'BTN', 'id.co.bjj.saqu': 'Bank Saqu'
  };
  var cleanPkg = String(pkg || '').trim();
  var lowPkg = cleanPkg.toLowerCase();
  var akun = String(explicitAkun || '').trim();
  if (!akun && lowPkg) {
    if (pkgMap[lowPkg]) akun = pkgMap[lowPkg];
    else {
      for (var pk in pkgMap) {
        if (lowPkg.indexOf(pk) !== -1) { akun = pkgMap[pk]; break; }
      }
    }
  }
  if (!akun) {
    var textMatch = [
      [/\bdana\b/i, 'DANA'], [/gopay|go-pay/i, 'GoPay'], [/\bovo\b/i, 'OVO'],
      [/shopeepay|spay/i, 'ShopeePay'], [/linkaja/i, 'LinkAja'], [/seabank/i, 'SeaBank'],
      [/krom/i, 'Krom Bank'], [/jago/i, 'Bank Jago'], [/blu\b|bca digital/i, 'Blu by BCA'],
      [/jenius/i, 'Jenius'], [/neobank|\bbnc\b/i, 'Bank Neo (BNC)'], [/superbank/i, 'Superbank'],
      [/allo\s*bank/i, 'Allo Bank'], [/bca\s*syariah/i, 'BCA Syariah'], [/\bbca\b|mybca/i, 'BCA'],
      [/mandiri|livin/i, 'Mandiri'], [/\bbri\b|brimo/i, 'BRI'], [/\bbni\b|wondr/i, 'BNI'],
      [/\bbsi\b|byond/i, 'BSI'], [/cimb|octo/i, 'CIMB Niaga'], [/permata/i, 'Permata'],
      [/danamon/i, 'Danamon'], [/ocbc/i, 'OCBC'], [/\bbtn\b/i, 'BTN'], [/tunai|\bcash\b/i, 'Tunai']
    ];
    for (var w = 0; w < textMatch.length; w++) {
      if (textMatch[w][0].test(combined)) { akun = textMatch[w][1]; break; }
    }
  }
  if (!akun) akun = 'Lainnya';

  var catRules = [
    ['Makanan', /(?:gofood|grabfood|shopeefood|makan(?:an)?|\bfood\b|resto(?:ran)?|restaurant|cafe|kafe|kopi|coffee|warung|warteg|padang|kantin|kuliner|bakery|roti|\bkue\b|boba|es\s*teh|soto|bakso|\bmie\b|gacoan|ayam|geprek|nasi|sate|pecel|seblak|dimsum|ramen|sushi|pizza|burger|\bkfc\b|\bmcd\b|mcdonald|hokben|solaria|richeese|j\.?co|dunkin|starbucks|sbux|fore\s*coffee|kenangan|janji\s*jiwa|\btuku\b|point\s*coffee|mixue|chatime|momoyo|wedrink|holland\s*bakery|breadtalk|es\s*krim|ice\s*cream|gelato|catering|katering|jajan|snack|minuman|kedai|angkringan|pujasera|bebek|steak|seafood|martabak)/i],
    ['Transportasi', /(?:\bspbu\b|pertamina|pertashop|mypertamina|pertalite|pertamax|dexlite|\bsolar\b|\bshell\b|bp[\s-]?akr|vivo\s*energy|bensin|\bbbm\b|e-?toll|\btol\b|jasa\s*marga|flazz|e-?money|brizzi|tapcash|parkir|parkee|secure\s*parking|centre\s*park|sky\s*parking|goride|gocar|gobluebird|grabcar|grabbike|\bgrab\b|\bgojek\b|maxim|indrive|blue\s*bird|taksi|taxi|kereta|\bkai\b|\bkrl\b|commuter|\bmrt\b|\blrt\b|whoosh|transjakarta|busway|damri|garuda\s*indonesia|citilink|lion\s*air|airasia|bengkel|ahass|shop\s*&\s*drive|ganti\s*oli|\boli\b|tambal\s*ban|cuci\s*motor|cuci\s*mobil|ojek|ojol|transport)/i],
    ['Tagihan', /(?:listrik|\bpln\b|pdam|pam\s*jaya|indihome|biznet|myrepublic|first\s*media|iconnet|oxygen|wifi|internet|pulsa|paket\s*data|kuota|telkomsel|indosat|\bim3\b|smartfren|\bxl\b|\baxis\b|by\.?u|pascabayar|postpaid|bpjs|asuransi|premi|prudential|allianz|manulife|cicilan|angsuran|paylater|kredivo|akulaku|spaylater|gopaylater|indodana|home\s*credit|adira|leasing|pajak|\bpbb\b|samsat|stnk|\bipl\b|\bkost?\b|kontrakan|telkom)/i],
    ['Kesehatan', /(?:kesehatan|apotek|apotik|farmasi|pharmacy|kimia\s*farma|k-?24|guardian|watsons|century|\bobat\b|vitamin|suplemen|dokter|klinik|clinic|puskesmas|rumah\s*sakit|\brsud\b|\brsia\b|\brsu\b|hospital|siloam|hermina|mitra\s*keluarga|prodia|halodoc|alodokter|dental|\bgigi\b|optik|kacamata|medical)/i],
    ['Hiburan', /(?:hiburan|bioskop|cinema|\bxxi\b|\bcgv\b|cinepolis|tix\s*id|m-?tix|nonton|netflix|spotify|youtube\s*premium|yt\s*premium|disney|vidio|\bviu\b|iqiyi|wetv|apple\s*music|icloud|google\s*one|chatgpt|openai|canva|steam|playstation|xbox|nintendo|roblox|mobile\s*legends|mlbb|free\s*fire|pubg|valorant|genshin|codashop|unipin|voucher\s*game|top\s*up\s*game|\bgame\b|karaoke|billiard|bowling|\bgym\b|fitness|dufan|ancol|wisata|rekreasi|hotel|staycation|konser)/i],
    ['Investasi', /(?:investasi|reksa\s*dana|saham|obligasi|\bsbn\b|sukuk|\bemas\b|antam|pegadaian|bibit|bareksa|ajaib|stockbit|pluang|pintu|indodax|tokocrypto|reku|triv|binance|kripto|crypto|deposito)/i],
    ['Belanja', /(?:belanja|minimarket|supermarket|hypermarket|swalayan|toserba|indomaret|alfamart|alfamidi|lawson|familymart|circle\s*k|superindo|hypermart|transmart|lotte|ranch\s*market|farmers\s*market|\baeon\b|mr\.?\s*diy|ace\s*hardware|azko|ikea|informa|miniso|uniqlo|matahari|gramedia|decathlon|erafone|ibox|digimap|tokopedia|\bshopee(?!pay)\b|lazada|blibli|tiktok\s*shop|zalora|sociolla|sephora|skincare|kosmetik|baju|pakaian|sepatu|elektronik|gadget|perabot|laundry|sembako|groceries|\btoko\b|\bstore\b|\bmart\b|market)/i],
    ['Tagihan', /(?:tagihan|billing|invoice|\biuran\b|\bkredit\b)/i],
    ['Gaji', /(?:\bgaji\b|salary|payroll|\bupah\b|\bhonor\b)/i],
    ['Bonus', /(?:bonus|insentif|komisi|\bthr\b|reward|cashback|hadiah|dividen|bunga\s*tabungan|bagi\s*hasil)/i],
    ['Transfer', /(?:top\s*up|topup|isi\s*saldo|transfer|e-?wallet|bi-?fast|kirim\s*dana|kirim\s*uang|pindah\s*saldo|tarik\s*tunai)/i]
  ];
  var kategori = 'Lainnya';
  var catText = ((title || '') + ' ' + (text || '')).trim();
  for (var c = 0; c < catRules.length; c++) {
    if (catRules[c][1].test(catText)) { kategori = catRules[c][0]; break; }
  }

  var merchMatch = String(text || '').match(/(?:ke|di|dari|at|to|from|merchant)\s+([A-Z0-9][A-Za-z0-9 ._\-&]{1,49})/i);
  var merchant = merchMatch && merchMatch[1]
    ? merchMatch[1].replace(/\b(?:menggunakan|via|lewat|sebesar|senilai|rp)\b.*$/i, '').trim().slice(0, 50)
    : String(title || '').trim().slice(0, 50);
  if (!merchant) merchant = (tipe === 'Pemasukan' ? 'Pemasukan ' : 'Transaksi ') + akun;

  return {
    ignored: false,
    tanggal: formatDate(new Date()),
    jam: nowHHmm(),
    tipe: tipe,
    kategori: kategori,
    merchant: merchant,
    deskripsi: String(text || title || '').trim().slice(0, 120),
    jumlah: amount,
    akun: akun
  };
}

function handleIngestNotification(body) {
  var appName = String(body.app || body.appName || '').trim();
  var pkg = String(body.package || body.appPackage || '').trim();
  var title = String(body.title || '').trim();
  var text = String(body.text || body.body || body.message || '').trim();
  var explicitAkun = String(body.akun || body.account || '').trim();

  // Cek aturan blokir mandiri pengguna (disinkronkan lewat accountPrefs.customBlockRules)
  try {
    var prefs = readAccountPrefs();
    var rules = (prefs && Array.isArray(prefs.customBlockRules)) ? prefs.customBlockRules : [];
    var combinedLow = (title + ' ' + text).toLowerCase();
    var appLow = (appName + ' ' + pkg + ' ' + explicitAkun).toLowerCase();
    for (var ri = 0; ri < rules.length; ri++) {
      var rule = rules[ri];
      var pat = String(rule.pattern || '').trim().toLowerCase();
      if (!pat) continue;
      var af = String(rule.appFilter || '').trim().toLowerCase();
      if (af && appLow.indexOf(af) === -1) continue;
      if (combinedLow.indexOf(pat) !== -1) {
        return jsonResponse({ ok: true, ignored: true, reason: 'custom-block:' + rule.pattern });
      }
    }
  } catch (_) {}

  var parsed = parseIndonesianNotificationServer(appName, pkg, title, text, explicitAkun);
  if (parsed.ignored) {
    return jsonResponse({ ok: true, ignored: true, reason: parsed.reason });
  }

  // Auto-routing Cashback QRIS ke Kantong Extra / kantong cashback khusus bank jika terdaftar
  if (parsed.tipe === 'Pemasukan' && /cashback|kantong\s*extra/i.test(title + ' ' + text)) {
    try {
      var pockets = listPockets();
      for (var pi = 0; pi < pockets.length; pi++) {
        var pk = pockets[pi];
        if (pk.active && pk.autoRouteCashback && pk.bankName.toLowerCase() === parsed.akun.toLowerCase()) {
          parsed.akun = pk.pocketType === 'MAIN' ? pk.bankName : (pk.bankName + ' · ' + pk.name);
          break;
        }
      }
    } catch (_) {}
  }

  // Anti-duplikasi 15 baris terakhir pada tanggal & jam berdekatan (<= 3 menit)
  var sheet = getOrCreateSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow >= 2) {
    var startRow = Math.max(2, lastRow - 14);
    var count = lastRow - startRow + 1;
    var recent = sheet.getRange(startRow, 1, count, 10).getValues();
    for (var i = recent.length - 1; i >= 0; i--) {
      var rDate = asIsoDate(recent[i][0]);
      var rTipe = String(recent[i][1] || '');
      var rAmt = parseSheetNumber(recent[i][5]);
      var rAkun = String(recent[i][8] || '');
      if (rDate === parsed.tanggal &&
          Math.abs(rAmt - parsed.jumlah) < 1 &&
          rTipe.toLowerCase() === parsed.tipe.toLowerCase() &&
          rAkun.toLowerCase() === parsed.akun.toLowerCase()) {
        var rJam = formatTime(recent[i][9]);
        var pParts = parsed.jam.split(':');
        var rParts = rJam.split(':');
        if (pParts.length >= 2 && rParts.length >= 2) {
          var pMin = Number(pParts[0]) * 60 + Number(pParts[1]);
          var rMin = Number(rParts[0]) * 60 + Number(rParts[1]);
          if (Math.abs(pMin - rMin) <= 3) {
            return jsonResponse({ ok: true, ignored: true, reason: 'duplicate' });
          }
        }
      }
    }
  }

  var id = body.id || Utilities.getUuid();
  var normalized = {
    id: id,
    tanggal: parsed.tanggal,
    tipe: parsed.tipe,
    kategori: parsed.kategori,
    merchant: parsed.merchant,
    deskripsi: parsed.deskripsi,
    jumlah: parsed.jumlah,
    sumber: 'macrodroid-http',
    akun: parsed.akun,
    jam: parsed.jam
  };
  upsertTransaction(normalized);

  if (body.notify !== false) {
    var balances = computeBalances();
    sendTelegramNotification(normalized, balances, body.telegram);
  }

  return jsonResponse({
    ok: true,
    apiVersion: CATALYST_API_VERSION,
    id: id,
    transaction: normalized
  });
}


// =========================================================================
//  KARTU KREDIT & PAYLATER (LIMIT, SIKLUS TAGIHAN & CICILAN) — API v14
// =========================================================================

function getOrCreateCreditCardSheet() {
  return ensureReceptionSheet(CREDIT_CARD_SHEET, CREDIT_CARD_HEADERS, ['E:E']);
}

function creditCardRowOf(c) {
  return [
    String(c.id || '').trim(),
    String(c.name || '').trim().slice(0, 60),
    String(c.issuer || '').trim().slice(0, 40),
    String(c.cardType || 'CREDIT_CARD').trim().toUpperCase(),
    String(c.lastFour || '').replace(/\D/g, '').slice(-4),
    Math.max(0, Number(c.creditLimit) || 0),
    parseBoundedInt(c.billingDay, 1, 28, 15),
    parseBoundedInt(c.dueDay, 1, 28, 5),
    String(c.linkedAccount || c.name || 'Kartu Kredit').trim().slice(0, 60),
    String(c.accentHex || '#1E3A8A').trim().slice(0, 10),
    c.active !== false ? 'Ya' : 'Tidak',
    new Date().toISOString()
  ];
}

function handleCreditCardUpsert(body) {
  var c = body.creditCard;
  if (!c || !c.id) return jsonResponse({ ok: false, error: 'Missing creditCard.id' });
  var sheet = getOrCreateCreditCardSheet();
  upsertReceptionRowById(sheet, c.id, creditCardRowOf(c), CREDIT_CARD_HEADERS.length);
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, id: c.id });
}

function handleCreditCardDelete(body) {
  var id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  deleteReceptionRowById(getOrCreateCreditCardSheet(), id);
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, id: id });
}

function listCreditCards() {
  var sheet = getOrCreateCreditCardSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var colCount = Math.max(sheet.getLastColumn(), CREDIT_CARD_HEADERS.length);
  var all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  var idx = buildHeaderIndexMap(all[0], CREDIT_CARD_HEADERS);
  return all.slice(1).map(function (row) {
    var activeRaw = String(cellByHeader(row, idx, 'Aktif', 10) || 'Ya').trim().toLowerCase();
    return {
      id: String(cellByHeader(row, idx, 'ID', 0) || '').trim(),
      name: String(cellByHeader(row, idx, 'Nama', 1) || '').trim(),
      issuer: String(cellByHeader(row, idx, 'Penerbit', 2) || '').trim(),
      cardType: String(cellByHeader(row, idx, 'Tipe', 3) || 'CREDIT_CARD').trim().toUpperCase(),
      lastFour: String(cellByHeader(row, idx, 'EmpatDigit', 4) || '').replace(/\D/g, '').slice(-4),
      creditLimit: parseSheetNumber(cellByHeader(row, idx, 'Limit', 5)),
      billingDay: parseBoundedInt(cellByHeader(row, idx, 'TglCetak', 6), 1, 28, 15),
      dueDay: parseBoundedInt(cellByHeader(row, idx, 'TglJatuhTempo', 7), 1, 28, 5),
      linkedAccount: String(cellByHeader(row, idx, 'AkunTerkait', 8) || '').trim(),
      accentHex: String(cellByHeader(row, idx, 'WarnaHex', 9) || '#1E3A8A').trim(),
      active: activeRaw !== 'tidak' && activeRaw !== 'false' && activeRaw !== '0'
    };
  }).filter(function (c) { return c.id && c.name; });
}

function getOrCreateCreditInstallmentSheet() {
  return ensureReceptionSheet(CREDIT_INSTALLMENT_SHEET, CREDIT_INSTALLMENT_HEADERS, ['I:I']);
}

function creditInstallmentRowOf(it) {
  var tenor = parseBoundedInt(it.tenorMonths, 1, 120, 3);
  var paid = parseBoundedInt(it.paidMonths, 0, tenor, 0);
  var total = Math.max(0, Number(it.totalAmount) || 0);
  var monthly = Number(it.monthlyAmount) > 0 ? Number(it.monthlyAmount) : Math.round(total / tenor);
  return [
    String(it.id || '').trim(),
    String(it.cardId || '').trim(),
    String(it.title || '').trim().slice(0, 80),
    total,
    tenor,
    paid,
    monthly,
    Math.max(0, Number(it.interestRateMonthly) || 0),
    sanitizeIsoDateServer(it.startDate),
    String(it.catatan || '').trim().slice(0, 160),
    it.active !== false ? 'Ya' : 'Tidak',
    new Date().toISOString()
  ];
}

function handleCreditInstallmentUpsert(body) {
  var it = body.creditInstallment;
  if (!it || !it.id) return jsonResponse({ ok: false, error: 'Missing creditInstallment.id' });
  var sheet = getOrCreateCreditInstallmentSheet();
  upsertReceptionRowById(sheet, it.id, creditInstallmentRowOf(it), CREDIT_INSTALLMENT_HEADERS.length);
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, id: it.id });
}

function handleCreditInstallmentDelete(body) {
  var id = String(body.id || '').trim();
  if (!id) return jsonResponse({ ok: false, error: 'Missing id' });
  deleteReceptionRowById(getOrCreateCreditInstallmentSheet(), id);
  return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, id: id });
}

function listCreditInstallments() {
  var sheet = getOrCreateCreditInstallmentSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var colCount = Math.max(sheet.getLastColumn(), CREDIT_INSTALLMENT_HEADERS.length);
  var all = sheet.getRange(1, 1, lastRow, colCount).getValues();
  var idx = buildHeaderIndexMap(all[0], CREDIT_INSTALLMENT_HEADERS);
  return all.slice(1).map(function (row) {
    var activeRaw = String(cellByHeader(row, idx, 'Aktif', 10) || 'Ya').trim().toLowerCase();
    var tenor = parseBoundedInt(cellByHeader(row, idx, 'TenorBulan', 4), 1, 120, 3);
    var paid = parseBoundedInt(cellByHeader(row, idx, 'SudahBayarBulan', 5), 0, tenor, 0);
    return {
      id: String(cellByHeader(row, idx, 'ID', 0) || '').trim(),
      cardId: String(cellByHeader(row, idx, 'CardID', 1) || '').trim(),
      title: String(cellByHeader(row, idx, 'Judul', 2) || '').trim(),
      totalAmount: parseSheetNumber(cellByHeader(row, idx, 'TotalNominal', 3)),
      tenorMonths: tenor,
      paidMonths: paid,
      monthlyAmount: parseSheetNumber(cellByHeader(row, idx, 'CicilanBulanan', 6)),
      interestRateMonthly: parseSheetNumber(cellByHeader(row, idx, 'BungaBulanan', 7)),
      startDate: asIsoDate(cellByHeader(row, idx, 'TglMulai', 8)),
      catatan: String(cellByHeader(row, idx, 'Catatan', 9) || '').trim(),
      active: activeRaw !== 'tidak' && activeRaw !== 'false' && activeRaw !== '0'
    };
  }).filter(function (it) { return it.id && it.cardId && it.title; });
}

// =========================================================================
//  LAMPIRAN FOTO STRUK DI GOOGLE DRIVE PRIBADI ("Catalyst Struk/") — API v14
// =========================================================================

function getOrCreateReceiptDriveFolder() {
  var it = DriveApp.getFoldersByName(RECEIPT_DRIVE_FOLDER);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(RECEIPT_DRIVE_FOLDER);
}

function handleUploadReceiptPhoto(body) {
  try {
    var base64 = String(body.base64 || '').trim();
    if (!base64) return jsonResponse({ ok: false, error: 'Data foto base64 kosong.' });
    // Batasi ukuran maks ~3 MB base64 agar Apps Script selalu cepat & stabil
    if (base64.length > 4200000) {
      return jsonResponse({ ok: false, error: 'Ukuran foto terlalu besar (maks 3 MB).' });
    }
    var mimeType = String(body.mimeType || 'image/jpeg').trim();
    if (mimeType !== 'image/jpeg' && mimeType !== 'image/png' && mimeType !== 'image/webp') {
      mimeType = 'image/jpeg';
    }
    var txId = String(body.txId || Utilities.getUuid()).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    var fileName = String(body.fileName || ('struk_' + txId + '.jpg')).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
    var bytes = Utilities.base64Decode(base64);
    var blob = Utilities.newBlob(bytes, mimeType, fileName);
    var folder = getOrCreateReceiptDriveFolder();
    var file = folder.createFile(blob);
    return jsonResponse({
      ok: true,
      apiVersion: CATALYST_API_VERSION,
      fileId: file.getId(),
      fileName: file.getName(),
      sizeBytes: bytes.length
    });
  } catch (err) {
    var msg = String(err || '');
    if (/permission|auth|DriveApp/i.test(msg)) {
      return jsonResponse({
        ok: false,
        apiVersion: CATALYST_API_VERSION,
        error: 'Izin Google Drive belum diaktifkan di Apps Script. Buka script.google.com → jalankan Authorize ulang untuk izin Drive lalu Deploy New Version.'
      });
    }
    return jsonResponse({ ok: false, apiVersion: CATALYST_API_VERSION, error: msg });
  }
}

function handleGetReceiptPhoto(body) {
  try {
    var fileId = String(body.fileId || '').trim();
    if (!fileId) return jsonResponse({ ok: false, error: 'Missing fileId' });
    var file = DriveApp.getFileById(fileId);
    var blob = file.getBlob();
    var bytes = blob.getBytes();
    if (bytes.length > 4200000) {
      return jsonResponse({ ok: false, error: 'File terlalu besar untuk dimuat.' });
    }
    return jsonResponse({
      ok: true,
      apiVersion: CATALYST_API_VERSION,
      fileId: fileId,
      mimeType: blob.getContentType() || 'image/jpeg',
      base64: Utilities.base64Encode(bytes)
    });
  } catch (err) {
    return jsonResponse({ ok: false, apiVersion: CATALYST_API_VERSION, error: String(err || 'Foto tidak ditemukan di Google Drive.') });
  }
}

function handleDeleteReceiptPhoto(body) {
  try {
    var fileId = String(body.fileId || '').trim();
    if (!fileId) return jsonResponse({ ok: false, error: 'Missing fileId' });
    DriveApp.getFileById(fileId).setTrashed(true);
    return jsonResponse({ ok: true, apiVersion: CATALYST_API_VERSION, fileId: fileId });
  } catch (err) {
    return jsonResponse({ ok: false, apiVersion: CATALYST_API_VERSION, error: String(err) });
  }
}
