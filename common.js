/**
 * 理論上匹克球｜內部網頁共用程式 common.js v4.7（2026/11/06：系統設定 → 按鈕依啟用／工作區／介面顯示、選單畫面可關閉）；v2.3（2026/10/26）
 *   PB.api   呼叫 GAS（登入、載入、操作）
 *   PB.db    資料（開頁一次載入；操作後就地更新）
 *   PB.m     業務計算（付款狀態、班級人數、球敘名額、學員堂數…，與學員 OA 同規則）
 *   PB.ui    畫面元件（提示、對話框、詳情面板、表單）
 *   PB.app() 外框、選單、路由；各畫面在 ops.js／admin.js 定義
 * 原則：每個畫面、每個區塊各自 try/catch，一處出錯只顯示該處錯誤，其他照常可用。
 */
(function () {
  'use strict';
  const C = window.APP_CONFIG || {};
  const PB = (window.PB = { acts: {}, inputs: {} });
  PB.GAME_FORM_AUTO = false; // v4.43（業主 11/30）：球敘一律不判斷成團（不顯示確認／撤回成團、成團檢查說明；課表不顯示「已成班」）
  const TZ = 'Asia/Taipei';

  // ================================================================
  // 工具
  // ================================================================
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const str = (v) => (v === null || v === undefined ? '' : String(v).trim());
  const split = (v) => (Array.isArray(v) ? v : str(v).split(/\s*,\s*/)).map(str).filter(Boolean);
  const num = (v) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? 0 : Number(v));
  const money = (n) => (n < 0 ? '−' : '') + 'NT$' + Math.round(Math.abs(num(n))).toLocaleString('en-US');
  const fmtKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
  const fmtTime = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });
  const today = () => fmtKey.format(new Date());
  const nowText = () => today() + ' ' + fmtTime.format(new Date());
  // v4.45：'yyyy-MM-dd HH:mm'（台北時間）⇄ 毫秒
  PB.tsMs = (t) => { const x = str(t).replace('T', ' ').match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})/); return x ? Date.UTC(+x[1], +x[2] - 1, +x[3], +x[4] - 8, +x[5]) : 0; };
  PB.tsText = (ms) => { const d = new Date(ms + 8 * 3600000); return d.toISOString().slice(0, 10) + ' ' + d.toISOString().slice(11, 16); };
  const addDays = (key, n) => {
    const p = key.split('-').map(Number);
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.toISOString().slice(0, 10);
  };
  const wd = (key) => {
    const p = str(key).slice(0, 10).split('-').map(Number);
    return p.length === 3 && p[0] ? '日一二三四五六'.charAt(new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()) : '';
  };
  const day = (v) => str(v).slice(0, 10);
  const fmtD = (v) => (day(v) ? +day(v).slice(5, 7) + '/' + +day(v).slice(8, 10) + '（' + wd(v) + '）' : '');
  const fmtDT = (v) => (str(v).length > 10 ? fmtD(v) + ' ' + str(v).slice(11, 16) : fmtD(v));
  const monthOf = (v) => str(v).slice(0, 7);
  const daysBetween = (a, b) => Math.round((Date.parse(day(b)) - Date.parse(day(a))) / 86400000);
  const uniq = (a) => a.filter((x, i) => a.indexOf(x) === i);
  const sum = (a, f) => a.reduce((s, x) => s + num(f ? f(x) : x), 0);
  const groupBy = (rows, col) => {
    const m = {};
    rows.forEach((r) => {
      const k = str(r[col]);
      if (k) (m[k] = m[k] || []).push(r);
    });
    return m;
  };
  const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  Object.assign(PB, { esc, str, split, num, money, today, nowText, addDays, wd, day, fmtD, fmtDT, monthOf, daysBetween, uniq, sum, groupBy, byKey, cfg: C });
  /** v4.44：月曆用 — 這個月從週一開始的整週日期（含前後月補滿） → [{ d, inMo }] */
  PB.calDates = (mo) => {
    const first = mo + '-01';
    const off = '一二三四五六日'.indexOf(wd(first));
    const start = addDays(first, -off);
    const last = addDays(addDays(mo + '-28', 4).slice(0, 7) + '-01', -1);
    const n = Math.ceil((off + +last.slice(8, 10)) / 7) * 7;
    const out = [];
    for (let i = 0; i < n; i++) { const d = addDays(start, i); out.push({ d: d, inMo: d.slice(0, 7) === mo }); }
    return out;
  };
  PB.calHead = () => '<div class="mc-wk">' + '一二三四五六日'.split('').map((x) => '<span>' + x + '</span>').join('') + '</div>';

  const ICON = {
    today: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/>',
    cal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 14h3v3H8zM13 14h3"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5h13l3.5 7v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    ball: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="9" r=".8"/><circle cx="15" cy="9" r=".8"/><circle cx="12" cy="12.5" r=".8"/><circle cx="9" cy="16" r=".8"/><circle cx="15" cy="16" r=".8"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0"/><path d="M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-5-6.7"/>',
    link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>',
    cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    kb: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    ext: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
    swap: '<path d="M7 7h13l-4-4M17 17H4l4 4"/>',
    mega: '<path d="M3 11v2a1 1 0 0 0 1 1h3l6 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M17 8a5 5 0 0 1 0 8"/>',
    db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1.1 1.6 2.5 2 2.5.9 2.5 2-1.1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6.5v1.5M12 16v1.5"/>',
  };
  PB.icon = (n) => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + (ICON[n] || '') + '</svg>';

  // 安全存取 localStorage（私密視窗、被封鎖時不讓程式停下）
  const LS = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* 忽略 */ } },
  };
  PB.LS = LS;

  // ================================================================
  // API
  // ================================================================
  class ApiError extends Error {
    constructor(code, message) { super(message); this.code = code; }
  }
  // v4.48（11/30 Imperfect）計時：每個請求記「前端總等待」與伺服器各段，累積 5 筆或 10 分鐘隨下一個請求帶上去（body.perf），
  //   關頁面／切走時用 sendBeacon 送 → 9_系統「9_內部計時」。伺服器 PERF_LOG=off → 不再記
  const PERF = { q: [], off: false, last: null };
  try { PERF.q = JSON.parse(LS.get('pb:perf') || '[]') || []; } catch (e) { PERF.q = []; }
  try { PERF.off = LS.get('pb:perfOff') === '1'; } catch (e) { /* 略過 */ }
  const perfSave = () => LS.set('pb:perf', JSON.stringify(PERF.q.slice(-60)));
  const perfDev = () => (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '') ? '手機' : '桌機');
  const perfAct = (body) => (body.a === 'ops' ? (body.ops || []).map((o) => o && o.op).join('+') : body.a);
  function perfAdd(body, ms, j, err) {
    if (PERF.off || body.a === 'pub' || body.a === 'perf') return;
    const p = (j && j.perf) || {};
    const e = { at: Date.now(), act: perfAct(body).slice(0, 120), ms: Math.round(ms), srv: p.srv, lock: p.lock, read: p.read, readN: p.readN, op: p.op, flush: p.flush, ui: '', res: err || (j && j.ok === false ? j.code || '錯誤' : 'ok'), ver: (document.querySelector('meta[name="web-ver"]') || {}).content || '', dev: perfDev() };
    PERF.q.push(e);
    PERF.last = e;
    perfSave();
  }
  /** 這次操作後畫面重畫花的時間（runMany／重新整理呼叫） */
  PB.perfUi = (ms) => { if (PERF.last && PERF.last.ui === '') { PERF.last.ui = Math.round(ms); perfSave(); } };
  function perfTake(body) {
    if (PERF.off || !PERF.q.length || body.a === 'login' || body.a === 'pub' || !body.t) return null;
    if (PERF.q.length < 5 && Date.now() - PERF.q[0].at < 600000) return null;
    return PERF.q.splice(0, 50);
  }
  function perfBeacon() {
    if (PERF.off || !PERF.q.length || !PB.api.token || !navigator.sendBeacon || !C.GAS_URL) return;
    try {
      const list = PERF.q.slice(0, 50);
      if (navigator.sendBeacon(C.GAS_URL, new Blob([JSON.stringify({ a: 'perf', app: PB.appId, t: PB.api.token, perf: list })], { type: 'text/plain;charset=utf-8' }))) { PERF.q.splice(0, list.length); perfSave(); }
    } catch (e) { /* 略過 */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') perfBeacon(); });
  PB.api = {
    get token() { return LS.get('pb:token') || ''; },
    set token(t) { if (t) LS.set('pb:token', t); else LS.del('pb:token'); },
    async post(body, timeout) {
      if (!C.GAS_URL || /填入/.test(C.GAS_URL)) throw new ApiError('SETUP', '尚未設定 config.js 的 GAS_URL');
      const sent = perfTake(body);
      if (sent) { body = Object.assign({}, body, { perf: sent }); perfSave(); }
      const t0 = performance.now();
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeout || 45000);
      let res;
      try {
        res = await fetch(C.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctrl.signal });
      } catch (e) {
        if (sent) { PERF.q = sent.concat(PERF.q); perfSave(); } // 沒送到：放回去下次再帶
        perfAdd(body, performance.now() - t0, null, e.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK');
        throw new ApiError(e.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK', e.name === 'AbortError' ? '連線逾時，請再試一次' : '網路連線失敗，請檢查網路');
      } finally {
        clearTimeout(timer);
      }
      let j;
      try { j = await res.json(); } catch (e) { perfAdd(body, performance.now() - t0, null, 'BAD_RESPONSE'); throw new ApiError('BAD_RESPONSE', '伺服器回應格式錯誤（GAS 是否已部署新版本？）'); }
      if (j && j.perfOff) { PERF.off = true; PERF.q = []; perfSave(); LS.set('pb:perfOff', '1'); } else if (j && j.perf && PERF.off) { PERF.off = false; LS.del('pb:perfOff'); }
      perfAdd(body, performance.now() - t0, j);
      if (!j.ok) throw new ApiError(j.code || 'ERROR', j.message || '發生錯誤');
      return j.data;
    },
    login: (idToken) => PB.api.post({ a: 'login', app: PB.appId, idToken: idToken }),
    boot: () => PB.api.post({ a: 'boot', app: PB.appId, t: PB.api.token }),
    ops: (ops) => PB.api.post({ a: 'ops', app: PB.appId, t: PB.api.token, ops: ops }, 60000),
  };
  /** 測試用：GAS 編輯器執行 testToken() 取得憑證後，在主控台執行 PB.useToken('…') */
  PB.useToken = (t) => { PB.api.token = t; location.reload(); };

  // ================================================================
  // 資料
  // ================================================================
  const db = (PB.db = { t: {}, by: {}, keys: {} });
  PB.rows = (t) => db.t[t] || [];
  PB.get = (t, id) => (db.by[t] && id !== undefined && id !== null ? db.by[t][str(id)] : undefined) || null;
  PB.has = (t) => !!db.t[t] && !db.missing[t];

  /**
   * v3.7：系統檢查（管理 GAS 每小時寫 9_系統檢查）→ 待處理清單用；急件在前
   * 檢查本身超過 3 小時沒跑（9_排程狀態 管理GAS|健康檢查）也列一筆
   */
  PB.healthItems = () => {
    if (!PB.has('9_系統檢查')) return [];
    const list = PB.rows('9_系統檢查').filter((x) => str(x['檢查ID'])).slice()
      .sort((a, b) => (str(a['等級']) === '急件' ? 0 : 1) - (str(b['等級']) === '急件' ? 0 : 1) || byKey(str(a['代碼']), str(b['代碼'])));
    const beat = PB.has('9_排程狀態') ? PB.rows('9_排程狀態').find((b) => str(b['狀態ID']) === '管理GAS|健康檢查') : null;
    const last = beat && str(beat['最後結束']) ? new Date(str(beat['最後結束']).replace(' ', 'T')) : null;
    if (!last || isNaN(last) || Date.now() - last.getTime() > 3 * 3600000) {
      list.unshift({ 檢查ID: 'H00', 代碼: 'H00', 等級: '急件', 項目: '系統檢查本身沒有在跑',
        說明: last && !isNaN(last) ? '最後一次在 ' + fmtDT(str(beat['最後結束'])) : '還沒有執行紀錄',
        處理方式: '到管理 GAS 執行 installTriggers()，再看「執行項目」有沒有錯誤' });
    }
    return list;
  };

  function loadBoot(b) {
    PB.boot = b;
    PB.me = b.me;
    PB.ws = b.me.ws || [];
    PB.forms = b.forms || {};
    PB.enums = b.enums || {};
    PB.sys = b.sys || { btn: {}, view: {} }; // v4.7：系統設定（按鈕／介面）
    Object.assign(C, { liff: b.cfg.liff }, b.cfg);
    db.keys = b.keys || {};
    db.t = {};
    db.by = {};
    db.missing = {};
    db.cols = {};
    Object.keys(b.tables).forEach((name) => {
      const p = b.tables[name];
      db.cols[name] = p.cols || [];
      if (p.missing) db.missing[name] = true;
      db.t[name] = (p.rows || []).map((r) => {
        const o = {};
        p.cols.forEach((c, i) => { o[c] = r[i]; });
        return o;
      });
      indexTable(name);
    });
    db.at = b.at;
    rebuild();
  }

  function indexTable(name) {
    const k = db.keys[name];
    const m = {};
    if (k) db.t[name].forEach((r) => { m[str(r[k])] = r; });
    db.by[name] = m;
  }

  function upsert(name, row) {
    if (!db.t[name]) return;
    const k = db.keys[name];
    const id = str(row[k]);
    const old = db.by[name][id];
    if (old) Object.assign(old, row);
    else { db.t[name].push(row); db.by[name][id] = row; }
    row && Object.keys(row).forEach((c) => { if (db.cols[name] && db.cols[name].indexOf(c) < 0) db.cols[name].push(c); });
  }
  function removeRow(name, id) {
    if (!db.t[name]) return;
    const r = db.by[name][str(id)];
    if (!r) return;
    db.t[name].splice(db.t[name].indexOf(r), 1);
    delete db.by[name][str(id)];
  }

  function applyOut(out) {
    if (!out) return;
    Object.keys(out.patch || {}).forEach((t) => out.patch[t].forEach((r) => upsert(t, r)));
    Object.keys(out.removed || {}).forEach((t) => out.removed[t].forEach((id) => removeRow(t, id)));
    rebuild();
    saveSnapshot();
  }
  PB.applyOut = applyOut;

  // 本機快取：上次的資料先顯示，背景再更新（登出或 24 小時後清除）
  let saveTimer = null;
  function snapKey() { return 'pb:snap:' + PB.appId; }
  function saveSnapshot() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (!PB.boot) return;
      const tables = {};
      Object.keys(db.t).forEach((n) => {
        const cols = db.cols[n] || [];
        tables[n] = { cols: cols, rows: db.t[n].map((o) => cols.map((c) => (o[c] === undefined ? '' : o[c]))), missing: !!db.missing[n] };
      });
      const snap = Object.assign({}, PB.boot, { tables: tables, at: db.at });
      if (!LS.set(snapKey(), JSON.stringify({ saved: Date.now(), email: PB.me.email, boot: snap }))) LS.del(snapKey());
    }, 1500);
  }
  function loadSnapshot() {
    const raw = LS.get(snapKey());
    if (!raw) return null;
    try {
      const s = JSON.parse(raw);
      if (Date.now() - s.saved > 24 * 3600000) return null;
      const tokEmail = tokenEmail();
      if (tokEmail && s.email !== tokEmail) return null;
      return s.boot;
    } catch (e) { return null; }
  }
  function tokenEmail() {
    try {
      const p = PB.api.token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(decodeURIComponent(escape(atob(p)))).e;
    } catch (e) { return ''; }
  }

  // ================================================================
  // 業務計算（與學員 OA v3.9 同規則）
  // ================================================================
  const ix = (PB.ix = {});
  const m = (PB.m = {});
  function rebuild() {
    const R = PB.rows;
    ix.sigByClass = groupBy(R('2_報名').filter((r) => str(r['報名類型']) === '課程'), '班級');
    ix.sigByGame = groupBy(R('2_報名').filter((r) => str(r['報名類型']) === '球敘'), '球敘');
    ix.sigByStu = groupBy(R('2_報名'), '學員');
    ix.recBySig = groupBy(R('3_應收帳款'), '報名');
    ix.recByStu = groupBy(R('3_應收帳款'), '學員');
    ix.recByPayer = groupBy(R('3_應收帳款'), '付款人');
    ix.payByRec = groupBy(R('3_收款明細'), '應收款項');
    ix.sesByClass = groupBy(R('2_上課場次'), '班級');
    Object.keys(ix.sesByClass).forEach((k) => ix.sesByClass[k].sort((a, b) => byKey(day(a['日期']) + str(a['開始時間']), day(b['日期']) + str(b['開始時間']))));
    ix.sesByDay = groupBy(R('2_上課場次').map((s) => Object.assign(s, { _d: day(s['日期']) })), '_d');
    ix.gameByDay = groupBy(R('2_球敘場次').map((g) => Object.assign(g, { _d: day(g['日期']) })), '_d');
    ix.attBySes = groupBy(R('2_出缺勤'), '上課場次');
    ix.attByStu = groupBy(R('2_出缺勤'), '學員');
    ix.attBySrc = groupBy(R('2_出缺勤'), '補課來源');
    ix.dutyByGame = groupBy(R('2_場主排班'), '球敘');
    ix.lessonByStu = groupBy(R('3_堂數流水'), '學員');
    ix.stuByGuardian = groupBy(R('1_學員'), '管理人');
    ix.journalBySes = groupBy(R('2_課程日誌'), '上課場次');
    ix.leadByStu = groupBy(R('2_招生跟進'), '學員');
    ix.slotByVenue = groupBy(R('1_據點_時段'), '據點');
    ix.courtByVenue = groupBy(R('1_據點_場地'), '據點');
    ix.availBySlot = groupBy(R('1_據點_可用日'), '時段');
    ix.creditByPayer = groupBy(R('3_抵用金流水'), '付款人');
    ix.recCache = {};
    ix.sigCache = {};
    if (PB.onRebuild) PB.onRebuild();
  }
  PB.rebuild = rebuild;

  // ---- 名稱 ----
  const nameOf = (t, col) => (id) => { const r = PB.get(t, id); return r ? str(r[col]) : str(id); };
  // v4.16：場主經手的現金／匹客城（月底和場主費一起結，付款時自動確認，不進「待對帳」）
  let hostSet = null; let hostSetKey = null;
  // v4.46（Imperfect 11/30）：教練收的現金（專項課現場報名）也走應交／交付 → 經手人是場主或教練（2_上課場次 授課教練）都算
  m.hostHeld = (p) => {
    if (['現金', '匹客城'].indexOf(str(p['付款方式'])) < 0 || !str(p['經手人'])) return false;
    const rows = PB.has('2_場主排班') ? PB.rows('2_場主排班') : [];
    const ses = PB.has('2_上課場次') ? PB.rows('2_上課場次') : [];
    if (hostSetKey !== rows || hostSet.sesKey !== ses) {
      hostSetKey = rows;
      hostSet = new Set(rows.map((r) => str(r['人員'])).concat(ses.map((s) => str(s['授課教練']))).filter(Boolean));
      hostSet.sesKey = ses;
    }
    return hostSet.has(str(p['經手人']));
  };
  // v4.24：收款分類 — 待退款＝負數（非轉抵用金）還沒確認匯出；查無入帳＝主理人在 LINE 按「有問題」（場主 OA 在備註加註記，狀態維持待確認）
  m.NO_BANK_MARK = '主理人回報查無入帳';
  m.payRefundTodo = (p) => str(p['對帳狀態']) === '待確認' && num(p['金額']) < 0 && str(p['付款方式']) !== '轉抵用金';
  m.payNoBank = (p) => str(p['對帳狀態']) === '待確認' && num(p['金額']) > 0 && str(p['備註']).indexOf(m.NO_BANK_MARK) >= 0;
  m.stuName = (id) => { const s = PB.get('1_學員', id); return s ? str(s['姓名']) || str(s['LINE顯示名稱']) || '（未填姓名）' : str(id); };
  m.staffName = nameOf('1_人員', '姓名');
  m.venueName = nameOf('1_據點', '據點名稱');
  m.courtName = nameOf('1_據點_場地', '場地名稱');
  m.levelName = nameOf('0_程度', '程度名稱');
  m.typeName = nameOf('0_課程類型', '課程類型');
  m.coachName = (id) => m.staffName(id);
  /** 學員人數（含專項課補課生）：學員 3/6（含補課 3） */
  m.stuCount = (x, limit) => { const mk = num(x.makeups); return '學員 ' + (x.active.length + mk) + (limit ? '/' + limit : '') + (mk ? '（含補課 ' + mk + '）' : ''); };

  // ================================================================
  // v4.15（11/11）24 小時制時間欄：文字輸入，可以直接打 1900／19:00／19／930；24:00＝到半夜 12 點（存 23:59）
  //   取代瀏覽器的 <input type="time">（會跟著系統顯示上午／下午、要滾動選、改一格就觸發變更）
  // ================================================================
  /** 解析 → 'HH:MM'；空白 → ''；看不懂 → null（24:00 保留，代表到午夜） */
  PB.tmParse = (raw) => {
    const t = str(raw).replace(/[：.．]/g, ':').replace(/\s/g, '');
    if (!t) return '';
    let h, mi;
    let mm = t.match(/^(\d{1,2}):(\d{0,2})$/);
    if (mm) { h = +mm[1]; mi = mm[2] === '' ? 0 : +mm[2]; } else if (/^\d{1,4}$/.test(t)) {
      if (t.length <= 2) { h = +t; mi = 0; } else { h = +t.slice(0, t.length - 2); mi = +t.slice(-2); }
    } else return null;
    if (h > 24 || mi > 59 || (h === 24 && mi > 0)) return null;
    return ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2);
  };
  /** 存檔用：24:00 → 23:59；看不懂 → '' */
  PB.tmVal = (raw) => { const x = PB.tmParse(raw); return x === '24:00' ? '23:59' : x || ''; };
  /** 顯示用：23:59 → 24:00 */
  PB.tmShow = (v) => { const x = str(v).slice(0, 5); return x === '23:59' ? '24:00' : x; };
  /** attrs：其他屬性（data-*、name…） */
  PB.tmInput = (attrs, val) => '<input type="text" class="tm" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="19:00" ' + (attrs || '') + ' value="' + esc(PB.tmShow(val)) + '">';
  /** 日期＋時間（24 小時制）：第一個是隱藏欄位，值＝'yyyy-MM-ddTHH:mm'（與原本 datetime-local 相同） */
  PB.dtInput = (attrs, val) => {
    const v = str(val).replace(' ', 'T');
    return '<span class="dtp"><input type="hidden" ' + (attrs || '') + ' value="' + esc(v.slice(0, 16)) + '"><input type="date" data-dtp="d" value="' + esc(v.slice(0, 10)) + '">' +
      PB.tmInput('data-dtp="t"', v.slice(11, 16)) + '</span>';
  };
  // 離開欄位（change，捕捉階段 → 比各畫面自己的 change 先跑）：整理成 HH:MM、看不懂標紅；日期＋時間同步到隱藏欄位
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!t || !t.classList) return;
    if (t.classList.contains('tm')) {
      const x = PB.tmParse(t.value);
      if (x) t.value = x;
      t.classList.toggle('tm-bad', x === null);
    }
    if (t.dataset && t.dataset.dtp) {
      const box = t.closest('.dtp');
      const hid = box && box.querySelector('input[type=hidden]');
      const d = box.querySelector('[data-dtp="d"]').value;
      const tm = PB.tmVal(box.querySelector('[data-dtp="t"]').value);
      if (hid) hid.value = d && tm ? d + 'T' + tm : '';
    }
  }, true);
  // 打字時只留數字和冒號；按 Enter 等於離開欄位
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t && t.classList && t.classList.contains('tm')) { const c = t.value.replace(/[：.．]/g, ':').replace(/[^\d:]/g, ''); if (c !== t.value) t.value = c; }
  }, true);
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key === 'Enter' && t && t.classList && t.classList.contains('tm')) { e.preventDefault(); t.dispatchEvent(new Event('change', { bubbles: true })); }
  }, true);
  m.hm = (s, e) => str(s).slice(0, 5) + (e ? '–' + str(e).slice(0, 5).replace('23:59', '24:00') : '');
  m.slotLabel = (s) => (s ? '週' + str(s['星期']) + ' ' + m.hm(s['開始時間'], s['結束時間']) + '｜' + split(s['用途']).join('・') : '');
  m.classLabel = (c) => (c ? str(c['課程名稱']) + (str(c['期別']) ? ' ' + str(c['期別']) : '') : '');
  m.classWhen = (c) => (c ? '週' + split(c['上課星期']).join('、') + ' ' + m.hm(c['開始時間'], c['結束時間']) : '');
  // v3.6：球敘類型（0_球敘類型；2_球敘場次.球敘類型 存 球敘ID，舊資料的「不限／新手場／分級／DUPR」照舊能讀）
  const GAME_LEGACY = { '': ['一般球敘', '不限'], 不限: ['一般球敘', '不限'], 新手場: ['新手友善球敘', '不限'], 分級: ['分級球敘', '分級'], DUPR: ['DUPR 球敘', 'DUPR'] };
  const gNorm = (s) => str(s).replace(/\s+/g, '').toUpperCase();
  const gFromRow = (r) => ({
    id: str(r['球敘ID']), name: str(r['類型名稱']) || '球敘', rule: ['不限', '分級', 'DUPR'].indexOf(str(r['報名規則'])) >= 0 ? str(r['報名規則']) : '不限',
    desc: str(r['說明']), school: num(r['學校費用']), gym: num(r['球館費用']), min: num(r['每面人數下限']), max: num(r['每面人數上限']),
    sort: num(r['排序']), active: r['是否啟用'] !== false && str(r['是否啟用']).toUpperCase() !== 'FALSE',
    host: r['需要場主'] !== false && str(r['需要場主']).toUpperCase() !== 'FALSE', // v3.7
    gender: ['女', '男'].indexOf(str(r['限定性別'])) >= 0 ? str(r['限定性別']) : '', // v3.9
  });
  m.gameTypes = (all) => PB.rows('0_球敘類型').map(gFromRow).filter((t) => all || t.active).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name, 'zh-Hant'));
  m.gameType = (v) => {
    v = str(v);
    const rows = PB.rows('0_球敘類型');
    const r = rows.find((x) => str(x['球敘ID']) === v) || (v && rows.find((x) => gNorm(x['類型名稱']) === gNorm(v)));
    if (r) return gFromRow(r);
    const lg = GAME_LEGACY[v];
    if (lg) { const hit = rows.find((x) => gNorm(x['類型名稱']) === gNorm(lg[0])); return hit ? gFromRow(hit) : { id: v, name: lg[0], rule: lg[1], desc: '', school: 0, gym: 0, min: 0, max: 0, sort: 99, active: true, legacy: true, host: true }; }
    return { id: v, name: v || '球敘', rule: '不限', desc: '', school: 0, gym: 0, min: 0, max: 0, sort: 99, active: false, unknown: true, host: true };
  };
  m.gameTypeName = (v) => m.gameType(v).name;
  /** 類型＋規則細節（分級：L2 以上／DUPR 3–4） */
  m.gameKind = (g) => {
    const t = m.gameType(g['球敘類型']);
    const lv = split(g['程度']).map(m.levelName).join('、');
    if (t.rule === '分級') return t.name + (lv ? '：' + lv + ' 以上' : '');
    if (t.rule === 'DUPR') return t.name + (str(g['DUPR下限']) || str(g['DUPR上限']) ? '：' + str(g['DUPR下限']) + '–' + str(g['DUPR上限']) : '');
    return t.name;
  };
  // v3.8：球敘名稱自動寫成「據點名稱・類型名稱」；畫面多半已經在前面加據點，這裡去掉開頭的據點避免重複
  m.gameLabel = (g) => {
    if (!g) return '';
    const vn = m.venueName(g['據點']);
    const n = str(g['球敘名稱']);
    const own = vn && n.indexOf(vn + '・') === 0 ? n.slice(vn.length + 1) : n;
    const lv = m.gameLevel(g); // v4.1：所有列表都帶程度
    return (own || m.gameTypeName(g['球敘類型'])) + (lv ? '・' + lv : '');
  };
  /** v4.1：球敘程度名稱（2_球敘場次.程度，多個用「、」；沒填＝''） */
  m.gameLevel = (g) => (g ? split(g['程度']).map((id) => m.levelName(id) || '').filter(Boolean).join('、') : '');
  m.sesLabel = (s) => {
    if (!s) return '';
    const c = PB.get('2_課程班級', s['班級']);
    return fmtD(s['日期']) + ' ' + m.hm(s['開始時間']) + '｜' + m.classLabel(c) + (m.isMakeupSes(s) ? ' 期末補課堂' : s['第幾堂'] && !m.isSingle(c) ? ' 第' + s['第幾堂'] + '堂' : '');
  };
  /** v2.6：期末補課堂（期制班 第幾堂 > 總堂數；學員 OA L04 為請假的學員自動加的）。只有排了補課的學員要來 */
  m.isMakeupSes = (s) => {
    if (!s) return false;
    const c = PB.get('2_課程班級', s['班級']);
    const total = num(c && c['總堂數']);
    return !!c && !m.isSingle(c) && total > 0 && num(s['第幾堂']) > total;
  };
  /** 參照欄位的顯示文字 */
  m.label = (t, r) => {
    if (!r) return '';
    switch (t) {
      case '1_學員': { const p = str(r['電話']); return (str(r['姓名']) || str(r['LINE顯示名稱']) || '（未填姓名）') + (p ? '｜' + p.slice(-3) : str(r['LINE顯示名稱']) && str(r['姓名']) ? '｜' + str(r['LINE顯示名稱']) : ''); }
      case '1_人員': return str(r['姓名']);
      case '1_人員_教練': return m.staffName(r['人員ID']);
      case '1_據點': return str(r['據點名稱']);
      case '1_據點_場地': return str(r['場地名稱']) + (str(r['人數上限']) ? '（' + r['人數上限'] + ' 人）' : '');
      case '1_據點_時段': return m.slotLabel(r);
      case '1_據點_可用日': return fmtD(r['日期']) + '｜' + m.slotLabel(PB.get('1_據點_時段', r['時段'])) + '｜' + str(r['狀態']);
      case '0_程度': return str(r['程度名稱']);
      case '0_課程類型': return str(r['課程類型']);
      case '0_課程模板': return str(r['模板名稱']);
      case '0_專項': return str(r['專項名稱']) + (str(r['程度']) ? '｜' + m.levelName(r['程度']) : '');
      case '0_球敘類型': return str(r['類型名稱']) + (r['是否啟用'] === false || str(r['是否啟用']).toUpperCase() === 'FALSE' ? '（停用）' : '');
      case '0_角色': return str(r['角色名稱']);
      case '0_報名分類': return str(r['分類名稱']) + (r['是否啟用'] === false || str(r['是否啟用']).toUpperCase() === 'FALSE' ? '（停用）' : ''); // v4.36
      case '0_教練費率': return m.staffName(r['教練']) + '｜' + m.typeName(r['課程類型']) + '｜' + str(r['基準']);
      case '1_合作夥伴': return str(r['名稱']);
      case '3_合作方案': return str(r['方案名稱']);
      case '2_課程班級': return m.isSingle(r) ? '專項｜' + m.singleLabel(r) + '｜' + m.venueName(r['據點']) : m.classLabel(r) + '｜' + m.venueName(r['據點']) + '｜' + m.classWhen(r);
      case '2_球敘場次': return fmtD(r['日期']) + ' ' + m.hm(r['開始時間']) + '｜' + m.venueName(r['據點']) + '｜' + m.gameLabel(r);
      case '2_上課場次': return m.sesLabel(r);
      default: return str(r[db.keys[t]]);
    }
  };

  // ---- 帳務 ----
  const IGNORE = () => (C.payIgnore || ['有誤', '作廢', '退回']);
  /** 一筆應收：應收、已確認、待確認、退款、未收、狀態 */
  m.rec = (rid) => {
    if (ix.recCache[rid]) return ix.recCache[rid];
    const r = PB.get('3_應收帳款', rid) || {};
    let confirmed = 0, pending = 0, refund = 0, wrong = 0, credit = 0;
    (ix.payByRec[str(rid)] || []).forEach((p) => {
      const st = str(p['對帳狀態']);
      const a = num(p['金額']);
      if (IGNORE().indexOf(st) >= 0) { if (st === '有誤') wrong += a; return; }
      if (a < 0 && str(p['付款方式']) === '轉抵用金') credit += a;
      else if (a < 0) refund += a;
      else if (st === '待確認') pending += a;
      else confirmed += a;
    });
    const due = num(r['應收金額']);
    const net = confirmed + pending + refund + credit;
    const voided = r['作廢'] === true;
    // v4.24（11/23 Imperfect：學員取消後已退款，不該再顯示未付款）：報名已取消的應收一律不算未收
    const sg = str(r['報名']) ? PB.get('2_報名', r['報名']) : null;
    const gone = !!sg && str(sg['報名狀態']) === '已取消';
    const left = voided || gone ? 0 : Math.max(0, due - net);
    let status = '未收';
    if (voided) status = refund < 0 && net <= 0 ? '已退款' : credit < 0 && net <= 0 ? '已轉抵用金' : '作廢';
    else if (credit < 0 && net <= 0) status = '已轉抵用金';
    else if (refund < 0 && net <= 0) status = '已退款';
    else if (gone) status = net > 0 ? '已取消・已付未退' : '已取消';
    else if (due > 0 && net >= due) status = pending > 0 ? '已付（待對帳）' : '已收';
    else if (net > 0) status = '部分付款';
    else if (due === 0) status = '免付';
    return (ix.recCache[rid] = { due, confirmed, pending, refund, credit, wrong, net, left, status, voided, gone });
  };
  /** 一筆報名的帳務合計（不含作廢）；firstPaid＝首堂／全額已付清（待確認算已付） */
  m.sigPay = (sid) => {
    if (ix.sigCache[sid]) return ix.sigCache[sid];
    const recs = (ix.recBySig[str(sid)] || []).filter((r) => r['作廢'] !== true);
    const o = { recs: recs, due: 0, net: 0, left: 0, pending: 0, firstPaid: false };
    recs.forEach((r) => {
      const x = m.rec(r['應收ID']);
      o.due += x.due; o.net += x.net; o.left += x.left; o.pending += x.pending;
    });
    const first = recs.filter((r) => ['首堂', '全額', ''].indexOf(str(r['款項類別'])) >= 0);
    o.firstPaid = first.length > 0 && first.every((r) => m.rec(r['應收ID']).left <= 0);
    o.status = !recs.length ? '尚無應收' : o.left <= 0 ? (o.pending > 0 ? '已付（待對帳）' : '已付清') : o.net > 0 ? '部分付款' : '未付';
    // v4.24：已取消的報名 → 顯示怎麼收尾的（含已作廢的應收），不顯示未付
    const sg = PB.get('2_報名', sid);
    if (sg && str(sg['報名狀態']) === '已取消') {
      const all = (ix.recBySig[str(sid)] || []).map((r) => m.rec(r['應收ID']));
      o.left = 0;
      o.status = all.some((x) => x.refund < 0) ? '已退款' : all.some((x) => x.credit < 0) ? '已轉抵用金' : o.net > 0 ? '已取消・已付未退' : '已取消';
    }
    return (ix.sigCache[sid] = o);
  };
  /**
   * v3.0：一筆報名實收裡的球拍租借（全歸公司、不分潤）
   * 現場租拍＝收入來源「球拍租借」的應收；線上租拍費（2_報名.租拍費）含在報名費應收裡，收款先算報名費、再算租拍費
   */
  m.sigRacket = (sid) => {
    const r = PB.get('2_報名', sid);
    const fee = r ? Math.max(0, num(r['租拍費'])) : 0;
    return sum((ix.recBySig[str(sid)] || []).filter((x) => x['作廢'] !== true), (x) => {
      const net = m.rec(x['應收ID']).net;
      if (str(x['收入來源']) === '球拍租借') return net;
      return fee ? Math.max(0, Math.min(fee, net - Math.max(0, num(x['應收金額']) - fee))) : 0;
    });
  };
  m.payBadge = (st) => {
    const k = { 已收: 'ok', 已付清: 'ok', '已付（待對帳）': 'info', 部分付款: 'warn', 未收: 'bad', 未付: 'bad', 已退款: '', 已轉抵用金: 'info', 作廢: '', 免付: 'ok', 尚無應收: '', 已取消: '', '已取消・已付未退': 'warn', 待退款: 'warn', 查無入帳: 'bad', 待對帳: 'info' }[st];
    return '<span class="badge ' + (k || '') + '">' + esc(st) + '</span>';
  };

  // ---- 班級 ----
  /** 單堂專項課：有填專項，或課程類型＝單堂專項 */
  m.isSingle = (c) => {
    if (!c) return false;
    if (str(c['專項'])) return true;
    const t = PB.get('0_課程類型', c['課程類型']);
    return !!t && str(t['課程類型']) === (C.singleType || '單堂專項');
  };
  /** v4.9：私人課程（包班、個人課）＝課程類型名稱含「個人課」或「包班」；與後端 isPrivateClass_、學員 OA isPrivate_ 相同 */
  m.isPrivate = (c) => !!c && /個人課|包班/.test(m.typeName(c['課程類型']));
  m.isCharter = (g) => !!g && /包場/.test(m.gameTypeName(g['球敘類型'])); // v4.14：包場球敘（不公開）
  m.cashOk = (g) => !!g && m.gameType(g['球敘類型']).host !== false && !m.isCharter(g); // v4.43：有場主的球敘才可現場付現金
  // v4.47（Imperfect 11/30）：場主沒簽到的排班（與管理 GAS v1.24 F01 列進信裡的條件相同；分潤方案的看不到方案欄，照列）
  m.hostSignList = () => {
    if (!PB.has('2_場主排班') || !PB.has('2_球敘場次')) return [];
    const now = PB.nowText();
    const games = {};
    PB.rows('2_球敘場次').forEach((g) => { games[str(g['球敘ID'])] = g; });
    const signed = {};
    PB.rows('2_場主排班').forEach((d) => { const g = games[str(d['球敘'])]; if (g && str(d['簽到時間'])) signed[str(d['人員']) + '|' + str(g['據點']) + '|' + day(g['日期'])] = 1; });
    return PB.rows('2_場主排班').map((d) => ({ d: d, g: games[str(d['球敘'])] })).filter((x) => {
      const g = x.g;
      if (!g || !str(x.d['人員']) || str(x.d['簽到時間']) || str(x.d['費用結算'])) return false;
      if (str(x.d['現場問題']).indexOf('行政確認沒到場') >= 0 || (str(x.d['場主費']) !== '' && num(x.d['場主費']) === 0)) return false;
      if (['取消', '草稿'].indexOf(str(g['狀態'])) >= 0 || day(g['日期']) < '2026-11-01') return false;
      if ((day(g['日期']) + ' ' + str(g['開始時間']).slice(0, 5)) > now) return false;
      if (str((PB.get('1_據點', g['據點']) || {})['據點類別']) === '球館') return false;
      return !signed[str(x.d['人員']) + '|' + str(g['據點']) + '|' + day(g['日期'])];
    }).sort((a, b) => byKey(day(a.g['日期']) + str(a.g['開始時間']), day(b.g['日期']) + str(b.g['開始時間'])));
  };
  // v4.46：0 人專項課（教練費人數＝0）、已開課、沒取消、還沒結算、還沒確認教練費
  m.coach0List = () => {
    if (!PB.has('2_上課場次') || (PB.db.cols['2_上課場次'] || []).indexOf('教練費確認時間') < 0) return [];
    const now = PB.nowText();
    return PB.rows('2_上課場次').filter((s) => {
      if (str(s['教練費人數']) === '' || num(s['教練費人數']) !== 0 || str(s['教練費確認時間']) || str(s['費用結算'])) return false;
      if (['取消', '改期'].indexOf(str(s['場次狀態'])) >= 0) return false;
      const c = PB.get('2_課程班級', s['班級']);
      if (!c || !m.isSingle(c)) return false;
      return (day(s['日期']) + ' ' + str(s['開始時間']).slice(0, 5)) <= now;
    }).sort((a, b) => byKey(day(a['日期']) + str(a['開始時間']), day(b['日期']) + str(b['開始時間'])));
  };
  m.isCashPay = (r) => !!r && str(r['報名類型']) === '球敘' && str(r['付款選擇']) === '現場現金'; // v4.43：學員選現場付現金（學員 OA v4.52）
  m.specName = (id) => { const s = PB.get('0_專項', id); return s ? str(s['專項名稱']) : ''; };
  m.cls = (c) => {
    if (typeof c === 'string') c = PB.get('2_課程班級', c);
    if (!c) return null;
    const sigs = ix.sigByClass[str(c['班級ID'])] || [];
    const by = (st) => sigs.filter((r) => str(r['報名狀態']) === st);
    const active = by('已報名');
    const hold = by('保留中');
    const wait = by('候補').sort((a, b) => num(a['候補順位']) - num(b['候補順位']));
    const ses = ix.sesByClass[str(c['班級ID'])] || [];
    const live = ses.filter((s) => ['取消', '改期'].indexOf(str(s['場次狀態'])) < 0);
    const t = today();
    const limit = num(c['人數上限']) || C.classMax || 6;
    const min = num(c['人數下限']) || C.classMin || 5;
    const start = day(c['開課日期']);
    const single = m.isSingle(c);
    // v3.8（10/31）：專項課的補課學員（期制課補課過來，不另收費）算成班人數、佔名額 — 與學員 OA v4.9 singleHeadcount_ 相同
    const makeups = single ? ses.reduce((n, s) => n + (ix.attBySes[str(s['場次ID'])] || []).filter((a) => str(a['狀態']) === '補課出席' && str(a['補課來源'])).length, 0) : 0;
    // v4.42（11/28）：專項課請假的人名額釋出（成班與教練費人數照算）— 與學員 OA v4.51 singleLeaves_ 相同
    const actIds = active.concat(hold).map((r) => str(r['學員']));
    const leaves = single ? live.reduce((n, s) => n + (ix.attBySes[str(s['場次ID'])] || []).filter((a) => str(a['狀態']) === '請假' && actIds.indexOf(str(a['學員'])) >= 0).length, 0) : 0;
    const paid = active.filter((r) => m.sigPay(r['報名ID']).firstPaid).length + makeups;
    const decide = start ? addDays(start, -(single ? (C.singleDecideDays || 3) : (C.confirmDays || 7))) : '';
    // v3.8：2_課程班級.成班決定時間 有填就用（單堂例外）
    const ownDecide = single ? str(c['成班決定時間']).replace('T', ' ').slice(0, 16) : '';
    const ruleDecide = single && decide ? decide + ' ' + (C.singleDecideTime || '12:00') : '';
    const rawSt = str(c['課程狀態']);
    const openAt = str(c['開放報名時間']).replace('T', ' ').slice(0, 16);
    // v4.45（業主／Imperfect 11/30）：開課前 72 小時內才開放報名的專項課 → 一開放就自動成班（不看人數）— 與學員 OA v4.54 singleLateAuto_ 相同
    const firstSes = live.filter((s) => str(s['場次狀態']) !== '取消').map((s) => day(s['日期']) + ' ' + str(s['開始時間']).slice(0, 5)).sort()[0] || (start ? start + ' ' + str(c['開始時間']).slice(0, 5) : '');
    const lateAuto = single && rawSt === '籌備中' && ownDecide.length < 16 && openAt.length >= 16 && firstSes.length >= 16 &&
      (openAt >= ruleDecide || PB.tsMs(openAt) >= PB.tsMs(firstSes) - (C.singleLateHours || 72) * 3600000);
    const decideAt = ownDecide.length >= 16 ? ownDecide : lateAuto ? openAt : ruleDecide;
    // v4.49（11/30 業主／Imperfect）：畫面直接顯示「已經確定」的狀態，不等排程 —
    //   按了確認成班／未成班／取消開課／改回籌備中 → 馬上顯示操作後的狀態；
    //   專項課到了決定時間、資料已足夠判斷（與學員 OA J01 相同規則）→ 直接顯示成班／未成班；
    //   要靠補課生才達門檻（J01 會交給管理層決定）或已開始上課 → 照實際狀態
    const act = str(c['開班動作']);
    const pending = !!act && !str(c['開班處理時間']);
    const nowT = nowText();
    const holdTag = str(c['開班處理結果']).indexOf('待人工決定') === 0;
    let st = rawSt;
    if (pending && ['籌備中', '確定開課'].indexOf(rawSt) >= 0) {
      if (act === '確認成班') st = '確定開課';
      else if (act === '改回籌備中' || act === '順延') st = '籌備中';
      else if (['未成班', '未成班留空', '場地取消'].indexOf(act) >= 0) st = '未成班';
    } else if (!pending && single && rawSt === '籌備中' && !holdTag && !(firstSes && firstSes <= nowT)) {
      if (lateAuto) { if (openAt <= nowT) st = '確定開課'; }
      else if (paid >= limit && paid - makeups >= min) st = '確定開課'; // 額滿提早成班
      else if (decideAt && nowT >= decideAt) {
        if (paid - makeups >= min) st = '確定開課';
        else if (paid < min) st = '未成班';
      }
    }
    return {
      single: single, decideAt: decideAt, openAt: openAt, notOpen: !!openAt && openAt > nowText(), lateAuto: lateAuto,
      need: Math.max(0, min - paid),
      // 單堂：要管理層決定（靠補課生才達門檻），或決定時間過了 2 小時仍沒有結果（自動判斷異常）— v4.49：畫面已顯示判斷結果，只留真正卡住的
      late: single && rawSt === '籌備中' && !pending && (holdTag || (!!decideAt && nowT >= PB.tsText(PB.tsMs(decideAt) + 120 * 60000))),
      holdDecide: single && rawSt === '籌備中' && holdTag,
      c: c, sigs: sigs, active: active, hold: hold, wait: wait, ses: ses, live: live,
      done: live.filter((s) => str(s['場次狀態']) === '已完成').length,
      total: num(c['總堂數']) || live.length,
      next: live.find((s) => str(s['場次狀態']) === '預定' && day(s['日期']) >= t) || null,
      limit: limit, min: min, paid: paid, makeups: makeups, used: active.length + hold.length + makeups - leaves, leaves: leaves, decide: decide,
      canDecide: st === '籌備中' && !!start && (single || t >= decide || paid >= min), // v3.5：已付達人數下限就能確認成班（原本要額滿）
      pending: pending,
      st: st, rawSt: rawSt,
    };
  };
  /** v4.49：畫面上顯示的課程狀態（按過確認成班／取消等就是新狀態；專項課資料足夠判斷就直接顯示結果）*/
  m.clsSt = (c) => { const x = m.cls(c); return x ? x.st : ''; };
  /** v4.49：球敘送出取消就算取消（畫面用）*/
  m.gameOff = (g) => !!g && (str(g['狀態']) === '取消' || (!!str(g['取消請求時間']) && !str(g['取消處理時間'])));
  /** 單堂專項課的短標題：11/7（六）08:00 握拍與正手 */
  m.singleLabel = (c) => (c ? fmtD(c['開課日期']) + ' ' + m.hm(c['開始時間']) + ' ' + str(c['課程名稱']) : '');
  m.classBadge = (st) => '<span class="badge ' + ({ 籌備中: 'warn', 確定開課: 'brand', 進行中: 'ok', 已結束: '', 未成班: 'bad', 取消: 'bad' }[st] || '') + '">' + esc(st || '未設定') + '</span>';

  // ---- 球敘 ----
  /** v3.8（10/31）：場主名額 — 同據點、同一天、時間重疊、需要場主的球敘由同一位場主負責 → 只有第一場（第一面排最前）佔 1 位；與 GAS gameHostSeat_ 相同 */
  m.hostSeatOf = (g) => {
    if (!m.gameType(g['球敘類型']).host) return 0;
    const seat = C.hostSeat === undefined ? 1 : num(C.hostSeat);
    if (!seat) return 0;
    // v3.9（11/1）：場主不能下場（女子球敘＋男場主，看 1_人員.性別；空白照舊）→ 不佔；同時段共用時名額落在他能下場的第一場
    const keys0 = (x) => {
      const ids = (ix.dutyByGame[str(x['球敘ID'])] || []).map((d) => str(d['人員'])).filter(Boolean);
      return ids.length ? ids : [split((PB.get('1_據點', x['據點']) || {})['場主'])[0] || '?'];
    };
    const keys = (x) => {
      const need = m.gameType(x['球敘類型']).gender;
      return need ? keys0(x).filter((k) => { const sx = str((PB.get('1_人員', k) || {})['性別']); return ['女', '男'].indexOf(sx) < 0 || sx === need; }) : keys0(x);
    };
    // v4.3（11/3）：場主讓出名額 → 這位場主在同時段共用組都不佔
    const shared = C.hostSeatShared !== false;
    const sib = shared ? m.hostSib(g) : [g];
    const rel = m.hostReleased(sib);
    const free = (x) => keys(x).filter((k) => !rel[k]);
    if (!free(g).length) return 0;
    if (!shared || sib.length < 2) return seat;
    const gid = str(g['球敘ID']);
    const taken = {};
    for (let i = 0; i < sib.length && str(sib[i]['球敘ID']) !== gid; i++) keys(sib[i]).forEach((k) => { taken[k] = 1; });
    return free(g).some((k) => !taken[k]) ? seat : 0;
  };
  /** v4.3：同據點、同一天、時間重疊、需要場主、不是草稿／取消的球敘（含自己），依第一面排序 */
  m.hostSib = (g) => {
    const hm = (v) => str(v).slice(0, 5);
    const gid = str(g['球敘ID']);
    const dk = day(g['日期']);
    const s0 = hm(g['開始時間']);
    const e0 = hm(g['結束時間']) || '23:59';
    if (!str(g['據點']) || !dk || !s0) return [g];
    const sib = PB.rows('2_球敘場次').filter((x) => str(x['球敘ID']) === gid || (str(x['據點']) === str(g['據點']) && day(x['日期']) === dk && ['取消', '草稿'].indexOf(str(x['狀態'])) < 0 &&
      hm(x['開始時間']) && hm(x['開始時間']) < e0 && s0 < (hm(x['結束時間']) || '23:59') && m.gameType(x['球敘類型']).host));
    if (!sib.length) return [g];
    const courts = PB.rows('1_據點_場地');
    const pos = (x) => { const c = split(x['使用場地'])[0]; const i = courts.findIndex((r) => str(r['場地ID']) === c); return i < 0 ? 99999 : i; };
    return sib.sort((a, b) => pos(a) - pos(b) || (hm(a['開始時間']) < hm(b['開始時間']) ? -1 : hm(a['開始時間']) > hm(b['開始時間']) ? 1 : 0) || (str(a['球敘ID']) < str(b['球敘ID']) ? -1 : 1));
  };
  /** v4.3：這組球敘裡讓出名額的場主 { 人員ID: 2_場主排班 那一列 } */
  m.hostReleased = (games) => {
    const out = {};
    games.forEach((x) => (ix.dutyByGame[str(x['球敘ID'])] || []).forEach((d) => { if (str(d['人員']) && str(d['讓出名額時間'])) out[str(d['人員'])] = d; }));
    return out;
  };
  m.game = (g) => {
    if (typeof g === 'string') g = PB.get('2_球敘場次', g);
    if (!g) return null;
    const sigs = ix.sigByGame[str(g['球敘ID'])] || [];
    const active = sigs.filter((r) => str(r['報名狀態']) === '已報名');
    const walkin = sigs.filter((r) => str(r['報名狀態']) === '現場待確認');
    const wait = sigs.filter((r) => str(r['報名狀態']) === '候補').sort((a, b) => num(a['候補順位']) - num(b['候補順位']));
    const courts = split(g['使用場地']);
    // v3.7：有場主的類型每場保留 1 個名額給場主（佔第一面）；cap／limit 都是「學員可報」
    const hostless = !m.gameType(g['球敘類型']).host;
    const hostSeat = hostless ? 0 : m.hostSeatOf(g); // v3.8：同據點同時段同一位場主只佔一個名額
    // v4.6：每面人數和學員報名頁一致（球面與類型每面上限取小；開放後調高人數上限 → 平均分到各面）
    const gt = m.gameType(g['球敘類型']);
    const courtBase = (id) => {
      const c0 = num((PB.get('1_據點_場地', id) || {})['人數上限']);
      const b = gt.max && c0 ? Math.min(c0, gt.max) : gt.max || c0;
      return b && courts.length && num(g['人數上限']) ? Math.max(b, Math.ceil(num(g['人數上限']) / courts.length)) : b;
    };
    const cap = Math.max(0, sum(courts, courtBase) - hostSeat);
    const limit = num(g['人數上限']) ? Math.max(0, num(g['人數上限']) - hostSeat) : cap;
    const perCourt = courts.map((id, i) => {
      const c = PB.get('1_據點_場地', id) || {};
      const list = active.concat(walkin).filter((r) => str(r['場地']) === id);
      return { id: id, name: str(c['場地名稱']) || id, cap: Math.max(0, courtBase(id) - (i === 0 ? hostSeat : 0)), list: list };
    });
    const relMap = hostless ? {} : m.hostReleased(C.hostSeatShared === false ? [g] : m.hostSib(g)); // v4.3
    const hosts = (ix.dutyByGame[str(g['球敘ID'])] || []).map((d) => ({ d: d, name: m.staffName(d['人員']), in: !!str(d['簽到時間']), rel: relMap[str(d['人員'])] || null }));
    // v3.0：球拍租借（2_報名 有 租拍數 欄才顯示）
    const rkOn = sigs.some((r) => '租拍數' in r);
    const venue = PB.get('1_據點', g['據點']) || {};
    return {
      rackets: rkOn ? sum(active.concat(walkin), (r) => num(r['租拍數'])) : null,
      racketStock: rkOn && str(venue['可租球拍數']) !== '' ? num(venue['可租球拍數']) : null,
      g: g, sigs: sigs, active: active, walkin: walkin, wait: wait, courts: perCourt, cap: cap, limit: limit, hostless: hostless, hostSeat: hostSeat,
      left: Math.max(0, limit - active.length - walkin.length),
      checked: active.filter((r) => str(r['簽到時間'])).length,
      hosts: hosts,
      cancelPending: !!str(g['取消請求時間']) && !str(g['取消處理時間']),
      // v4.49：送出取消就顯示「取消」，不等排程通知
      st: str(g['取消請求時間']) && !str(g['取消處理時間']) && ['取消', '已結束'].indexOf(str(g['狀態'])) < 0 ? '取消' : str(g['狀態']),
      rawSt: str(g['狀態']),
    };
  };
  m.gameBadge = (st, g) => (st === '草稿' && g && str(g['開放報名時間']) ? '<span class="badge info">' + esc(str(g['開放報名時間']).slice(5, 16).replace('-', '/')) + ' 自動開放</span>' : '<span class="badge ' + ({ 草稿: 'warn', 開放報名: 'ok', 已額滿: 'brand', 已結束: '', 取消: 'bad' }[st] || '') + '">' + esc(st) + '</span>');

  // ---- 學員 ----
  m.stu = (s) => {
    if (typeof s === 'string') s = PB.get('1_學員', s);
    if (!s) return null;
    const id = str(s['學員ID']);
    const lessons = sum(ix.lessonByStu[id] || [], (x) => x['堂數']);
    const payRecs = (ix.recByPayer[id] || []).concat((ix.recByStu[id] || []).filter((r) => !str(r['付款人'])));
    const owed = sum(payRecs.filter((r) => r['作廢'] !== true), (r) => m.rec(r['應收ID']).left);
    const sigs = (ix.sigByStu[id] || []).slice().sort((a, b) => byKey(str(b['報名時間']), str(a['報名時間'])));
    const family = ix.stuByGuardian[id] || [];
    const guardian = str(s['管理人']) ? PB.get('1_學員', s['管理人']) : null;
    // v4.9+（11/8）：抵用金算管理人 — 管理人看到本人＋家人名下；家人本身顯示 0（creditOwner＝管理人）
    const creditOwner = guardian ? str(guardian['學員ID']) : id;
    const credits = guardian ? [] : [id].concat(family.map((f) => str(f['學員ID']))).reduce((a, k) => a.concat(ix.creditByPayer[k] || []), []).sort((a, b) => byKey(str(b['建立時間']), str(a['建立時間'])));
    return { s: s, id: id, lessons: lessons, owed: owed, payRecs: payRecs, sigs: sigs, family: family, guardian: guardian, att: ix.attByStu[id] || [], credits: credits, credit: sum(credits, (x) => x['金額']), creditOwner: creditOwner };
  };
  m.creditOwner = (id) => { const s = PB.get('1_學員', id); const g = s ? str(s['管理人']) : ''; return g && g !== str(id) && PB.get('1_學員', g) ? g : str(id); };
  m.phone = (s) => { const p = str(s && s['電話']) || str(s && s['管理人'] && (PB.get('1_學員', s['管理人']) || {})['電話']); return p; };
  m.sigTarget = (r) => (str(r['報名類型']) === '課程' ? m.label('2_課程班級', PB.get('2_課程班級', r['班級'])) : m.label('2_球敘場次', PB.get('2_球敘場次', r['球敘'])));
  m.sigBadge = (st) => '<span class="badge ' + ({ 已報名: 'ok', 候補: 'warn', 保留中: 'info', 已取消: '', 現場待確認: 'warn' }[st] || '') + '">' + esc(st) + '</span>';
  /** 報名連結（學員 LIFF；與 AppSheet 報名連結欄同格式）＋來源代碼 */
  m.signupUrl = (type, id, src) => (C.liff || '') + '?type=' + (type === '課程' ? 'class' : 'game') + '&id=' + encodeURIComponent(id) + (src ? '&src=' + encodeURIComponent(src) : '');

  // ================================================================
  // 畫面元件
  // ================================================================
  const ui = (PB.ui = {});
  ui.toast = (msg, kind, ms) => {
    let box = document.querySelector('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), ms || (kind === 'bad' ? 6000 : 3800));
  };
  ui.safe = (fn, where) => {
    try { return fn(); } catch (e) {
      console.error(where, e);
      return '<div class="err-box">「' + esc(where || '這個區塊') + '」顯示失敗：' + esc(e.message) + '。其他功能不受影響，請截圖回報特助。</div>';
    }
  };
  /**
   * 分區清單（待處理等）：上方選單選一區只看那一區；「全部」時每區可展開／收合（記在這台裝置）
   * groups：[{ id, title, count, hint, right, body:()=>HTML }]（count 0 的不列出，除非正在選它）
   * o：{ param:'g', key:'queue' }；body 只有展開時才計算
   */
  ui.groups = (groups, p, o) => {
    o = o || {};
    const k = o.param || 'g';
    const sel = str(p[k]);
    const saved = groupOpen(o.key);
    const shown = groups.filter((g) => g.count > 0 || g.id === sel);
    if (!shown.length) return '';
    const total = groups.reduce((n, g) => n + (g.count || 0), 0);
    const chip = (id, label, n) => '<button class="chip' + (id === sel ? ' on' : '') + '" data-act="param" data-k="' + k + '" data-v="' + esc(id) + '">' + esc(label) + (n !== undefined ? '<span class="c">' + n + '</span>' : '') + '</button>';
    const menu = o.menu === false ? '' : '<div class="chips grp-menu">' + chip('', '全部', total) + shown.map((g) => chip(g.id, g.title, g.count)).join('') + '</div>';
    const one = shown.find((g) => g.id === sel);
    const head = (g, isOpen, toggle) => '<div class="sec grp-h' + (toggle ? ' click' : '') + '"' + (toggle ? ' data-act="grpToggle" data-key="' + esc(o.key) + '" data-id="' + esc(g.id) + '" role="button" aria-expanded="' + isOpen + '"' : '') + '>' +
      (toggle ? '<span class="grp-arrow' + (isOpen ? ' on' : '') + '">' + PB.icon('chev') + '</span>' : '') + '<h2>' + esc(g.title) + '</h2><span class="cnt">' + g.count + ' ' + (o.unit || '件') + '</span>' + (g.meta ? '<span class="grp-meta">' + g.meta + '</span>' : '') + '<span class="sp"></span>' + (isOpen && g.right ? '<span data-stop>' + g.right + '</span>' : '') + '</div>';
    const body = (g) => (g.hint ? '<div class="s mut grp-hint">' + esc(g.hint) + '</div>' : '') + ui.safe(g.body, g.title);
    if (one) return menu + head(one, true, false) + (one.count ? body(one) : '<div class="card">' + ui.empty('這區都處理完了', '') + '</div>');
    const open = o.forceOpen ? shown.map((g) => g.id) : saved || o.defaultOpen || [shown[0].id]; // 第一次使用：展開 defaultOpen（沒給就第一區）
    return menu + '<div class="grp-bar"><button class="btn sm ghost" data-act="grpAll" data-key="' + esc(o.key) + '" data-ids="' + esc(shown.map((g) => g.id).join(',')) + '" data-v="1">全部展開</button><button class="btn sm ghost" data-act="grpAll" data-key="' + esc(o.key) + '" data-ids="" data-v="0">全部收合</button></div>' +
      shown.map((g) => { const isOpen = open.indexOf(g.id) >= 0; return '<div class="grp' + (isOpen ? ' on' : '') + '">' + head(g, isOpen, true) + (isOpen ? body(g) : '') + '</div>'; }).join('');
  };
  function groupOpen(key) {
    try { const v = LS.get('pb:open:' + PB.appId + ':' + key); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  function groupSave(key, list) { LS.set('pb:open:' + PB.appId + ':' + key, JSON.stringify(list)); }
  PB.acts.param = (d) => PB.setParam(d.k, d.v);
  PB.acts.grpToggle = (d) => {
    const cur = document.querySelectorAll('.grp.on [data-act="grpToggle"]');
    const list = groupOpen(d.key) || Array.from(cur).map((el) => el.dataset.id);
    const i = list.indexOf(d.id);
    if (i >= 0) list.splice(i, 1); else list.push(d.id);
    groupSave(d.key, list);
    PB.render();
  };
  PB.acts.grpAll = (d) => { groupSave(d.key, d.v === '1' ? split(d.ids.replace(/,/g, ' , ')) : []); PB.render(); };
  ui.empty = (title, sub) => '<div class="empty"><b>' + esc(title) + '</b>' + esc(sub || '') + '</div>';
  ui.btn = (label, act, data, cls, icon) => '<button class="btn ' + (cls || '') + '" data-act="' + act + '"' + Object.keys(data || {}).map((k) => ' data-' + k + '="' + esc(data[k]) + '"').join('') + '>' + (icon ? PB.icon(icon) : '') + esc(label) + '</button>';
  // ================================================================
  // v4.7：系統設定（管理後台 → 系統設定）
  //   按鈕規則 { on, ws:[工作區], at:[介面] }：沒有規則＝照原本顯示
  //   介面＝主畫面（網頁.畫面ID）或詳情面板（網頁.s.種類）
  // ================================================================
  PB.sysRuleOk = (r) => !r || (r.on !== false && (!r.ws || !r.ws.length || r.ws.some((w) => PB.ws.indexOf(w) >= 0)));
  PB.viewOk = (id) => PB.sysRuleOk(((PB.sys || {}).view || {})[PB.appId + '.' + id]);
  PB.btnKey = (el) => el.dataset.act + (el.dataset.a ? ':' + el.dataset.a : '');
  function btnRule(el) {
    const S = (PB.sys || {}).btn || {};
    const sub = el.dataset.a ? S[el.dataset.act + ':' + el.dataset.a] : null;
    return sub || S[el.dataset.act] || null;
  }
  /** 按鈕所在的介面：詳情面板 → 網頁.s.種類；主畫面 → 網頁.畫面ID；對話框等其他位置 → null（不看介面限制） */
  PB.placeOf = (el) => {
    const sh = el.closest('.sheet');
    if (sh) { const b = sh.querySelector('.sheet-b'); return PB.appId + '.s.' + ((b && b.dataset.place) || '?'); }
    if (el.closest('#page')) return PB.appId + '.' + current.id;
    return null;
  };
  PB.btnOk = (el) => {
    const r = btnRule(el);
    if (!r) return true;
    if (!PB.sysRuleOk(r)) return false;
    if (r.at && r.at.length) {
      const p = PB.placeOf(el);
      if (p !== null && r.at.indexOf(p) < 0) return false;
    }
    return true;
  };
  // 記下按鈕出現過的介面（這台裝置；系統設定頁顯示「看過出現在」）
  let seenTimer = null;
  let seenMap = null;
  function noteSeen(el) {
    const p = PB.placeOf(el);
    if (!p || /\.s\.\?$/.test(p)) return;
    if (!seenMap) { try { seenMap = JSON.parse(LS.get('pb:seen') || '{}'); } catch (e) { seenMap = {}; } }
    const k = PB.btnKey(el);
    const list = seenMap[k] || (seenMap[k] = []);
    if (list.indexOf(p) >= 0) return;
    list.push(p);
    clearTimeout(seenTimer);
    seenTimer = setTimeout(() => LS.set('pb:seen', JSON.stringify(seenMap)), 800);
  }
  PB.seen = () => { try { return seenMap || JSON.parse(LS.get('pb:seen') || '{}'); } catch (e) { return {}; } };
  function gateButtons(root) {
    if (!PB.sys) return;
    const list = root.matches && root.matches('[data-act]') ? [root] : [];
    root.querySelectorAll('[data-act]').forEach((el) => list.push(el));
    list.forEach((el) => {
      if (!PB.btnOk(el)) {
        if (el.dataset.gate === 'disable') { el.disabled = true; el.title = '已在系統設定關閉'; }
        else el.remove();
        return;
      }
      if (el.tagName === 'BUTTON') noteSeen(el);
    });
  }
  PB.gate = gateButtons;
  ui.tel = (p) => (p ? '<a href="tel:' + esc(p) + '" class="nowrap">' + esc(p) + '</a>' : '<span class="mut">沒有電話</span>');

  /** 對話框；body 可以是 HTML 字串。actions：[{label, kind, click:(el)=>Promise|false}] */
  /**
   * v4.32（11/24）動作清單（手機是底部抽屜）：items [{ label, act, data, cls, sub }]，null／空的略過
   *   每一列是 data-act 按鈕（走原本的事件與系統設定開關）；點了就關掉清單
   */
  ui.actions = (title, sub, items) => {
    const list = (items || []).filter(Boolean);
    const bg = document.createElement('div');
    bg.className = 'modal-bg as';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><div class="modal-h">' + esc(title || '') + (sub ? '<div class="as-sub">' + sub + '</div>' : '') + '</div><div class="modal-b as-list">' +
      list.map((it) => '<button class="as-row ' + (it.cls || '') + '" data-act="' + esc(it.act) + '"' + Object.keys(it.data || {}).map((k) => ' data-' + k + '="' + esc(it.data[k]) + '"').join('') + '><span>' + esc(it.label) + '</span>' + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</button>').join('') +
      '</div><div class="modal-f"><button class="btn" data-as-close>關閉</button></div></div>';
    const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    bg.addEventListener('click', (e) => { if (e.target === bg || e.target.closest('[data-as-close]') || e.target.closest('[data-act]')) close(); });
    document.body.appendChild(bg);
    gateButtons(bg);
    if (!bg.querySelector('.as-row')) { close(); ui.toast('沒有可以做的動作'); }
  };
  ui.modal = (o) => new Promise((resolve) => {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><div class="modal-h">' + esc(o.title || '') + '</div><div class="modal-b">' + (o.body || '') + '</div><div class="modal-f"></div></div>';
    const foot = bg.querySelector('.modal-f');
    const close = (v) => { bg.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    document.addEventListener('keydown', onKey);
    (o.actions || [{ label: '關閉' }]).forEach((a) => {
      const b = document.createElement('button');
      b.className = 'btn ' + (a.kind || '');
      b.textContent = a.label;
      b.onclick = async () => {
        if (!a.click) return close(a.value === undefined ? false : a.value);
        b.disabled = true;
        try {
          const r = await a.click(bg.querySelector('.modal-b'));
          if (r !== false) close(r === undefined ? true : r);
        } finally { b.disabled = false; }
      };
      foot.appendChild(b);
    });
    bg.addEventListener('click', (e) => { if (e.target === bg && !o.sticky) close(false); });
    document.body.appendChild(bg);
    if (o.onOpen) o.onOpen(bg.querySelector('.modal-b'));
    const first = bg.querySelector('input,select,textarea');
    if (first && window.innerWidth > 640) setTimeout(() => first.focus(), 30);
  });

  /**
   * 確認框（可帶輸入欄）。fields：[{k,label,t,req,value,opts,hint}] → 回傳 {k:v} 或 false
   */
  ui.ask = (title, text, o) => {
    o = o || {};
    const fields = o.fields || [];
    const body = (text ? '<p style="margin:4px 0 8px">' + text + '</p>' : '') + fields.map((f) => fieldHtml(f, f.value, {})).join('');
    return ui.modal({
      title: title,
      body: body,
      sticky: fields.length > 0,
      actions: [
        { label: '取消' },
        {
          label: o.ok || '確定', kind: o.danger ? 'bad fill' : 'pri',
          click: (el) => {
            const v = readFields(el, fields);
            const miss = fields.filter((f) => f.req && (v[f.k] === '' || (Array.isArray(v[f.k]) && !v[f.k].length)));
            if (miss.length) { ui.toast('請填寫：' + miss.map((f) => f.label || f.k).join('、'), 'bad'); return false; }
            return v;
          },
        },
      ],
      onOpen: (el) => bindForm(el, fields, {}),
    });
  };

  // ---- 詳情面板（右側滑出；瀏覽器「上一頁」可關閉） ----
  let sheetFn = null;
  ui.sheet = (titleFn, bodyFn, place) => { // v4.7：place＝詳情面板種類（系統設定的「介面」：class／ses／game／stu…）
    let bg = document.querySelector('.sheet-bg');
    if (!bg) {
      bg = document.createElement('div');
      bg.className = 'sheet-bg';
      bg.onclick = () => history.back();
      const sh = document.createElement('div');
      sh.className = 'sheet';
      sh.innerHTML = '<div class="sheet-h"><button class="icon-btn" data-act="sheetClose" aria-label="返回">' + PB.icon('back') + '</button><h3></h3><span class="sheet-x"></span></div><div class="sheet-b"></div>';
      document.body.appendChild(bg);
      document.body.appendChild(sh);
    }
    const wasOpen = !!sheetFn;
    sheetFn = { title: titleFn, body: bodyFn, place: place || '' };
    renderSheet();
    bg.classList.add('on');
    document.querySelector('.sheet').classList.add('on');
    if (!wasOpen) history.pushState({ pbSheet: 1 }, '');
    document.querySelector('.sheet-b').scrollTop = 0;
  };
  function renderSheet() {
    if (!sheetFn) return;
    const sh = document.querySelector('.sheet');
    let title = '';
    try { title = sheetFn.title(); } catch (e) { title = '詳情'; }
    if (title === null) return closeSheetNow(); // 資料已不存在
    sh.querySelector('h3').textContent = title;
    const sb = sh.querySelector('.sheet-b');
    sb.dataset.place = sheetFn.place || '';
    sb.innerHTML = ui.safe(sheetFn.body, '詳情');
    mobileActs(sb);
  }
  /**
   * v4.32（11/24）手機：詳情面板最上面那排按鈕 → 移到底下固定的一條（主要的兩顆＋「更多…」）
   *   「更多…」打開動作清單（同一個 data-act，系統設定開關照樣有效）；電腦版不變
   */
  const kebab = (k) => k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
  function mobileActs(sb) {
    if (window.innerWidth > 640) return;
    const a = sb.querySelector(':scope > .acts');
    if (!a) return;
    gateButtons(a);
    const all = Array.from(a.children).filter((b) => b.matches('button,a,label') && !b.disabled);
    if (!all.length) return;
    const movable = all.filter((b) => b.tagName === 'BUTTON' && b.dataset.act);
    const order = all.filter((b) => b.classList.contains('pri')).concat(all.filter((b) => !b.classList.contains('pri')));
    let keep = order.length <= 3 ? order : order.filter((b) => movable.indexOf(b) < 0 || b.classList.contains('pri')).slice(0, 2);
    if (keep.length < 2 && order.length > 3) keep = keep.concat(order.filter((b) => keep.indexOf(b) < 0).slice(0, 2 - keep.length));
    const rest = order.filter((b) => keep.indexOf(b) < 0 && movable.indexOf(b) >= 0);
    rest.forEach((b) => b.remove());
    a.classList.add('mbar');
    if (rest.length) {
      const items = rest.map((b) => {
        const data = {};
        Object.keys(b.dataset).forEach((k) => { if (k !== 'act') data[kebab(k)] = b.dataset[k]; });
        const label = b.textContent.trim();
        return { label: label, act: b.dataset.act, data: data, cls: b.classList.contains('bad') || /^(取消|刪除)/.test(label) ? 'bad' : '' };
      }).sort((x, y) => (x.cls === 'bad') - (y.cls === 'bad')); // 取消／刪除放最後
      const mb = document.createElement('button');
      mb.className = 'btn ghost';
      mb.textContent = '更多…';
      mb.setAttribute('data-mbar-more', '');
      mb.onclick = () => ui.actions('更多動作', esc((sb.closest('.sheet').querySelector('h3') || {}).textContent || ''), items);
      a.appendChild(mb);
    }
    sb.appendChild(a);
  }
  function closeSheetNow() {
    sheetFn = null;
    const bg = document.querySelector('.sheet-bg');
    if (bg) bg.classList.remove('on');
    const sh = document.querySelector('.sheet');
    if (sh) sh.classList.remove('on');
  }
  ui.closeSheet = () => { if (sheetFn) history.back(); };
  window.addEventListener('popstate', () => { if (sheetFn) closeSheetNow(); });
  PB.acts.sheetClose = () => ui.closeSheet();

  // ---- 表單 ----
  const OPT = (f) => {
    if (Array.isArray(f.opts)) return f.opts;
    const e = PB.enums[f.opts];
    return Array.isArray(e) ? e : [];
  };
  function refOptions(f, vals) {
    let rows = PB.rows(f.ref);
    if (f.where) Object.keys(f.where).forEach((c) => {
      const w = f.where[c];
      const v = w.charAt(0) === '$' ? vals[w.slice(1)] : w;
      rows = rows.filter((r) => !v || str(r[c]) === str(v));
    });
    if (f.has) Object.keys(f.has).forEach((c) => { rows = rows.filter((r) => !str(r[c]) || split(r[c]).indexOf(f.has[c]) >= 0); });
    if (f.ref === '1_人員') rows = rows.filter((r) => ['在職', ''].indexOf(str(r['在職狀態'])) >= 0 || split(vals[f.k]).indexOf(str(r['人員ID'])) >= 0);
    // v3.6：球敘類型只列啟用的（加上目前選的），依排序
    if (f.ref === '0_球敘類型') {
      rows = rows.filter((r) => m.gameType(r['球敘ID']).active || str(r['球敘ID']) === str(vals[f.k]));
      return rows.map((r) => m.gameType(r['球敘ID'])).sort((a, b) => a.sort - b.sort).map((t) => ({ v: t.id, l: t.name + (t.active ? '' : '（停用）') }));
    }
    const k = db.keys[f.ref];
    return rows.map((r) => ({ v: str(r[k]), l: m.label(f.ref, r) })).sort((a, b) => a.l.localeCompare(b.l, 'zh-Hant'));
  }
  function fieldHtml(f, v, vals, before) {
    const id = 'f_' + Math.random().toString(36).slice(2, 8);
    const req = f.req ? '<b>*</b>' : '';
    const locked = f.canEdit === false || (before && (f.ro === true || (f.ro === 'edit') || (f.lock && !Object.keys(f.lock).every((c) => f.lock[c].indexOf(str(before[c])) >= 0)))); // v4.12：沒有權限改的欄新增時也唯讀（伺服器本來就不收）
    const hint = f.hint ? '<span class="hint">' + esc(f.hint) + '</span>' : '';
    const hide = f.when && !whenOk(f.when, vals) ? ' style="display:none"' : '';
    const wrap = (inner) => '<div class="fld" data-k="' + esc(f.k) + '"' + hide + '><label for="' + id + '">' + esc(f.label || f.k) + req + '</label>' + inner + hint + '</div>';
    if ((locked || f.t === 'ro') && f.t === 'files') return wrap('<div class="ro">' + (ui.fileList(v) || '—') + '</div>');
    if (locked || f.t === 'ro') return wrap('<div class="ro">' + esc(displayVal(f, v)) + '</div>');
    const val = v === undefined || v === null ? '' : v;
    const t = f.t;
    if (t === 'files') return wrap(ui.filesField(f, val, id, before));
    if (t === 'long') return wrap('<textarea id="' + id + '" name="' + esc(f.k) + '">' + esc(val) + '</textarea>');
    if (t === 'bool') return '<div class="fld" data-k="' + esc(f.k) + '"' + hide + '><label style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" name="' + esc(f.k) + '"' + (val === true || val === 'true' ? ' checked' : '') + '> ' + esc(f.label || f.k) + '</label>' + hint + '</div>';
    if (t === 'ref' && f.ref === '1_據點_時段') return wrap(slotPicker(f, val, vals, id));
    if (t === 'enum' || t === 'ref') {
      const opts = t === 'ref' ? refOptions(f, vals) : (f.dep ? (PB.enums[f.opts] || {})[vals[f.dep]] || [] : OPT(f)).map((o) => ({ v: o, l: o }));
      const cur = split(val);
      if (f.multi) {
        return wrap('<div class="multi" id="' + id + '" data-multi="' + esc(f.k) + '">' + (opts.length ? opts.map((o) => '<label><input type="checkbox" value="' + esc(o.v) + '"' + (cur.indexOf(o.v) >= 0 ? ' checked' : '') + '>' + esc(o.l) + '</label>').join('') : '<span class="mut">沒有可選的項目</span>') + '</div>');
      }
      // v4.32：選項少的單選用按鈕（手機一點就好）；f.chips＝true
      if (f.chips && t === 'enum' && opts.length && opts.length <= 8) {
        const cv = str(val);
        return wrap('<div class="chips pickc" id="' + id + '" data-radio="' + esc(f.k) + '">' + opts.map((o) => '<label class="chip"><input type="radio" name="' + id + '" value="' + esc(o.v) + '"' + (o.v === cv ? ' checked' : '') + '>' + esc(o.l) + '</label>').join('') + '</div>');
      }
      if (f.other || (t === 'ref' && opts.length > 60)) {
        const list = id + '_l';
        const shown = t === 'ref' ? (opts.find((o) => o.v === str(val)) || { l: str(val) }).l : str(val);
        return wrap('<input id="' + id + '" name="' + esc(f.k) + '" list="' + list + '" value="' + esc(shown) + '" autocomplete="off" placeholder="' + (t === 'ref' ? '輸入姓名或電話搜尋' : '') + '"' + (t === 'ref' ? ' data-ref="' + esc(f.ref) + '"' : '') + '><datalist id="' + list + '">' + opts.map((o) => '<option value="' + esc(o.l) + '">').join('') + '</datalist>');
      }
      return wrap('<select id="' + id + '" name="' + esc(f.k) + '"><option value="">' + (f.req ? '請選擇' : '（不指定）') + '</option>' + opts.map((o) => '<option value="' + esc(o.v) + '"' + (o.v === str(val) ? ' selected' : '') + '>' + esc(o.l) + '</option>').join('') + (str(val) && !opts.some((o) => o.v === str(val)) ? '<option value="' + esc(val) + '" selected>' + esc(displayVal(f, val)) + '</option>' : '') + '</select>');
    }
    if (t === 'time') return wrap(PB.tmInput('id="' + id + '" name="' + esc(f.k) + '"', val)); // v4.15：24 小時制、可直接打字
    if (t === 'dt') return wrap(PB.dtInput('id="' + id + '" name="' + esc(f.k) + '"', val)); // v4.15
    const type = { num: 'number', money: 'number', date: 'date', time: 'time', dt: 'datetime-local', phone: 'tel' }[t] || 'text';
    const shown = t === 'dt' ? str(val).replace(' ', 'T') : t === 'time' ? str(val).slice(0, 5) : val;
    return wrap('<input id="' + id + '" type="' + type + '" name="' + esc(f.k) + '" value="' + esc(shown) + '"' + (type === 'number' ? ' step="any" inputmode="decimal"' : '') + (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') + '>');
  }
  /**
   * 時段選擇：依星期分列，每列是該天的時段按鈕（只列「使用中」與已選的時段）
   * 多選 → data-multi（checkbox）；單選 → data-radio（radio）
   */
  const WEEK = '一二三四五六日';
  function slotPicker(f, val, vals, id) {
    const cur = split(val);
    const venue = str(vals['據點']);
    const k = db.keys['1_據點_時段'];
    let rows = PB.rows('1_據點_時段');
    if (f.where) Object.keys(f.where).forEach((c) => { const w = f.where[c]; const v = w.charAt(0) === '$' ? vals[w.slice(1)] : w; rows = rows.filter((r) => !v || str(r[c]) === str(v)); });
    if (f.has) Object.keys(f.has).forEach((c) => { rows = rows.filter((r) => !str(r[c]) || split(r[c]).indexOf(f.has[c]) >= 0); });
    rows = rows.filter((r) => ['使用中', ''].indexOf(str(r['狀態'])) >= 0 || cur.indexOf(str(r[k])) >= 0);
    rows = rows.filter((r) => !day(r['結束日期']) || day(r['結束日期']) >= today() || cur.indexOf(str(r[k])) >= 0); // v4.12：已結束的時段不列（已選的照列）
    rows.sort((a, b) => byKey(WEEK.indexOf(str(a['星期'])) + str(a['開始時間']) + m.venueName(a['據點']), WEEK.indexOf(str(b['星期'])) + str(b['開始時間']) + m.venueName(b['據點'])));
    const kind = f.multi ? 'checkbox' : 'radio';
    const name = id + '_s';
    const days = uniq(rows.map((r) => str(r['星期'])));
    const sum = '<div class="slot-sum">' + slotSummary(cur) + '</div>';
    if (!rows.length) return '<div class="slots" id="' + id + '" data-' + (f.multi ? 'multi' : 'radio') + '="' + esc(f.k) + '"><span class="mut">' + (venue || !f.where ? '沒有可選的時段（只列「使用中」）' : '請先選據點') + '</span></div>';
    return '<div class="slots" id="' + id + '" data-' + (f.multi ? 'multi' : 'radio') + '="' + esc(f.k) + '"' + (f.max ? ' data-max="' + f.max + '"' : '') + '>' + sum +
      days.map((d) => '<div class="slot-row"><div class="slot-d">週' + esc(d || '?') + '</div><div class="slot-c">' + rows.filter((r) => str(r['星期']) === d).map((r) => {
        const v = str(r[k]);
        // v4.12：同一個時間有好幾個時段時分得出來 → 球面名稱（3 面以內）、期間
        const cn = split(r['使用場地']).map(m.courtName).filter(Boolean);
        const courts = cn.length ? (cn.length <= 3 ? cn.join('、') : cn.length + ' 面') : '';
        const md = (d) => +d.slice(5, 7) + '/' + +d.slice(8, 10);
        const ps = day(r['生效日期']);
        const pe = day(r['結束日期']);
        const period = pe ? (ps && ps > today() ? md(ps) + '–' : '到 ') + md(pe) : ps && ps > today() ? md(ps) + ' 起' : '';
        const sub = [venue ? '' : m.venueName(r['據點']), courts, period, str(r['狀態']) && str(r['狀態']) !== '使用中' ? str(r['狀態']) : ''].filter(Boolean).join('・');
        return '<label class="slot" title="' + esc(cn.join('、') + (str(r['說明']) ? '｜' + str(r['說明']) : '')) + '"><input type="' + kind + '" name="' + name + '" value="' + esc(v) + '"' + (cur.indexOf(v) >= 0 ? ' checked' : '') + '><span><b>' + esc(m.hm(r['開始時間'], r['結束時間'])) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></label>';
      }).join('') + '</div></div>').join('') + '</div>';
  }
  function slotSummary(ids) {
    const list = ids.map((x) => PB.get('1_據點_時段', x)).filter(Boolean);
    return list.length ? '已選 ' + list.length + ' 個：' + esc(list.map((r) => '週' + str(r['星期']) + ' ' + m.hm(r['開始時間'], r['結束時間'])).join('、')) : '<span class="mut">尚未選擇</span>';
  }
  // ---- v2.7 上傳照片／PDF（欄位型別 files：值＝雲端硬碟網址，一行一個） ----
  const fileId = (u) => (str(u).match(/\/d\/([\w-]{20,})/) || str(u).match(/[?&]id=([\w-]{20,})/) || [])[1] || '';
  const isUrl = (u) => /^https?:\/\//.test(str(u));
  /**
   * v3.2 縮圖：剛上傳的用手機上那張圖（本機預覽）；其他的向後端 fileThumbs 要（後端讀雲端硬碟，不靠瀏覽器登入的 Google 帳號）
   * 畫面上先放 <img data-fid>，畫完後 PB.loadThumbs() 一次要齊（同一頁只發一個請求；拿過的記在記憶體）
   */
  const thumbMem = {};   // 檔案ID → dataUrl／本機預覽網址；'' ＝沒有縮圖
  const thumbAsk = new Set();
  let thumbTimer = 0;
  const thumbImg = (id) => {
    const src = thumbMem[id];
    if (src) return '<img alt="" src="' + esc(src) + '">';
    if (src === '') return '<span>檔案</span>';
    return '<img alt="" data-fid="' + esc(id) + '" class="fload">';
  };
  PB.loadThumbs = () => {
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(async () => {
      const ids = uniq(Array.from(document.querySelectorAll('img[data-fid]')).map((i) => i.dataset.fid).filter((id) => !(id in thumbMem) && !thumbAsk.has(id))).slice(0, 30);
      if (!ids.length) return;
      ids.forEach((id) => thumbAsk.add(id));
      let got = {};
      try {
        const out = await PB.api.ops([{ op: 'fileThumbs', args: { ids: ids } }]);
        got = (out.results[0] && out.results[0].ok && out.results[0].data.thumbs) || {};
      } catch (e) { /* 拿不到就顯示「檔案」 */ }
      ids.forEach((id) => {
        thumbAsk.delete(id);
        if (got[id]) thumbMem[id] = got[id];
        document.querySelectorAll('img[data-fid="' + id + '"]').forEach((img) => {
          if (got[id]) { img.src = got[id]; img.removeAttribute('data-fid'); img.classList.remove('fload'); } else img.replaceWith(Object.assign(document.createElement('span'), { textContent: '檔案' }));
        });
      });
      if (document.querySelector("img[data-fid]")) PB.loadThumbs(); // 超過 30 個時再要下一批
    }, 60);
  };
  new MutationObserver(() => { if (document.querySelector('img[data-fid]')) PB.loadThumbs(); }).observe(document.body, { childList: true, subtree: true });
  /** 唯讀顯示：縮圖＋連結（AppSheet 上傳的相對路徑只顯示檔名） */
  ui.fileList = (v) => str(v).split('\n').map(str).filter(Boolean).map((u) => isUrl(u)
    ? '<a class="fthumb" href="' + esc(u) + '" target="_blank" rel="noopener" title="開啟">' + (fileId(u) ? thumbImg(fileId(u)) : '<span>檔案</span>') + '</a>'
    : '<span class="fthumb ftxt" title="AppSheet 上傳的檔案">' + esc(u.split('/').pop()) + '</span>').join('');
  ui.filesField = (f, val, id, before) => {
    const table = (before && before._table) || f._table || '';
    return '<div class="files" data-files="' + esc(f.k) + '"><input type="hidden" name="' + esc(f.k) + '" value="' + esc(val) + '">' +
      '<div class="fthumbs">' + filesInner(val) + '</div>' +
      '<label class="btn sm fadd">' + PB.icon('plus') + '新增照片／PDF<input type="file" accept="image/*,application/pdf" multiple data-upload="' + esc(f.k) + '" data-table="' + esc(table) + '" hidden></label>' +
      '<span class="fbusy mut"></span></div>';
  };
  function filesInner(val) {
    return str(val).split('\n').map(str).filter(Boolean).map((u, i) => '<span class="fitem">' + ui.fileList(u) + '<button type="button" class="fdel" data-fdel="' + i + '" aria-label="移除" title="從這筆移除（檔案仍留在雲端硬碟）">×</button></span>').join('');
  }
  /** 照片縮到長邊 1600px（JPEG 0.82），PDF 原檔 */
  async function shrink(file) {
    if (!/^image\//.test(file.type) || /gif/.test(file.type)) return file;
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * s);
      c.height = Math.round(bmp.height * s);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
      return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
    } catch (e) { return file; }
  }
  const toB64 = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); });
  /** 上傳一個檔案 → 網址（失敗回傳 ''）；table／field 決定權限與資料夾 */
  PB.upload = async (table, field, file) => {
    const f = await shrink(file);
    if (f.size > 10 * 1024 * 1024) { ui.toast(file.name + ' 超過 10MB', 'bad'); return ''; }
    const out = await PB.runMany([{ op: 'fileUpload', args: { table: table, field: field, name: file.name, mime: f.type || 'image/jpeg', data: await toB64(f) } }], { quiet: true });
    const r = out && out.results[0];
    if (!r || !r.ok) { ui.toast((r && r.message) || '上傳失敗', 'bad'); return ''; }
    return r.data.url;
  };
  document.addEventListener('change', async (e) => {
    const inp = e.target.closest && e.target.closest('input[data-upload]');
    if (!inp || !inp.files || !inp.files.length) return;
    const box = inp.closest('.files');
    const hid = box.querySelector('input[type=hidden]');
    const busy = box.querySelector('.fbusy');
    const files = Array.from(inp.files);
    inp.value = '';
    for (let i = 0; i < files.length; i++) {
      busy.textContent = '上傳中 ' + (i + 1) + '／' + files.length + '…';
      const url = await PB.upload(inp.dataset.table, inp.dataset.upload, files[i]);
      // v3.2：剛上傳的直接用本機的圖當縮圖（雲端硬碟要過一會兒才產生縮圖）
      if (url && fileId(url) && /^image\//.test(files[i].type)) { try { thumbMem[fileId(url)] = URL.createObjectURL(files[i]); } catch (e) { /* 舊瀏覽器 */ } }
      if (url) { hid.value = str(hid.value).split('\n').concat(url).map(str).filter(Boolean).join('\n'); box.querySelector('.fthumbs').innerHTML = filesInner(hid.value); }
    }
    busy.textContent = '';
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-fdel]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    const box = b.closest('.files');
    const hid = box.querySelector('input[type=hidden]');
    const list = str(hid.value).split('\n').map(str).filter(Boolean);
    list.splice(Number(b.dataset.fdel), 1);
    hid.value = list.join('\n');
    box.querySelector('.fthumbs').innerHTML = filesInner(hid.value);
  }, true);

  function displayVal(f, v) {
    if (f.t === 'ref') return split(v).map((id) => m.label(f.ref, PB.get(f.ref, id)) || id).join('、');
    if (f.t === 'money') return v === '' ? '' : money(v);
    if (f.t === 'bool') return v === true ? '是' : '否';
    if (f.t === 'date') return fmtD(v);
    if (f.t === 'dt') return fmtDT(v);
    if (f.t === 'files') return str(v).split('\n').filter(Boolean).length + ' 個檔案';
    return Array.isArray(v) ? v.join('、') : str(v);
  }
  function whenOk(when, vals) {
    return Object.keys(when).every((c) => (when[c] === '*' ? !!str(vals[c]) : when[c].rule ? when[c].rule.indexOf(m.gameType(vals[c]).rule) >= 0 : when[c].indexOf(str(vals[c])) >= 0));
  }
  function readFields(el, fields) {
    const v = {};
    fields.forEach((f) => {
      const box = el.querySelector('.fld[data-k="' + CSS.escape(f.k) + '"]');
      if (!box || box.style.display === 'none') return;
      if (box.querySelector('.ro')) return;
      const multi = box.querySelector('[data-multi]');
      if (multi) { v[f.k] = Array.from(multi.querySelectorAll('input:checked')).map((i) => i.value); return; }
      const radio = box.querySelector('[data-radio]');
      if (radio) { const c = radio.querySelector('input:checked'); v[f.k] = c ? c.value : ''; return; }
      const inp = box.querySelector('input,select,textarea');
      if (!inp) return;
      if (inp.type === 'checkbox') v[f.k] = inp.checked;
      else if (inp.dataset.ref) {
        const opts = refOptions(f, v);
        const hit = opts.find((o) => o.l === inp.value) || opts.find((o) => o.v === inp.value);
        v[f.k] = hit ? hit.v : inp.value ? '?' + inp.value : '';
      } else if (f.t === 'dt') v[f.k] = inp.value.replace('T', ' ');
      else if (f.t === 'time') v[f.k] = PB.tmVal(inp.value); // v4.15：24:00 → 23:59
      else v[f.k] = inp.value;
    });
    return v;
  }
  function bindForm(el, fields, before, table) {
    const refresh = () => {
      const vals = Object.assign({}, before || {}, readFieldsLoose(el, fields));
      fields.forEach((f) => {
        const box = el.querySelector('.fld[data-k="' + CSS.escape(f.k) + '"]');
        if (!box) return;
        if (f.when) box.style.display = whenOk(f.when, vals) ? '' : 'none';
        // 依其他欄過濾的選項（where／dep）→ 重畫這一欄
        const deps = Object.keys(f.where || {}).map((c) => str(f.where[c]).slice(1)).concat(f.dep ? [f.dep] : []);
        if (deps.length && box.dataset.depv !== deps.map((d) => str(vals[d])).join('|')) {
          const first = box.dataset.depv === undefined;
          box.dataset.depv = deps.map((d) => str(vals[d])).join('|');
          if (!first) {
            const tmp = document.createElement('div');
            tmp.innerHTML = fieldHtml(f, f.dep ? vals[f.k] : '', vals, before);
            const nb = tmp.firstChild;
            nb.dataset.depv = box.dataset.depv;
            box.replaceWith(nb);
          }
        }
      });
    };
    // fill：選了參照（例如課程模板）→ 帶入其他空白欄位
    const fillFrom = (e) => {
      fields.filter((f) => f.fill).forEach((f) => {
        const box = el.querySelector('.fld[data-k="' + CSS.escape(f.k) + '"]');
        if (!box || !box.contains(e.target)) return;
        const src = PB.get(f.ref, readFieldsLoose(el, [f])[f.k]);
        if (!src) return;
        Object.keys(f.fill).forEach((k) => {
          const inp = el.querySelector('.fld[data-k="' + CSS.escape(k) + '"] input, .fld[data-k="' + CSS.escape(k) + '"] select');
          if (inp && !inp.value && str(src[f.fill[k]])) inp.value = str(src[f.fill[k]]);
        });
      });
    };
    // 時段選擇：上限、已選摘要
    const slotChange = (e) => {
      const box = e.target.closest && e.target.closest('.slots');
      if (!box) return;
      const max = Number(box.dataset.max || 0);
      const on = Array.from(box.querySelectorAll('input:checked'));
      if (max && on.length > max) { e.target.checked = false; ui.toast('最多選 ' + max + ' 個', 'bad'); }
      const sum = box.querySelector('.slot-sum');
      if (sum) sum.innerHTML = slotSummary(Array.from(box.querySelectorAll('input:checked')).map((i) => i.value));
    };
    // v4.27（11/24）選了就帶入：選據點／類型／專項／模板 → 相關欄位當場帶入（PB.DERIVE）
    //   帶入的值記在 data-auto；欄位是空的、或還是上次帶入的值 → 換成新的；手動改過的不動
    const DV = table && PB.DERIVE[table];
    const fbox = (k) => el.querySelector('.fld[data-k="' + CSS.escape(k) + '"]');
    const curVals = () => Object.assign({}, before || {}, readFieldsLoose(el, fields));
    const same = (a, b) => (Array.isArray(a) ? a.join(',') : str(a)) === (Array.isArray(b) ? b.join(',') : str(b));
    const setAuto = (k, v, vals) => {
      const f = fields.find((x) => x.k === k);
      const box = fbox(k);
      if (!f || !box || box.querySelector('.ro')) return;
      const cur = vals[k];
      const empty = cur === undefined || cur === null || cur === '' || (Array.isArray(cur) && !cur.length);
      if (!empty && !(box.dataset.auto !== undefined && same(cur, box.dataset.auto))) return;
      if (same(cur, v)) { box.dataset.auto = Array.isArray(v) ? v.join(',') : str(v); return; }
      const inp = box.querySelector('input:not([type=checkbox]):not([type=radio]), textarea');
      if (inp && ['text', 'num', 'money', 'long', 'phone'].indexOf(f.t) >= 0) inp.value = str(v);
      else {
        const tmp = document.createElement('div');
        tmp.innerHTML = fieldHtml(f, v, Object.assign({}, vals, { [k]: v }), before);
        const nb = tmp.firstChild;
        if (box.dataset.depv !== undefined) nb.dataset.depv = box.dataset.depv;
        box.replaceWith(nb);
      }
      const nb2 = fbox(k);
      nb2.dataset.auto = Array.isArray(v) ? v.join(',') : str(v);
      let tag = nb2.querySelector('.auto-tag');
      if (!tag) { tag = document.createElement('span'); tag.className = 'auto-tag hint'; tag.style.color = 'var(--pri,#2a7)'; nb2.appendChild(tag); }
      tag.textContent = '已帶入，可以改';
    };
    const derive = (e) => {
      if (!DV) return;
      const box = e.target.closest && e.target.closest('.fld[data-k]');
      if (!box) return;
      const k = box.dataset.k;
      const tag = box.querySelector('.auto-tag');
      if (tag && !same(curVals()[k], box.dataset.auto)) tag.remove(); // 手動改過 → 拿掉標示
      const vals = curVals();
      const out = DV(vals, k) || {};
      Object.keys(out).filter((x) => x.charAt(0) !== '_').forEach((x) => setAuto(x, out[x], curVals()));
      let note = el.querySelector('.derive-note');
      if (out._note) {
        if (!note) { note = document.createElement('div'); note.className = 'derive-note note'; note.style.margin = '8px 0'; el.insertBefore(note, el.firstChild); }
        note.textContent = out._note;
      } else if (note && out._note === '') note.remove();
    };
    // 開啟時：現有的值如果就是「會帶入的值」→ 視為帶入的（之後換類型會跟著換）
    if (DV) {
      const v0 = curVals();
      fields.forEach((f) => {
        const out = DV(v0, f.k) || {};
        Object.keys(out).filter((x) => x.charAt(0) !== '_').forEach((x) => { const b = fbox(x); if (b && same(v0[x], out[x])) b.dataset.auto = Array.isArray(out[x]) ? out[x].join(',') : str(out[x]); });
      });
    }
    el.addEventListener('change', (e) => { slotChange(e); fillFrom(e); derive(e); refresh(); });
    el.addEventListener('input', (e) => { if (e.target.tagName === 'SELECT') refresh(); });
    refresh();
  }
  function readFieldsLoose(el, fields) {
    try { return readFields(el, fields); } catch (e) { return {}; }
  }
  // ================================================================
  // v4.12（11/10）可收合的區塊：大標／小標（<details>）；收合狀態記在這台裝置
  // ================================================================
  const FSEC_LS = 'pb:fsec';
  const fsecState = () => { try { return JSON.parse(LS.get(FSEC_LS) || '{}') || {}; } catch (e) { return {}; } };
  /** key：記住收合狀態用；o.sub＝小標；o.meta＝標題右邊的摘要；o.closed＝預設收合 */
  ui.fsec = (key, title, inner, o) => {
    o = o || {};
    const st = fsecState();
    const open = st[key] === undefined ? !o.closed : st[key] === true;
    return '<details class="fsec' + (o.sub ? ' fsub' : '') + '" data-sk="' + esc(key) + '"' + (open ? ' open' : '') + '><summary><span class="fsec-t">' + esc(title) + '</span>' + (o.meta ? '<span class="fsec-m">' + o.meta + '</span>' : '') + '</summary><div class="fsec-b">' + inner + '</div></details>';
  };
  ui.fsecBar = () => '<div class="fsec-bar"><button type="button" class="btn sm ghost" data-act="fsecAll" data-v="1">全部展開</button><button type="button" class="btn sm ghost" data-act="fsecAll" data-v="0">全部收合</button></div>';
  PB.acts.fsecAll = (d, el) => { const box = el.closest('.modal') || el.closest('.sheet') || document; box.querySelectorAll('details.fsec').forEach((x) => { x.open = d.v === '1'; }); };
  document.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!d || !d.matches || !d.matches('details.fsec[data-sk]')) return;
    const st = fsecState();
    st[d.dataset.sk] = d.open;
    LS.set(FSEC_LS, JSON.stringify(st));
  }, true);
  /** 打開某個欄位所在的區塊（必填沒填時） */
  ui.fsecReveal = (el, k) => {
    const box = el.querySelector('.fld[data-k="' + CSS.escape(k) + '"]');
    for (let p = box && box.parentElement; p && p !== el; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
    if (box && box.scrollIntoView) box.scrollIntoView({ block: 'center' });
  };
  /** 表單欄位依 sec（大標／小標）分區塊；沒有 sec 的表單照舊一欄一欄排 */
  function formBody(table, fields, init, before) {
    const fh = (f) => fieldHtml(f, init[f.k], init, before);
    if (!fields.some((f) => f.sec)) return fields.map(fh).join('');
    const groups = [];
    const gi = {};
    fields.forEach((f) => {
      const parts = str(f.sec || '其他').split('／');
      const g = parts[0];
      const sb = parts[1] || '';
      let G = gi[g];
      if (!G) { G = gi[g] = { t: g, so: f.sec ? num(f.so) : 999, subs: [], si: {} }; groups.push(G); }
      let S = G.si[sb];
      if (!S) { S = G.si[sb] = { t: sb, list: [] }; G.subs.push(S); }
      S.list.push(f);
    });
    groups.sort((a, b) => a.so - b.so);
    const key = 'f:' + table + ':';
    return ui.fsecBar() + groups.map((G) => ui.fsec(key + G.t, G.t, G.subs.map((S) => (S.t ? ui.fsec(key + G.t + '/' + S.t, S.t, S.list.map(fh).join(''), { sub: true }) : S.list.map(fh).join(''))).join(''), { meta: G.subs.reduce((n, S) => n + S.list.length, 0) + ' 欄' })).join('');
  }
  PB.form = { fieldHtml: fieldHtml, readFields: readFields, bindForm: bindForm, displayVal: displayVal };

  /**
   * 依後端表單規格新增／修改一筆資料
   * o：{ id, values（預設值）, title, onSaved(id), only:[欄位] }
   */
  ui.form = async (table, o) => {
    o = o || {};
    const spec = PB.forms[table];
    if (!spec) return ui.toast('沒有「' + table + '」的編輯權限', 'bad');
    const before = o.id ? PB.get(table, o.id) : null;
    if (o.id && !before) return ui.toast('資料已不存在，請重新整理', 'bad');
    let fields = spec.fields.filter((f) => !f.optional || (db.cols[table] || []).indexOf(f.k) >= 0);
    if (o.only) fields = fields.filter((f) => o.only.indexOf(f.k) >= 0);
    fields = fields.map((f) => (f.t === 'files' ? Object.assign({ _table: table }, f) : f)); // v2.7：上傳要知道是哪張表
    // v4.12：專項課（一堂）→ 時間地點唯讀、不顯示彈性場地
    if (table === '2_課程班級' && before && m.isSingle(before)) fields = fields.filter((f) => !f.hideSingle).map((f) => (f.fixSingle ? Object.assign({}, f, { canEdit: false, hint: f.singleHint || '' }) : f));
    const init = Object.assign({}, before || defaultsOf(fields), o.values || {});
    const body = formBody(table, fields, init, before); // v4.12：分區塊
    let savedId = null;
    let slotPending = null;
    let changedKeys = [];
    const ok = await ui.modal({
      title: o.title || (before ? '編輯' : '新增') + spec.title,
      body: body,
      sticky: true,
      actions: [{ label: '取消' }, {
        label: '儲存', kind: 'pri',
        click: async (el) => {
          const vals = readFields(el, fields);
          const bad = Object.keys(vals).filter((k) => str(vals[k]).charAt(0) === '?');
          if (bad.length) { ui.toast(bad.join('、') + ' 找不到符合的選項，請從清單選', 'bad'); return false; }
          const merged = Object.assign({}, init, vals);
          const flat = (v) => (Array.isArray(v) ? v.join(',') : str(v)).replace(/\s*,\s*/g, ',');
          changedKeys = Object.keys(vals).filter((k) => flat(vals[k]) !== flat(before ? before[k] : ''));
          const miss = fields.filter((f) => f.req && (!f.when || whenOk(f.when, merged)) && !(before && f.lock && !Object.keys(f.lock).every((c) => f.lock[c].indexOf(str(before[c])) >= 0)) && (Array.isArray(merged[f.k]) ? !merged[f.k].length : !str(merged[f.k])));
          if (miss.length) { ui.fsecReveal(el, miss[0].k); ui.toast('請填寫：' + miss.map((f) => f.label || f.k).join('、'), 'bad'); return false; }
          // v4.26（11/24）：改時段 → 後面綁著可用日／球敘／場次／班級時，先關掉表單、列出影響讓人勾選（PB.slotChange）
          if (table === '1_據點_時段' && o.id) {
            const sc = await PB.run('slotScan', { id: o.id, values: vals }, { quiet: true });
            if (sc && sc.data && sc.data.need) { slotPending = { id: o.id, values: vals, scan: sc.data }; return true; }
          }
          const r = await PB.run('save', { table: table, id: o.id || '', values: Object.assign({}, o.values || {}, vals) });
          if (!r) return false;
          savedId = (r.data && r.data.id) || o.id;
          return true;
        },
      }],
      onOpen: (el) => bindForm(el, fields, before, table),
    });
    if (ok && slotPending) { const done = await PB.slotChange(slotPending.id, slotPending.values, slotPending.scan); if (!done) { ui.toast('時段沒有修改', 'bad'); return null; } savedId = done; }
    if (ok && o.onSaved) o.onSaved(savedId);
    if (ok && PB.RIPPLE_TABLES.indexOf(table) >= 0) await PB.ripple(); // v4.13：設定改了 → 問要不要套用到已排好的
    if (ok && savedId && before && (PB.LINK_KEYS[table] || []).some((k) => changedKeys.indexOf(k) >= 0)) await PB.link(table, savedId); // v4.27：上層改了 → 下面還沒跟上的，勾選後一起改
    return ok ? savedId : null;
  };
  function defaultsOf(fields) {
    const o = {};
    fields.forEach((f) => {
      if (f.def === undefined) return;
      o[f.k] = f.def === 'today' ? today() : f.def === 'now' ? nowText() : f.def === 'me' ? PB.me.id : f.def;
    });
    return o;
  }

  // ================================================================
  // 執行操作（1 個請求；成功後就地更新畫面）
  // ================================================================
  /**
   * PB.run(op, args, { confirm:{title,text,danger}, quiet })
   * 回傳 { data, notes } 或 null（失敗時已顯示提示）
   */
  // ================================================================
  // v4.13：改了價格／教練費設定 → 列出已排好、還沒開始的場次／班級，勾選後一起套用（後端 Ripple.gs）
  // v4.27（11/24）選了就帶入的規則：(目前表單值, 剛改的欄位) → { 欄位: 值, _note: 表單上方的說明 }
  const dvKind = (vid) => { const v = PB.get('1_據點', vid) || {}; return str(v['據點類別']) || (/國小|國中|高中|大學|科大|學校|中學/.test(str(v['據點名稱'])) ? '學校' : '球館'); };
  const dvCourts = (v) => (Array.isArray(v) ? v : str(v).split(/\s*,\s*/)).map(str).filter(Boolean);
  PB.DERIVE = {
    '2_球敘場次': (v, k) => {
      const out = {};
      if (['據點', '球敘類型', '使用場地'].indexOf(k) < 0) return out;
      const vid = str(v['據點']);
      const t = str(v['球敘類型']) ? PB.m.gameType(v['球敘類型']) : null;
      const n = dvCourts(v['使用場地']).length;
      if (t && vid) {
        const fee = dvKind(vid) === '學校' ? t.school : t.gym;
        if (Number(fee) > 0) out['費用'] = Number(fee);
        out['球敘名稱'] = str((PB.get('1_據點', vid) || {})['據點名稱']) + '・' + t.name;
      }
      if (t && n) {
        if (Number(t.max) > 0) out['人數上限'] = Number(t.max) * n;
        else { const cap = dvCourts(v['使用場地']).reduce((a, c) => a + (Number((PB.get('1_據點_場地', c) || {})['人數上限']) || 0), 0); if (cap) out['人數上限'] = cap; }
        if (Number(t.min) > 0) out['人數下限'] = Number(t.min) * n;
      }
      if (vid) {
        const h = str((PB.get('1_據點', vid) || {})['場主']).split(/\s*,\s*/)[0];
        const needs = !t || t.host !== false;
        out._note = !needs ? '這個類型沒有場主（自由球敘）' : h ? '場主：' + PB.m.staffName(h) + '（據點預設；開放報名時系統自動排班，之後可在球敘明細換人）' : '這個據點還沒設定場主：開放報名後請到球敘明細指定';
      }
      return out;
    },
    '2_課程班級': (v, k) => {
      const out = {};
      if (k === '專項' || (k === '據點' && str(v['專項']))) {
        const sp = PB.get('0_專項', v['專項']);
        if (!sp) return out;
        const name = str(sp['專項名稱']) || str(sp['名稱']);
        if (name) out['課程名稱'] = name;
        if (str(sp['程度'])) out['程度'] = str(sp['程度']);
        if (Number(sp['人數下限']) > 0) out['人數下限'] = Number(sp['人數下限']);
        if (Number(sp['人數上限']) > 0) out['人數上限'] = Number(sp['人數上限']);
        out['總堂數'] = 1;
        const own = Number(sp['費用']);
        const gym = Number(sp['球館費用']); // v4.36：學校、球館分開填
        const p = PB.cfg.specPrice || { 學校: 1000, 球館: 1200 };
        if (gym > 0 && str(v['據點']) && dvKind(v['據點']) === '球館') out['費用'] = gym;
        else if (own > 0) out['費用'] = own; else if (str(v['據點'])) out['費用'] = Number(p[dvKind(v['據點'])]) || 1000;
        if (str(sp['預設教練']) && !str(v['主教練'])) out['主教練'] = str(sp['預設教練']); // v4.36
      }
      if (k === '課程模板') {
        const t = PB.get('0_課程模板', v['課程模板']);
        if (!t) return out;
        const map = { 課程名稱: '模板名稱', 課程類型: '課程類型', 人數下限: '人數下限', 人數上限: '人數上限', 費用: '費用', 計費方式: '計費方式', 總堂數: '總堂數' };
        Object.keys(map).forEach((x) => { if (str(t[map[x]]) !== '') out[x] = ['人數下限', '人數上限', '費用', '總堂數'].indexOf(x) >= 0 ? Number(t[map[x]]) : str(t[map[x]]); });
        if (str(t['預設教練']) && !str(v['主教練'])) out['主教練'] = str(t['預設教練']); // v4.36
      }
      if (k === '據點' || k === '上課時段') {
        const cs = (PB.ix.courtByVenue[str(v['據點'])] || []).filter((c) => str(c['狀態']) !== '暫停使用' && str(c['類型']).indexOf('課程') >= 0);
        if (cs.length === 1) out['使用場地'] = str(cs[0]['場地ID']);
      }
      return out;
    },
  };

  // v4.27（11/24）：球敘類型、據點（場主）、課程模板、班級（主教練）存檔後 → 列出下面還沒跟上的，勾選套用（後端 LinkRipple.gs）
  PB.LINK_KEYS = { '0_球敘類型': ['學校費用', '球館費用'], '1_據點': ['場主', '據點類別'], '0_課程模板': ['費用', '人數下限', '人數上限', '總堂數'], '2_課程班級': ['主教練'] }; // 改到這些欄位才問
  PB.link = async (table, id) => {
    const r = await PB.run('linkScan', { table: table, id: id }, { quiet: true });
    if (!r || !r.data || !r.data.groups.length) return;
    const fmt = (v) => (typeof v === 'number' ? money(v) : str(v));
    const body = '<p style="margin-top:0">剛才改的資料，下面這些已經排好的還是舊的。要跟著改的請勾起來，沒勾的不動。</p>' + r.data.groups.map((g) =>
      '<div style="margin:14px 0 6px;font-weight:600">' + esc(g.title) + '（' + g.items.length + '）<a href="#" data-lk-all="' + esc(g.k) + '" style="font-size:.84rem;font-weight:400;margin-left:8px">全選／全不選</a></div>' +
      '<div class="mut" style="font-size:.84rem;margin-bottom:6px">' + esc(g.note) + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow:auto;padding:2px">' + g.items.map((x) =>
        '<label style="display:flex;gap:8px;align-items:flex-start;font-size:.9rem"><input type="checkbox" data-lk="' + esc(g.k) + '" value="' + esc(x.id) + '"' + (x.on ? ' checked' : '') + ' style="margin-top:3px"><span>' + esc(x.label) + '<br><b>' + esc(fmt(x.from)) + ' → ' + esc(fmt(x.to)) + '</b>' + (x.why ? '<br><span class="mut">' + esc(x.why) + '</span>' : '') + '</span></label>').join('') + '</div>').join('');
    await ui.modal({
      title: '已排好的要不要一起改？',
      body: body,
      sticky: true,
      onOpen: (el) => {
        el.querySelectorAll('[data-lk-all]').forEach((a) => a.addEventListener('click', (ev) => {
          ev.preventDefault();
          const list = Array.prototype.slice.call(el.querySelectorAll('input[data-lk="' + a.dataset.lkAll + '"]'));
          const to = !list.every((i) => i.checked);
          list.forEach((i) => { i.checked = to; });
        }));
      },
      actions: [{ label: '都不改' }, {
        label: '套用勾選的', kind: 'pri',
        click: async (el) => {
          const pick = {};
          Array.prototype.slice.call(el.querySelectorAll('input[data-lk]:checked')).forEach((i) => { (pick[i.dataset.lk] = pick[i.dataset.lk] || []).push(i.value); });
          if (!Object.keys(pick).length) { ui.toast('沒有勾選任何項目', 'bad'); return false; }
          const x = await PB.run('linkApply', { table: table, id: id, pick: pick });
          return !!x;
        },
      }],
    });
  };

  PB.RIPPLE_TABLES = ['0_專項', '0_課程類型', '0_教練費率', '0_課程模板']; // v4.36：模板教練費
  PB.ripple = async () => {
    if ((PB.ws || []).indexOf('管理層') < 0) return;
    const r = await PB.run('rippleScan', {}, { quiet: true });
    if (!r || !r.data) return;
    const d = r.data;
    if (!d.fees.length && !d.prices.length && !d.held.length) return;
    const fmt = (v) => (v === null || v === undefined ? '空白' : money(v));
    const box = (k, list) => '<div style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow:auto;padding:2px">' + list.map((x) =>
      '<label style="display:flex;gap:8px;align-items:flex-start;font-size:.9rem"><input type="checkbox" data-rp="' + k + '" value="' + esc(x.id) + '" checked style="margin-top:3px"><span>' + esc(x.label) + '<br><b>' + fmt(x.from) + ' → ' + fmt(x.to) + '</b></span></label>').join('') + '</div>';
    const head = (t, n, note) => '<div style="margin:14px 0 6px;font-weight:600">' + esc(t) + '（' + n + '）</div>' + (note ? '<div class="mut" style="font-size:.84rem;margin-bottom:6px">' + esc(note) + '</div>' : '');
    const body = '<p style="margin-top:0">新的設定只會自動用在之後發布的課。下面是已經排好、還沒開始、跟新設定不一樣的項目，勾選的會一起改成新數字。</p>' +
      (d.fees.length ? head('教練費', d.fees.length + ' 堂', '還沒點名、還沒結算的場次；私人課程不列') + box('fee', d.fees) : '') +
      (d.prices.length ? head('售價', d.prices.length + ' 班', '還沒有人報名的專項課') + box('price', d.prices) : '') +
      (d.held.length ? head('不會改的售價', d.held.length + ' 班', '已有人報名或有補課生，維持原價（學員的應收不變）；真的要改請到課程手動處理') +
        '<div style="display:flex;flex-direction:column;gap:4px;font-size:.88rem">' + d.held.map((x) => '<div>' + esc(x.label) + '　' + fmt(x.from) + '（新設定 ' + fmt(x.to) + '）・' + esc(x.why) + '</div>').join('') + '</div>' : '');
    const canApply = d.fees.length || d.prices.length;
    await ui.modal({
      title: '套用到已排好的課？',
      body: body,
      sticky: true,
      actions: canApply ? [{ label: '先不要' }, {
        label: '套用勾選的', kind: 'pri',
        click: async (el) => {
          const pick = (k) => Array.prototype.slice.call(el.querySelectorAll('input[data-rp="' + k + '"]:checked')).map((i) => i.value);
          const fees = pick('fee');
          const prices = pick('price');
          if (!fees.length && !prices.length) { ui.toast('沒有勾選任何項目', 'bad'); return false; }
          const x = await PB.run('rippleApply', { fees: fees, prices: prices });
          return !!x;
        },
      }] : [{ label: '知道了' }],
    });
  };

  // ================================================================
  // v4.26（11/24）：改時段 → 列出綁著的可用日、球敘、上課場次、班級，勾選要跟著改的再一起寫入（後端 SlotRipple.gs）
  PB.slotChange = async (id, values, scan) => {
    let d = scan;
    let from = d.from;
    for (;;) {
      const mgmt = (PB.ws || []).indexOf('管理層') >= 0;
      const head = (t, n, note) => '<div style="margin:14px 0 6px;font-weight:600">' + esc(t) + '（' + n + '）</div>' + (note ? '<div class="mut" style="font-size:.84rem;margin-bottom:6px">' + esc(note) + '</div>' : '');
      const item = (k, x, sub) => '<label style="display:flex;gap:8px;align-items:flex-start;font-size:.9rem"><input type="checkbox" data-sr="' + k + '" value="' + esc(x.id) + '"' + (x.clash ? '' : ' checked') + ' style="margin-top:3px"><span>' + sub +
        (x.clash ? '<br><b style="color:var(--bad,#c0392b)">' + esc(x.clash) + '</b>' : '') + (x.warn ? '<br><span class="mut">注意：' + esc(x.warn) + '</span>' : '') + '</span></label>';
      const box = (list) => '<div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow:auto;padding:2px">' + list.join('') + '</div>';
      const all = (k) => '<a href="#" data-sr-all="' + k + '" style="font-size:.84rem;font-weight:400;margin-left:8px">全選／全不選</a>';
      const timeTxt = d.ch.time ? '<b>' + esc(d.slot.from) + ' → ' + esc(d.slot.to) + '</b>' : esc(d.slot.from);
      const body = '<p style="margin-top:0">' + esc(d.slot.venue) + '　週' + esc(d.slot.wd) + '　' + timeTxt + '</p>' +
        (d.blocks.length ? '<div class="note bad" style="white-space:pre-wrap;margin-bottom:10px">' + esc(d.blocks.join('\n')) + '</div>' : '') +
        '<div class="fld"><label>從哪一天開始用新的設定</label><input type="date" name="srFrom" value="' + esc(from) + '" min="' + esc(today()) + '"><span class="hint">這一天之前的維持原樣；改了日期請按「重新計算」</span></div>' +
        (d.split ? '<div class="note" style="margin:8px 0">這一天之前還有 ' + d.availBefore + ' 個可用日 → 會拆成兩個時段：舊時段收在前一天，新時段從這天開始（之前的場地成本、租約時數不受影響）。</div>' : '') +
        head('可用日', d.avail + ' 天', '可用日沒有自己的時間，一律跟著時段') +
        (d.games.length ? '<div style="margin:14px 0 6px;font-weight:600">球敘（' + d.games.length + ' 場，已報名共 ' + d.people + ' 人）' + all('games') + '</div>' +
          box(d.games.map((g) => item('games', g, esc(fmtD(g.day)) + '｜' + esc(g.name) + '｜' + esc(g.status) + '・' + g.heads + ' 人報名' + (g.hosts.length ? '・場主 ' + esc(g.hosts.join('、')) : '') + (d.ch.time ? '<br><b>' + esc(g.from) + ' → ' + esc(g.to) + '</b>' : '')))) : '') +
        (d.sessions.length ? '<div style="margin:14px 0 6px;font-weight:600">上課場次（' + d.sessions.length + ' 堂）' + all('sessions') + '</div>' +
          box(d.sessions.map((x) => item('sessions', x, esc(fmtD(x.day)) + '｜' + esc(x.name) + '・' + x.heads + ' 人' + (x.coach ? '・教練 ' + esc(x.coach) : '') + (d.ch.time ? '<br><b>' + esc(x.from) + ' → ' + esc(x.to) + '</b>' : '')))) : '') +
        (d.classes.length ? '<div style="margin:14px 0 6px;font-weight:600">班級上的上課時間（' + d.classes.length + ' 班）' + all('classes') + '</div>' +
          box(d.classes.map((c) => item('classes', c, esc(c.name) + '｜' + esc(c.status) + '・' + c.heads + ' 人'))) : '') +
        (d.warns.length ? head('注意', d.warns.length) + '<div class="mut" style="font-size:.86rem">' + d.warns.map(esc).join('<br>') + '</div>' : '') +
        '<div style="margin-top:14px;display:flex;flex-direction:column;gap:6px;font-size:.9rem">' +
        (d.games.length && d.ch.time ? '<label style="display:flex;gap:8px"><input type="checkbox" name="srNotify"' + (d.canNotify ? ' checked' : ' disabled') + '><span>球敘：LINE 通知已報名的人與場主' + (d.canNotify ? '' : '（還不能用：2_球敘場次 沒有「時間異動通知」欄）') + '</span></label>' : '') +
        (d.sessions.length && d.ch.time ? '<div class="mut">上課場次：改了時間，系統會自動通知學員與教練</div>' : '') +
        (mgmt && d.ch.time ? '<label style="display:flex;gap:8px"><input type="checkbox" name="srForce"><span>略過場地衝突（管理層）</span></label>' : '') + '</div>' +
        '<p class="mut" style="font-size:.84rem;margin-bottom:0">沒勾的維持原本的時間。已結束、已取消、已點名的不會動。</p>';
      const r = await ui.modal({
        title: '時段要改：後面這些要不要一起改？',
        body: body,
        sticky: true,
        onOpen: (el) => {
          el.querySelectorAll('[data-sr-all]').forEach((a) => a.addEventListener('click', (ev) => {
            ev.preventDefault();
            const list = Array.prototype.slice.call(el.querySelectorAll('input[data-sr="' + a.dataset.srAll + '"]'));
            const to = !list.every((i) => i.checked);
            list.forEach((i) => { i.checked = to; });
          }));
        },
        actions: [{ label: '不改了' }, { label: '重新計算', click: (el) => ({ act: 'rescan', from: el.querySelector('[name=srFrom]').value }) }].concat(d.blocks.length ? [] : [{
          label: '套用', kind: 'pri',
          click: async (el) => {
            const pick = (k) => Array.prototype.slice.call(el.querySelectorAll('input[data-sr="' + k + '"]:checked')).map((i) => i.value);
            const f = el.querySelector('[name=srFrom]').value;
            if (f !== from) { ui.toast('日期改了，請先按「重新計算」', 'bad'); return false; }
            const n = el.querySelector('[name=srNotify]');
            const fc = el.querySelector('[name=srForce]');
            const x = await PB.run('slotApply', { id: id, values: values, from: from, notify: !!(n && n.checked), force: !!(fc && fc.checked), pick: { games: pick('games'), sessions: pick('sessions'), classes: pick('classes') } });
            return x ? { act: 'done', id: (x.data && x.data.id) || id } : false;
          },
        }]),
      });
      if (!r || r === true) return null;
      if (r.act === 'done') return r.id;
      if (r.act === 'rescan') {
        const sc = await PB.run('slotScan', { id: id, values: values, from: r.from }, { quiet: true });
        if (!sc || !sc.data) return null;
        d = sc.data;
        from = d.from;
      }
    }
  };

  // v4.47（Imperfect 11/30）：取消活動前若還有學員報名 → 警告視窗列出名單，按「仍要取消」才取消
  const SIGNUP_WARN = (m) => '<b style="color:var(--bad,#c0392b)">下列活動還有學員報名，取消後系統會發 LINE 通知他們（已付款的可選改報／抵用金／退款）：</b><br><br>' +
    esc(m).replace(/^■ (.*)$/gm, '<b>$1</b>').replace(/\n/g, '<br>') + '<br><br>確定已經跟學員（或主管）溝通好，仍要取消嗎？';
  // v4.48：確認視窗可以帶欄位（o.confirm.fields），按確定後用 o.confirm.toArgs(填的值) 併進送出的參數
  const confirmArgs = (o, v) => (o && o.confirm && o.confirm.toArgs && v && typeof v === 'object' ? o.confirm.toArgs(v) || {} : {});
  PB.run = async (op, args, o) => {
    o = o || {};
    // v4.47：o.guard＝[{kind:'game'|'class'|'session', id}] → 先查名單；有人報名就把警告和原本的確認合成一個視窗
    if (o.guard && !(args && args.signupOk)) {
      const chk = await PB.read('cancelCheck', { items: o.guard });
      if (!chk) return null;
      if (chk.total) {
        const go = await ui.ask('⚠ 還有 ' + chk.total + ' 位學員報名', SIGNUP_WARN(chk.lines.join('\n\n')) + (o.confirm && o.confirm.text ? '<hr style="margin:10px 0">' + o.confirm.text : ''), { danger: true, ok: '仍要取消', fields: o.confirm && o.confirm.fields });
        if (!go) return null;
        return PB.run(op, Object.assign({}, args, { signupOk: true }, confirmArgs(o, go)), Object.assign({}, o, { guard: null, confirm: null }));
      }
    }
    if (o.confirm) {
      const ok = await ui.ask(o.confirm.title, o.confirm.text, { danger: o.confirm.danger, ok: o.confirm.ok, fields: o.confirm.fields });
      if (!ok) return null;
      args = Object.assign({}, args, confirmArgs(o, ok));
    }
    const r = await PB.runMany([{ op: op, args: args }], o);
    if (!r) return null;
    const res = r.results[0];
    // v4.15（11/11）：伺服器要人確認的情況（還沒寫入任何資料）→ 這裡問一次，按確定再送
    //   AVAIL_CONFIRM 場主／教練請假或不在可排時間；XR_CONFIRM 非租約／額外租借的日子要先向場地訂好
    const ASK = {
      AVAIL_CONFIRM: { flag: 'availOk', title: '可排時間提醒', ok: '仍要排', text: (m) => '下列人員當天請假，或不在他們在 LINE 登錄的可排時間：<br><br>' + esc(m).replace(/\n/g, '<br>') + '<br><br>確定已經跟本人確認過，仍要這樣排嗎？' },
      PV_FEE_CONFIRM: { flag: 'pvFeeOk', title: '場地費確認', ok: '確定', text: (m) => '系統依據點當天的合作方案算出場地費，會算進帳單：<br><br>' + esc(m).replace(/\n/g, '<br>') + (/學校/.test(m) ? '<br><br>學校場地對學員說「後面那段是我們送的」。' : '') }, // v4.16；v4.17：包班、包場、加一堂／加一場也用這個視窗 → 標題與按鈕改通用文字，學校那句只在有學校場地時顯示
      SIGNUP_CONFIRM: { flag: 'signupOk', title: '⚠ 還有學員報名', ok: '仍要取消', danger: true, text: (m) => SIGNUP_WARN(m) }, // v4.47
      XR_CONFIRM: { flag: 'xrBooked', title: '額外租借：場地訂好了嗎？', ok: '已向場地訂好', text: (m) => '這些日子不在租約內：<b>' + esc(m) + '</b><br><br>系統只會記帳（場地費代收代付、建一筆應付場租），<b>不會幫你向場地訂場</b>。請確認已經跟場地訂好這些日子與球面。' },
    };
    const ak = !res.ok && ASK[res.code];
    if (ak && !(args && args[ak.flag])) {
      const go = await ui.ask(ak.title, ak.text(res.message), { ok: ak.ok, danger: ak.danger });
      if (!go) return null;
      return PB.run(op, Object.assign({}, args, { [ak.flag]: true }), Object.assign({}, o, { confirm: null }));
    }
    if (!res.ok) {
      ui.toast(res.message || '操作失敗', 'bad');
      if (res.code === 'CONFLICT') PB.refresh(true);
      return null;
    }
    return { data: res.data, notes: r.notes };
  };
  PB.runMany = async (ops, o) => {
    o = o || {};
    setSync('busy', '儲存中…');
    try {
      const out = await PB.api.ops(ops);
      const tu = performance.now();
      applyOut(out);
      setSync('ok');
      PB.render();
      PB.perfUi(performance.now() - tu); // v4.48 計時：畫面重畫
      const ok = out.results.every((x) => x.ok);
      if (!o.quiet && out.notes && out.notes.length) ui.toast(out.notes.join('\n'), ok ? 'ok' : '', 6000);
      (out.warnings || []).forEach((w) => console.warn(w));
      if (ops.length > 1) out.results.filter((x) => !x.ok).forEach((x) => ui.toast(x.message, 'bad'));
      return out;
    } catch (e) {
      setSync('err', '儲存失敗');
      handleError(e);
      return null;
    }
  };
  /** 唯讀查詢（不顯示「儲存中」、不重畫）：回傳 data 或 null（失敗時已提示） */
  PB.read = async (op, args) => {
    try {
      const out = await PB.api.ops([{ op: op, args: args || {} }]);
      const r = out.results[0];
      if (!r.ok) { ui.toast(r.message || '讀取失敗', 'bad'); return null; }
      return r.data;
    } catch (e) {
      handleError(e);
      return null;
    }
  };
  function handleError(e) {
    if (e.code === 'AUTH' || e.code === 'NOT_STAFF' || e.code === 'NO_ACCESS') {
      if (e.code === 'AUTH') PB.api.token = '';
      showLogin(e.message);
      return;
    }
    ui.toast(e.message || String(e), 'bad');
  }
  PB.copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); ui.toast('已複製' + (what || '')); } catch (e) {
      window.prompt('複製下面的文字：', text);
    }
  };

  // ================================================================
  // 外框、選單、路由
  // ================================================================
  let APPDEF = null;
  let current = { id: '', params: {} };
  PB.app = (def) => {
    APPDEF = def;
    PB.appId = def.app;
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el || el.disabled) return;
      // v2.6：列裡的勾選框、按鈕區用 data-stop 擋「打開整列」；不能用 onclick=stopPropagation（會把裡面按鈕的點擊一起擋掉）
      const stop = e.target.closest('[data-stop]');
      if (stop && stop !== el && el.contains(stop)) return;
      const fn = PB.acts[el.dataset.act];
      if (!fn) return;
      if (!PB.btnOk(el)) { e.preventDefault(); ui.toast('這個功能已在「系統設定」關閉', 'bad'); return; } // v4.7
      e.preventDefault();
      e.stopPropagation();
      Promise.resolve(fn(el.dataset, el, e)).catch((err) => { console.error(err); ui.toast(err.message || String(err), 'bad'); });
    });
    // v4.23：注音／倉頡等輸入法「組字中」不觸發搜尋，也不重畫畫面（iPhone 會把組字打斷，變成一直出現注音）；選完字（compositionend）才送出
    const fireInput = (e) => {
      const el = e.target && e.target.closest && e.target.closest('[data-input]');
      if (el && PB.inputs[el.dataset.input]) PB.inputs[el.dataset.input](el.value, el, e);
    };
    document.addEventListener('compositionstart', () => { PB.composing = true; }, true);
    document.addEventListener('compositionend', (e) => {
      PB.composing = false;
      fireInput(e);
      if (pendingMain) { pendingMain = false; setTimeout(() => { if (!PB.composing) renderMain(); }, 0); }
    }, true);
    document.addEventListener('input', (e) => {
      if (e.isComposing || PB.composing) return;
      fireInput(e);
    });
    window.addEventListener('hashchange', () => { closeSheetNow(); readHash(); renderMain(); document.getElementById('main') && (document.getElementById('main').scrollTop = 0); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && PB.boot && Date.now() - lastSync > 5 * 60000) PB.refresh(true);
      if (document.visibilityState === 'visible') checkWebVer(); // v4.31
    });
    checkWebVer();
    setInterval(checkWebVer, 10 * 60000);
    // v4.7：畫面上新出現的按鈕依系統設定隱藏（涵蓋主畫面、詳情面板、之後局部更新的內容）
    new MutationObserver((list) => list.forEach((mu) => mu.addedNodes.forEach((n) => { if (n.nodeType === 1) gateButtons(n); }))).observe(document.body, { childList: true, subtree: true });
    start();
  };
  function readHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [id, q] = h.split('?');
    current = { id: id || '', params: Object.fromEntries(new URLSearchParams(q || '')) };
  }
  PB.go = (id, params) => {
    const q = new URLSearchParams(params || {}).toString();
    location.hash = '#/' + id + (q ? '?' + q : '');
  };
  PB.params = () => current.params;
  /** v3.8：一次改好幾個參數（空白＝刪掉） */
  PB.setParams = (o) => {
    const p = Object.assign({}, current.params);
    Object.keys(o).forEach((k) => { const v = o[k]; if (v === '' || v === undefined || v === null) delete p[k]; else p[k] = v; });
    history.replaceState(null, '', '#/' + current.id + (Object.keys(p).length ? '?' + new URLSearchParams(p) : ''));
    current.params = p;
    renderMain();
  };
  PB.setParam = (k, v) => {
    const p = Object.assign({}, current.params);
    if (v === '' || v === undefined || v === null) delete p[k]; else p[k] = v;
    history.replaceState(null, '', '#/' + current.id + (Object.keys(p).length ? '?' + new URLSearchParams(p) : ''));
    current.params = p;
    renderMain();
  };
  function screens() {
    return APPDEF.screens.filter((s) => (!s.show || s.show()) && (s.sysLock || PB.viewOk(s.id)));
  }
  /** v4.31：手機「更多」— 選單分組列出所有功能（下方四個以外的） */
  PB.moreScreen = {
    id: 'more', label: '更多', icon: 'grid', nav: false,
    render() {
      const list = screens().filter((s) => s.nav !== false && s.id !== 'more');
      const tabs = APPDEF.tabs || [];
      const item = (href, icon, label, sub, ext) => '<a class="more-i" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + PB.icon(icon) + '<span class="more-t">' + esc(label) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span><span class="more-c">›</span></a>';
      let html = '<div class="ptop"><h1>更多</h1></div>';
      const groups = APPDEF.groups || [{ name: '', ids: list.map((s) => s.id) }];
      const used = {};
      groups.forEach((g) => {
        const ss = g.ids.map((id) => list.find((s) => s.id === id)).filter(Boolean);
        ss.forEach((s) => { used[s.id] = 1; });
        if (ss.length) html += '<div class="more-g">' + esc(g.name) + '</div><div class="card list">' + ss.map((s) => item('#/' + s.id, s.icon, s.label, tabs.indexOf(s.id) >= 0 ? '下方選單也有' : '')).join('') + '</div>';
      });
      const rest = list.filter((s) => !used[s.id]);
      if (rest.length) html += '<div class="more-g">其他</div><div class="card list">' + rest.map((s) => item('#/' + s.id, s.icon, s.label)).join('') + '</div>';
      const links = (APPDEF.links ? APPDEF.links() : []).map((l) => item(l.url, l.icon || 'ext', l.label, '', true)).concat(APPDEF.otherLink ? [item(APPDEF.otherLink.url, 'swap', APPDEF.otherLink.label)] : []);
      if (links.length) html += '<div class="more-g">連結</div><div class="card list">' + links.join('') + '</div>';
      html += '<div class="more-g">帳號</div><div class="card list"><a class="more-i" href="#" data-act="userMenu">' + PB.icon('user') + '<span class="more-t">' + esc(PB.me.name) + '<small>版本、登出</small></span><span class="more-c">›</span></a></div>';
      return html;
    },
  };
  function renderShell() {
    const root = document.getElementById('app');
    const other = PB.appId === 'ops' ? (PB.ws.indexOf('管理層') >= 0 && C.adminUrl ? { url: C.adminUrl, label: '管理後台' } : null) : null;
    root.innerHTML = '<div class="app">' +
      '<header class="head"><div class="brand">理論上<small>' + esc(APPDEF.title) + '</small></div><div class="sp"></div>' +
      '<div class="sync" id="sync"><span class="dot"></span><span class="txt"></span></div>' +
      '<button class="icon-btn" data-act="refresh" title="重新整理" aria-label="重新整理">' + PB.icon('refresh') + '</button>' +
      '<button class="icon-btn" data-act="userMenu" title="' + esc(PB.me.name) + '" aria-label="帳號">' + PB.icon('user') + '</button></header>' +
      '<nav class="nav" id="nav"></nav>' +
      '<main class="main" id="main"><div id="banner"></div><div class="page" id="page"></div></main></div>';
    APPDEF.otherLink = other;
  }
  function renderNav() {
    const nav = document.getElementById('nav');
    if (!nav) return;
    const list = screens().filter((s) => s.nav !== false); // v3.8：nav:false 的畫面不放選單，網址仍可開
    // v4.31：選單分組（電腦）；手機下方只顯示 tabs 的幾個＋「更多」
    const tabs = APPDEF.tabs || [];
    nav.classList.toggle('tabbed', tabs.length > 0);
    const link = (s) => {
      let n = 0;
      try { n = s.badge ? s.badge() : 0; } catch (e) { n = 0; }
      const ti = tabs.indexOf(s.id);
      return '<a href="#/' + s.id + '" class="' + (current.id === s.id ? 'on' : '') + (ti >= 0 ? ' mt' : '') + '"' + (ti >= 0 ? ' style="--o:' + ti + '"' : '') + '>' + PB.icon(s.icon) + '<span>' + esc(s.label) + '</span>' + (n ? '<span class="n">' + (n > 99 ? '99+' : n) + '</span>' : '') + '</a>';
    };
    let html = '';
    if (APPDEF.groups) {
      const used = {};
      APPDEF.groups.forEach((g) => {
        const ss = g.ids.map((id) => list.find((s) => s.id === id)).filter(Boolean);
        ss.forEach((s) => { used[s.id] = 1; });
        if (ss.length) html += '<div class="ng">' + esc(g.name) + '</div>' + ss.map(link).join('');
      });
      const rest = list.filter((s) => !used[s.id] && s.id !== 'more');
      if (rest.length) html += '<div class="ng">其他</div>' + rest.map(link).join('');
    } else html = list.filter((s) => s.id !== 'more').map(link).join('');
    const extra = list.filter((s) => tabs.indexOf(s.id) < 0 && s.id !== 'more').length > 0 || (APPDEF.links && APPDEF.links().length) || APPDEF.otherLink;
    if (tabs.length && extra) html += '<a href="#/more" class="mt more-only' + (current.id === 'more' ? ' on' : '') + '" style="--o:9">' + PB.icon('grid') + '<span>更多</span></a>';
    nav.innerHTML = html + '<hr>' + (APPDEF.links ? APPDEF.links().map((l) => '<a class="ext' + (l.mobile ? '' : ' desk') + '" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + PB.icon(l.icon || 'ext') + '<span>' + esc(l.label) + '</span></a>').join('') : '') +
      (APPDEF.otherLink ? '<a class="ext desk" href="' + esc(APPDEF.otherLink.url) + '">' + PB.icon('swap') + '<span>' + esc(APPDEF.otherLink.label) + '</span></a>' : '');
  }
  // v4.23：正在畫面裡的輸入框組字時先不重畫，等選完字再畫（搜尋的延遲重畫、背景同步都可能剛好碰上）
  let pendingMain = false;
  function renderMain() {
    if (!PB.boot) return;
    const ae = document.activeElement, pg = document.getElementById('page');
    if (PB.composing && ae && pg && pg.contains(ae)) { pendingMain = true; return; }
    pendingMain = false;
    const list = screens();
    let s = list.find((x) => x.id === current.id);
    if (!s && !list.length) { renderNav(); document.getElementById('page').innerHTML = ui.empty('沒有可用的畫面', '管理層在「系統設定 → 介面」關閉了你能用的畫面'); return; } // v4.7
    if (!s) { s = list[0]; current = { id: s.id, params: {} }; }
    renderNav();
    const page = document.getElementById('page');
    page.innerHTML = ui.safe(() => s.render(current.params), s.label);
    if (s.after) try { s.after(page, current.params); } catch (e) { console.error(e); }
  }
  PB.render = () => {
    renderMain();
    renderSheet();
    renderBanner();
  };
  let lastSync = 0;
  function setSync(state, text) {
    const el = document.getElementById('sync');
    if (!el) return;
    el.className = 'sync ' + (state === 'ok' ? '' : state);
    el.querySelector('.txt').textContent = text || (db.at ? '更新 ' + str(db.at).slice(11, 16) : '');
  }
  // v4.31：網頁有新版本 → 上方提示重新整理（手機開著舊頁面時）
  const WEBVER = { loaded: '', seen: '', at: 0 };
  /** v4.34：這一頁（ops.html／admin.html）的版本＝<meta name="web-ver">；設定頁「版本」也顯示這個 */
  function webVerOfPage() { const mv = document.querySelector('meta[name="web-ver"]'); return mv ? str(mv.content) : ''; }
  async function checkWebVer() {
    if (Date.now() - WEBVER.at < 60000) return;
    WEBVER.at = Date.now();
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = str((await r.json()).v);
      if (!v) return;
      // v4.34（11/25 Tammy iPhone 看到舊頁面）：「目前這頁的版本」改看 ops.html／admin.html 的 <meta name="web-ver">，
      //   不再拿第一次讀到的 version.json 當現在的版本（舊頁面第一次讀到的就已經是新版 → 永遠不會提示）
      if (!WEBVER.loaded) WEBVER.loaded = webVerOfPage() || v;
      // v4.34：剛打開就發現網站上有更新的版本（瀏覽器拿了快取的舊頁面）→ 自動用新網址重新載入一次（同一個版本只試一次，不會一直重整）
      if (!WEBVER.seen && v !== WEBVER.loaded && webVerOfPage()) {
        let tried = '';
        try { tried = sessionStorage.getItem('pb:reloadFor') || ''; } catch (e) { /* 無痕模式 */ }
        if (tried !== v) {
          try { sessionStorage.setItem('pb:reloadFor', v); } catch (e) { /* 略過 */ }
          const u = new URL(location.href);
          u.searchParams.set('r', v);
          location.replace(u.toString());
          return;
        }
      }
      if (v !== WEBVER.seen) { WEBVER.seen = v; renderBanner(); }
    } catch (e) { /* 沒有 version.json 或離線：略過 */ }
  }
  PB.checkWebVer = checkWebVer;
  PB.acts.reloadPage = () => { location.reload(); };
  function renderBanner() {
    const el = document.getElementById('banner');
    if (!el) return;
    const w = (PB.boot && PB.boot.warnings) || [];
    const newVer = WEBVER.loaded && WEBVER.seen && WEBVER.seen !== WEBVER.loaded;
    el.innerHTML = (newVer ? '<div class="banner newver"><span>系統有新版本，請重新整理後再操作</span><button class="btn sm pri" data-act="reloadPage">重新整理</button></div>' : '') + (PB.stale ? '<div class="banner' + (PB.stale === 'err' ? ' bad' : '') + '">' + (PB.stale === 'err' ? '無法連線，顯示的是 ' + esc(fmtDT(db.at)) + ' 的資料（不能儲存）。' : '顯示上次的資料，正在更新…') + '</div>' : '') +
      (w.length ? '<div class="banner">部分資料未載入：' + esc(w.slice(0, 3).join('；')) + (w.length > 3 ? '…' : '') + '（相關功能暫停，其他照常）</div>' : '');
  }

  PB.acts.refresh = () => PB.refresh(false);
  PB.acts.userMenu = async () => {
    const r = await ui.modal({
      title: PB.me.name,
      body: '<dl class="kv"><dt>帳號</dt><dd>' + esc(PB.me.email) + '</dd><dt>角色</dt><dd>' + esc(PB.me.roles.join('、')) + '</dd><dt>工作區</dt><dd>' + esc(PB.ws.join('、')) + '</dd><dt>資料時間</dt><dd>' + esc(fmtDT(db.at)) + '</dd><dt>版本</dt><dd>網頁 ' + esc(webVerOfPage() || APPDEF.version || '') + '／後端 ' + esc(C.version || '') + '</dd></dl>',
      actions: [{ label: '登出', kind: 'bad', value: 'out' }].concat(APPDEF.otherLink ? [{ label: '前往' + APPDEF.otherLink.label, value: 'go' }] : []).concat([{ label: '關閉' }]),
    });
    if (r === 'out') logout();
    if (r === 'go') location.href = APPDEF.otherLink.url;
  };
  function logout() {
    PB.api.token = '';
    LS.del(snapKey());
    try { if (window.google && google.accounts) google.accounts.id.disableAutoSelect(); } catch (e) { /* 忽略 */ }
    location.hash = '';
    location.reload();
  }

  PB.refresh = async (silent) => {
    if (!PB.api.token) return;
    setSync('busy', '更新中…');
    try {
      const b = await PB.api.boot();
      const tu = performance.now();
      lastSync = Date.now();
      PB.stale = false;
      loadBoot(b);
      saveSnapshot();
      setSync('ok');
      PB.render();
      PB.perfUi(performance.now() - tu); // v4.48 計時
      if (!silent) ui.toast('已更新');
    } catch (e) {
      if (['AUTH', 'NOT_STAFF', 'NO_ACCESS'].indexOf(e.code) >= 0) return handleError(e);
      PB.stale = PB.boot ? 'err' : false;
      setSync('err', '無法連線');
      renderBanner();
      if (!PB.boot) showFatal(e.message);
      else if (!silent) ui.toast(e.message, 'bad');
    }
  };

  // ================================================================
  // 啟動與登入
  // ================================================================
  function start() {
    readHash();
    if (!C.GAS_URL || /填入/.test(C.GAS_URL)) return showFatal('尚未設定 config.js 的 GAS_URL（見 README）');
    if (!PB.api.token) return showLogin();
    const snap = loadSnapshot();
    if (snap) {
      try {
        loadBoot(snap);
        PB.stale = true;
        renderShell();
        PB.render();
        setSync('busy', '更新中…');
      } catch (e) { console.error(e); PB.boot = null; }
    }
    if (!PB.boot) document.getElementById('app').innerHTML = '<div class="loading"><span class="spin"></span>載入中…</div>';
    PB.api.boot().then((b) => {
      const tu = performance.now();
      lastSync = Date.now();
      PB.stale = false;
      const first = !PB.boot;
      loadBoot(b);
      saveSnapshot();
      if (first) renderShell();
      PB.render();
      PB.perfUi(performance.now() - tu); // v4.48 計時
      setSync('ok');
    }).catch((e) => {
      if (['AUTH', 'NOT_STAFF', 'NO_ACCESS'].indexOf(e.code) >= 0) return handleError(e);
      if (PB.boot) { PB.stale = 'err'; setSync('err', '無法連線'); renderBanner(); }
      else showFatal(e.message);
    });
  }

  function showFatal(msg) {
    document.getElementById('app').innerHTML = '<div class="login"><div class="card"><h1>理論上｜' + esc(APPDEF.title) + '</h1><p>' + esc(msg) + '</p><button class="btn pri" onclick="location.reload()">重新載入</button></div></div>';
  }

  function showLogin(msg) {
    closeSheetNow();
    document.getElementById('app').innerHTML = '<div class="login"><div class="card"><h1>理論上｜' + esc(APPDEF.title) + '</h1>' +
      '<p>' + (msg ? '<span style="color:var(--bad)">' + esc(msg) + '</span><br>' : '') + '請用人員資料登記的 Google 帳號登入</p>' +
      '<div class="gbtn" id="gbtn"><span class="spin"></span></div><p style="margin-top:14px;font-size:.8rem" id="gmsg"></p></div></div>';
    if (!C.GOOGLE_CLIENT_ID || /填入/.test(C.GOOGLE_CLIENT_ID)) {
      document.getElementById('gbtn').innerHTML = '<span class="mut">尚未設定 config.js 的 GOOGLE_CLIENT_ID</span>';
      return;
    }
    const init = () => {
      google.accounts.id.initialize({ client_id: C.GOOGLE_CLIENT_ID, callback: onCredential, auto_select: !msg, cancel_on_tap_outside: false });
      const box = document.getElementById('gbtn');
      box.innerHTML = '';
      google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'zh-TW', width: 260 });
      if (!msg) google.accounts.id.prompt();
    };
    if (window.google && google.accounts && google.accounts.id) return init();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = init;
    s.onerror = () => { document.getElementById('gbtn').innerHTML = '<span class="mut">Google 登入元件載入失敗，請檢查網路</span>'; };
    document.head.appendChild(s);
  }

  async function onCredential(resp) {
    const msg = document.getElementById('gmsg');
    if (msg) msg.innerHTML = '<span class="spin" style="display:inline-block;vertical-align:-4px"></span> 驗證中…';
    try {
      const r = await PB.api.login(resp.credential);
      PB.api.token = r.token;
      lastSync = Date.now();
      PB.stale = false;
      loadBoot(r.boot);
      saveSnapshot();
      renderShell();
      PB.render();
      setSync('ok');
    } catch (e) {
      if (msg) msg.innerHTML = '<span style="color:var(--bad)">' + esc(e.message) + '</span>';
    }
  }
})();
