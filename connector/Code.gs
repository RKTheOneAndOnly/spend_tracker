/**
 * Spend log — Google Sheet connector for the installable app.
 * Paste into Extensions > Apps Script of your spreadsheet (replace everything),
 * run showKey once, then Deploy > New deployment > Web app,
 * Execute as: Me, Who has access: Anyone.
 * Every spend is a row in the "App Log" tab (created automatically).
 */
const SHEET = 'App Log';
const HEAD = ['Sl. No', 'Day', 'Category', 'Description', 'Amount', 'Logged at', 'ID'];

/** Run this once from the editor (select it, press Run). The key appears in the Execution log. */
function showKey() {
  const p = PropertiesService.getScriptProperties();
  let k = p.getProperty('KEY');
  if (!k) { k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); p.setProperty('KEY', k); }
  sh_();
  Logger.log('Your app key (paste it into the app):\n' + k);
}

/** Run this if your key ever leaks: the old key stops working, then run showKey for a new one. */
function resetKey() { PropertiesService.getScriptProperties().deleteProperty('KEY'); showKey(); }

function doGet() { return json_({ ok: true, app: 'spend-log connector' }); }

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    const key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || req.key !== key) return json_({ ok: false, error: 'Wrong key — check the key in the app settings' });
    const fns = { list: state_, add: add_, addMany: addMany_, update: update_, remove: remove_, exportTab: exportTab_,
                  setCats: setCats_, renameCat: renameCat_ };
    const fn = fns[req.fn];
    if (!fn) return json_({ ok: false, error: 'Unknown action' });
    return json_({ ok: true, data: fn.apply(null, req.args || []) });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- helpers ---------- */
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function tz_() { return ss_().getSpreadsheetTimeZone(); }

function sh_() {
  const ss = ss_();
  let s = ss.getSheetByName(SHEET);
  if (!s) {
    s = ss.insertSheet(SHEET);
    s.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold');
    s.setFrozenRows(1);
    s.getRange('B:B').setNumberFormat('dd-mm-yyyy');
    s.getRange('E:E').setNumberFormat('#,##0.00');
    s.getRange('F:F').setNumberFormat('dd-mm-yyyy hh:mm');
    s.setColumnWidth(4, 240);
    s.hideColumns(7);
  }
  return s;
}

function toDate_(ymd) { return Utilities.parseDate(ymd, tz_(), 'yyyy-MM-dd'); }

function parseD_(v) {
  const s = String(v || '').trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})/))) {
    const y = m[3].length === 2 ? '20' + m[3] : m[3];
    return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  }
  return null;
}

function check_(it) {
  if (!it || !/^\d{4}-\d{2}-\d{2}$/.test(it.d)) throw new Error('Bad date');
  const a = Number(it.a);
  if (!(a > 0)) throw new Error('Bad amount');
  return {
    id: String(it.id || Utilities.getUuid().slice(0, 12)).slice(0, 40),
    d: it.d,
    c: String(it.c || 'Mis').slice(0, 40),
    t: String(it.t || '').slice(0, 300),
    a: a
  };
}

function ids_(s) {
  const n = s.getLastRow();
  return n < 2 ? [] : s.getRange(2, 7, n - 1, 1).getValues().map(r => String(r[0]));
}

function rowOf_(s, id) { const i = ids_(s).indexOf(id); return i < 0 ? -1 : i + 2; }

function renumber_(s) {
  const n = s.getLastRow();
  if (n >= 2) s.getRange(2, 1, n - 1, 1).setValues(Array.from({ length: n - 1 }, (_, i) => [i + 1]));
}

function locked_(fn) {
  const l = LockService.getScriptLock();
  l.waitLock(20000);
  try { fn(); SpreadsheetApp.flush(); } finally { l.releaseLock(); }
  return state_();
}

/* ---------- actions ---------- */
/** Everything the app needs: the spends plus your category list. */
function state_() {
  let cats = null;
  try { cats = JSON.parse(PropertiesService.getScriptProperties().getProperty('CATS') || 'null'); } catch (e) {}
  return { items: list_(), cats: cats };
}

/** Saves your category list (name, colour, order). */
function setCats_(cats) {
  const clean = (cats || []).filter(c => c && c.n).slice(0, 100)
    .map(c => ({ n: String(c.n).slice(0, 40), c: /^#[0-9a-f]{6}$/i.test(c.c) ? c.c : '#7d8590' }));
  return locked_(() => PropertiesService.getScriptProperties().setProperty('CATS', JSON.stringify(clean)));
}

/** Renames a category in every past spend. */
function renameCat_(from, to) {
  from = String(from); to = String(to).slice(0, 40);
  return locked_(() => {
    const s = sh_(), n = s.getLastRow();
    if (n < 2 || !to) return;
    const r = s.getRange(2, 3, n - 1, 1), v = r.getValues();
    let hit = false;
    v.forEach(x => { if (String(x[0]) === from) { x[0] = to; hit = true; } });
    if (hit) r.setValues(v);
  });
}

function list_() {
  const s = sh_(), tz = tz_(), n = s.getLastRow();
  if (n < 2) return [];
  const v = s.getRange(2, 1, n - 1, 7).getValues();
  const out = [];
  v.forEach((r, i) => {
    const d = r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM-dd') : parseD_(r[1]);
    const a = typeof r[4] === 'number' ? r[4] : parseFloat(String(r[4]).replace(/[^0-9.\-]/g, ''));
    if (!d || !(a > 0)) return;
    let id = String(r[6] || '');
    if (!id) { id = Utilities.getUuid().slice(0, 12); s.getRange(i + 2, 7).setValue(id); } // rows typed by hand
    out.push({ id: id, d: d, c: String(r[2] || 'Mis'), t: String(r[3] || ''), a: a,
               ts: r[5] instanceof Date ? r[5].getTime() : 0 });
  });
  return out;
}

// Adds are safe to retry: an ID already in the sheet is skipped.
function addMany_(items) {
  const rows = (items || []).map(check_);
  return locked_(() => {
    const s = sh_(), have = new Set(ids_(s)), now = new Date();
    const fresh = rows.filter(it => !have.has(it.id) && have.add(it.id));
    if (!fresh.length) return;
    const n = s.getLastRow();
    s.getRange(n + 1, 1, fresh.length, 7).setValues(
      fresh.map((it, i) => [n + i, toDate_(it.d), it.c, it.t, it.a, now, it.id]));
  });
}

function add_(it) { return addMany_([it]); }

function update_(it) {
  it = check_(it);
  return locked_(() => {
    const s = sh_(), r = rowOf_(s, it.id);
    if (r < 0) return; // deleted elsewhere
    s.getRange(r, 2, 1, 4).setValues([[toDate_(it.d), it.c, it.t, it.a]]);
  });
}

function remove_(id) {
  return locked_(() => {
    const s = sh_(), r = rowOf_(s, String(id));
    if (r > 0) { s.deleteRow(r); renumber_(s); }
  });
}

/** Writes a date range into its own tab, ready to copy. Returns the tab's link. */
function exportTab_(name, head, rows, dateCol) {
  const ss = ss_();
  let nm = String(name).slice(0, 90), k = 2;
  while (ss.getSheetByName(nm)) nm = String(name).slice(0, 85) + ' (' + k++ + ')';
  const s = ss.insertSheet(nm);
  const data = rows.map(r => r.map((v, j) => j === dateCol ? toDate_(v) : v));
  s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  if (data.length) {
    s.getRange(2, 1, data.length, head.length).setValues(data);
    s.getRange(2, dateCol + 1, data.length, 1).setNumberFormat('dd-mm-yyyy');
  }
  s.setFrozenRows(1);
  return ss.getUrl() + '#gid=' + s.getSheetId();
}
