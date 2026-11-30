/**
 * 理論上匹克球｜營運工作台 ops.js v4.46（2026/11/30：今日 已取消的課程／球敘預設不顯示，可點「顯示已取消」）；v4.42（2026/11/28：專項課請假與補課 — 補課只列同程度專項課、任何據點；特殊請假發球敘券；折價券區顯示球敘券）；v4.35（2026/11/26：選單「場主請假」改「請假與可排」— 加教練請假、可排時間；待處理「教練請假、還沒安排代課」）；v4.33（2026/11/25：移班 — 球敘轉球敘、課程轉課程，費用不同也能移，先列差額警告、LINE 告知學員）；v4.31（2026/11/24：待處理改版 — 今天／這週／等回覆、看自己負責的、等回覆／已處理；選單分組＋手機下方四個）；v4.29（2026/11/24：選單「場主請假」hostleave.js；球敘明細標代班）；v4.28（2026/11/24：補償抵用金）；v4.27（2026/11/24：學員搜尋含家人、全家總覽、由家人付款的帳）；v4.25（2026/11/23：學員頁「折價券」— 查看、手動發券、作廢）；v4.24（2026/11/23：帳務頁 ledger.js、待處理「查無入帳」「待退款」、退款一條龍、取消報名選已付款怎麼處理）；v4.23（2026/11/18：待處理「專項課已開課仍未付（客服追款）」）；v4.14（2026/11/11：包場球敘 — 私人課程視窗多「包場球敘」、球敘頁「包場」、包場詳情與加一場）；v4.12（2026/11/10：選單加「排課」「主檔與紀錄」— 從管理後台移過來，sched.js、data.js）；v4.10（2026/11/9：場地停用 — 據點一段期間批次取消球敘、專項課、期制／私人課停課、可用日）；v4.9（2026/11/8：私人課程 — 包班、個人課：一次建立班級＋學員＋帳單＋收款；詳情頁加一堂、加人、退出、帳單）；v4.3（2026/11/3：待處理「沒加好友」看實際收通知的人（含家長）、遞補待付款排最前；「通知沒送到」也列未加好友而略過的重要通知）；v4.0（2026/11/2：期制班取消／未成班 → 移班可選專項課，差額不處理；發布資訊分區收合＋已過期）；v3.3（2026/10/28：修正改期、撤銷改期、刪除建錯的班級）；前版 v2.3（2026/10/26）
 * v3.8（2026/10/31）：選單「課程」「球敘」合成「課表」（timetable.js：依日期／依據點／期制班＋狀態篩選）；舊清單網址仍可開
 * 行政客服：今日、待處理、課程、球敘、學員、知識庫（讀「客服知識庫」試算表＋文件中心；v4.41 加內部規則分頁）、排課、主檔與紀錄（v4.12）
 * 社群行銷：發布資訊（報名連結＋來源碼）、來源成效
 * 每個畫面是一個 { id, label, icon, show, badge, render } 物件；新增畫面＝在 SCREENS 加一個。
 * v2.3：單堂專項課（課程 → 專項課）、抵用金（學員頁）、換人上課、取消原因、換教練檢查可否排課
 */
(function () {
  'use strict';
  const { esc, str, split, num, money, today, addDays, fmtD, fmtDT, day, wd, sum, uniq, byKey, ui, m } = PB;
  const isOps = () => PB.ws.indexOf('行政客服') >= 0 || PB.ws.indexOf('管理層') >= 0;
  const isSocial = () => PB.ws.indexOf('社群行銷') >= 0 || PB.ws.indexOf('管理層') >= 0;
  const isMgmt = () => PB.ws.indexOf('管理層') >= 0;
  const A = PB.acts;
  const nowHM = () => PB.nowText().slice(11, 16);

  /** 清單列 */
  function row(o) {
    return '<div class="row' + (o.act ? ' click' : '') + '"' + (o.act ? ' data-act="' + o.act + '" data-id="' + esc(o.id) + '"' : '') + '>' +
      (o.check ? '<input type="checkbox" data-q="' + esc(o.check) + '" value="' + esc(o.checkId || o.id) + '" data-stop>' : '') + // v4.25：checkId＝勾選框的值和點開的對象不同時用
      (o.when !== undefined ? '<div class="when">' + o.when + '</div>' : '') +
      (o.av ? '<span class="av">' + esc(o.av) + '</span>' : '') + // v4.32：學員清單的頭像（姓氏）
      '<div class="main-c"><div class="t">' + (o.t || '') + '</div>' + (o.s ? '<div class="s">' + o.s + '</div>' : '') + '</div>' +
      (o.r ? '<div class="r"' + (o.act ? ' data-stop' : '') + '>' + o.r + '</div>' : '') + '</div>';
  }
  const card = (inner) => '<div class="card list">' + inner + '</div>';
  const sec = (title, cnt, right) => '<div class="sec"><h2>' + esc(title) + '</h2>' + (cnt !== undefined ? '<span class="cnt">' + cnt + '</span>' : '') + '<span class="sp"></span>' + (right || '') + '</div>';
  const btn = (label, act, data, cls, icon) => ui.btn(label, act, data, 'sm ' + (cls || ''), icon);
  const kv = (pairs) => '<dl class="kv">' + pairs.filter((p) => p && p[1] !== '' && p[1] !== undefined && p[1] !== null).map((p) => '<dt>' + esc(p[0]) + '</dt><dd>' + p[1] + '</dd>').join('') + '</dl>';
  const coaches = () => PB.rows('1_人員_教練').map((c) => ({ v: str(c['人員ID']), l: m.staffName(c['人員ID']) }));
  const checked = (q) => Array.from(document.querySelectorAll('input[data-q="' + q + '"]:checked')).map((i) => i.value);

  // ================================================================
  // 今日
  // ================================================================
  // v2.6：依據點分卡片，一眼看到每個據點今天有哪些課程與球敘（時間排序、課程／球敘用顏色區分）
  const Today = {
    id: 'today', label: '今日', icon: 'today', show: isOps,
    render(p) {
      const d = p.d || today();
      const isToday = d === today();
      const now = nowHM();
      const ses = (PB.ix.sesByDay[d] || []).slice();
      const games = (PB.ix.gameByDay[d] || []).filter((g) => str(g['狀態']) !== '草稿');
      const nav = '<div class="ptop"><h1>' + (isToday ? '今天 ' : '') + fmtD(d) + '</h1><span class="sp"></span>' +
        btn('前一天', 'day', { d: addDays(d, -1) }, 'ghost td-prev') + (!isToday ? btn('今天', 'day', { d: '' }) : '') + btn('後一天', 'day', { d: addDays(d, 1) }, 'ghost td-next') + '</div>';
      // 每個活動整理成同一種格式
      const items = [];
      let noRoll = 0, noStaff = 0, people = 0;
      ses.forEach((s) => {
        const c = PB.get('2_課程班級', s['班級']);
        const st = str(s['場次狀態']);
        const att = PB.ix.attBySes[str(s['場次ID'])] || [];
        const leave = att.filter((a) => str(a['狀態']) === '請假').length;
        const mk = att.filter((a) => str(a['狀態']) === '補課出席').length;
        const info = c ? m.cls(c) : null;
        const mkSes = m.isMakeupSes(s);
        const expect = mkSes ? mk : info ? info.active.length - leave + mk : 0;
        const off = st === '取消' || st === '改期';
        if (!off) people += expect;
        let right = st === '已完成' ? '<span class="badge ok">已點名 ' + att.filter((a) => /出席/.test(str(a['狀態']))).length + '</span>' :
          st === '取消' ? '<span class="badge bad">停課</span>' : st === '改期' ? '<span class="badge">已改期</span>' :
            '<span class="badge">應到 ' + (info ? expect : '?') + '</span>' + (leave ? '<span class="badge warn">請假 ' + leave + '</span>' : '');
        const late = st === '預定' && (d < today() || (isToday && str(s['結束時間']).slice(0, 5) < now));
        if (late) { right += '<span class="badge bad">未點名</span>'; noRoll += 1; }
        const coach = m.staffName(s['授課教練']);
        if (!coach && !off) noStaff += 1;
        const title = c && m.isSingle(c) ? '【專項】' + str(c['課程名稱']) : m.classLabel(c);
        items.push({ v: str(s['據點']), st: str(s['開始時間']), en: str(s['結束時間']), kind: 'c', off: off, act: 'openSes', id: s['場次ID'],
          t: esc(title) + (mkSes ? ' <span class="badge info">期末補課堂</span>' : s['第幾堂'] && !(c && m.isSingle(c)) ? ' <span class="mut">第' + s['第幾堂'] + '/' + (info ? info.total : '') + '堂</span>' : '') + (c && str(c['課程狀態']) === '籌備中' ? ' <span class="badge warn">' + (m.isSingle(c) ? '待成班' : '籌備中') + '</span>' : ''),
          s: esc(m.courtName(s['使用場地'])) + '・教練 ' + (coach ? esc(coach) : '<b class="bad-t">未排</b>'), r: right });
      });
      games.forEach((g) => {
        const x = m.game(g);
        const off = str(g['狀態']) === '取消';
        if (!off) people += x.active.length;
        const hosts = x.hosts.map((h) => esc(h.name) + (h.in ? ' ✓' : '')).join('、');
        if (!hosts && !off && !x.hostless) noStaff += 1; // v3.7：無場主球敘不算未排
        items.push({ v: str(g['據點']), st: str(g['開始時間']), en: str(g['結束時間']), kind: 'g', off: off, act: 'openGame', id: g['球敘ID'],
          t: esc(m.gameLabel(g)) + ' ' + m.gameBadge(x.st, g),
          s: esc(x.courts.map((c) => c.name).join('、')) + (x.hostless && !hosts ? '・無場主' : '・場主 ' + (hosts || '<b class="bad-t">未排</b>')),
          r: '<span class="badge">報名 ' + x.active.length + '/' + x.limit + '</span>' + (x.wait.length ? '<span class="badge warn">候補 ' + x.wait.length + '</span>' : '') + (x.walkin.length ? '<span class="badge warn">現場 ' + x.walkin.length + '</span>' : '') + (x.checked ? '<span class="badge ok">簽到 ' + x.checked + '</span>' : '') });
      });
      // v4.46（11/30 Tammy）：已取消／停課／改期的活動預設不顯示，點「已取消 n」才列出
      const offN = items.filter((i) => i.off).length;
      const showOff = p.x === '1';
      if (!showOff) for (let i = items.length - 1; i >= 0; i -= 1) if (items[i].off) items.splice(i, 1);
      const offChip = offN ? '<div class="chips td-x"><button class="chip' + (showOff ? ' on' : '') + '" data-act="param" data-k="x" data-v="' + (showOff ? '' : '1') + '">' + (showOff ? '隱藏已取消 ' : '顯示已取消 ') + offN + '</button></div>' : '';
      // v4.32（11/24）：全部／球敘／課程 篩選（手機一次只看一種）
      const kf = ['g', 'c'].indexOf(p.k) >= 0 ? p.k : '';
      const nAll = items.length, nGa = items.filter((i) => i.kind === 'g').length;
      const kchips = nAll && nGa && nGa < nAll ? '<div class="chips td-k">' + [['', '全部 ' + nAll], ['g', '球敘 ' + nGa], ['c', '課程 ' + (nAll - nGa)]].map((o) => '<button class="chip' + (o[0] === kf ? ' on' : '') + '" data-act="param" data-k="k" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>' : '';
      const byV = {};
      items.filter((it) => !kf || it.kind === kf).forEach((it) => { (byV[it.v] = byV[it.v] || []).push(it); });
      const vids = Object.keys(byV).sort((a, b) => byKey(byV[a].map((i) => i.st).sort()[0] + m.venueName(a), byV[b].map((i) => i.st).sort()[0] + m.venueName(b)));
      const nC = items.filter((i) => i.kind === 'c' && !i.off).length, nG = items.filter((i) => i.kind === 'g' && !i.off).length;
      const sum = '<div class="td-sum">' +
        '<div><b>' + vids.length + '</b><span>個據點</span></div>' + (nC ? '<div><b>' + nC + '</b><span>堂課程</span></div>' : '') + (nG ? '<div><b>' + nG + '</b><span>場球敘</span></div>' : '') + '<div><b>' + people + '</b><span>人次</span></div>' +
        (noRoll ? '<div class="bad"><b>' + noRoll + '</b><span>未點名</span></div>' : '') + (noStaff ? '<div class="warn"><b>' + noStaff + '</b><span>未排教練／場主</span></div>' : '') + '</div>';
      const cards = vids.map((v) => {
        const list = byV[v].sort((a, b) => byKey(a.st + a.kind, b.st + b.kind));
        const vr = PB.get('1_據點', v) || {};
        const c = list.filter((i) => i.kind === 'c' && !i.off).length, g = list.filter((i) => i.kind === 'g' && !i.off).length;
        const first = list[0].st.slice(0, 5), last = list.map((i) => i.en.slice(0, 5)).sort().pop().replace('23:59', '24:00');
        return '<div class="tv"><div class="tv-h"><div><b>' + esc(m.venueName(v) || '（未指定據點）') + '</b>' + (str(vr['區域']) ? '<small>' + esc(vr['區域']) + '</small>' : '') + '</div><span class="sp"></span>' +
          (c ? '<span class="tag c">課程 ' + c + '</span>' : '') + (g ? '<span class="tag g">球敘 ' + g + '</span>' : '') + '<span class="tv-t">' + first + '–' + last + '</span></div>' +
          list.map((it) => {
            const live = isToday && !it.off && it.st.slice(0, 5) <= now && now < it.en.slice(0, 5);
            return '<div class="tv-i ' + it.kind + (it.off ? ' off' : '') + (live ? ' live' : '') + '" data-act="' + it.act + '" data-id="' + esc(it.id) + '">' +
              '<div class="when">' + m.hm(it.st) + '<small>' + m.hm(it.en).replace('23:59', '24:00') + '</small></div>' +
              '<div class="main-c"><div class="t"><span class="k">' + (it.kind === 'c' ? '課程' : '球敘') + '</span>' + (live ? '<span class="badge ok">進行中</span> ' : '') + it.t + '</div><div class="s">' + it.s + '</div></div>' +
              '<div class="r">' + it.r + '</div></div>';
          }).join('') + '</div>';
      }).join('');
      const idle = PB.rows('1_據點').filter((v) => str(v['狀態']) !== '停用' && str(v['狀態']) !== '已停用' && !byV[str(v['據點ID'])]).map((v) => str(v['據點名稱']));
      return nav + (items.length ? sum + kchips + offChip + '<div class="tv-grid">' + cards + '</div>' : offChip + card(ui.empty('這天沒有課程或球敘', '') + (() => { for (let i = 1; i <= 30; i += 1) { const n = addDays(d, i); if ((PB.ix.sesByDay[n] || []).length || (PB.ix.gameByDay[n] || []).some((g) => str(g['狀態']) !== '草稿')) return '<div class="empty">' + btn('下一個有活動的日子：' + fmtD(n), 'day', { d: n }, 'pri') + '</div>'; } return ''; })())) +
        (idle.length ? '<p class="mut" style="font-size:.82rem;margin-top:12px">沒有活動的據點：' + esc(idle.join('、')) + '</p>' : '');
    },
  };
  A.day = (d) => PB.setParam('d', d.d);

  // ================================================================
  // 待處理（每個佇列一個設定；數量 0 的不顯示）
  // ================================================================
  const Q = [];
  const q = (def) => Q.push(def);
  const fut = (dk) => day(dk) >= today();
  const MAKEUP_FULL = /\[期末補課堂：可用日不足/;

  // v3.7：系統檢查（管理 GAS 每小時檢查排程漏跑、資料卡住；處理完下一次檢查就會消失）
  q({
    id: 'health', title: '系統檢查（排程漏跑／資料卡住）', hint: '系統每小時自動檢查一次；照每一筆的「→」處理，處理完最多 1 小時內會從清單消失。急件會另外寄信',
    items: () => PB.healthItems(),
    row: (x) => {
      const tb = str(x['關聯表']);
      const id = str(x['關聯ID']);
      const sig = tb === '2_報名' ? PB.get('2_報名', id) : null;
      const act = tb === '2_球敘場次' && PB.get('2_球敘場次', id) ? 'openGame' : tb === '2_課程班級' && PB.get('2_課程班級', id) ? 'openClass' : sig ? 'openStu' : '';
      const who = sig ? m.stuName(sig['學員']) + '・' : '';
      return row({ act: act, id: sig ? sig['學員'] : id,
        t: esc(str(x['項目'])) + (str(x['等級']) === '急件' ? ' <span class="badge bad">急件</span>' : ''),
        s: esc(who + str(x['說明']) + (str(x['首次發現']) ? '・發現於 ' + fmtDT(x['首次發現']) : '')) + '<br><span class="mut">→ ' + esc(str(x['處理方式'])) + '</span>' });
    },
  });
  q({
    id: 'pay', title: '轉帳／現金待對帳', hint: '對照銀行入帳明細；截圖不算入帳。場主、教練經手的現金、匹客城不在這裡：他們繳回（下方「場主／教練交付」）確認後自動確認',
    items: () => PB.rows('3_收款明細').filter((p) => str(p['對帳狀態']) === '待確認' && !m.hostHeld(p) && !m.payRefundTodo(p) && !m.payNoBank(p)).sort((a, b) => byKey(day(a['收款日期']), day(b['收款日期']))), // v4.24：待退款、查無入帳各自一區
    row: (p) => {
      const rec = PB.get('3_應收帳款', p['應收款項']) || {};
      const payer = str(rec['付款人']) || str(rec['學員']);
      return row({ check: 'pay', id: p['收款ID'], t: esc(payer ? m.stuName(payer) : '名單外') + ' <span class="num">' + money(p['金額']) + '</span>', s: esc([fmtD(p['收款日期']), str(p['付款方式']), str(p['帳號末五碼']) ? '末五碼 ' + p['帳號末五碼'] : '', /^學員回報/.test(str(p['備註'])) ? str(p['備註']) : '經手 ' + m.staffName(p['經手人']), str(rec['項目說明'])].filter(Boolean).join('・')), r: btn('確認入帳', 'payConfirm', { id: p['收款ID'] }, 'pri') + btn('有誤', 'payWrong', { id: p['收款ID'] }, 'bad') });
    },
    bulk: { label: '確認勾選的入帳', act: 'payConfirmChecked' },
  });
  // v4.24（11/23）：查無入帳 — 主理人在 LINE 按「有問題」的收款，原本只在備註加一句、還混在待對帳裡沒人追
  const payWho = (p) => { const rec = PB.get('3_應收帳款', p['應收款項']) || {}; return { rec: rec, payer: str(rec['付款人']) || str(rec['學員']) }; };
  q({
    id: 'payMiss', title: '查無入帳（要追）', hint: '主理人回報銀行沒看到這筆：請聯絡學員確認（轉錯帳號、還沒轉、末五碼填錯）。確認有入帳按「已入帳」；確定沒付按「沒付款」，這筆就不再算已付',
    items: () => PB.rows('3_收款明細').filter((p) => m.payNoBank(p) && !m.hostHeld(p)).sort((a, b) => byKey(day(a['收款日期']), day(b['收款日期']))),
    row: (p) => {
      const w = payWho(p);
      const stu = w.payer ? PB.get('1_學員', w.payer) : null;
      return row({ act: w.payer ? 'openStu' : '', id: w.payer, t: esc(w.payer ? m.stuName(w.payer) : '名單外（經手 ' + m.staffName(p['經手人']) + '）') + ' <span class="num">' + money(p['金額']) + '</span> <span class="badge bad">查無入帳</span>',
        s: esc([fmtD(p['收款日期']), str(p['付款方式']), str(p['帳號末五碼']) ? '末五碼 ' + p['帳號末五碼'] : '', str(w.rec['項目說明']), str(p['備註'])].filter(Boolean).join('・')),
        r: (stu ? ui.tel(m.phone(stu)) : '') + btn('已入帳', 'payConfirm', { id: p['收款ID'] }, 'pri') + btn('沒付款', 'payWrong', { id: p['收款ID'] }, 'bad') });
    },
  });
  // v4.24：待退款 — 已登記、還沒匯出的退款（原本混在待對帳裡）
  q({
    id: 'refundTodo', title: '待退款（還沒匯出）', hint: '有退款帳號的，系統會在 10、12、18、22 點透過場主 OA 通知主理人匯款；還沒有帳號的不會通知，問到後按「補帳號」。主理人匯出後按「已匯出」（LINE 或這裡都可以）。完整帳號只有管理層看得到',
    items: () => PB.rows('3_收款明細').filter(m.payRefundTodo).sort((a, b) => byKey(day(a['收款日期']), day(b['收款日期']))),
    row: (p) => {
      const w = payWho(p);
      return row({ act: w.payer ? 'openStu' : '', id: w.payer, t: esc(w.payer ? m.stuName(w.payer) : '（沒有學員）') + ' <span class="num">退 ' + money(Math.abs(num(p['金額']))) + '</span>' + (str(p['帳號末五碼']) ? '' : ' <span class="badge warn">還沒有退款帳號</span>'),
        s: esc([fmtD(p['收款日期']) + ' 登記', str(p['付款方式']), str(p['帳號末五碼']) ? '末五碼 ' + p['帳號末五碼'] : '', str(w.rec['項目說明']), str(p['備註'])].filter(Boolean).join('・')),
        r: (isMgmt() && str(p['帳號末五碼']) ? btn('看帳號', 'refundAcct', { id: p['收款ID'] }, 'ghost') : '') + btn(str(p['帳號末五碼']) ? '改帳號' : '補帳號', 'refundAcctSet', { id: p['收款ID'] }, str(p['帳號末五碼']) ? 'ghost' : '') + btn('已匯出', 'refundDone', { id: p['收款ID'] }, 'pri') });
    },
  });
  q({
    id: 'hostDue', title: '場主／教練手上還沒繳回的錢', hint: '場主、教練經手的現金＋匹客城（教練＝專項課現場報名），還沒被已確認的繳回抵掉。當月收的錢要全部繳回，場主費、教練費另外照付',
    items: () => {
      const by = {};
      PB.rows('3_收款明細').filter((p) => str(p['對帳狀態']) === '待確認' && m.hostHeld(p)).forEach((p) => {
        const k = str(p['經手人']);
        const x = by[k] || (by[k] = { who: k, amt: 0, n: 0, first: '' });
        x.amt += num(p['金額']); x.n += 1;
        if (!x.first || day(p['收款日期']) < x.first) x.first = day(p['收款日期']);
      });
      return Object.keys(by).map((k) => by[k]).sort((a, b) => byKey(a.first, b.first));
    },
    row: (x) => row({ t: esc(m.staffName(x.who)) + ' <span class="num">' + money(x.amt) + '</span>', s: esc(x.n + ' 筆・最早 ' + fmtD(x.first)) }),
  });
  q({
    id: 'hand', title: '場主／教練交付待確認', hint: '場主、教練把收到的錢繳回公司（場主 OA／教練 OA 記錄）：對照銀行入帳或收到的現金後確認；確認後，那個人經手的現金／匹客城收款依日期自動確認到這筆金額為止',
    items: () => PB.has('3_場主交付') ? PB.rows('3_場主交付').filter((h) => str(h['對帳狀態']) === '待確認').sort((a, b) => byKey(day(a['交付日期']), day(b['交付日期']))) : [],
    row: (h) => row({ check: 'hand', id: h['交付ID'], t: esc(m.staffName(h['人員'])) + ' <span class="num">' + money(h['金額']) + '</span>', s: esc([fmtD(h['交付日期']), str(h['方式']), str(h['帳號末五碼']) ? '末五碼 ' + h['帳號末五碼'] : '', str(h['備註'])].filter(Boolean).join('・')), r: btn('確認', 'handConfirm', { id: h['交付ID'] }, 'pri') + btn('有誤', 'handWrong', { id: h['交付ID'] }, 'bad') }),
    bulk: { label: '確認勾選的交付', act: 'handConfirmChecked' },
  });
  q({
    id: 'decide', title: '待確認成班（期制班）', hint: '決定日（開課前 7 天）到了，或已付首堂達人數上限',
    items: () => PB.rows('2_課程班級').map((c) => m.cls(c)).filter((x) => !x.single && (x.canDecide || x.pending)),
    row: (x) => row({ act: 'openClass', id: x.c['班級ID'], t: esc(m.classLabel(x.c)) + (x.pending ? ' <span class="badge info">排程處理中</span>' : ''), s: esc(m.venueName(x.c['據點']) + '・' + m.classWhen(x.c) + '・預定開課 ' + fmtD(x.c['開課日期'])), r: progress(x) + (x.wait.length ? '<span class="badge warn">候補 ' + x.wait.length + '</span>' : '') }),
  });
  q({
    id: 'singleLate', title: '專項課：已過決定時間仍未處理', hint: '正常會在上課前 3 天 12:00 自動判斷成班；還在籌備中表示排程沒處理到，請手動確認成班或設為未成班',
    items: () => PB.rows('2_課程班級').map((c) => m.cls(c)).filter((x) => x.late && day(x.c['開課日期']) >= today()).sort((a, b) => byKey(day(a.c['開課日期']), day(b.c['開課日期']))),
    row: (x) => row({ act: 'openClass', id: x.c['班級ID'], t: esc(m.singleLabel(x.c)) + (x.pending ? ' <span class="badge info">排程處理中</span>' : ''), s: esc(m.venueName(x.c['據點']) + '・決定時間 ' + fmtDT(x.decideAt)), r: progress(x) }),
  });
  q({
    id: 'creditTodo', title: '選了抵用金、還沒轉入', hint: '未成班時學員在 LINE 選「課程抵用金」：核對已付金額後按「轉抵用金」',
    items: () => PB.has('3_抵用金流水') ? PB.rows('2_報名').filter((r) => str(r['未成班選擇']) === '抵用金' && m.sigPay(r['報名ID']).net > 0) : [],
    row: (r) => {
      const p = m.sigPay(r['報名ID']);
      const rec = p.recs.find((x) => m.rec(x['應收ID']).net > 0) || {};
      return row({ t: esc(m.stuName(r['學員'])) + ' <span class="num">已付 ' + money(p.net) + '</span>', s: esc(m.sigTarget(r)), r: btn('轉抵用金', 'creditIn', { id: rec['應收ID'] || '' }, 'pri') + btn('學員', 'openStu', { id: r['學員'] }, 'ghost') });
    },
  });
  q({
    id: 'roll', title: '教練還沒點名', hint: '沒點名就不會扣堂：請提醒教練在教練官方帳號「確認上課」',
    items: () => PB.rows('2_上課場次').filter((s) => str(s['場次狀態']) === '預定' && (day(s['日期']) < today() || (day(s['日期']) === today() && str(s['結束時間']).slice(0, 5) < nowHM()))).sort((a, b) => byKey(day(a['日期']), day(b['日期']))),
    row: (s) => {
      const coach = PB.get('1_人員', s['授課教練']);
      return row({ act: 'openSes', id: s['場次ID'], t: esc(m.sesLabel(s)), s: esc('教練 ' + (coach ? str(coach['姓名']) : '未排')), r: coach && str(coach['電話']) ? ui.tel(str(coach['電話'])) : '' });
    },
  });
  q({
    id: 'makeup', title: '請假待補課', hint: '找程度相近、有空位的班，跟學員確認後安排；不保證原教練',
    items: () => PB.rows('2_出缺勤').filter((a) => str(a['狀態']) === '請假' && !(PB.ix.attBySrc[str(a['出缺勤ID'])] || []).length && (!day(a['補課期限']) || fut(a['補課期限'])) && str((PB.get('2_上課場次', a['上課場次']) || {})['場次狀態']) !== '改期' && !MAKEUP_FULL.test(str(a['備註']))),
    row: (a) => {
      const s = PB.get('2_上課場次', a['上課場次']);
      return row({ t: esc(m.stuName(a['學員'])), s: esc('請假：' + m.sesLabel(s) + (day(a['補課期限']) ? '・補課期限 ' + fmtD(a['補課期限']) : '')), r: btn('安排補課', 'makeup', { id: a['出缺勤ID'] }, 'pri') + btn('改期限', 'makeupDue', { id: a['出缺勤ID'] }, 'ghost') + btn('學員', 'openStu', { id: a['學員'] }, 'ghost') });
    },
  });
  // v2.6：期末補課堂排不進去（學員 OA L04：這一面接下來沒有可用日）→ 已寄信給管理層
  q({
    id: 'makeupFull', title: '期末補課堂排不進去', hint: '這班之後同時段同球面沒有可用日：請新增可用日（系統下一輪會自動補排），或手動安排到其他班補課',
    items: () => PB.rows('2_出缺勤').filter((a) => str(a['狀態']) === '請假' && MAKEUP_FULL.test(str(a['備註'])) && !(PB.ix.attBySrc[str(a['出缺勤ID'])] || []).length),
    row: (a) => {
      const s = PB.get('2_上課場次', a['上課場次']);
      return row({ t: esc(m.stuName(a['學員'])), s: esc('請假：' + m.sesLabel(s) + '・' + m.venueName(s && s['據點'])), r: btn('安排補課', 'makeup', { id: a['出缺勤ID'] }, 'pri') + btn('學員', 'openStu', { id: a['學員'] }, 'ghost') });
    },
  });
  q({
    id: 'wait', title: '候補中', hint: '有名額時系統自動遞補第一位；手動遞補不檢查名額',
    items: () => PB.rows('2_報名').filter((r) => str(r['報名狀態']) === '候補' && targetOpen(r)).sort((a, b) => num(a['候補順位']) - num(b['候補順位'])),
    row: (r) => row({ t: esc(m.stuName(r['學員'])) + ' <span class="badge warn">候補 ' + (num(r['候補順位']) || '') + '</span>', s: esc(m.sigTarget(r)), r: btn('遞補', 'sigPromote', { id: r['報名ID'] }) + (str(r['報名類型']) === '課程' ? btn('移班', 'sigMove', { id: r['報名ID'] }) : '') + btn('取消', 'sigCancel', { id: r['報名ID'] }, 'bad') }),
  });
  q({
    id: 'unformed', title: '未成班／球敘取消後續', hint: '期制班：學員在 LINE 選順延／轉班／退款。專項課、球敘：選改報／抵用金／退款，3 天未回覆系統轉抵用金',
    items: () => PB.rows('2_報名').filter((r) => {
      if (str(r['報名類型']) === '球敘') return str(r['報名狀態']) === '保留中'; // v3.7：球敘未成團／公司取消
      const c = PB.get('2_課程班級', r['班級']);
      if (!c || str(r['報名類型']) !== '課程') return false;
      const st = str(r['報名狀態']);
      if (st === '保留中') return true;
      return str(c['課程狀態']) === '未成班' && st !== '已取消';
    }),
    row: (r) => {
      const ch = str(r['未成班選擇']);
      const st = str(r['報名狀態']);
      const isGame = str(r['報名類型']) === '球敘'; // v3.7
      const single = isGame || m.isSingle(PB.get('2_課程班級', r['班級']));
      const tag = isGame ? '<span class="badge">球敘取消・尚未選擇（3 天未回覆系統轉抵用金）</span>' : st === '保留中' ? '<span class="badge info">保留中（順延）</span>' : ch === '轉班' || ch === '改報' ? '<span class="badge warn">選' + esc(ch) + '：請移到新的一堂</span>' : ch === '退款' ? '<span class="badge bad">選退款</span>' : ch === '抵用金' ? '<span class="badge info">選抵用金</span>' : '<span class="badge">尚未選擇' + (single ? '（3 天未回覆系統轉抵用金）' : '') + '</span>';
      const p = m.sigPay(r['報名ID']);
      const rec = p.recs.find((x) => m.rec(x['應收ID']).net > 0);
      return row({ t: esc(m.stuName(r['學員'])) + ' ' + tag, s: esc(m.sigTarget(r) + (p.net > 0 ? '・已付 ' + money(p.net) : '')), r: (isGame ? '' : btn(single ? '改報' : '移班', 'sigMove', { id: r['報名ID'] })) + (rec && PB.has('3_抵用金流水') ? btn('轉抵用金', 'creditIn', { id: rec['應收ID'] }) : '') + (rec ? btn('退款', 'refund', { id: rec['應收ID'] }) : '') + btn('學員', 'openStu', { id: r['學員'] }, 'ghost') }); // v4.28（11/24）：加「退款」（登記退款＋同時取消報名）
    },
  });
  q({
    id: 'task', title: '我的任務（含退款待辦）', hint: '退款：核對金額 → 主管核准匯款 → 建立退款 → 完成',
    items: () => PB.rows('4_工作任務').filter((t) => str(t['狀態']) !== '完成' && str(t['狀態']) !== '待確認' && (str(t['負責人']) === PB.me.id || split(t['協作者']).indexOf(PB.me.id) >= 0 || (!str(t['負責人']) && /^退款/.test(str(t['工作名稱']))))).sort((a, b) => byKey(day(a['Deadline']) || '9', day(b['Deadline']) || '9')),
    row: (t) => {
      const ref = (str(t['工作內容']).match(/\[REF ([^\]]+)\]/) || [])[1];
      const late = day(t['Deadline']) && day(t['Deadline']) < today();
      const cashRef = (str(t['工作內容']).match(/\[CREDIT ([^\]]+)\]/) || [])[1];
      return row({ act: 'taskEdit', id: t['任務ID'], t: esc(t['工作名稱']) + (late ? ' <span class="badge bad">逾期</span>' : '') + (str(t['優先級']) === '高' ? ' <span class="badge warn">高</span>' : ''), s: esc((day(t['Deadline']) ? '期限 ' + fmtD(t['Deadline']) + '・' : '') + str(t['狀態']) + (str(t['工作內容']) ? '・' + str(t['工作內容']).split('\n')[0].slice(0, 60) : '')), r: (ref && PB.get('3_應收帳款', ref) ? btn('建立退款', 'refund', { id: ref, task: t['任務ID'] }, 'pri') + (PB.has('3_抵用金流水') ? btn('改轉抵用金', 'creditIn', { id: ref, task: t['任務ID'] }) : '') : '') + (cashRef && PB.get('1_學員', cashRef) ? btn('抵用金退現', 'creditCash', { id: cashRef, task: t['任務ID'] }, 'pri') : '') + btn('完成', 'taskDone', { id: t['任務ID'] }) });
    },
  });
  q({
    id: 'taskCheck', title: '待我確認的任務',
    items: () => PB.rows('4_工作任務').filter((t) => str(t['狀態']) === '待確認' && str(t['建立人']) === PB.me.id),
    row: (t) => row({ act: 'taskEdit', id: t['任務ID'], t: esc(t['工作名稱']), s: esc('負責人 ' + m.staffName(t['負責人']) + (str(t['完成成果']) ? '・' + str(t['完成成果']).slice(0, 60) : '')), r: btn('確認完成', 'taskApprove', { id: t['任務ID'] }, 'pri') + btn('退回', 'taskReject', { id: t['任務ID'] }, 'bad') }),
  });
  q({
    id: 'draft', title: '球敘草稿（待開放報名）', hint: '核對日期、時間、據點、面數、費用、程度、場主後再開放',
    items: () => PB.rows('2_球敘場次').filter((g) => str(g['狀態']) === '草稿' && !str(g['開放報名時間']) && fut(g['日期'])).sort((a, b) => byKey(day(a['日期']), day(b['日期']))),
    row: (g) => row({ check: 'draft', id: g['球敘ID'], act: 'openGame', t: esc(fmtD(g['日期']) + ' ' + m.hm(g['開始時間'], g['結束時間'])) + ' ' + esc(m.venueName(g['據點'])), s: esc([m.gameLabel(g), split(g['使用場地']).map(m.courtName).join('、'), str(g['費用']) !== '' ? money(g['費用']) + '／人' : '未填費用'].join('・')), r: btn('開放報名', 'gameOpen', { id: g['球敘ID'] }, 'pri') }),
    bulk: { label: '開放勾選的球敘', act: 'gameOpenChecked' },
  });
  q({
    id: 'avail', title: '待確認可用日', hint: '確認場地當天真的能用；不能用的按取消並寫原因',
    items: () => PB.rows('1_據點_可用日').filter((a) => str(a['狀態']) === '待確認' && fut(a['日期'])).sort((a, b) => byKey(day(a['日期']), day(b['日期']))),
    row: (a) => {
      const s = PB.get('1_據點_時段', a['時段']);
      return row({ check: 'avail', id: a['可用日ID'], t: esc(fmtD(a['日期']) + '・' + m.venueName(s && s['據點'])) + (a['假日標記'] === true ? ' <span class="badge warn">國定假日</span>' : ''), s: esc(m.slotLabel(s)), r: btn('可用', 'availConfirm', { id: a['可用日ID'] }, 'pri') + btn('取消', 'availCancel', { id: a['可用日ID'] }, 'bad') });
    },
    bulk: { label: '勾選的都可用', act: 'availConfirmChecked' },
  });
  /**
   * v4.23（11/18 Imperfect）：專項課開放報名到開課時間（學員 OA v4.41）→ 開課前 1 小時內才報名的人付款期限＝開課、
   * 系統開課後不自動取消 → 這裡列「已開課仍未付」給客服追款（開課後 60 天內；付清或取消就消失）
   */
  const sesStartText = (s) => { const t = str(s && s['開始時間']).match(/(\d{1,2}):(\d{2})/); return day(s && s['日期']) + ' ' + (t ? ('0' + t[1]).slice(-2) + ':' + t[2] : '00:00'); };
  const singleStartText = (c) => {
    const ss = (PB.ix.sesByClass[str(c['班級ID'])] || []).filter((s) => ['取消', '改期'].indexOf(str(s['場次狀態'])) < 0).map(sesStartText).sort();
    return ss[0] || '';
  };
  const singleStartedOwe = (r) => {
    if (str(r['報名類型']) !== '課程' || str(r['報名狀態']) !== '已報名') return false;
    const c = PB.get('2_課程班級', r['班級']);
    if (!c || !m.isSingle(c) || ['確定開課', '進行中', '已結束'].indexOf(str(c['課程狀態'])) < 0) return false;
    const st = singleStartText(c);
    if (!st || st > PB.nowText() || st.slice(0, 10) < addDays(today(), -60)) return false;
    const p = m.sigPay(r['報名ID']);
    return p.recs.length > 0 && p.left > 0;
  };
  q({
    id: 'singleOwe', title: '專項課已開課仍未付（客服追款）', hint: '開課前 1 小時內才報名的人，付款期限就是開課時間，系統不會自動取消：請聯絡學員付款，收到後按「收款」；確定不收就從學員頁處理報名',
    items: () => PB.rows('2_報名').filter(singleStartedOwe).sort((a, b) => byKey(str(b['報名時間']), str(a['報名時間']))),
    row: (r) => {
      const p = m.sigPay(r['報名ID']);
      const s = PB.get('1_學員', r['學員']);
      const c = PB.get('2_課程班級', r['班級']);
      return row({ t: esc(m.stuName(r['學員'])) + ' <span class="num">未付 ' + money(p.left) + '</span>' + (p.net > 0 ? ' <span class="badge warn">部分付款</span>' : ''), s: esc(m.sigTarget(r) + '・開課 ' + singleStartText(c).slice(5) + '・報名 ' + fmtDT(r['報名時間'])), r: ui.tel(m.phone(s)) + btn('提醒', 'payRemind', { ids: p.recs.map((x) => x['應收ID']).join(',') }) + btn('收款', 'payAdd', { id: (p.recs.find((x) => m.rec(x['應收ID']).left > 0) || {})['應收ID'] || '' }, 'pri') + btn('學員', 'openStu', { id: r['學員'] }, 'ghost') });
    },
  });
  q({
    id: 'owe', title: '超過付款期限仍未付', hint: '系統已自動提醒；球敘開始前 6 小時仍未付會取消名額（尾款只提醒）；已開課的專項課列在「專項課已開課仍未付」',
    items: () => PB.rows('2_報名').filter((r) => str(r['報名狀態']) === '已報名' && str(r['付款期限']) && str(r['付款期限']) < PB.nowText() && m.sigPay(r['報名ID']).left > 0 && targetOpen(r) && !singleStartedOwe(r)),
    row: (r) => {
      const p = m.sigPay(r['報名ID']);
      const s = PB.get('1_學員', r['學員']);
      return row({ t: esc(m.stuName(r['學員'])) + ' <span class="num">未付 ' + money(p.left) + '</span>', s: esc(m.sigTarget(r) + '・期限 ' + fmtDT(r['付款期限'])), r: ui.tel(m.phone(s)) + btn('提醒', 'payRemind', { ids: p.recs.map((x) => x['應收ID']).join(',') }) + btn('收款', 'payAdd', { id: (p.recs.find((x) => m.rec(x['應收ID']).left > 0) || {})['應收ID'] || '' }, 'pri') });
    },
  });
  /**
   * v4.43（業主 11/30）：學員選現場付現金、球敘已結束、場主沒登錄收款（還有未收）→ 客服問場主／學員
   * 只看結束後 60 天內的球敘；補登用「收款」（付款方式選現金、經手人填場主），確定沒來／不收就從學員頁取消或作廢
   */
  const gameEndedMs = (g) => { const d = day(g['日期']); return d ? new Date(d.replace(/-/g, '/') + ' ' + (str(g['結束時間']).slice(0, 5) || '23:59')).getTime() : 0; };
  q({
    id: 'cashMiss', title: '現場付現金・場主沒登錄收款', hint: '學員選了現場付現金，球敘結束後還沒有收款紀錄。先問場主有沒有收到：有收到 → 請場主在收班回報補登，或按「收款」幫他登錄（付款方式選現金）；學員沒來或沒收到 → 聯絡學員',
    items: () => PB.rows('2_報名').filter((r) => {
      if (str(r['報名狀態']) !== '已報名' || !m.isCashPay(r)) return false;
      const g = PB.get('2_球敘場次', r['球敘']);
      if (!g || str(g['狀態']) === '取消') return false;
      const end = gameEndedMs(g);
      return end && end < Date.now() && Date.now() - end < 60 * 86400000 && m.sigPay(r['報名ID']).left > 0;
    }),
    row: (r) => {
      const p = m.sigPay(r['報名ID']);
      const s = PB.get('1_學員', r['學員']);
      const g = PB.get('2_球敘場次', r['球敘']);
      const host = g ? PB.rows('2_場主排班').filter((h) => str(h['球敘']) === str(g['球敘ID'])).map((h) => m.staffName(h['人員'])).filter(Boolean).join('、') : '';
      return row({ t: esc(m.stuName(r['學員'])) + ' <span class="num">未收 ' + money(p.left) + '</span>', s: esc(m.sigTarget(r) + (host ? '・場主 ' + host : '') + (str(r['簽到時間']) ? '・有簽到' : '・沒簽到')), r: ui.tel(m.phone(s)) + btn('收款', 'payAdd', { id: (p.recs.find((x) => m.rec(x['應收ID']).left > 0) || {})['應收ID'] || '' }, 'pri') });
    },
  });
  /**
   * v4.3（11/3）：收通知的人沒加好友 → 列出來給客服私訊／打電話
   * 收通知的人＝學員 OA recipientOf_：本人有 LINE → 本人；沒有 → 有 LINE 的家長（管理人）
   * 遞補後還沒付款的排最前（不知道自己遞補上，期限一到就被釋出）
   */
  const notifyTarget = (sid) => {
    const s = PB.get('1_學員', sid);
    if (!s) return null;
    if (str(s['LINE_userId'])) return { who: s, via: false };
    const gid = str(s['管理人']);
    const g = gid && gid !== str(s['學員ID']) ? PB.get('1_學員', gid) : null;
    return g && str(g['LINE_userId']) ? { who: g, via: true } : { who: s, via: false };
  };
  const promotedUnpaid = (r) => str(r['報名狀態']) === '已報名' && str(r['遞補時間']) && m.sigPay(r['報名ID']).left > 0;
  q({
    id: 'friend', title: '報名了但收通知的人沒加官方帳號好友', hint: '付款、遞補、成團通知都送不到：請用電話或私訊聯繫。「遞補」的優先處理，付款期限一到名額就會釋出',
    items: () => PB.rows('2_報名').filter((r) => {
      if (['已報名', '候補'].indexOf(str(r['報名狀態'])) < 0 || !targetOpen(r)) return false;
      const t = notifyTarget(r['學員']);
      return !!t && t.who['好友狀態'] === false;
    }).sort((a, b) => {
      const pa = promotedUnpaid(a), pb = promotedUnpaid(b);
      if (pa !== pb) return pa ? -1 : 1;
      return pa ? byKey(str(a['付款期限']) || '9', str(b['付款期限']) || '9') : 0;
    }),
    row: (r) => {
      const t = notifyTarget(r['學員']);
      const tag = promotedUnpaid(r) ? ' <span class="badge bad">遞補・待付款' + (str(r['付款期限']) ? '・期限 ' + esc(fmtDT(r['付款期限'])) : '') + '</span>' : str(r['報名狀態']) === '候補' ? ' <span class="badge">候補</span>' : '';
      const sub = m.sigTarget(r) + (t.via ? '・家長 ' + m.stuName(t.who['學員ID']) + ' 沒加好友' : '');
      return row({ act: 'openStu', id: r['學員'], t: esc(m.stuName(r['學員'])) + tag, s: esc(sub), r: ui.tel(m.phone(t.via ? t.who : PB.get('1_學員', r['學員']))) });
    },
  });
  /** v4.3（11/3）：重要通知因「未加好友」沒送出（略過）也列；一般提醒（明日提醒、開放報名…）不列 */
  const KEY_NOTICE = ['候補遞補', '付款提醒', '尾款通知', '開課通知', '開課調整通知', '順延通知', '保留名額通知', '未成班通知', '球敘取消', '球敘未成團', '球敘異動', '場次異動', '補課異動', '逾期釋出'];
  const skippedKey = (n) => str(n['發送結果']) === '略過' && /未加好友/.test(str(n['錯誤訊息'])) && KEY_NOTICE.indexOf(str(n['通知類型'])) >= 0;
  q({
    id: 'fail', title: '通知沒送到（近 7 天）', hint: '發送失敗，或對方沒加好友所以沒送（只列重要通知）：改用電話或私訊；重要通知要確認對方收到。聯絡過或事情已經過了，按「已處理」就不再列（紀錄還在）',
    items: () => PB.rows('9_通知紀錄').filter((n) => (str(n['發送結果']) === '失敗' || skippedKey(n)) && day(n['發送時間']) >= addDays(today(), -7)).sort((a, b) => byKey(str(b['發送時間']), str(a['發送時間']))),
    row: (n) => row({ check: 'fail', checkId: n['通知ID'], act: str(n['對象學員']) ? 'openStu' : '', id: n['對象學員'], t: esc((str(n['對象學員']) ? m.stuName(n['對象學員']) : m.staffName(n['對象人員'])) + '・' + str(n['通知類型'])) + (str(n['發送結果']) === '略過' ? ' <span class="badge warn">沒加好友・未送出</span>' : ''), s: esc(fmtDT(n['發送時間']) + '・' + str(n['官方帳號']) + '・' + str(n['錯誤訊息']).slice(0, 80)), r: (str(n['對象學員']) ? ui.tel(m.phone(PB.get('1_學員', n['對象學員']))) : '') + btn('已處理', 'notifyDone', { id: n['通知ID'] }) }),
    bulk: { label: '勾選的都已處理', act: 'notifyDoneChecked' },
  });
  q({
    id: 'lead', title: '招生待跟進', hint: '只列今天該跟進（下次跟進日已到或沒填）的；全部跟進中的學員請看「學員 → 跟進中」。兩次沒回就停；未成交要寫原因',
    items: () => PB.rows('2_招生跟進').filter((l) => ['已報名', '未成交'].indexOf(str(l['跟進狀態'])) < 0 && (!day(l['下次跟進日期']) || day(l['下次跟進日期']) <= today())),
    row: (l) => row({ act: 'leadEdit', id: l['跟進ID'], t: esc(m.stuName(l['學員'])) + ' <span class="badge">' + esc(l['跟進狀態']) + '</span>', s: esc((day(l['下次跟進日期']) ? '跟進日 ' + fmtD(l['下次跟進日期']) : '未排下次跟進') + (str(l['需求']) ? '・' + str(l['需求']).slice(0, 40) : '')), r: ui.tel(m.phone(PB.get('1_學員', l['學員']))) }),
  });
  q({
    id: 'incident', title: '處理中的異常事件', hint: '補齊紀錄、追後續；結案由管理層處理',
    items: () => PB.rows('4_異常事件').filter((x) => str(x['狀態']) !== '已結案'),
    row: (x) => row({ act: 'incEdit', id: x['事件ID'], t: esc(x['標題']) + ' <span class="badge ' + (/受傷|金流/.test(str(x['類型'])) ? 'bad' : 'warn') + '">' + esc(x['類型']) + '</span>', s: esc(fmtDT(x['發生時間']) + '・' + m.venueName(x['據點']) + '・負責 ' + m.staffName(x['負責人'])) }),
  });
  q({
    id: 'journal', title: '教練未寫課程日誌（30 天內）', hint: '提醒教練填寫；不要代填',
    // v4.28（11/24 Imperfect）：只有期制班需要填寫課程日誌 → 專項課、私人課程（個人課／包班）不列
    items: () => PB.rows('2_上課場次').filter((s) => { const c = PB.get('2_課程班級', s['班級']); return c && !m.isSingle(c) && !m.isPrivate(c) && str(s['場次狀態']) === '已完成' && day(s['日期']) >= addDays(today(), -30) && !(PB.ix.journalBySes[str(s['場次ID'])] || []).length; }),
    row: (s) => row({ act: 'openSes', id: s['場次ID'], t: esc(m.sesLabel(s)), s: esc('教練 ' + m.staffName(s['授課教練'])) }),
  });

  // ================================================================
  // v4.31（11/24 Imperfect 確認改版示意）：待處理分「今天／這週／等回覆」、看自己負責的、每件可標「等回覆／已處理」
  //   tier：today 今天一定要處理（影響學員或明後天的場次）／week 這週內／later 不急的（收在這週最下面）
  //   owner：誰負責（行政客服／主理人／管理層）；「全部」看全部
  //   key：每一件的代號 → 4_待處理標記（QueueMark.gs）；等回覆到提醒時間前放「等回覆」，已處理先收 3 天
  // ================================================================
  const tierSoon = (k) => (day(k) && day(k) <= addDays(today(), 2) ? 'today' : 'week');
  // v4.31：場主請假還沒安排代班（hostleave.js 算好的清單）
  q({
    id: 'hostCover', title: '場主請假、還沒安排代班', hint: '請假的人還排在場上，或據點預設場主請假、這場還沒有場主（系統不會自動排）。也可以到「請假與可排」頁處理',
    items: () => (PB.hostLeaveTodo ? PB.hostLeaveTodo() : []),
    row: (x) => row({ act: 'openGame', id: x.g['球敘ID'], when: fmtD(x.k).replace(/（.）/, '') + '<small>' + esc(m.hm(x.g['開始時間'])) + '</small>',
      t: esc(m.venueName(x.g['據點']) + '・' + m.gameLabel(x.g)), s: esc(m.staffName(x.orig) + ' 請假' + (str(x.off && x.off['原因']) ? '（' + str(x.off['原因']) + '）' : '') + (x.d ? '' : '・這場還沒有場主')),
      r: btn('指派代班', 'hlAssign', { gid: x.g['球敘ID'], duty: x.d ? x.d['排班ID'] : '', orig: x.orig }, 'pri') }),
  });
  // v4.35：教練請假還沒安排代課／停課（hostleave.js 算好的清單）
  q({
    id: 'coachCover', title: '教練請假、還沒安排代課', hint: '請假那天還排他上的課。也可以到「請假與可排」→「教練請假」一次處理',
    items: () => (PB.coachLeaveTodo ? PB.coachLeaveTodo() : []),
    row: (x) => row({ act: 'openSes', id: x.s['場次ID'], when: fmtD(x.k).replace(/（.）/, '') + '<small>' + esc(m.hm(x.s['開始時間'])) + '</small>',
      t: esc(m.venueName(x.s['據點']) + '・' + m.classLabel(PB.get('2_課程班級', x.s['班級']))), s: esc(m.staffName(x.orig) + ' 請假' + (str(x.off && x.off['原因']) ? '（' + str(x.off['原因']) + '）' : '')),
      r: btn('指派代課', 'clAssign', { id: x.s['場次ID'], orig: x.orig }, 'pri') }),
  });
  // v4.46（Imperfect 11/30）：0 人的專項課（開課時名單＋現場報名都沒有人）→ 月結前行政先確認教練費；管理 GAS v1.23 F01 沒確認的不結
  q({
    id: 'coach0', title: '0 人專項課・教練費待確認（月結前）', hint: '開課時沒有人報名、教練也沒登記現場報名。請問教練當天是否有到場、要不要付教練費，確認後月結才會結這堂（照付／改金額／不付）',
    items: () => m.coach0List(),
    row: (s) => row({ act: 'openSes', id: s['場次ID'], when: fmtD(s['日期']).replace(/（.）/, '') + '<small>' + esc(m.hm(s['開始時間'])) + '</small>',
      t: esc(m.venueName(s['據點']) + '・' + m.classLabel(PB.get('2_課程班級', s['班級']))),
      s: esc(['教練 ' + (m.staffName(s['授課教練']) || '未定'), (PB.db.cols['2_上課場次'] || []).indexOf('教練費') >= 0 ? '教練費 ' + money(s['教練費']) : '', str(s['場次狀態']) === '已完成' ? '教練已確認上課' : '教練沒有確認上課'].filter(Boolean).join('・')), // v4.47：營運工作台沒有教練費欄就不顯示
      r: btn('確認教練費', 'coach0Confirm', { id: s['場次ID'] }, 'pri') }),
  });
  // v4.47（Imperfect 11/30）：場主沒簽到（月結只付有簽到的排班）— 11/1 起、球敘已開始、沒取消、學校場地、同場主同據點同一天沒有其他已簽到的排班
  q({
    id: 'hostSign', title: '場主沒簽到（月結前補登）', hint: '場主沒在場主 OA 按「我已到場」，月結就不會付這場場主費。確認他有到 →「補登到場」；沒到 →「沒到」（不付）。球館場地本來就沒有場主費，不列',
    items: () => m.hostSignList(),
    row: (x) => row({ act: 'openGame', id: x.g['球敘ID'], when: fmtD(x.g['日期']).replace(/（.）/, '') + '<small>' + esc(m.hm(x.g['開始時間'])) + '</small>',
      t: esc(m.staffName(x.d['人員']) + '・' + str(x.g['球敘名稱'])), s: esc('沒有簽到'),
      r: btn('補登到場', 'hostSignIn', { duty: x.d['排班ID'] }, 'pri') + btn('沒到', 'hostSignNo', { duty: x.d['排班ID'] }, 'ghost') }),
  });
  const QMETA = {
    hostSign: { tier: () => (new Date().getDate() <= 10 || new Date().getDate() >= 25 ? 'today' : 'week'), owner: '行政客服', key: (x) => x.d['排班ID'] }, // v4.47：月底月初放「今天」
    coach0: { tier: () => (new Date().getDate() <= 10 || new Date().getDate() >= 25 ? 'today' : 'week'), owner: '行政客服', key: (s) => s['場次ID'] }, // v4.46
    hostCover: { tier: (x) => tierSoon(x.k), owner: '行政客服', key: (x) => str(x.g['球敘ID']) + '-' + x.orig },
    coachCover: { tier: (x) => tierSoon(x.k), owner: '行政客服', key: (x) => str(x.s['場次ID']) + '-' + x.orig },
    unformed: { tier: 'today', owner: '行政客服', key: (r) => r['報名ID'] },
    singleOwe: { tier: 'today', owner: '行政客服', key: (r) => r['報名ID'] },
    owe: { tier: 'today', owner: '行政客服', key: (r) => r['報名ID'] },
    cashMiss: { tier: 'today', owner: '行政客服', key: (r) => r['報名ID'] }, // v4.43
    friend: { tier: (r) => (promotedUnpaid(r) ? 'today' : 'week'), owner: '行政客服', key: (r) => r['報名ID'] },
    payMiss: { tier: 'today', owner: '行政客服', key: (p) => p['收款ID'] },
    decide: { tier: 'today', owner: '行政客服', key: (x) => x.c['班級ID'] },
    singleLate: { tier: 'today', owner: '行政客服', key: (x) => x.c['班級ID'] },
    health: { tier: (x) => (str(x['等級']) === '急件' ? 'today' : 'week'), owner: '管理層', key: (x) => str(x['檢查ID']) || str(x['項目']) + '-' + str(x['關聯ID']) },
    pay: { tier: 'week', owner: '主理人', key: (p) => p['收款ID'] },
    refundTodo: { tier: 'week', owner: '行政客服', key: (p) => p['收款ID'] },
    hostDue: { tier: 'week', owner: '主理人', key: (x) => x.who },
    hand: { tier: 'week', owner: '主理人', key: (h) => h['交付ID'] },
    creditTodo: { tier: 'week', owner: '行政客服', key: (r) => r['報名ID'] },
    roll: { tier: 'week', owner: '行政客服', key: (s) => s['場次ID'] },
    makeup: { tier: 'week', owner: '行政客服', key: (a) => a['出缺勤ID'] },
    makeupFull: { tier: 'week', owner: '行政客服', key: (a) => a['出缺勤ID'] },
    task: { tier: (t) => (day(t['Deadline']) && day(t['Deadline']) <= today() ? 'today' : 'week'), owner: '我', key: (t) => t['任務ID'] },
    taskCheck: { tier: 'week', owner: '我', key: (t) => t['任務ID'] },
    draft: { tier: (g) => tierSoon(g['日期']), owner: '行政客服', key: (g) => g['球敘ID'] },
    avail: { tier: (a) => tierSoon(a['日期']), owner: '行政客服', key: (a) => a['可用日ID'] },
    fail: { tier: 'week', owner: '行政客服', key: (n) => n['通知ID'] },
    incident: { tier: 'week', owner: '管理層', key: (x) => x['事件ID'] },
    wait: { tier: 'later', owner: '行政客服', key: (r) => r['報名ID'] },
    lead: { tier: 'later', owner: '行政客服', key: (l) => l['跟進ID'] },
    journal: { tier: 'later', owner: '行政客服', key: (s) => s['場次ID'] },
  };
  // 今天這一層的排序：會影響學員的在前
  const TODAY_ORDER = ['friend', 'owe', 'cashMiss', 'singleOwe', 'unformed', 'hostCover', 'payMiss', 'decide', 'singleLate', 'task', 'draft', 'avail', 'health'];
  Q.forEach((d) => Object.assign(d, QMETA[d.id] || { tier: 'week', owner: '行政客服' }));
  const WHO = [['行政客服', '行政客服'], ['主理人', '主理人'], ['管理層', '管理層'], ['all', '全部']];
  const defaultWho = () => (PB.ws.indexOf('管理層') >= 0 ? 'all' : '行政客服');
  const ownerOk = (d, who) => who === 'all' || d.owner === '我' || d.owner === who;
  // v4.32（11/24）：系統設定可以關掉某一類（招生跟進、課程日誌預設關閉）
  const Q_OFF = { lead: true, journal: true };
  const qOn = (id) => { const r = ((PB.sys || {}).view || {})['ops.q.' + id]; return r ? PB.sysRuleOk(r) : !Q_OFF[id]; };
  PB.queueOn = qOn;
  const QM_TABLE = '4_待處理標記';
  const QM_LOCAL = {}; // 表還沒載入時（第一次標記才建立）先記在這裡
  function marks() {
    const m2 = {};
    PB.rows(QM_TABLE).forEach((r) => { m2[str(r['項目'])] = r; });
    Object.keys(QM_LOCAL).forEach((k) => { if (QM_LOCAL[k]) m2[k] = QM_LOCAL[k]; else delete m2[k]; });
    return m2;
  }
  /** 分好層的待處理：{ today, week, later, wait }；每一件 { d, it, k, mk, flag } */
  function buckets(who) {
    const now = PB.nowText();
    const mk = marks();
    const B = { today: [], week: [], later: [], wait: [], err: [] };
    Q.forEach((d) => {
      if (!ownerOk(d, who) || !qOn(d.id)) return;
      let items = [];
      try { items = d.items(); } catch (e) { B.err.push({ d: d, e: e }); return; }
      items.forEach((it) => {
        let key = '';
        try { key = str(d.key ? d.key(it) : ''); } catch (e) { key = ''; }
        const k = key ? d.id + ':' + key : '';
        const m3 = k ? mk[k] : null;
        let tier = typeof d.tier === 'function' ? d.tier(it) : d.tier;
        let flag = '';
        if (m3) {
          if (str(m3['提醒時間']) > now) { if (str(m3['狀態']) === '等回覆') B.wait.push({ d: d, it: it, k: k, mk: m3 }); return; }
          flag = str(m3['狀態']) === '等回覆' ? 'due' : 'again';
          tier = 'today';
        }
        (B[tier] || B.week).push({ d: d, it: it, k: k, mk: m3, flag: flag });
      });
    });
    B.today.sort((a, b) => ((TODAY_ORDER.indexOf(a.d.id) + 1 || 99) - (TODAY_ORDER.indexOf(b.d.id) + 1 || 99)));
    return B;
  }
  const queueCount = () => { try { return buckets(defaultWho()).today.length; } catch (e) { return 0; } };
  PB.queueBuckets = buckets; // 測試用

  /** 一件：原本的列＋下面一行「等回覆…／已處理」 */
  function qItem(x, inWait) {
    let html = '';
    try { html = x.d.row(x.it); } catch (e) { html = row({ t: '（這一件顯示失敗）', s: esc(e.message || String(e)) }); }
    const m3 = x.mk;
    const note = m3 ? esc(str(m3['備註']) || str(m3['狀態'])) + ' — ' + esc(str(m3['標記人'])) + ' ' + esc(str(m3['標記時間']).slice(5).replace('-', '/')) : '';
    let bar = '';
    if (inWait) bar = '<span class="qm-note">⏳ ' + note + '・' + esc(str(m3['提醒時間']).slice(5).replace('-', '/')) + ' 再提醒</span>' + btn('放回待處理', 'qUndo', { k: x.k }, 'ghost');
    else if (x.k) bar = (x.flag === 'due' ? '<span class="qm-note due">等回覆到期：' + note + '</span>' : x.flag === 'again' ? '<span class="qm-note due">3 天前標過已處理，還沒解決</span>' : '<span class="qm-note"></span>') +
      btn('等回覆…', 'qWait', { k: x.k, t: x.d.title }, 'ghost') + btn('已處理', 'qDone', { k: x.k }, 'ghost');
    return '<div class="qi">' + html + (bar ? '<div class="qm">' + bar + '</div>' : '') + '</div>';
  }
  function qGroups(list, inWait) {
    const order = [];
    const by = {};
    list.forEach((x) => { if (!by[x.d.id]) { by[x.d.id] = []; order.push(x.d); } by[x.d.id].push(x); });
    return order.map((d) => {
      const xs = by[d.id];
      return '<section class="qg grp" data-q="' + d.id + '"><div class="qg-h grp-h"><h2>' + esc(d.title) + '</h2><span class="cnt">' + xs.length + '</span><span class="sp"></span>' + (d.bulk && !inWait ? btn(d.bulk.label, d.bulk.act, {}, '') : '') + '</div>' +
        (d.hint ? '<div class="qg-hint">' + esc(d.hint) + '</div>' : '') +
        '<div class="card list">' + xs.slice(0, 60).map((x) => qItem(x, inWait)).join('') + (xs.length > 60 ? '<div class="empty">另有 ' + (xs.length - 60) + ' 件…</div>' : '') + '</div></section>';
    }).join('');
  }

  const Queue = {
    id: 'queue', label: '待處理', icon: 'inbox', show: isOps, badge: () => queueCount(),
    render(p) {
      const who = WHO.some((w) => w[0] === p.who) ? p.who : defaultWho();
      const tab = ['today', 'week', 'wait', 'all'].indexOf(p.tab) >= 0 ? p.tab : 'today'; // all：全部攤開（測試、找東西用；不在畫面上）
      const B = buckets(who);
      const tabBtn = (id, label, n, cls) => '<button class="chip qtab' + (tab === id ? ' on' : '') + '" data-act="param" data-k="tab" data-v="' + id + '">' + label + '<span class="c ' + (cls || '') + '">' + n + '</span></button>';
      const whoSel = '<select class="btn" data-input="queueWho" aria-label="看誰負責的">' + WHO.map((w) => '<option value="' + w[0] + '"' + (w[0] === who ? ' selected' : '') + '>' + (w[0] === 'all' ? '全部' : w[1] + '負責的') + '</option>').join('') + '</select>';
      const head = '<div class="ptop"><h1>待處理</h1><span class="sp"></span>' + whoSel + '</div>' +
        '<div class="qsum">' + (B.today.length ? '今天還有 <b class="bad-t">' + B.today.length + ' 件</b>要處理' : '今天要處理的都做完了 🎉') + '・這週 ' + (B.week.length + B.later.length) + '・等回覆 ' + B.wait.length + '</div>' +
        '<div class="chips qtabs">' + tabBtn('today', '今天', B.today.length, B.today.length ? 'hot' : '') + tabBtn('week', '這週', B.week.length + B.later.length) + tabBtn('wait', '等回覆', B.wait.length) + '</div>';
      let body = '';
      if (tab === 'today') body = B.today.length ? '<p class="qg-hint" style="margin:4px 2px 10px">會影響學員或明後天的場次，今天要處理掉</p>' + qGroups(B.today) : card(ui.empty('今天要處理的都做完了', '「這週」還有 ' + (B.week.length + B.later.length) + ' 件可以慢慢處理'));
      if (tab === 'week') {
        body = (B.week.length ? qGroups(B.week) : card(ui.empty('這週沒有要處理的', ''))) +
          (B.later.length ? '<details class="qlater"><summary>不急的（' + B.later.length + '）：候補、招生跟進、日誌提醒</summary>' + qGroups(B.later) + '</details>' : '');
      }
      if (tab === 'all') body = qGroups(B.today.concat(B.week, B.later)) + (B.wait.length ? qGroups(B.wait, true) : '');
      if (tab === 'wait') body = B.wait.length ? '<p class="qg-hint" style="margin:4px 2px 10px">已經聯絡過、在等對方；到了提醒時間會回到「今天」</p>' + qGroups(B.wait, true) : card(ui.empty('沒有在等回覆的', '處理到一半在等對方時，按那一件的「等回覆…」'));
      const errs = B.err.length ? '<div class="note bad">有 ' + B.err.length + ' 類清單讀取失敗：' + esc(B.err.map((x) => x.d.title).join('、')) + '</div>' : '';
      return head + errs + body +
        '<div class="qtools">' + btn('新增異常事件', 'incNew', {}, 'ghost', 'plus') + btn('新增任務', 'taskNew', {}, 'ghost', 'plus') + '</div>';
    },
  };
  PB.inputs.queueWho = (v) => PB.setParam('who', v === defaultWho() ? '' : v);
  const qUntil = (opt) => {
    const t = today();
    if (opt === '今晚 20:00') return t + ' 20:00';
    if (opt === '明天早上 09:00') return addDays(t, 1) + ' 09:00';
    if (opt === '2 天後') return addDays(t, 2) + ' 09:00';
    if (opt === '3 天後') return addDays(t, 3) + ' 09:00';
    return addDays(t, 7) + ' 09:00';
  };
  async function qMark(k, state, note, until) {
    const r = await PB.run('queueMark', { key: k, state: state, note: note || '', until: until || '' });
    if (!r) return null;
    if (!PB.has(QM_TABLE)) QM_LOCAL[k] = state ? { 項目: k, 狀態: state, 備註: note || '', 提醒時間: until, 標記人: PB.me.name, 標記時間: PB.nowText() } : null;
    PB.render();
    return r;
  }
  A.qWait = async (d) => {
    const now = PB.nowText().slice(11, 16);
    const whenOpts = (now < '19:00' ? ['今晚 20:00'] : []).concat(['明天早上 09:00', '2 天後', '3 天後', '一週後']);
    const v = await ui.ask('等回覆', esc(d.t || '') + '<br>在等誰、等什麼？時間到會回到「今天」。', { fields: [
      { k: 'why', label: '在等什麼', t: 'enum', req: true, opts: ['已私訊，等對方回', '電話沒接，晚點再打', '等主理人', '等場主', '等教練', '其他'], value: '已私訊，等對方回', chips: true },
      { k: 'note', label: '補充（選填）', t: 'text', placeholder: '例：她說晚上下班轉帳' },
      { k: 'when', label: '什麼時候再提醒我', t: 'enum', req: true, opts: whenOpts, value: whenOpts[0], chips: true },
    ], ok: '放到等回覆' });
    if (!v) return null;
    return qMark(d.k, '等回覆', v.why + (str(v.note) ? '：' + str(v.note) : ''), qUntil(v.when));
  };
  A.qDone = (d) => qMark(d.k, '已處理', '', addDays(today(), 3) + ' ' + PB.nowText().slice(11, 16));
  A.qUndo = (d) => qMark(d.k, '', '', '');

  function targetOpen(r) {
    if (str(r['報名類型']) === '課程') {
      const c = PB.get('2_課程班級', r['班級']);
      return c && ['籌備中', '確定開課', '進行中'].indexOf(str(c['課程狀態'])) >= 0;
    }
    const g = PB.get('2_球敘場次', r['球敘']);
    return g && fut(g['日期']) && ['開放報名', '已額滿'].indexOf(str(g['狀態'])) >= 0;
  }
  function progress(x) {
    const pct = Math.min(100, Math.round((x.paid / x.limit) * 100));
    if (x.single) return '<span class="nowrap" title="已付人數／成班門檻／上限">' + x.paid + '／' + x.min + '／' + x.limit + (x.need ? '・差 ' + x.need : '・可成班') + '</span><div class="bar ' + (x.paid >= x.min ? 'ok' : 'warn') + '" style="width:70px"><i style="width:' + pct + '%"></i></div>';
    return '<span class="nowrap" title="已付首堂／成班門檻／上限">' + x.paid + '／' + x.min + '／' + x.limit + '</span><div class="bar ' + (x.paid >= x.min ? 'ok' : 'warn') + '" style="width:70px"><i style="width:' + pct + '%"></i></div>';
  }


  // ================================================================
  // 課程
  // ================================================================
  const CLASS_GROUPS = { 專項課: 'single', 招生中: ['籌備中', '確定開課'], 進行中: ['進行中'], 已結束: ['已結束'], 未成班: ['未成班', '取消'], 全部: null };
  const Classes = {
    id: 'classes', label: '課程', icon: 'book', show: isOps, nav: false, // v3.8：選單改用「課表」，班級清單從課表頁右上角進來
    render(p) {
      const hasSingle = PB.rows('2_課程班級').some((c) => m.isSingle(c));
      const g = CLASS_GROUPS[p.g] !== undefined ? p.g : hasSingle ? '專項課' : '招生中';
      const v = p.v || '';
      const kw = str(p.q).toLowerCase();
      const rule = CLASS_GROUPS[g];
      if (rule === 'single') return singleList(p, v, kw);
      // 期制班（專項課在「專項課」分頁；全部／已結束／未成班兩種都列）
      let list = PB.rows('2_課程班級').filter((c) => (!rule || rule.indexOf(str(c['課程狀態'])) >= 0) && (g !== '招生中' && g !== '進行中' || !m.isSingle(c)));
      if (v) list = list.filter((c) => str(c['據點']) === v);
      if (kw) list = list.filter((c) => (m.label('2_課程班級', c) + m.staffName(c['主教練'])).toLowerCase().indexOf(kw) >= 0);
      list.sort((a, b) => byKey(day(a['開課日期']) || '9', day(b['開課日期']) || '9'));
      const top = classTop(g, v) +
        '<label class="search">' + PB.icon('search') + '<input placeholder="搜尋班級、教練" value="' + esc(p.q || '') + '" data-input="classSearch"></label></div>';
      const rows = list.map((c) => {
        const x = m.cls(c);
        if (x.single) return singleRow(x);
        return row({ act: 'openClass', id: c['班級ID'], t: esc(m.classLabel(c)) + ' ' + m.classBadge(x.st) + (x.pending ? ' <span class="badge info">排程處理中</span>' : ''), s: esc(m.venueName(c['據點']) + '・' + m.classWhen(c) + '・教練 ' + (m.staffName(c['主教練']) || '未定') + '・' + (x.st === '籌備中' ? '預定開課 ' : '開課 ') + fmtD(c['開課日期'])), r: x.st === '籌備中' ? progress(x) : '<span class="badge">' + x.done + '／' + x.total + ' 堂</span><span class="badge">' + m.stuCount(x) + '</span>' });
      }).join('');
      return top + card(rows || ui.empty('沒有符合的班級'));
    },
  };
  function classTop(g, v) {
    const venues = uniq(PB.rows('2_課程班級').map((c) => str(c['據點'])).filter(Boolean));
    return '<div class="ptop"><h1>課程</h1><span class="sp"></span>' + (PB.forms['2_課程班級'] ? ui.btn('私人課程', 'pvNew', {}, '', 'plus') + ui.btn('新增班級', 'classNew', {}, 'pri', 'plus') : '') + '</div>' +
      '<div class="ptop"><div class="chips">' + Object.keys(CLASS_GROUPS).map((k) => '<button class="chip' + (k === g ? ' on' : '') + '" data-act="param" data-k="g" data-v="' + k + '">' + k + '</button>').join('') + '</div><span class="sp"></span>' +
      '<select data-input="venueFilter" class="btn" style="padding:4px 8px"><option value="">全部據點</option>' + venues.map((id) => '<option value="' + esc(id) + '"' + (id === v ? ' selected' : '') + '>' + esc(m.venueName(id)) + '</option>').join('') + '</select>';
  }
  /** 專項課：依日期分組（今天以後；搜尋時含過去 30 天） */
  function singleList(p, v, kw) {
    const t = today();
    const from = kw ? addDays(t, -30) : t;
    let list = PB.rows('2_課程班級').filter((c) => m.isSingle(c) && day(c['開課日期']) >= from && str(c['課程狀態']) !== '取消');
    if (v) list = list.filter((c) => str(c['據點']) === v);
    if (p.lv) list = list.filter((c) => str(c['程度']) === p.lv);
    if (kw) list = list.filter((c) => (str(c['課程名稱']) + m.venueName(c['據點']) + m.staffName(c['主教練']) + fmtD(c['開課日期'])).toLowerCase().indexOf(kw) >= 0);
    list.sort((a, b) => byKey(day(a['開課日期']) + str(a['開始時間']) + m.venueName(a['據點']), day(b['開課日期']) + str(b['開始時間']) + m.venueName(b['據點'])));
    const lvs = uniq(PB.rows('2_課程班級').filter((c) => m.isSingle(c)).map((c) => str(c['程度'])).filter(Boolean));
    const top = classTop('專項課', v) + '<select data-input="lvFilter" class="btn" style="padding:4px 8px"><option value="">全部程度</option>' + lvs.map((id) => '<option value="' + esc(id) + '"' + (id === p.lv ? ' selected' : '') + '>' + esc(m.levelName(id)) + '</option>').join('') + '</select>' +
      '<label class="search">' + PB.icon('search') + '<input placeholder="搜尋專項、教練、日期" value="' + esc(p.q || '') + '" data-input="classSearch"></label></div>';
    const groups = uniq(list.map((c) => day(c['開課日期']))).map((d) => {
      const cs = list.filter((c) => day(c['開課日期']) === d);
      const xs = cs.map((c) => m.cls(c));
      const formed = xs.filter((x) => ['確定開課', '進行中', '已結束'].indexOf(x.st) >= 0).length;
      return {
        id: d, title: fmtD(d) + (d === t ? '（今天）' : ''), count: cs.length,
        meta: esc(uniq(cs.map((c) => m.venueName(c['據點']))).join('、')) + '・已付 ' + sum(xs, (x) => x.paid) + ' 人' + (formed ? ' <span class="badge ok">成班 ' + formed + '</span>' : ''),
        body: () => card(cs.map((c) => singleRow(m.cls(c))).join('')),
      };
    });
    const view = ui.groups(groups, {}, { key: 'single', menu: false, unit: '堂', forceOpen: !!kw });
    return top + (view || card(ui.empty('沒有專項課', '在「排課」排好後發布')));
  }
  function singleRow(x) {
    const c = x.c;
    return row({ act: 'openClass', id: c['班級ID'], when: m.hm(c['開始時間']) + '<small>' + m.hm(c['結束時間']).slice(0, 5) + '</small>', t: esc(c['課程名稱']) + ' ' + (str(c['程度']) ? '<span class="badge">' + esc(m.levelName(c['程度'])) + '</span> ' : '') + m.classBadge(x.st) + (x.notOpen ? ' <span class="badge">' + esc(fmtDT(x.openAt)) + ' 開放</span>' : '') + (x.pending ? ' <span class="badge info">排程處理中</span>' : '') + (x.late ? ' <span class="badge bad">已過決定時間</span>' : ''), s: esc(m.venueName(c['據點']) + '・' + m.courtName(c['使用場地']) + '・教練 ' + (m.staffName(c['主教練']) || '未定')), r: x.st === '籌備中' ? progress(x) : '<span class="badge">' + m.stuCount(x, x.limit) + '</span>' });
  }
  PB.inputs.lvFilter = (v) => PB.setParam('lv', v);
  A.param = (d) => PB.setParam(d.k, d.v);
  PB.inputs.venueFilter = (v) => PB.setParam('v', v);
  // 搜尋：停止輸入 250ms 後重畫，游標留在搜尋框
  let searchTimer;
  ['classSearch', 'gameSearch', 'stuSearch'].forEach((n) => {
    PB.inputs[n] = (v) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        PB.setParam('q', v);
        const el = document.querySelector('[data-input="' + n + '"]');
        if (el) { el.focus(); el.setSelectionRange(v.length, v.length); }
      }, 250);
    };
  });

  function openClass(id) {
    ui.sheet(() => { const c = PB.get('2_課程班級', id); return c ? m.classLabel(c) : null; }, () => classBody(id), 'class');
  }
  A.openClass = (d) => openClass(d.id);

  function classBody(id) { return classTiles(id) + classBodyMain(id) + classNotify(id); }
  // v4.45：教練 OA v4.21 登記的現場報名（不在名單上的人）：3_應收帳款 報名空白、上課場次＝這堂
  function walkinTxt(ses) {
    if (!ses || !PB.has('3_應收帳款') || (PB.db.cols['3_應收帳款'] || []).indexOf('上課場次') < 0) return '';
    const ars = PB.rows('3_應收帳款').filter((a) => str(a['上課場次']) === str(ses['場次ID']) && !str(a['報名']) && str(a['作廢']).toUpperCase() !== 'TRUE');
    if (!ars.length) return '<span class="mut">沒有</span>';
    const ids = ars.map((a) => str(a['應收ID']));
    const pays = PB.rows('3_收款明細').filter((p) => ids.indexOf(str(p['應收款項'])) >= 0 && ['有誤', '作廢', '退回'].indexOf(str(p['對帳狀態'])) < 0);
    const n = ars.reduce((t, a) => t + num(a['數量']), 0);
    const due = ars.reduce((t, a) => t + num(a['應收金額']), 0);
    const got = pays.reduce((t, p) => t + num(p['金額']), 0);
    return esc(n + ' 人・應收 ' + money(due) + '・實收 ' + money(got)) + (got < due ? ' <span class="badge warn">差 ' + esc(money(due - got)) + '</span>' : '') +
      (pays.some((p) => str(p['對帳狀態']) === '待確認') ? ' <span class="badge info">待確認</span>' : '') +
      '<br><span class="mut">' + esc(pays.map((p) => str(p['付款方式']) + ' ' + money(p['金額']) + '（經手 ' + m.staffName(p['經手人']) + '）').join('、')) + '</span>';
  }
  function classBodyMain(id) {
    const c = PB.get('2_課程班級', id);
    const x = m.cls(c);
    if (x.single) return singleBody(id, x);
    if (m.isPrivate(c)) return privateBody(id, x); // v4.9
    const t = today();
    const isPre = x.st === '籌備中';
    // v4.32（11/24 Imperfect）：成不成班由人自己判斷，不必等到決定日（籌備中、有開課日就能按；早於決定日或人數不足會再確認一次）
    const canAct = isPre && !!day(c['開課日期']) && split(c['上課時段']).length > 0;
    const decideHint = isPre && !canAct ? '請先填好開課日期與上課時段' : '';
    const acts = [];
    if (isPre && PB.forms['2_課程班級']) {
      acts.push(ui.btn('確認成班', 'classAct', { id: id, a: '確認成班' }, 'pri' + (canAct && !x.pending ? '' : '" disabled title="' + esc(decideHint || '排程處理中'))));
      acts.push(ui.btn('順延', 'classAct', { id: id, a: '順延' }, (num(c['順延次數']) >= (PB.cfg.maxPostpone || 1) || x.pending ? '" disabled title="已順延過或處理中' : '')));
      acts.push(ui.btn('未成班', 'classAct', { id: id, a: '未成班' }, 'bad' + (canAct && !x.pending ? '' : '" disabled title="' + esc(decideHint || '排程處理中'))));
      if (str(c['彈性場地'])) acts.push(ui.btn('用彈性場地加開一班', 'copyClass', { id: id }));
    }
    // v3.5：確定開課、還沒上課 → 改回籌備中／取消開課
    if (x.st === '確定開課' && PB.forms['2_課程班級'] && !classStarted(x)) {
      acts.push(ui.btn('改回籌備中', 'classAct', { id: id, a: '改回籌備中' }, (x.pending ? '" disabled title="排程處理中' : '')));
      acts.push(ui.btn('取消開課', 'classAct', { id: id, a: '取消開課' }, 'bad' + (x.pending ? '" disabled title="排程處理中' : '')));
    }
    if (['籌備中', '確定開課', '進行中'].indexOf(x.st) >= 0) acts.push(ui.btn('後台報名', 'sigNew', { type: '課程', target: id }, '', 'plus'));
    acts.push(ui.btn('報名連結', 'copyLink', { type: '課程', id: id }, 'ghost', 'link'));
    if (PB.forms['2_課程班級']) acts.push(ui.btn('編輯', 'classEdit', { id: id }, 'ghost'));
    if (PB.ksOk('class', id)) acts.push(ui.btn('更換種類', 'kindSwap', { t: 'class', id: id }, 'ghost')); // v4.12
    if (PB.has('3_抵用金流水')) acts.push(ui.btn('補償抵用金', 'compGroup', { type: '課程', id: id }, 'ghost')); // v4.28
    if (x.sigs.some(tfCanMove)) acts.push(ui.btn('移班', 'tfGroup', { type: '課程', id: id }, 'ghost')); // v4.33
    if (canDeleteClass(x)) acts.push(ui.btn('刪除班級', 'classDelete', { id: id }, 'bad'));
    const info = kv([
      ['狀態', m.classBadge(x.st) + (x.pending ? ' <span class="badge info">「' + esc(c['開班動作']) + '」排程處理中</span>' : '')],
      ['據點', esc(m.venueName(c['據點']) + '・' + m.courtName(c['使用場地'])) + (str(c['彈性場地']) ? '<br><span class="mut">彈性場地：' + esc(m.courtName(c['彈性場地'])) + '（決定日前保留）</span>' : '')],
      ['時間', esc(m.classWhen(c))],
      [isPre ? '預定開課' : '開課', esc(fmtD(c['開課日期'])) + (isPre ? ' <span class="mut">（學員看不到）・決定日 ' + esc(fmtD(x.decide)) + '</span>' : '') + (day(c['原開課日期']) ? '<br><span class="mut">原開課日 ' + esc(fmtD(c['原開課日期'])) + '（已順延 ' + num(c['順延次數']) + ' 次）</span>' : '')],
      ['結束', esc(fmtD(c['結束日期']))],
      ['教練', esc(m.staffName(c['主教練']) || '未定')],
      ['程度', esc(m.levelName(c['程度']) || '')],
      ['費用', esc(money(c['費用']) + '／' + (str(c['計費方式']) || '期') + '・共 ' + x.total + ' 堂')],
      ['人數', (isPre ? progress(x) + ' <span class="mut">已付首堂／門檻／上限</span>' : esc(x.active.length + ' 人（上限 ' + x.limit + '）')) + (x.wait.length ? ' <span class="badge warn">候補 ' + x.wait.length + '</span>' : '') + (x.hold.length ? ' <span class="badge info">保留 ' + x.hold.length + '</span>' : '')],
      ['進度', isPre ? '' : esc(x.done + '／' + x.total + ' 堂' + (x.next ? '・下一堂 ' + fmtD(x.next['日期']) : ''))],
      ['備註', esc(c['備註'])],
    ]);
    const result = str(c['開班處理結果']) ? '<div class="note' + (/未處理|失敗|不足/.test(str(c['開班處理結果'])) ? ' warn' : '') + '" style="margin-top:8px">系統處理結果：' + esc(c['開班處理結果']) + '</div>' : '';
    const hint = isPre && decideHint ? '<div class="note" style="margin-top:8px">' + esc(decideHint) + '</div>' : '';
    const sigList = (list, label, extra) => list.length ? sec(label, list.length + ' 人') + card(list.map((r) => sigRow(r, extra)).join('')) : '';
    const cancelled = x.sigs.filter((r) => str(r['報名狀態']) === '已取消');
    const ses = x.ses.map((s) => {
      const st = str(s['場次狀態']);
      const att = PB.ix.attBySes[str(s['場次ID'])] || [];
      const lv = att.filter((a) => str(a['狀態']) === '請假').length;
      return row({ act: 'openSes', id: s['場次ID'], when: esc(fmtD(s['日期']).replace(/（.）/, '')) + '<small>週' + wd(s['日期']) + '</small>', t: (m.isMakeupSes(s) ? '期末補課堂 <span class="mut">' + (PB.ix.attBySes[str(s['場次ID'])] || []).filter((a) => str(a['狀態']) === '補課出席').length + ' 人</span> ' : '第 ' + esc(s['第幾堂']) + ' 堂 ') + (st === '預定' ? (day(s['日期']) < t ? '<span class="badge bad">未點名</span>' : '') : '<span class="badge ' + (st === '已完成' ? 'ok' : st === '改期' ? '' : 'bad') + '">' + esc(st === '取消' ? '停課' : st) + '</span>'), s: esc(m.hm(s['開始時間'], s['結束時間']) + '・' + m.courtName(s['使用場地']) + '・教練 ' + (m.staffName(s['授課教練']) || '未排') + (str(s['改期原因']) ? '・改期原因 ' + s['改期原因'] : '')), r: lv ? '<span class="badge warn">請假 ' + lv + '</span>' : '' });
    }).join('');
    return '<div class="acts">' + acts.join('') + '</div>' + info + result + hint +
      sigList(x.active, '已報名', 'class') + sigList(x.hold, '保留中（順延）', 'class') + sigList(x.wait, '候補', 'class') +
      sec('上課場次', x.ses.length + ' 堂') + card(ses || ui.empty(isPre ? '場次產生中（約 ' + PB.cfg.scanMin + ' 分鐘）' : '沒有場次')) +
      (cancelled.length ? '<details style="margin-top:12px"><summary class="mut">已取消 ' + cancelled.length + ' 筆</summary>' + card(cancelled.map((r) => sigRow(r)).join('')) + '</details>' : '');
  }

  /** v3.5：已經開始上課（有已完成／已點名的場次或出缺勤） */
  function classStarted(x) {
    return x.ses.some((s) => str(s['場次狀態']) === '已完成' || str(s['點名確認時間']) || (PB.ix.attBySes[str(s['場次ID'])] || []).length);
  }
  /** v3.3：建錯的班級可以刪（管理層；沒有任何報名、場次沒上過課、沒有出缺勤）— 後端會再檢查一次 */
  function canDeleteClass(x) {
    if (!isMgmt() || !PB.forms['2_課程班級'] || x.sigs.length) return false;
    return !classStarted(x);
  }
  A.classDelete = async (d) => {
    const c = PB.get('2_課程班級', d.id);
    const x = m.cls(c);
    const v = await ui.ask('刪除班級：' + m.classLabel(c), '只用在<b>建錯、根本不存在</b>的班級：班級和 ' + x.ses.length + ' 堂場次會從資料庫刪除，不能復原（日曆事件約 15 分鐘內移除）。<br>真的有開但不開了，請用「未成班」或把課程狀態改成「取消」，紀錄才會保留。', { fields: [{ k: 'note', label: '刪除原因', t: 'text', req: true, hint: '例：誤建，實際沒有這堂課' }], danger: true, ok: '刪除' });
    if (!v) return;
    PB.run('classDelete', { id: d.id, note: v.note });
  };

  /** 單堂專項課詳情：成班進度、決定時間、開放報名時間；沒有順延、請假、補課 */
  function singleBody(id, x) {
    const c = x.c;
    const isPre = x.st === '籌備中';
    const ses = x.ses[0] || null;
    const acts = [];
    const can = !!PB.forms['2_課程班級'];
    if (isPre && can) {
      acts.push(ui.btn('提早確認成班', 'classAct', { id: id, a: '確認成班' }, 'pri' + (x.pending ? '" disabled title="排程處理中' : '')));
      acts.push(ui.btn('未成班（取消這堂）', 'classAct', { id: id, a: '未成班' }, 'bad' + (x.pending ? '" disabled title="排程處理中' : '')));
    }
    if (x.st === '確定開課' && can && !classStarted(x)) acts.push(ui.btn('取消開課', 'classAct', { id: id, a: '取消開課' }, 'bad' + (x.pending ? '" disabled title="排程處理中' : ''))); // v3.5
    if (['籌備中', '確定開課'].indexOf(x.st) >= 0) acts.push(ui.btn('後台報名', 'sigNew', { type: '課程', target: id }, '', 'plus'));
    acts.push(ui.btn('報名連結', 'copyLink', { type: '課程', id: id }, 'ghost', 'link'));
    if (ses) acts.push(ui.btn('場次', 'openSes', { id: ses['場次ID'] }, 'ghost'));
    if (can) acts.push(ui.btn('編輯', 'classEdit', { id: id }, 'ghost'));
    if (PB.ksOk('class', id)) acts.push(ui.btn('更換種類', 'kindSwap', { t: 'class', id: id }, 'ghost')); // v4.12
    if (PB.has('3_抵用金流水')) acts.push(ui.btn('補償抵用金', 'compGroup', { type: '課程', id: id }, 'ghost')); // v4.28
    if (x.sigs.some(tfCanMove)) acts.push(ui.btn('移班', 'tfGroup', { type: '課程', id: id }, 'ghost')); // v4.33
    if (canDeleteClass(x)) acts.push(ui.btn('刪除班級', 'classDelete', { id: id }, 'bad'));
    const spec = PB.get('0_專項', c['專項']);
    const decideTxt = isPre ? (x.late ? '<span class="badge bad">已過 ' + esc(fmtDT(x.decideAt)) + '，排程還沒處理</span>' : x.lateAuto ? esc(fmtDT(x.decideAt)) + ' 開放報名就自動成班（開課前 72 小時內才開放，不看人數）' : esc(fmtDT(x.decideAt)) + ' 系統自動判斷（已付達 ' + x.min + ' 人成班）') : ''; // v4.45
    const info = kv([
      ['狀態', m.classBadge(x.st) + (x.pending ? ' <span class="badge info">「' + esc(c['開班動作']) + '」排程處理中</span>' : '')],
      ['專項', esc(str(c['課程名稱'])) + (spec && str(spec['說明']) ? '<br><span class="mut">' + esc(spec['說明']) + '</span>' : '')],
      ['建議程度', esc(m.levelName(c['程度']) || '不限') + ' <span class="mut">（不擋報名）</span>'],
      ['上課', esc(fmtD(c['開課日期']) + ' ' + m.hm(c['開始時間'], c['結束時間']))],
      ['地點', esc(m.venueName(c['據點']) + '・' + m.courtName(c['使用場地']))],
      ['教練', esc(m.staffName(ses ? ses['授課教練'] : c['主教練']) || '未定') + (can && ses && str(ses['場次狀態']) === '預定' ? ' ' + btn('換教練', 'sesCoach', { id: ses['場次ID'] }, 'ghost') : '')],
      ['費用', esc(money(c['費用']) + '／人（全額）')],
      ['開放報名', x.openAt ? esc(fmtDT(x.openAt)) + (x.notOpen ? ' <span class="badge">學員還看不到</span>' : '') : '立即'],
      ['成班進度', progress(x) + (isPre && x.need ? ' <span class="mut">還差 ' + x.need + ' 人成班</span>' : '') + (x.wait.length ? ' <span class="badge warn">候補 ' + x.wait.length + '</span>' : '')],
      ['決定時間', decideTxt],
      ['現場報名', walkinTxt(ses)], // v4.45：教練在教練 OA 點名時登記
      ['備註', esc(c['備註'])],
    ]);
    const rule = '<div class="note" style="margin-top:8px">' + (isPre ? '成班前學員可在 LINE 取消（未付直接取消、已付轉抵用金）。未成班：學員選改報／抵用金／退款，3 天未回覆轉抵用金。' : '已成班：不退費，可「換人」上課；生病等特殊狀況由客服個別處理。單堂課沒有請假與補課（期制課學員可以補課到專項課）。') + '</div>';
    const result = str(c['開班處理結果']) ? '<div class="note' + (/未處理|失敗|不足/.test(str(c['開班處理結果'])) ? ' warn' : '') + '" style="margin-top:8px">系統處理結果：' + esc(c['開班處理結果']) + '</div>' : '';
    const sigList = (list, label) => list.length ? sec(label, list.length + ' 人') + card(list.map((r) => sigRow(r, 'class')).join('')) : '';
    const cancelled = x.sigs.filter((r) => str(r['報名狀態']) === '已取消');
    // v3.8（10/31）：期制課補課到這堂的學員（不另外收費、佔名額、算成班人數）
    const mks = ses ? (PB.ix.attBySes[str(ses['場次ID'])] || []).filter((a) => str(a['狀態']) === '補課出席' && str(a['補課來源'])) : [];
    const mkList = mks.length ? sec('期制課補課', mks.length + ' 人（不另收費，算成班人數）') + card(mks.map((a) => {
      const lv = PB.get('2_出缺勤', a['補課來源']);
      const from = lv ? PB.get('2_上課場次', lv['上課場次']) : null;
      return row({ act: 'openStu', id: a['學員'], t: esc(m.stuName(a['學員'])) + ' <span class="badge info">補課</span>', s: esc('請假：' + (from ? m.sesLabel(from) : '—')), r: str((ses || {})['場次狀態']) === '預定' ? btn('取消補課', 'makeupCancel', { id: a['出缺勤ID'] }, 'ghost') : '' });
    }).join('')) : '';
    return '<div class="acts">' + acts.join('') + '</div>' + info + result + rule +
      sigList(x.active, '已報名') + mkList + sigList(x.wait, '候補') +
      (cancelled.length ? '<details style="margin-top:12px"><summary class="mut">已取消 ' + cancelled.length + ' 筆</summary>' + card(cancelled.map((r) => sigRow(r)).join('')) + '</details>' : '');
  }

  function sigRow(r, ctx) {
    const st = str(r['報名狀態']);
    const p = m.sigPay(r['報名ID']);
    const s = PB.get('1_學員', r['學員']);
    const b = [];
    if (['已報名', '候補', '保留中'].indexOf(st) >= 0) {
      if (st === '候補') b.push(btn('遞補', 'sigPromote', { id: r['報名ID'] }));
      const single = str(r['報名類型']) === '課程' && m.isSingle(PB.get('2_課程班級', r['班級']));
      const cst = single ? str((PB.get('2_課程班級', r['班級']) || {})['課程狀態']) : '';
      if (tfCanMove(r)) b.push(btn('移班', 'sigTransfer', { id: r['報名ID'] }, 'ghost')); // v4.33：球敘轉球敘、課程轉課程，費用不同也能移
      else if (str(r['報名類型']) === '課程' && (!single || ['籌備中', '未成班'].indexOf(cst) >= 0)) b.push(btn(single ? '改報' : '移班', 'sigMove', { id: r['報名ID'] }, 'ghost'));
      if (st === '已報名') b.push(btn('換人', 'sigSwap', { id: r['報名ID'] }, 'ghost'));
      if (p.left > 0 && st === '已報名') b.push(btn('提醒付款', 'payRemind', { ids: p.recs.map((x) => x['應收ID']).join(',') }, 'ghost'));
      b.push(btn('取消', 'sigCancel', { id: r['報名ID'] }, 'bad'));
    }
    const extra = [num(r['租拍數']) ? (str(r['報名類型']) === '課程' ? '🏓 借球拍 ' : '🏓 租拍 ') + num(r['租拍數']) + ' 支' : '', str(r['報名時間']) ? '報名 ' + fmtDT(r['報名時間']) : '', str(r['代報名人']) ? m.stuName(r['代報名人']) + ' 代報' : '', str(r['來源代碼']) ? '來源 ' + r['來源代碼'] : '', str(r['取消原因']) ? '取消：' + r['取消原因'] + (str(r['學員取消原因']) ? '（' + r['學員取消原因'] + '）' : '') : '', ctx === 'game' && str(r['簽到時間']) ? '已簽到 ' + str(r['簽到時間']).slice(11, 16) : '', st === '已報名' && str(r['付款期限']) && p.left > 0 ? '付款期限 ' + fmtDT(r['付款期限']) : ''].filter(Boolean).join('・');
    return row({ act: 'openStu', id: r['學員'], t: esc(m.stuName(r['學員'])) + (st !== '已報名' ? ' ' + m.sigBadge(st) : '') + ' ' + (st === '候補' ? '' : m.payBadge(p.status)) + (m.isCashPay(r) && p.left > 0 ? ' <span class="badge warn">現場付現金</span>' : '') + (r['是否新人'] === true ? ' <span class="badge brand">新人</span>' : ''), s: (m.phone(s) ? esc(m.phone(s)) + '・' : '') + esc(extra), r: b.join('') });
  }

  A.classNew = () => ui.form('2_課程班級', { onSaved: (id) => id && openClass(id) });
  A.classEdit = (d) => ui.form('2_課程班級', { id: d.id });
  // v4.48（11/30 Imperfect，Tammy 回報）：未成班／取消開課多一個選項「空出的球面」，預設留空 → 排課馬上可以重排（不轉球敘）
  const KEEP_OPTS = ['留空給我重排', '轉成球敘'];
  const keepConfirm = (c0) => Object.assign({}, c0, {
    text: c0.text.replace('場次全部取消、場地轉成球敘草稿', '場次全部取消').replace('<li>場次全部取消、場地轉成球敘草稿</li>', '<li>場次全部取消</li>'),
    fields: [{ k: 'court', label: '空出的球面', t: 'enum', chips: true, req: true, opts: KEEP_OPTS, value: KEEP_OPTS[0], hint: '留空：排課看板上馬上空出來，可以直接重排；轉成球敘：照規則併入同時段球敘或新開一場（約 15 分鐘後）' }],
    toArgs: (v) => ({ keepCourt: v.court !== KEEP_OPTS[1] }),
  });
  A.classAct = async (d) => {
    const c = PB.get('2_課程班級', d.id);
    const x = m.cls(c);
    if (x.single && d.a === '確認成班') {
      return PB.run('classAction', { id: d.id, action: '確認成班' }, { confirm: { title: '提早確認成班：' + m.singleLabel(c), text: '已付 ' + x.paid + ' 人（門檻 ' + x.min + '、上限 ' + x.limit + '）。<br>一般情況系統會在 ' + esc(fmtDT(x.decideAt)) + ' 自動判斷；提早確認只用在例外狀況。<br>確認後學員與教練會收到開課通知，之後取消不退費。', ok: '確認成班' } });
    }
    if (x.single && d.a === '未成班') {
      return PB.run('classAction', { id: d.id, action: '未成班' }, { guard: [{ kind: 'class', id: d.id }], confirm: keepConfirm({ title: '未成班：' + m.singleLabel(c), text: '這堂取消；已付學員會在 LINE 收到「改報其他堂／課程抵用金／退款」，3 天未回覆轉抵用金。', danger: true, ok: '設為未成班' }) });
    }
    // v4.32：決定日之前、或已付人數未達門檻也能按，先把狀況講清楚
    const early = !x.single && x.decide && today() < x.decide ? '<div class="note warn" style="margin-bottom:8px">還沒到決定日 ' + esc(fmtD(x.decide)) + '：提早' + (d.a === '未成班' ? '決定不開' : '確認成班') + '。</div>' : '';
    const short = d.a === '確認成班' && x.paid < x.min ? '<div class="note warn" style="margin-bottom:8px"><b>已付首堂 ' + x.paid + ' 人，未達門檻 ' + x.min + ' 人</b>，仍要開班。</div>' : '';
    if (d.a === '確認成班') {
      return PB.run('classAction', { id: d.id, action: '確認成班' }, { confirm: { title: '確認成班：' + m.classLabel(c), text: early + short + '已付首堂 ' + x.paid + ' 人（門檻 ' + x.min + '、上限 ' + x.limit + '）。<br>系統會開尾款、入帳堂數、把彈性場地轉成球敘草稿，並通知學員開課。還沒額滿時學員仍可報名到上限（付全額）。<br><b>請先確認開課日期、教練、場地都已定案。</b>', ok: '確認成班' } });
    }
    if (d.a === '未成班') {
      return PB.run('classAction', { id: d.id, action: '未成班' }, { guard: [{ kind: 'class', id: d.id }], confirm: keepConfirm({ title: '未成班：' + m.classLabel(c), text: early + '場次全部取消、場地轉成球敘草稿；已付學員會在 LINE 收到「順延／轉班／退款」三選項。', danger: true, ok: '設為未成班' }) });
    }
    // v3.5：確定開課 → 改回籌備中／取消開課（取消開課＝開班動作「未成班」）
    if (d.a === '改回籌備中') {
      return PB.run('classAction', { id: d.id, action: '改回籌備中' }, { confirm: { title: '改回籌備中：' + m.classLabel(c), text: '用在開課要延後、要重新招生的情況。<ul style="margin:6px 0 0;padding-left:18px"><li>報名、已付的款項、上課場次都保留</li><li>還沒付的尾款作廢、已入帳的堂數沖回（之後再確認成班會重新開立、入帳）</li><li>學員與教練會收到「開課時間調整」通知</li><li>彈性場地如果已經轉成球敘草稿，不會還原</li></ul>', ok: '改回籌備中' } });
    }
    if (d.a === '取消開課') {
      const txt = x.single ? '這一堂取消；已付學員會在 LINE 收到「改報其他堂／課程抵用金／退款」，3 天未回覆轉抵用金。教練會收到通知。'
        : '這一期不開了：<ul style="margin:6px 0 0;padding-left:18px"><li>場次全部取消、場地轉成球敘草稿</li><li>還沒付的尾款作廢、已入帳的堂數沖回</li><li>已付款的學員在 LINE 選「順延／轉班／退款」；沒付款的報名直接取消</li><li>學員與教練會收到「課程取消」通知</li></ul>';
      return PB.run('classAction', { id: d.id, action: '未成班' }, { guard: [{ kind: 'class', id: d.id }], confirm: keepConfirm({ title: '取消開課：' + (x.single ? m.singleLabel(c) : m.classLabel(c)), text: txt, danger: true, ok: '取消開課' }) });
    }
    const v = await ui.ask('順延：' + m.classLabel(c), '最多順延 1 次；已報名的學員自動帶到新日期並收到通知。', { fields: [{ k: 'date', label: '順延到', t: 'date', req: true, hint: '要是上課時段的「可用」日' }], ok: '順延' });
    if (v) PB.run('classAction', { id: d.id, action: '順延', date: v.date });
  };
  // v4.18：加開的班和原班同時段 → 一定要另外選主教練（伺服器檢查請假、撞課、可排時間）
  A.copyClass = async (d) => {
    const c = PB.get('2_課程班級', d.id);
    const list = coaches().filter((x) => x.v !== str(c['主教練']));
    const v = await ui.ask('用彈性場地加開一班', '會複製一個籌備中班級（使用原班的彈性場地），原班的彈性場地清空。加開的班和原班同一個時段，主教練要另外選一位。', {
      fields: [{ k: 'coach', label: '加開班的主教練', t: 'enum', req: true, opts: list.map((x) => x.l), hint: '目前原班：' + (m.staffName(c['主教練']) || '未排') }], ok: '加開' });
    if (!v) return;
    const pick = list.find((x) => x.l === v.coach);
    if (!pick) return;
    const r = await PB.run('copyClass', { id: d.id, coach: pick.v });
    if (r && r.data && r.data.id) openClass(r.data.id);
  };
  A.copyLink = async (d) => {
    const v = await ui.ask('複製報名連結', '學員點連結可直接報名，不必先加好友。來源碼會記在報名紀錄上。', { fields: [{ k: 'src', label: '來源碼（選填）', t: 'text', value: PB.LS.get('pb:src') || '', hint: '小寫英數與底線，例如 line_post_1026；私訊給個人可留空' }], ok: '複製' });
    if (!v) return;
    const src = str(v.src).toLowerCase();
    if (src && !/^[a-z0-9_]+$/.test(src)) return ui.toast('來源碼只能用小寫英文、數字、底線', 'bad');
    PB.LS.set('pb:src', src);
    PB.copy(m.signupUrl(d.type, d.id, src), '報名連結');
  };

  // ================================================================
  // v4.9（11/8）私人課程：包班、個人課
  //   先在 LINE 談好，客服一次登記：班級＋場次＋學員＋帳單＋已收款（後端 Private.gs privateCreate）
  //   私人課程不公開、不催繳、不自動取消；詳情頁：加一堂、加人、退出、帳單收款／改金額
  // ================================================================
  const PV = { calc: null };
  const hmOf = (t) => m.hm(t).slice(0, 5);
  const minOf = (t) => { const x = str(t).match(/(\d{1,2}):(\d{2})/); return x ? +x[1] * 60 + +x[2] : null; };
  const endMin = (t) => (minOf(t) === 23 * 60 + 59 ? 1440 : minOf(t));
  const mdw = (d) => +d.slice(5, 7) + '/' + +d.slice(8, 10) + '（' + wd(d) + '）';
  /** 與後端 privateCalc_ 相同 */
  PV.calc = (s, lessons) => {
    const n = Math.max(1, s.students.length);
    const fee = num(s.fee);
    const per = s.feeUnit === 'group' ? fee / n : fee;
    const ex = s.extras.filter((e) => num(e.amount) > 0);
    const exL = ex.filter((e) => e.per !== 'once').reduce((a, e) => a + num(e.amount), 0);
    const exO = ex.filter((e) => e.per === 'once').reduce((a, e) => a + num(e.amount), 0);
    const lesson = per * n + exL;
    const xr = 0; // v4.16：包班／個人課的場地費（含額外租借）改由伺服器依合作方案算，建立前確認
    const vf = num(s.vfTotal); // v4.16：預覽得到的學校場地費
    const total = Math.round(lesson * lessons + exO + xr + vf);
    return { n: n, per: per, exL: exL, exO: exO, xr: xr, vf: vf, lesson: lesson, total: total, perPerson: Math.round(total / n) };
  };
  // v4.16（11/12）個人課：上課費依人數自動帶入（每小時整組 × 上課時數）；學校租約內場地費每段 850 預覽
  //   其他場地（球館代收代付、比例分潤不收）由伺服器依據點當天的合作方案算，建立前列出來確認
  const PVC = () => (PB.cfg && PB.cfg.pv) || { schoolFee: 850, schoolHours: 2, price: { 1: 1500, 2: 1500, 3: 1700, 4: 1900 } };
  const venueKind = (vid) => { const v = PB.get('1_據點', vid) || {}; const k = str(v['據點類別']); return k || (/國小|國中|高中|大學|科大|學校|中學/.test(str(v['據點名稱'])) ? '學校' : '球館'); };
  PV.hours = (start, end) => (start && end && minOf(start) !== null && endMin(end) > minOf(start) ? Math.round((endMin(end) - minOf(start)) / 30) / 2 : 0);
  PV.unitPrice = (n) => num((PVC().price || {})[Math.min(4, Math.max(1, n))]);
  PV.autoFee = (n, h) => { const u = PV.unitPrice(n); return u && h ? Math.round(u * h) : ''; };
  /** v4.16：包場球敘預設收費＝該據點類別的一般球敘每人價 */
  PV.gatherPrice = (vid) => {
    const t = PB.rows('0_球敘類型').find((x) => str(x['類型名稱']) === '一般球敘') || PB.rows('0_球敘類型').find((x) => /一般/.test(str(x['類型名稱'])));
    return t ? num(venueKind(vid) === '學校' ? t['學校費用'] : t['球館費用']) : 0;
  };
  PV.school = (h) => { const c = PVC(); const per = num(c.schoolHours) || 2; const units = Math.max(1, Math.ceil(h / per - 1e-9)); return { units: units, per: per, fee: units * num(c.schoolFee) }; };
  /** 據點裡可上課的時段（用途含課程、使用中） */
  const pvSlots = (venue) => PB.rows('1_據點_時段').filter((s) => str(s['據點']) === venue && str(s['狀態']) !== '停用' && split(s['用途']).indexOf('課程') >= 0)
    .sort((a, b) => byKey('日一二三四五六'.indexOf(str(a['星期']).replace(/^(星期|週)/, '').charAt(0)) + hmOf(a['開始時間']), '日一二三四五六'.indexOf(str(b['星期']).replace(/^(星期|週)/, '').charAt(0)) + hmOf(b['開始時間'])));
  const slotLabel = (s) => '週' + str(s['星期']).replace(/^(星期|週)/, '').charAt(0) + ' ' + hmOf(s['開始時間']) + '–' + hmOf(s['結束時間']) + '・' + split(s['使用場地']).map((c) => m.courtName(c)).join('、');
  /** 這一面、這段時間在某天被誰佔用（課程場次、球敘）；skipClass＝自己這班 */
  function pvBusy(day0, start, end, court, skipClass) {
    const ov = (s1, e1) => minOf(start) < endMin(e1) && minOf(s1) < endMin(end);
    const occEnd = (s) => (str(s['場地保留至']) && endMin(s['場地保留至']) > endMin(s['結束時間']) ? s['場地保留至'] : s['結束時間']); // v4.16：學校場地送的時間也佔場
    const ses = PB.rows('2_上課場次').find((s) => day(s['日期']) === day0 && str(s['使用場地']) === court && ['取消', '改期'].indexOf(str(s['場次狀態'])) < 0 && str(s['班級']) !== str(skipClass) && ov(s['開始時間'], occEnd(s)));
    if (ses) return '已有課程';
    const g = PB.rows('2_球敘場次').find((x) => day(x['日期']) === day0 && str(x['狀態']) !== '取消' && split(x['使用場地']).indexOf(court) >= 0 && ov(x['開始時間'], x['結束時間']));
    return g ? '已有球敘' : '';
  }
  /** 可選的上課日：這個時段的可用日（前 30 天～後 180 天），標出被佔用的 */
  function pvDays(slotId, court, start, end, skipClass) {
    const t = today();
    return PB.rows('1_據點_可用日').filter((a) => str(a['時段']) === slotId && str(a['狀態']) === '可用')
      .map((a) => day(a['日期'])).filter((d) => d >= addDays(t, -30) && d <= addDays(t, 180)).sort()
      .filter((d, i, arr) => arr.indexOf(d) === i)
      .map((d) => ({ d: d, busy: court && start && end ? pvBusy(d, start, end, court, skipClass) : '' }));
  }
  const stuLabel = (r) => str(r['姓名']) + (str(r['電話']) ? '・' + str(r['電話']) : '') + (str(r['LINE顯示名稱']) && str(r['LINE顯示名稱']) !== str(r['姓名']) ? '（' + str(r['LINE顯示名稱']) + '）' : '');

  // ---------------- v4.14（11/11）包場球敘：一位聯絡人包下幾面（後端 Charter.gs charterCreate／charterAddGame） ----------------
  const CH = {};
  /** 每支球拍的租金：看已有的報名（租拍費 ÷ 租拍數），沒有就 50（後端以 RACKET_FEE 為準） */
  CH.rkFee = () => { const r = PB.rows('2_報名').find((x) => num(x['租拍數']) > 0 && num(x['租拍費']) > 0); return r ? Math.round(num(r['租拍費']) / num(r['租拍數'])) : 50; };
  /** 與後端 charterCalc_ 相同 */
  CH.calc = (s, games) => {
    const fee = num(s.fee);
    const base = s.cUnit === 'court' ? fee * Math.max(1, s.courts.length) : fee;
    const ex = s.extras.filter((e) => num(e.amount) > 0);
    const exG = ex.filter((e) => e.per !== 'once').reduce((a, e) => a + num(e.amount), 0);
    const exO = ex.filter((e) => e.per === 'once').reduce((a, e) => a + num(e.amount), 0);
    const racket = Math.max(0, Math.floor(num(s.rackets))) * CH.rkFee();
    const perGame = Math.round(base + exG + racket);
    const xr = num(s.extraFee) * (s.xrN || 0); // v4.14：額外租借場地費（代收代付）
    return { base: base, exG: exG, exO: exO, racket: racket, xr: xr, perGame: perGame, total: Math.round(perGame * games + exO + xr) };
  };
  /** 包場可用的時段：用途含球敘或課程 */
  CH.slots = (venue) => PB.rows('1_據點_時段').filter((x) => str(x['據點']) === venue && str(x['狀態']) !== '停用' && split(x['用途']).some((u) => u === '球敘' || u === '課程'))
    .sort((a, b) => byKey('日一二三四五六'.indexOf(str(a['星期']).replace(/^(星期|週)/, '').charAt(0)) + hmOf(a['開始時間']), '日一二三四五六'.indexOf(str(b['星期']).replace(/^(星期|週)/, '').charAt(0)) + hmOf(b['開始時間'])));
  /** 這天這段時間：選的幾面誰佔用了 */
  CH.busy = (d, start, end, courts) => courts.map((c) => { const b = pvBusy(d, start, end, c); return b ? m.courtName(c) + b : ''; }).filter(Boolean).join('、');
  /** 同據點同時段的球敘（不含取消、草稿） */
  CH.overlap = (venue, d, start, end) => PB.rows('2_球敘場次').filter((o) => str(o['據點']) === venue && day(o['日期']) === d && ['取消', '草稿'].indexOf(str(o['狀態'])) < 0 &&
    minOf(start) < endMin(o['結束時間']) && minOf(o['開始時間']) < endMin(end));
  /** 球拍還能租幾支（null＝不限）；同時段其他球敘共用 */
  CH.rkLeft = (venue, d, start, end) => {
    const v = PB.get('1_據點', venue) || {};
    if (str(v['可租球拍數']) === '') return null;
    const ids = CH.overlap(venue, d, start, end).map((o) => str(o['球敘ID']));
    const used = PB.rows('2_報名').filter((r) => ids.indexOf(str(r['球敘'])) >= 0 && ['已報名', '候補', '現場待確認'].indexOf(str(r['報名狀態'])) >= 0).reduce((a, r) => a + num(r['租拍數']), 0);
    return Math.max(0, num(v['可租球拍數']) - used);
  };
  /** 預設場主：同時段已排場主的球敘 → 那位；否則據點場主 */
  CH.host = (venue, d, start, end) => {
    const g = CH.overlap(venue, d, start, end).find((o) => !m.isCharter(o) && (PB.ix.dutyByGame[str(o['球敘ID'])] || []).some((x) => str(x['人員'])));
    if (g) return { id: str((PB.ix.dutyByGame[str(g['球敘ID'])] || []).find((x) => str(x['人員']))['人員']), why: '同時段球敘的場主' };
    const h = split((PB.get('1_據點', venue) || {})['場主'])[0] || '';
    return { id: h, why: h ? '據點場主' : '' };
  };
  CH.staff = () => PB.rows('1_人員').filter((p) => !str(p['在職狀態']) || str(p['在職狀態']) === '在職').map((p) => ({ v: str(p['人員ID']), l: str(p['姓名']) })).sort((a, b) => a.l.localeCompare(b.l, 'zh-Hant'));

  // ---------------- v4.14（11/11）先選據點＋日期 → 列出租約內可用的時段／球面；也可以勾「非租約／額外租借（代收代付）」 ----------------
  const XR = {};
  XR.courts = (venue) => PB.rows('1_據點_場地').filter((c) => str(c['據點']) === venue && str(c['狀態']) !== '停用').map((c) => str(c['場地ID']));
  /** 這天這個據點「可用」的時段（用途符合） */
  XR.slotsOn = (venue, d, uses) => PB.rows('1_據點_可用日').filter((a) => day(a['日期']) === d && str(a['狀態']) === '可用').map((a) => PB.get('1_據點_時段', a['時段']))
    .filter((sl, i, arr) => sl && arr.indexOf(sl) === i && str(sl['據點']) === venue && str(sl['狀態']) !== '停用' && split(sl['用途']).some((u) => uses.indexOf(u) >= 0));
  /** 涵蓋這幾面、這段時間的租約時段（沒有＝不在租約） */
  XR.lease = (venue, d, courts, start, end, uses) => (courts.length && start && end ? XR.slotsOn(venue, d, uses).find((sl) => courts.every((c) => split(sl['使用場地']).indexOf(c) >= 0) &&
    minOf(sl['開始時間']) <= minOf(start) && endMin(sl['結束時間']) >= endMin(end)) || null : null);
  /** 有租約可用日的日期（月曆標記） */
  XR.leaseDays = (venue, uses) => {
    const ids = PB.rows('1_據點_時段').filter((sl) => str(sl['據點']) === venue && str(sl['狀態']) !== '停用' && split(sl['用途']).some((u) => uses.indexOf(u) >= 0)).map((sl) => str(sl['時段ID']));
    const out = {};
    PB.rows('1_據點_可用日').forEach((a) => { if (str(a['狀態']) === '可用' && ids.indexOf(str(a['時段'])) >= 0) out[day(a['日期'])] = true; });
    return out;
  };
  XR.venues = () => PB.rows('1_據點').filter((v) => ['停止合作', '停用'].indexOf(str(v['狀態'])) < 0 && XR.courts(str(v['據點ID'])).length)
    .sort((a, b) => str(a['據點名稱']).localeCompare(str(b['據點名稱']), 'zh-Hant'));
  /** 加一堂／加一場：可選的日期（租約內）＋額外租借欄位 */
  XR.askFields = (opts, unit) => [
    { k: 'mode', label: '場地', t: 'enum', opts: opts.length ? ['租約內的日子', '非租約／額外租借（代收代付）'] : ['非租約／額外租借（代收代付）'], value: opts.length ? '租約內的日子' : '非租約／額外租借（代收代付）' },
    { k: 'date', label: '日期', t: 'enum', opts: opts.map((o) => o.l), value: opts[0] ? opts[0].l : '', when: { mode: ['租約內的日子'] }, hint: '只列這幾面這個時間還空著、已租到的日子' },
    { k: 'xdate', label: '日期', t: 'date', when: { mode: ['非租約／額外租借（代收代付）'] }, hint: '任何日期；同一面同時間已有課或球敘會擋' },
    { k: 'xfee', label: '場地費（' + unit + '，代收代付）', t: 'money', when: { mode: ['非租約／額外租借（代收代付）'] }, hint: '算進這' + unit.slice(1) + '的帳單與場地成本，並建一筆應付場租' },
  ];
  XR.pick = (v, opts) => {
    if (/^非租約/.test(v.mode)) return { date: v.xdate, extra: true, extraFee: v.xfee === '' || v.xfee === undefined || v.xfee === null ? '' : num(v.xfee) }; // v4.16：空白＝個人課依合作方案自動算
    const o = opts.find((y) => y.l === v.date);
    return { date: o ? o.d : '', extra: false };
  };

  A.pvNew = (d0) => {
    const s = {
      kind: d0 && d0.kind === '包場球敘' ? '包場球敘' : '包班', name: '', venue: '', slot: '', court: '', start: '', end: '', coach: '', dates: [],
      students: [], contact: '', payMode: 'contact', billMode: 'all', fee: '', feeUnit: 'person', extras: [], payments: [], note: '', notify: true,
      courts: [], people: '', rackets: '0', hostMode: 'yes', hostId: '', cBill: 'all', cUnit: 'game', // v4.14：包場球敘
      cal: today().slice(0, 7), extra: false, extraFee: '', xrN: 0, // v4.14：月曆、額外租借
      feeAuto: true, vfTotal: 0, vfSchool: 0, vfOther: 0, // v4.16：個人課上課費自動帶入、學校場地費預覽
    };
    const venues = XR.venues();
    const seg = (key, opts) => '<span class="seg">' + opts.map((o) => '<button type="button" class="chip' + (s[key] === o[0] ? ' on' : '') + '" data-pv="set" data-k="' + key + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>').join('') + '</span>';
    const fld = (label, inner, hint) => '<div class="fld"><label>' + label + '</label>' + inner + (hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>';
    const sel = (key, opts, blank) => '<select data-pv="val" data-k="' + key + '">' + (blank ? '<option value="">' + esc(blank) + '</option>' : '') + opts.map((o) => '<option value="' + esc(o.v) + '"' + (str(s[key]) === str(o.v) ? ' selected' : '') + '>' + esc(o.l) + '</option>').join('') + '</select>';
    const stuList = () => PB.rows('1_學員').filter((r) => !str(r['合併至']));
    // ---- v4.14：據點＋日期 → 時段／球面（課程、包場共用） ----
    const isCh = () => s.kind === '包場球敘';
    const uses = () => (isCh() ? ['球敘', '課程'] : ['課程']);
    const selCourts = () => (isCh() ? s.courts : s.court ? [s.court] : []);
    const busyOf = (d) => (selCourts().length && s.start && s.end ? (isCh() ? CH.busy(d, s.start, s.end, s.courts) : pvBusy(d, s.start, s.end, s.court)) : '');
    const leaseOf = (d) => XR.lease(s.venue, d, selCourts(), s.start, s.end, uses());
    /** 額外租借的天數（不在租約、沒被佔用） */
    const xrCount = () => (s.extra ? s.dates.filter((d) => !busyOf(d) && !leaseOf(d)).length : 0);
    /** v4.16：個人課 — 學校租約內的堂數與場地費預覽；其他堂數（伺服器依合作方案算）；上課費自動帶入 */
    const pvPrep = () => {
      s.vfTotal = 0; s.vfSchool = 0; s.vfOther = 0;
      const h = PV.hours(s.start, s.end);
      if (isCh()) { // 包場球敘：收費＝一般球敘每人價 × 人數；學校不另收場地費，球館代收代付（伺服器算）
        if (s.feeAuto !== false && s.venue && num(s.people) > 0 && PV.gatherPrice(s.venue)) { s.fee = String(PV.gatherPrice(s.venue) * num(s.people)); s.cUnit = 'game'; }
        if (s.venue && s.courts.length && h) s.dates.forEach((d) => { if (!busyOf(d) && !(leaseOf(d) && venueKind(s.venue) === '學校')) s.vfOther++; });
        return;
      }
      if (s.kind === '個人課' && s.feeAuto !== false) { const f = PV.autoFee(s.students.length || 1, h); if (f !== '') { s.fee = String(f); s.feeUnit = 'group'; } } // 包班每案不同，不自動算
      if (!s.venue || !s.court || !h) return;
      s.dates.forEach((d) => {
        if (busyOf(d)) return;
        if (leaseOf(d) && venueKind(s.venue) === '學校') { s.vfSchool++; s.vfTotal += PV.school(h).fee; } else s.vfOther++;
      });
    };
    const calcNow = () => { s.xrN = xrCount(); pvPrep(); return isCh() ? CH.calc(s, Math.max(1, s.dates.length)) : PV.calc(s, Math.max(1, s.dates.length)); };
    function calHtml() {
      const ym = s.cal;
      const y = +ym.slice(0, 4);
      const mo = +ym.slice(5, 7);
      const first = new Date(y, mo - 1, 1).getDay();
      const n = new Date(y, mo, 0).getDate();
      const lease = XR.leaseDays(s.venue, uses());
      const t = today();
      let cells = '日一二三四五六'.split('').map((w) => '<span class="pv-cw">' + w + '</span>').join('');
      for (let i = 0; i < first; i++) cells += '<span></span>';
      for (let i = 1; i <= n; i++) {
        const k = ym + '-' + String(i).padStart(2, '0');
        const on = s.dates.indexOf(k) >= 0;
        cells += '<button type="button" class="pv-cd' + (on ? ' on' : '') + (lease[k] ? ' l' : '') + (k === t ? ' t' : '') + '" data-pv="day" data-v="' + k + '"' + (k < t && !on ? ' disabled' : '') + '>' + i + '</button>';
      }
      return '<div class="pv-cal"><div class="pv-cn"><button type="button" class="icon-btn" data-pv="cal" data-v="-1" aria-label="上個月">‹</button><b>' + y + ' 年 ' + mo + ' 月</b><button type="button" class="icon-btn" data-pv="cal" data-v="1" aria-label="下個月">›</button></div>' +
        '<div class="pv-cg">' + cells + '</div><div class="hint"><span class="pv-dot"></span> 有租約可用日・可以跨月、任意日期多選</div></div>';
    }
    function placeHtml() {
      let h = fld('據點', sel('venue', venues.map((v) => ({ v: v['據點ID'], l: v['據點名稱'] })), '選據點'));
      if (!s.venue) return h;
      h += fld((isCh() ? '日期' : '上課日期') + ' <span class="mut">已選 ' + s.dates.length + (isCh() ? ' 場' : ' 堂') + '</span>', calHtml(), isCh() ? '一個日期＝一場' : '');
      if (!s.dates.length) return h + '<div class="hint">選好日期後，下面列出那幾天租約內可用的時段與球面</div>';
      // 租約內可用的時段（選的日期中有幾天可用）
      const cnt = {};
      s.dates.forEach((d) => XR.slotsOn(s.venue, d, uses()).forEach((sl) => { const k = str(sl['時段ID']); cnt[k] = (cnt[k] || 0) + 1; }));
      const sls = Object.keys(cnt).map((k) => PB.get('1_據點_時段', k)).filter(Boolean)
        .sort((a, b) => byKey(cnt[str(b['時段ID'])] + '', cnt[str(a['時段ID'])] + '') || byKey(hmOf(a['開始時間']), hmOf(b['開始時間'])));
      h += fld('租約內可用 <span class="mut">點一下帶入時間' + (isCh() ? '' : '與球面') + '</span>', sls.length ? '<div class="chips pv-sl">' + sls.map((sl) => {
        const on = s.start === hmOf(sl['開始時間']) && endMin(s.end) === endMin(sl['結束時間']) && selCourts().every((c) => split(sl['使用場地']).indexOf(c) >= 0) && selCourts().length;
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-pv="pick" data-v="' + esc(str(sl['時段ID'])) + '">' + esc(slotLabel(sl)) + '<span class="c">' + cnt[str(sl['時段ID'])] + '/' + s.dates.length + ' 天</span></button>';
      }).join('') + '</div>' : '<div class="note warn">選的日期都沒有租約可用日：要用請勾下面的「非租約／額外租借」</div>');
      // 時間
      h += fld(isCh() ? '時間' : '上課時間', '<span class="pv-time">' + PB.tmInput('data-pv="val" data-k="start"', s.start) + ' – ' + PB.tmInput('data-pv="val" data-k="end"', s.end) + '</span>', '24 小時制，直接打數字：1900＝19:00；上到半夜 12 點填 24:00'); // v4.15
      // 球面：據點全部球面
      const all = XR.courts(s.venue);
      h += fld((isCh() ? '包哪幾面' : '球面') + (isCh() ? ' <span class="mut">已選 ' + s.courts.length + ' 面</span>' : ''), '<div class="chips">' + all.map((c) => {
        const on = selCourts().indexOf(c) >= 0;
        const leaseN = s.start && s.end ? s.dates.filter((d) => XR.lease(s.venue, d, [c], s.start, s.end, uses())).length : 0;
        const busyN = s.start && s.end ? s.dates.filter((d) => pvBusy(d, s.start, s.end, c)).length : 0;
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-pv="' + (isCh() ? 'court' : 'court1') + '" data-v="' + esc(c) + '">' + esc(m.courtName(c)) +
          (s.start && s.end ? '<span class="c">' + (leaseN ? '租約 ' + leaseN + '/' + s.dates.length : '非租約') + (busyN ? '・佔用 ' + busyN : '') + '</span>' : '') + '</button>';
      }).join('') + '</div>', isCh() ? '同時段其他面照常開球敘' : '');
      // 每天檢查
      if (selCourts().length && s.start && s.end) {
        let bad = 0;
        let off = 0;
        const rows = s.dates.map((d) => {
          const b = busyOf(d);
          const l = leaseOf(d);
          if (b) bad++;
          else if (!l) off++;
          return '<span class="pv-dk">' + mdw(d) + ' ' + (b ? '<span class="badge bad">' + esc(b) + '</span>' : l ? '<span class="badge ok">租約</span>' : s.extra ? '<span class="badge info">額外租借</span>' : '<span class="badge warn">不在租約</span>') + '</span>';
        }).join('');
        h += '<div class="pv-dks">' + rows + '</div>' + (bad ? '<div class="note warn">' + bad + ' 天這' + (isCh() ? '幾' : '一') + '面這段時間已被佔用：請取消那天或換球面／時間</div>' : '');
        h += '<label class="pv-chk"><input type="checkbox" data-pv="extra"' + (s.extra ? ' checked' : '') + '> 非租約／額外租借（代收代付）' + (off && !s.extra ? ' <span class="badge warn">' + off + ' 天需要勾選</span>' : '') + '</label>';
        if (s.extra) h += fld('場地費 <span class="mut">每' + (isCh() ? '場' : '堂') + '・只算額外租借的 ' + xrCount() + ' ' + (isCh() ? '場' : '堂') + '</span>', '<input type="number" min="0" step="50" data-pv="val" data-k="extraFee" value="' + esc(s.extraFee) + '" placeholder="空白＝自動" style="width:120px">',
          '向學員收、付給場地：算進帳單和場地成本，並為每' + (isCh() ? '場' : '堂') + '建一筆應付場租；不另建可用日' + '。留空＝依球館每面每小時單價自動算（比例分潤的場地不收）');
      }
      return h;
    }
    // v4.15：變更事件裡的重畫延到焦點移走之後，重畫完把焦點放回原本那一格（同一個 data-k／data-pv／name）
    let deferRender = false;
    function keepFocus(el, fn) {
      const a = document.activeElement;
      const key = a && el.contains(a) ? (a.dataset.k ? '[data-k="' + CSS.escape(a.dataset.k) + '"]' : a.dataset.pv ? '[data-pv="' + CSS.escape(a.dataset.pv) + '"]' + (a.dataset.i ? '[data-i="' + CSS.escape(a.dataset.i) + '"][data-f="' + CSS.escape(a.dataset.f || '') + '"]' : '') : a.name ? '[name="' + CSS.escape(a.name) + '"]' : '') : '';
      const top = el.closest('.modal-b') || el;
      const sc = top.scrollTop;
      fn();
      top.scrollTop = sc;
      if (!key) return;
      const b = el.querySelector(key);
      if (b && b.focus) { b.focus({ preventScroll: true }); if (b.select && b.classList.contains('tm')) b.select(); }
    }
    function render(el) {
      if (deferRender) { deferRender = false; setTimeout(() => keepFocus(el, () => render(el)), 0); return; }
      s.xrN = xrCount();
      pvPrep(); // v4.16
      if (s.kind === '包場球敘') { el.innerHTML = chHtml(); return; } // v4.14
      const lessons = s.dates.length;
      const c = PV.calc(s, Math.max(lessons, 1));
      // 1 課程（v4.14：先選據點＋日期）
      let h = '<div class="pv-sec"><h4>1　課程</h4>' +
        fld('類型', seg('kind', [['包班', '包班'], ['個人課', '個人課'], ['包場球敘', '包場球敘']]), s.kind === '包班' ? '固定成員、固定時段，通常由聯絡人一次付清' : '1–4 人；人數決定教練費級距') +
        placeHtml() + (s.venue && s.dates.length ? fld('教練', sel('coach', coaches(), '選教練')) : '');
      h += '</div>';
      // 2 學員
      h += '<div class="pv-sec"><h4>2　學員 <span class="mut">' + s.students.length + ' 人</span></h4>' +
        (s.students.length ? '<div class="pv-stus">' + s.students.map((id) => {
          const r = PB.get('1_學員', id) || {};
          return '<div class="pv-stu"><label class="pv-contact"><input type="radio" name="pvContact" data-pv="contact" value="' + esc(id) + '"' + (s.contact === id ? ' checked' : '') + '> 聯絡人</label><span class="nm">' + esc(str(r['姓名'])) + '</span><span class="mut">' + esc(str(r['電話'])) + '</span><button type="button" class="icon-btn" data-pv="unstu" data-v="' + esc(id) + '" aria-label="移除">✕</button></div>';
        }).join('') + '</div>' : '') +
        '<div class="pv-add"><input list="pvStuList" data-pv-search placeholder="輸入姓名或電話搜尋，按 Enter 加入" autocomplete="off"><datalist id="pvStuList">' +
        stuList().filter((r) => s.students.indexOf(str(r['學員ID'])) < 0).map((r) => '<option value="' + esc(stuLabel(r)) + '">').join('') + '</datalist>' +
        '<button type="button" class="btn sm" data-pv="addstu">加入</button><button type="button" class="btn sm ghost" data-pv="newstu">＋新增學員</button></div>' +
        (s.students.length ? '<div class="hint">聯絡人＝和我們聯絡、收 LINE 通知的人' + (s.payMode === 'contact' ? '，也是付款人' : '') + '</div>' : '') + '</div>';
      // 3 收費
      const unitLbl = s.feeUnit === 'group' ? '每堂整組' : '每人每堂';
      h += '<div class="pv-sec"><h4>3　收費</h4>' +
        fld('誰付款', seg('payMode', [['contact', '聯絡人付全部'], ['each', '每人各付']])) +
        fld('什麼時候收', seg('billMode', [['all', '一次收全部堂數'], ['lesson', '每堂上課收']]), s.billMode === 'lesson' ? '每一堂一筆帳單；之後「加一堂」也會再開一筆' : '') +
        fld('上課費', '<span class="pv-time"><input type="number" min="0" step="50" data-pv="val" data-k="fee" value="' + esc(s.fee) + '" placeholder="金額" style="width:120px"> ' + seg('feeUnit', [['person', '每人每堂'], ['group', '每堂整組']]) + '</span>',
          s.kind === '個人課' ? (s.feeAuto !== false && PV.hours(s.start, s.end) ? '自動帶入：1 對 ' + Math.max(1, s.students.length) + ' 每小時 ' + money(PV.unitPrice(s.students.length || 1)) + ' × ' + PV.hours(s.start, s.end) + ' 小時（自己改金額後就不再自動帶）' : '個人課每小時整組：' + [1, 2, 3, 4].map((k) => '1 對 ' + k + ' ' + money(PV.unitPrice(k))).join('、') + '；場地費另計，系統依據點自動算') : '例：每人每堂 1,200') +
        '<div class="fld"><label>其他費用 <span class="mut">全班一起算，例如額外的場租</span></label>' +
        s.extras.map((e, i) => '<div class="pv-ex"><input data-pv="ex" data-i="' + i + '" data-f="name" value="' + esc(e.name) + '" placeholder="名稱，例：21–22 場租"><input type="number" min="0" data-pv="ex" data-i="' + i + '" data-f="amount" value="' + esc(e.amount) + '" placeholder="金額" style="width:100px">' +
          '<select data-pv="ex" data-i="' + i + '" data-f="per"><option value="lesson"' + (e.per !== 'once' ? ' selected' : '') + '>每堂</option><option value="once"' + (e.per === 'once' ? ' selected' : '') + '>一次</option></select><button type="button" class="icon-btn" data-pv="unex" data-i="' + i + '" aria-label="移除">✕</button></div>').join('') +
        '<button type="button" class="btn sm ghost" data-pv="addex">＋其他費用</button></div>' +
        '<div class="pv-total" data-pv-total>' + totalHtml(c, lessons) + '</div>';
      // 已收款
      const payers = s.payMode === 'contact' ? [] : s.students;
      h += '<div class="fld"><label>已收款 <span class="mut">' + (isMgmt() ? '你登記的會直接「已確認」' : '登記後待管理層對帳') + '</span></label>' +
        s.payments.map((p, i) => '<div class="pv-pay">' +
          (payers.length ? '<select data-pv="pay" data-i="' + i + '" data-f="who">' + payers.map((id) => '<option value="' + esc(id) + '"' + (p.who === id ? ' selected' : '') + '>' + esc(m.stuName(id)) + '</option>').join('') + '</select>' : '') +
          '<input type="date" data-pv="pay" data-i="' + i + '" data-f="date" value="' + esc(p.date) + '"><input type="number" min="0" data-pv="pay" data-i="' + i + '" data-f="amount" value="' + esc(p.amount) + '" placeholder="金額" style="width:100px">' +
          '<select data-pv="pay" data-i="' + i + '" data-f="method">' + ['轉帳', '現金', 'LINEPay'].map((x) => '<option' + (p.method === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>' +
          (p.method === '轉帳' ? '<input data-pv="pay" data-i="' + i + '" data-f="last5" value="' + esc(p.last5) + '" placeholder="末五碼" maxlength="5" style="width:80px">' : '') +
          '<button type="button" class="icon-btn" data-pv="unpay" data-i="' + i + '" aria-label="移除">✕</button></div>').join('') +
        '<button type="button" class="btn sm ghost" data-pv="addpay">＋登記一筆收款</button><div class="hint">一次匯款分兩筆轉（例如 30,000＋3,600）就登記兩筆；還沒收就留空，之後在課程詳情的帳單按「收款」</div></div></div>';
      // 其他
      h += '<div class="pv-sec"><h4>其他</h4>' +
        fld('課程名稱 <span class="mut">選填</span>', '<input data-pv="val" data-k="name" value="' + esc(s.name) + '" placeholder="' + esc(autoName()) + '">') +
        fld('備註 <span class="mut">選填</span>', '<input data-pv="val" data-k="note" value="' + esc(s.note) + '">') +
        '<label class="pv-chk"><input type="checkbox" data-pv="notify"' + (s.notify ? ' checked' : '') + '> 建立後用 LINE 通知聯絡人（課表與帳單）和教練</label></div>';
      el.innerHTML = h;
    }
    function autoName() {
      const v = PB.get('1_據點', s.venue);
      if (s.kind === '包場球敘') return (v ? str(v['據點名稱']) : '據點') + '・包場球敘（' + (s.contact ? m.stuName(s.contact) : '聯絡人') + '）';
      return (v ? str(v['據點名稱']) : '據點') + '｜' + s.kind + '（' + (s.contact ? m.stuName(s.contact) : '聯絡人') + '）';
    }
    // ---- v4.14 包場球敘的畫面 ----
    function chDays() {
      const t = today();
      return PB.rows('1_據點_可用日').filter((a) => str(a['時段']) === s.slot && str(a['狀態']) === '可用').map((a) => day(a['日期']))
        .filter((d) => d >= t && d <= addDays(t, 180)).sort().filter((d, i, arr) => arr.indexOf(d) === i)
        .map((d) => ({ d: d, busy: s.courts.length && s.start && s.end ? CH.busy(d, s.start, s.end, s.courts) : '' }));
    }
    function chHtml() {
      const n = s.dates.length;
      const c = CH.calc(s, Math.max(n, 1));
      let h = '<div class="pv-sec"><h4>1　包場</h4>' +
        fld('類型', seg('kind', [['包班', '包班'], ['個人課', '個人課'], ['包場球敘', '包場球敘']]), '一位聯絡人包下一個時段的幾面；不公開、不能從 LINE 報名') +
        placeHtml(); // v4.14：先選據點＋日期
      if (s.venue && s.dates.length) {
        h += fld('包場人數', '<input type="number" min="1" data-pv="val" data-k="people" value="' + esc(s.people) + '" placeholder="例：12" style="width:90px">', '場主費依這個時段的人數級距算');
        // 場主
        const d1 = s.dates[0];
        const def = d1 && s.start && s.end ? CH.host(s.venue, d1, s.start, s.end) : { id: '', why: '' };
        h += fld('場主', seg('hostMode', [['yes', '派場主'], ['no', '自由球敘（不派場主）']]) +
          (s.hostMode === 'yes' ? ' ' + sel('hostId', CH.staff(), '自動' + (def.id ? '：' + m.staffName(def.id) + '（' + def.why + '）' : '：同時段場主或據點場主')) : ''),
          s.hostMode === 'yes' ? '場主同時段已在旁邊那場的話，月結把兩場人數加在一起算一筆場主費；開放中那場的場主名額不受影響' : '不排場主，球友自己輪替');
        // 球拍
        const lefts = s.dates.map((d) => CH.rkLeft(s.venue, d, s.start, s.end)).filter((x) => x !== null);
        const left = lefts.length ? Math.min.apply(null, lefts) : null;
        h += fld('租球拍（每場幾支）', '<input type="number" min="0" data-pv="val" data-k="rackets" value="' + esc(s.rackets) + '" style="width:80px"> <span class="mut">每支 ' + money(CH.rkFee()) + '，算進帳單' + (left !== null ? '・最少剩 ' + left + ' 支（和同時段球敘共用）' : '・據點沒設庫存（不限）') + '</span>');
      }
      h += '</div>';
      // 2 聯絡人
      h += '<div class="pv-sec"><h4>2　聯絡人</h4>' +
        (s.contact ? '<div class="pv-stus"><div class="pv-stu"><span class="nm">' + esc(m.stuName(s.contact)) + '</span><span class="mut">' + esc(str((PB.get('1_學員', s.contact) || {})['電話'])) + '</span><button type="button" class="icon-btn" data-pv="unstu" data-v="' + esc(s.contact) + '" aria-label="移除">✕</button></div></div>' :
          '<div class="pv-add"><input list="pvStuList" data-pv-search placeholder="輸入姓名或電話搜尋，按 Enter 加入" autocomplete="off"><datalist id="pvStuList">' +
          stuList().map((r) => '<option value="' + esc(stuLabel(r)) + '">').join('') + '</datalist>' +
          '<button type="button" class="btn sm" data-pv="addstu">加入</button><button type="button" class="btn sm ghost" data-pv="newstu">＋新增學員</button></div>') +
        '<div class="hint">只記聯絡人（付款、收 LINE 通知）；一起打的人不用登記</div></div>';
      // 3 收費
      h += '<div class="pv-sec"><h4>3　收費</h4>' +
        fld('什麼時候收', seg('cBill', [['all', '一次收全部場次'], ['game', '每場收']]), '每場一筆帳單（月結收入算在各場）；一次收＝每筆都在第一場前到期') +
        fld('包場費' + (s.feeAuto !== false && PV.gatherPrice(s.venue) && num(s.people) ? ' <span class="mut">自動帶入：一般球敘 ' + money(PV.gatherPrice(s.venue)) + ' × ' + num(s.people) + ' 人（自己改了就不再自動帶）</span>' : ''), '<span class="pv-time"><input type="number" min="0" step="50" data-pv="val" data-k="fee" value="' + esc(s.fee) + '" placeholder="金額" style="width:120px"> ' + seg('cUnit', [['game', '每場整場'], ['court', '每面每場']]) + '</span>') +
        '<div class="fld"><label>其他費用 <span class="mut">例如清潔費、加時場租</span></label>' +
        s.extras.map((e, i) => '<div class="pv-ex"><input data-pv="ex" data-i="' + i + '" data-f="name" value="' + esc(e.name) + '" placeholder="名稱"><input type="number" min="0" data-pv="ex" data-i="' + i + '" data-f="amount" value="' + esc(e.amount) + '" placeholder="金額" style="width:100px">' +
          '<select data-pv="ex" data-i="' + i + '" data-f="per"><option value="lesson"' + (e.per !== 'once' ? ' selected' : '') + '>每場</option><option value="once"' + (e.per === 'once' ? ' selected' : '') + '>一次</option></select><button type="button" class="icon-btn" data-pv="unex" data-i="' + i + '" aria-label="移除">✕</button></div>').join('') +
        '<button type="button" class="btn sm ghost" data-pv="addex">＋其他費用</button></div>' +
        '<div class="pv-total" data-pv-total>' + chTotal(c, n) + '</div>';
      h += '<div class="fld"><label>已收款 <span class="mut">' + (isMgmt() ? '你登記的會直接「已確認」' : '登記後待管理層對帳') + '</span></label>' +
        s.payments.map((p, i) => '<div class="pv-pay">' +
          '<input type="date" data-pv="pay" data-i="' + i + '" data-f="date" value="' + esc(p.date) + '"><input type="number" min="0" data-pv="pay" data-i="' + i + '" data-f="amount" value="' + esc(p.amount) + '" placeholder="金額" style="width:100px">' +
          '<select data-pv="pay" data-i="' + i + '" data-f="method">' + ['轉帳', '現金', 'LINEPay'].map((x) => '<option' + (p.method === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>' +
          (p.method === '轉帳' ? '<input data-pv="pay" data-i="' + i + '" data-f="last5" value="' + esc(p.last5) + '" placeholder="末五碼" maxlength="5" style="width:80px">' : '') +
          '<button type="button" class="icon-btn" data-pv="unpay" data-i="' + i + '" aria-label="移除">✕</button></div>').join('') +
        '<button type="button" class="btn sm ghost" data-pv="addpay">＋登記一筆收款</button><div class="hint">還沒收就留空，之後在球敘詳情的帳單按「收款」</div></div></div>';
      h += '<div class="pv-sec"><h4>其他</h4>' +
        fld('名稱 <span class="mut">選填</span>', '<input data-pv="val" data-k="name" value="' + esc(s.name) + '" placeholder="' + esc(autoName()) + '">') +
        '<label class="pv-chk"><input type="checkbox" data-pv="notify"' + (s.notify ? ' checked' : '') + '> 建立後用 LINE 通知聯絡人（日期與帳單）' + (s.hostMode === 'yes' ? '；場主也會收到排班通知' : '') + '</label></div>';
      return h;
    }
    function chTotal(c, n) {
      if (!n || s.fee === '' || !s.courts.length) return '<span class="mut">選好球面、日期、包場費後顯示合計</span>';
      const lines = ['包場費 ' + (s.cUnit === 'court' ? money(num(s.fee)) + ' × ' + s.courts.length + ' 面' : money(num(s.fee))) + ' × ' + n + ' 場 ＝ ' + money(c.base * n)];
      if (c.racket) lines.push('租拍 ' + num(s.rackets) + ' 支 × ' + money(CH.rkFee()) + ' × ' + n + ' 場 ＝ ' + money(c.racket * n));
      if (c.xr) lines.push('場地費（額外租借・代收代付）' + money(num(s.extraFee)) + ' × ' + s.xrN + ' 場 ＝ ' + money(c.xr));
      if (s.vfOther) lines.push('<span class="mut">' + s.vfOther + ' 場是球館或非租約：場地費依據點合作方案代收代付' + (c.xr ? '（上面已列額外租借）' : '') + '，建立前會列出來確認</span>'); // v4.16
      s.extras.filter((e) => num(e.amount) > 0).forEach((e) => lines.push(esc(e.name || '其他') + ' ' + money(e.amount) + (e.per === 'once' ? '' : ' × ' + n + ' 場') + ' ＝ ' + money(num(e.amount) * (e.per === 'once' ? 1 : n))));
      const paid = s.payments.reduce((a, p) => a + num(p.amount), 0);
      return lines.join('<br>') + '<div class="pv-sum"><b>合計 ' + money(c.total) + '</b>（每場 ' + money(c.perGame) + (c.xr ? '，額外租借的場次另加場地費' : '') + '）</div><div class="mut">帳單 ' + n + ' 筆給 ' + (s.contact ? esc(m.stuName(s.contact)) : '聯絡人') + (paid ? '・已收 ' + money(paid) + (paid === c.total ? ' <span class="badge ok">收齊</span>' : paid < c.total ? '，未收 ' + money(c.total - paid) : ' <span class="badge warn">多收 ' + money(paid - c.total) + '</span>') : '') + '</div>';
    }
    function totalHtml(c, lessons) {
      if (!lessons || !s.students.length || s.fee === '') return '<span class="mut">選好日期、學員、上課費後顯示合計</span>';
      const lines = ['上課費 ' + (s.feeUnit === 'group' ? money(num(s.fee)) + ' × ' + lessons + ' 堂' : money(c.per) + ' × ' + c.n + ' 人 × ' + lessons + ' 堂') + ' ＝ ' + money(c.per * c.n * lessons)];
      s.extras.filter((e) => num(e.amount) > 0).forEach((e) => lines.push(esc(e.name || '其他') + ' ' + money(e.amount) + (e.per === 'once' ? '' : ' × ' + lessons + ' 堂') + ' ＝ ' + money(num(e.amount) * (e.per === 'once' ? 1 : lessons))));
      if (c.xr) lines.push('場地費（額外租借・代收代付）' + money(num(s.extraFee)) + ' × ' + s.xrN + ' 堂 ＝ ' + money(c.xr));
      { // v4.16：包班、個人課
        const h = PV.hours(s.start, s.end);
        const sc = PV.school(h);
        if (s.vfSchool) lines.push('學校場地費 ' + money(sc.fee) + ' × ' + s.vfSchool + ' 堂 ＝ ' + money(c.vf) + (h < sc.units * sc.per ? '<span class="mut">（每 ' + sc.per + ' 小時一段，後面送的時間一起保留這一面）</span>' : ''));
        if (s.vfOther) lines.push('<span class="mut">另 ' + s.vfOther + ' 堂的場地費依據點合作方案自動算（球館代收代付、比例分潤的場地不收），建立前會列出來確認</span>');
      }
      const bills = s.payMode === 'contact' ? (s.billMode === 'all' ? '帳單 1 筆給 ' + (s.contact ? m.stuName(s.contact) : '聯絡人') : '每堂 1 筆給 ' + (s.contact ? m.stuName(s.contact) : '聯絡人') + '，每堂 ' + money(c.lesson))
        : (s.billMode === 'all' ? '每人 1 筆 ' + money(c.total / c.n) : '每人每堂 1 筆 ' + money(c.lesson / c.n));
      const paid = s.payments.reduce((a, p) => a + num(p.amount), 0);
      return lines.join('<br>') + '<div class="pv-sum"><b>合計 ' + money(c.total) + '</b>（每人 ' + money(c.perPerson) + '）</div><div class="mut">' + bills + (paid ? '・已收 ' + money(paid) + (paid === c.total ? ' <span class="badge ok">收齊</span>' : paid < c.total ? '，未收 ' + money(c.total - paid) : ' <span class="badge warn">多收 ' + money(paid - c.total) + '</span>') : '') + '</div>';
    }
    function addStu(el, id) {
      if (id && s.kind === '包場球敘') { s.contact = id; s.students = [id]; render(el); return; } // v4.14：包場只記聯絡人
      if (!id || s.students.indexOf(id) >= 0) return;
      s.students.push(id);
      if (!s.contact) s.contact = id;
      render(el);
      const inp = el.querySelector('[data-pv-search]');
      if (inp) inp.focus();
    }
    const findStu = (txt) => { const r = stuList().find((x) => stuLabel(x) === txt) || stuList().find((x) => str(x['姓名']) === txt) || stuList().find((x) => txt && str(x['電話']) === txt.replace(/\D/g, '')); return r ? str(r['學員ID']) : ''; };
    /** 送出前：被佔用的日期、不在租約又沒勾額外租借 */
    function placeOk() {
      const busy = s.dates.filter((d) => busyOf(d));
      if (busy.length) { ui.toast(mdw(busy[0]) + ' 這段時間已被佔用：' + busyOf(busy[0]), 'bad'); return false; }
      const off = s.dates.filter((d) => !leaseOf(d));
      if (off.length && !s.extra) { ui.toast(off.length + ' 天不在租約內（' + off.slice(0, 3).map(mdw).join('、') + '）：請勾「非租約／額外租借」', 'bad'); return false; }
      // v4.16：額外租借場地費空白＝依據點合作方案自動算（建立前會列出來確認）
      return true;
    }
    let chEl = null;
    async function chCreate() {
      const miss = [];
      if (!s.venue) miss.push('據點');
      if (!s.courts.length) miss.push('球面');
      if (/^(00|24):00$/.test(s.end) && s.start && s.start !== '00:00') s.end = '23:59'; // v4.15
      if (!s.start || !s.end || minOf(s.end) <= minOf(s.start)) miss.push('時間');
      if (!s.dates.length) miss.push('日期');
      if (!(num(s.people) >= 1)) miss.push('包場人數');
      if (!s.contact) miss.push('聯絡人');
      if (s.fee === '') miss.push('包場費');
      if (miss.length) { ui.toast('請填寫：' + miss.join('、'), 'bad'); return false; }
      const lefts = s.dates.map((d) => ({ d: d, n: CH.rkLeft(s.venue, d, s.start, s.end) })).filter((x) => x.n !== null && num(s.rackets) > x.n);
      if (lefts.length) { ui.toast(mdw(lefts[0].d) + ' 球拍只剩 ' + lefts[0].n + ' 支', 'bad'); return false; }
      if (!placeOk()) return false;
      if (s.payments.find((p) => num(p.amount) > 0 && !p.date)) { ui.toast('收款要填日期', 'bad'); return false; }
      const r = await PB.run('charterCreate', {
        name: s.name, venue: s.venue, courts: s.courts, start: s.start, end: s.end, dates: s.dates, contact: s.contact, people: num(s.people), extra: s.extra && xrCount() > 0, extraFee: s.extraFee === '' ? '' : num(s.extraFee),
        rackets: num(s.rackets), host: s.hostMode === 'yes', hostId: s.hostMode === 'yes' ? s.hostId : '', billMode: s.cBill, fee: num(s.fee), feeUnit: s.cUnit,
        extras: s.extras.filter((e) => num(e.amount) > 0).map((e) => ({ name: e.name, amount: num(e.amount), per: e.per })),
        payments: s.payments.filter((p) => num(p.amount) > 0).map((p) => ({ date: p.date, amount: num(p.amount), method: p.method, last5: p.last5 })),
        notify: s.notify,
      });
      if (!r) return false;
      if (r.data && r.data.id) setTimeout(() => openGame(r.data.id), 50);
      return true;
    }
    ui.modal({
      title: '新增私人課程（包班／個人課／包場球敘）', sticky: true, body: '<div class="pv"></div>',
      actions: [{ label: '取消' }, {
        label: '建立', kind: 'pri',
        click: async () => {
          if (s.kind === '包場球敘') return chCreate(); // v4.14
          const miss = [];
          if (!s.venue || !s.court) miss.push('據點與球面');
          if (/^(00|24):00$/.test(s.end) && s.start && s.start !== '00:00') s.end = '23:59'; // v4.15
          if (!s.start || !s.end || minOf(s.end) <= minOf(s.start)) miss.push('上課時間');
          if (!s.coach) miss.push('教練');
          if (!s.dates.length) miss.push('上課日期');
          if (!s.students.length) miss.push('學員');
          if (s.fee === '') miss.push('上課費');
          if (miss.length) { ui.toast('請填寫：' + miss.join('、'), 'bad'); return false; }
          if (s.kind === '個人課' && s.students.length > 4) { ui.toast('個人課最多 4 人，超過請選包班', 'bad'); return false; }
          const bad = s.payments.find((p) => num(p.amount) > 0 && !p.date);
          if (bad) { ui.toast('收款要填日期', 'bad'); return false; }
          if (!placeOk()) return false;
          const r = await PB.run('privateCreate', {
            kind: s.kind, name: s.name, venue: s.venue, court: s.court, coach: s.coach, start: s.start, end: s.end, dates: s.dates, extra: s.extra && xrCount() > 0, extraFee: s.extraFee === '' ? '' : num(s.extraFee),
            students: s.students, contact: s.contact, payMode: s.payMode, billMode: s.billMode, fee: num(s.fee), feeUnit: s.feeUnit,
            extras: s.extras.filter((e) => num(e.amount) > 0).map((e) => ({ name: e.name, amount: num(e.amount), per: e.per })),
            payments: s.payments.filter((p) => num(p.amount) > 0).map((p) => ({ who: p.who, date: p.date, amount: num(p.amount), method: p.method, last5: p.last5 })),
            note: s.note, notify: s.notify,
          });
          if (!r) return false;
          if (r.data && r.data.id) setTimeout(() => openClass(r.data.id), 50);
          return true;
        },
      }],
      onOpen: (body) => {
        const el = body.querySelector('.pv');
        render(el);
        chEl = el;
        el.addEventListener('click', (e) => {
          const b = e.target.closest('[data-pv]');
          if (!b || b.tagName === 'INPUT' || b.tagName === 'SELECT') return;
          const k = b.dataset.pv;
          if (k === 'set') {
            const was = s.kind;
            s[b.dataset.k] = b.dataset.v;
            if (b.dataset.k === 'feeUnit' || b.dataset.k === 'cUnit') s.feeAuto = false; // v4.16
            if (b.dataset.k === 'kind') {
              s.feeUnit = s.kind === '包班' ? 'person' : 'group';
              if (s.feeAuto !== false && s.kind === '包班') s.fee = ''; // v4.16：自動帶的金額不帶到包班
              s.feeAuto = (s.kind === '個人課' || s.kind === '包場球敘') && (s.fee === '' || s.feeAuto !== false); // v4.16
              if ((was === '包場球敘') !== (s.kind === '包場球敘')) { s.court = ''; s.courts = []; s.students = s.contact ? [s.contact] : []; } // v4.14：據點、日期、時間保留
            }
          } else if (k === 'court') { // v4.14：包場選球面（據點全部球面）
            const i = s.courts.indexOf(b.dataset.v);
            if (i >= 0) s.courts.splice(i, 1); else s.courts.push(b.dataset.v);
            const order = XR.courts(s.venue);
            s.courts.sort((a, c) => order.indexOf(a) - order.indexOf(c));
          } else if (k === 'court1') { // v4.14：課程選一面
            s.court = s.court === b.dataset.v ? '' : b.dataset.v;
          } else if (k === 'pick') { // v4.14：點租約時段 → 帶入時間（課程也帶入球面）
            const sl = PB.get('1_據點_時段', b.dataset.v);
            if (!sl) return;
            s.start = hmOf(sl['開始時間']);
            s.end = hmOf(sl['結束時間']) === '23:59' ? '23:59' : hmOf(sl['結束時間']);
            const cs = split(sl['使用場地']);
            if (isCh()) s.courts = s.courts.filter((c) => cs.indexOf(c) >= 0);
            else if (cs.indexOf(s.court) < 0) s.court = cs.find((c) => !s.dates.some((d) => pvBusy(d, s.start, s.end, c))) || cs[0] || '';
          } else if (k === 'cal') {
            const y = +s.cal.slice(0, 4);
            const mo = +s.cal.slice(5, 7) - 1 + Number(b.dataset.v);
            const dt = new Date(y, mo, 1);
            s.cal = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
          } else if (k === 'day') {
            const i = s.dates.indexOf(b.dataset.v);
            if (i >= 0) s.dates.splice(i, 1); else s.dates.push(b.dataset.v);
            s.dates.sort();
          } else if (k === 'unstu') {
            if (s.kind === '包場球敘') { s.contact = ''; s.students = []; render(el); return; }
            s.students = s.students.filter((x) => x !== b.dataset.v);
            if (s.contact === b.dataset.v) s.contact = s.students[0] || '';
            s.payments.forEach((p) => { if (p.who === b.dataset.v) p.who = s.contact; });
          } else if (k === 'addstu') {
            const inp = el.querySelector('[data-pv-search]');
            const id = findStu(str(inp.value));
            if (!id) { ui.toast(inp.value ? '找不到「' + inp.value + '」，請從清單選，或按「＋新增學員」' : '請輸入姓名或電話', 'bad'); return; }
            return addStu(el, id);
          } else if (k === 'newstu') {
            ui.form('1_學員', { values: { 身分: '課程學員' }, onSaved: (id) => id && addStu(el, id) });
            return;
          } else if (k === 'addex') s.extras.push({ name: '', amount: '', per: 'lesson' });
          else if (k === 'unex') s.extras.splice(+b.dataset.i, 1);
          else if (k === 'addpay') s.payments.push({ who: s.contact || s.students[0] || '', date: today(), amount: s.payments.length ? '' : String(calcNow().total - s.payments.reduce((a, p) => a + num(p.amount), 0) || ''), method: '轉帳', last5: '' });
          else if (k === 'unpay') s.payments.splice(+b.dataset.i, 1);
          else return;
          render(el);
        });
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && e.target.matches('[data-pv-search]')) { e.preventDefault(); const id = findStu(str(e.target.value)); if (id) addStu(el, id); else ui.toast('請從清單選學員', 'bad'); }
        });
        el.addEventListener('input', (e) => {
          const t = e.target;
          if (t.matches('[data-pv-search]')) { const id = findStu(str(t.value)); if (id && document.querySelector('#pvStuList option[value="' + CSS.escape(t.value) + '"]')) addStu(el, id); return; }
          const k = t.dataset.pv;
          if (k === 'val') { if (['start', 'end'].indexOf(t.dataset.k) >= 0) return; s[t.dataset.k] = t.value; if (t.dataset.k === 'fee') s.feeAuto = false; } // v4.15：時間等離開欄位才更新（打字中不重畫）；v4.16 自己改上課費 → 不再自動帶
          else if (k === 'ex') s.extras[+t.dataset.i][t.dataset.f] = t.value;
          else if (k === 'pay') s.payments[+t.dataset.i][t.dataset.f] = t.value;
          else if (k === 'contact') s.contact = t.value;
          else if (k === 'notify') s.notify = t.checked;
          else return;
          const box = el.querySelector('[data-pv-total]');
          if (box) box.innerHTML = s.kind === '包場球敘' ? chTotal(calcNow(), s.dates.length) : totalHtml(calcNow(), s.dates.length);
        });
        // v4.15：變更後重畫會換掉整個視窗 → 等焦點移到下一格再重畫，並把焦點放回同一格（以前改時間會「跳掉」）
        el.addEventListener('change', (e) => { deferRender = true; try { onChange(e); } finally { deferRender = false; } });
        const onChange = (e) => {
          const t = e.target;
          const k = t.dataset.pv;
          if (k === 'extra') { s.extra = t.checked; render(el); return; } // v4.14
          if (k === 'val' && ['venue', 'slot', 'court', 'start', 'end', 'coach', 'hostId', 'rackets', 'people', 'extraFee'].indexOf(t.dataset.k) >= 0) {
            s[t.dataset.k] = ['start', 'end'].indexOf(t.dataset.k) >= 0 ? PB.tmVal(t.value) : t.value; // v4.15：24:00 → 23:59
            if (t.dataset.k === 'end' && s.end === '00:00' && s.start !== '00:00') s.end = '23:59'; // v4.15：結束填 00:00＝到午夜
            if (['hostId', 'rackets', 'people', 'extraFee'].indexOf(t.dataset.k) >= 0) { render(el); return; } // v4.14
            if (t.dataset.k === 'venue') { s.slot = ''; s.court = ''; s.courts = []; s.dates = []; s.start = ''; s.end = ''; }
            if (t.dataset.k === 'slot') {
              const sl = PB.get('1_據點_時段', s.slot);
              s.court = sl ? split(sl['使用場地'])[0] || '' : '';
              s.courts = []; // v4.14
              s.start = sl ? hmOf(sl['開始時間']) : '';
              s.end = sl ? (hmOf(sl['結束時間']) === '23:59' ? '23:59' : hmOf(sl['結束時間'])) : '';
              s.dates = [];
            }
            render(el);
          } else if (k === 'contact' || (k === 'pay' && t.dataset.f === 'method') || k === 'ex' && t.dataset.f === 'per') render(el);
        };
      },
    });
  };

  // ---------------- 私人課程詳情 ----------------
  /** 這班的帳單（3_應收帳款.報名 是這班的報名，含已取消的報名） */
  const pvBills = (x) => {
    const ids = x.sigs.map((r) => str(r['報名ID']));
    return PB.rows('3_應收帳款').filter((b) => ids.indexOf(str(b['報名'])) >= 0).sort((a, b) => byKey(day(a['到期日']) + str(a['建立日期']), day(b['到期日']) + str(b['建立日期'])));
  };
  const pvContact = (c, x) => {
    const tag = str(c['開班動作']).match(/^私人課程通知:(\S+)/);
    if (tag) return tag[1];
    const note = str(c['備註']).match(/聯絡人 ([^｜／]+)/);
    const byName = note ? x.sigs.map((r) => str(r['學員'])).find((id) => m.stuName(id) === note[1].trim()) : '';
    return byName || (pvBills(x)[0] || {})['付款人'] || '';
  };
  function privateBody(id, x) {
    const c = x.c;
    const t = today();
    const can = !!PB.forms['2_課程班級'];
    const acts = [];
    if (can && ['確定開課', '進行中'].indexOf(x.st) >= 0) {
      acts.push(ui.btn('加一堂', 'pvAddLesson', { id: id }, 'pri', 'plus'));
      acts.push(ui.btn('加人', 'pvAddStu', { id: id }, '', 'plus'));
    }
    if (can) acts.push(ui.btn('編輯', 'classEdit', { id: id }, 'ghost'));
    if (canDeleteClass(x)) acts.push(ui.btn('刪除班級', 'classDelete', { id: id }, 'bad'));
    const contact = pvContact(c, x);
    const bills = pvBills(x);
    const bx = bills.map((b) => ({ b: b, y: m.rec(b['應收ID']) }));
    const due = sum(bx.filter((v) => !v.y.voided), (v) => v.y.due);
    const net = sum(bx.filter((v) => !v.y.voided), (v) => v.y.net);
    const left = sum(bx.filter((v) => !v.y.voided), (v) => Math.max(0, v.y.left));
    const info = kv([
      ['類型', esc(m.typeName(c['課程類型'])) + ' <span class="badge">不公開</span>'],
      ['狀態', m.classBadge(x.st) + (x.pending && /^私人課程通知/.test(str(c['開班動作'])) ? ' <span class="badge info">LINE 通知排程中</span>' : '')],
      ['聯絡人', contact ? esc(m.stuName(contact)) + ' ' + ui.tel(m.phone(PB.get('1_學員', contact))) : ''],
      ['據點', esc(m.venueName(c['據點']) + '・' + m.courtName(c['使用場地']))],
      ['時間', esc(m.classWhen(c))],
      ['教練', esc(m.staffName(c['主教練']) || '未定')],
      ['進度', esc(x.done + '／' + x.total + ' 堂' + (x.next ? '・下一堂 ' + fmtD(x.next['日期']) : ''))],
      ['收費', bills.length ? money(due) + '・已收 ' + money(net) + (left > 0 ? ' <span class="badge warn">未收 ' + money(left) + '</span>' : ' <span class="badge ok">收齊</span>') : '<span class="mut">沒有帳單</span>'],
      ['備註', esc(c['備註'])],
    ]);
    const billRows = bx.map((v) => {
      const b = v.b;
      const y = v.y;
      const st = y.voided ? '<span class="badge">作廢</span>' : y.left > 0 ? '<span class="badge warn">未收 ' + money(y.left) + '</span>' : '<span class="badge ok">已收齊</span>';
      const bt = [];
      if (!y.voided && y.left > 0) bt.push(btn('收款', 'payAdd', { id: b['應收ID'] }, 'pri'));
      if (!y.voided) bt.push(btn('改金額', 'pvBill', { id: b['應收ID'] }, 'ghost'));
      if (!y.voided && y.net > 0 && y.net > y.due) bt.push(btn('退款', 'refund', { id: b['應收ID'] }, 'ghost'));
      const pays = (PB.ix.payByRec[str(b['應收ID'])] || []).map((p) => fmtD(p['收款日期']).replace(/（.）/, '') + ' ' + money(p['金額']) + ' ' + str(p['付款方式']) + (str(p['帳號末五碼']) ? '・' + str(p['帳號末五碼']) : '') + (str(p['對帳狀態']) === '待確認' ? '（待確認）' : '')).join('；');
      return row({ t: esc(m.stuName(b['付款人'] || b['學員'])) + ' <span class="num">' + money(y.due) + '</span> ' + st, s: esc(str(b['項目說明'])) + (pays ? '<br><span class="mut">' + esc(pays) + '</span>' : ''), r: bt.join('') });
    }).join('');
    const stuRows = x.active.map((r) => {
      const sid = str(r['學員']);
      const s = PB.get('1_學員', sid);
      const bal = PB.rows('3_堂數流水').filter((l) => str(l['報名']) === str(r['報名ID'])).reduce((a, l) => a + num(l['堂數']), 0);
      const payer = str(r['代報名人']);
      return row({ t: esc(m.stuName(sid)) + (sid === contact ? ' <span class="badge brand">聯絡人</span>' : ''), s: esc((m.phone(s) || '') + '・剩 ' + bal + ' 堂' + (payer && payer !== sid ? '・由 ' + m.stuName(payer) + ' 付款' : '')), r: ui.tel(m.phone(s)) + (can ? btn('退出', 'pvRemoveStu', { id: r['報名ID'] }, 'ghost') : '') });
    }).join('');
    const ses = x.ses.map((s) => {
      const st = str(s['場次狀態']);
      return row({ act: 'openSes', id: s['場次ID'], when: esc(fmtD(s['日期']).replace(/（.）/, '')) + '<small>週' + wd(s['日期']) + '</small>', t: '第 ' + esc(s['第幾堂']) + ' 堂 ' + (st === '預定' ? (day(s['日期']) < t ? '<span class="badge bad">未點名</span>' : '') : '<span class="badge ' + (st === '已完成' ? 'ok' : st === '改期' ? '' : 'bad') + '">' + esc(st === '取消' ? '停課' : st) + '</span>'), s: esc(m.hm(s['開始時間'], s['結束時間']) + '・' + m.courtName(s['使用場地']) + '・教練 ' + (m.staffName(s['授課教練']) || '未排')) });
    }).join('');
    const cancelled = x.sigs.filter((r) => str(r['報名狀態']) === '已取消');
    return '<div class="acts">' + acts.join('') + '</div>' + info +
      sec('帳單', bills.length + ' 筆') + card(billRows || ui.empty('沒有帳單')) +
      sec('學員', x.active.length + ' 人') + card(stuRows || ui.empty('沒有學員')) +
      sec('上課場次', x.ses.length + ' 堂') + card(ses || ui.empty('沒有場次')) +
      (cancelled.length ? '<details style="margin-top:12px"><summary class="mut">已退出 ' + cancelled.length + ' 人</summary>' + card(cancelled.map((r) => row({ t: esc(m.stuName(r['學員'])), s: esc('退出 ' + fmtDT(r['取消時間'])) })).join('')) + '</details>' : '');
  }

  A.pvAddLesson = async (d) => {
    const c = PB.get('2_課程班級', d.id);
    const x = m.cls(c);
    const start = hmOf(c['開始時間']);
    const end = hmOf(c['結束時間']);
    const slots = pvSlots(str(c['據點'])).filter((s) => split(s['使用場地']).indexOf(str(c['使用場地'])) >= 0);
    const have = x.ses.filter((s) => ['取消', '改期'].indexOf(str(s['場次狀態'])) < 0).map((s) => day(s['日期']));
    const opts = [];
    slots.forEach((sl) => pvDays(str(sl['時段ID']), str(c['使用場地']), start, end, d.id).forEach((v) => {
      if (v.d >= today() && have.indexOf(v.d) < 0 && !v.busy && minOf(sl['開始時間']) <= minOf(start) && endMin(sl['結束時間']) >= endMin(end) && !opts.some((o) => o.d === v.d)) opts.push({ d: v.d, l: mdw(v.d) + ' ' + start + '–' + end });
    }));
    opts.sort((a, b) => byKey(a.d, b.d));
    const bills = pvBills(x).filter((b) => b['作廢'] !== true);
    const payers = uniq(bills.map((b) => str(b['付款人'])).filter(Boolean));
    const isPv1 = !/包班/.test(str((PB.get('0_課程類型', c['課程類型']) || {})['課程類型'])); // v4.16：個人課 → 上課費依人數自動帶入；場地費伺服器另算
    const perLesson = isPv1 ? num(PV.autoFee(x.active.length || 1, PV.hours(start, end))) : ''; // v4.16：包班每案不同，請自己填
    const v = await ui.ask('加一堂：' + str(c['課程名稱']), '同一面、同時間；要換時間請加完後在場次按「改期」。', {
      fields: XR.askFields(opts, '每堂').concat([
        { k: 'coach', label: '教練', t: 'enum', opts: coaches().map((o) => o.l), value: m.staffName(c['主教練']) },
        { k: 'amount', label: '這堂上課費（全班合計）', t: 'money', value: perLesson, hint: (isPv1 ? '依人數自動帶入。' : '包班每案不同，請填這堂上課費。') + '場地費系統依據點另外算進帳單（建立前會列出來確認）。' + '0＝不另收（例如原本就預付了多堂）；' + (payers.length > 1 ? payers.length + ' 位付款人平均分' : '帳單給 ' + (payers[0] ? m.stuName(payers[0]) : '聯絡人')) },
        { k: 'paid', label: '已收這堂的錢', t: 'bool', when: { amount: '*' } },
        { k: 'pmethod', label: '收款方式', t: 'enum', opts: ['現金', '轉帳', 'LINEPay'], value: '現金', when: { paid: [true] } },
        { k: 'plast5', label: '末五碼', t: 'text', when: { pmethod: ['轉帳'] } },
      ]), ok: '加一堂',
    });
    if (!v) return;
    const pk = XR.pick(v, opts);
    if (!pk.date) return ui.toast('請選日期', 'bad');
    const coach = coaches().find((y) => y.l === v.coach);
    PB.run('privateAddLesson', { id: d.id, date: pk.date, extra: pk.extra, extraFee: pk.extraFee, coach: coach ? coach.v : '', amount: num(v.amount), payment: v.paid === true && num(v.amount) > 0 && payers.length <= 1 ? { amount: num(v.amount), date: today(), method: v.pmethod, last5: v.plast5 } : null });
  };
  A.pvAddStu = async (d) => {
    const c = PB.get('2_課程班級', d.id);
    const x = m.cls(c);
    const left = x.ses.filter((s) => ['取消', '改期'].indexOf(str(s['場次狀態'])) < 0 && day(s['日期']) >= today()).length;
    const contact = pvContact(c, x);
    const per = x.total ? Math.round(num(c['費用']) / x.total) : 0;
    const payOpts = ['學員自己付'].concat(contact ? ['由聯絡人 ' + m.stuName(contact) + ' 付'] : []);
    const v = await ui.ask('加人：' + str(c['課程名稱']), '剩下 ' + left + ' 堂（從今天起）。找不到學員先到「學員」新增。', {
      fields: [
        { k: 'stu', label: '學員', t: 'ref', ref: '1_學員', req: true, other: true },
        { k: 'lessons', label: '上幾堂', t: 'num', value: left },
        { k: 'payer', label: '誰付', t: 'enum', opts: payOpts, value: payOpts[payOpts.length - 1] },
        { k: 'amount', label: '費用', t: 'money', value: per * left, hint: '依目前每人每堂 ' + money(per) + ' 估算；0＝不另收' },
      ], ok: '加入',
    });
    if (!v) return;
    if (!v.stu || str(v.stu).charAt(0) === '?') return ui.toast('請從清單選學員', 'bad');
    PB.run('privateAddStudent', { id: d.id, student: v.stu, lessons: v.lessons === '' ? '' : num(v.lessons), payer: /聯絡人/.test(v.payer) ? contact : '', amount: num(v.amount) });
  };
  A.pvRemoveStu = async (d) => {
    const r = PB.get('2_報名', d.id);
    const c = PB.get('2_課程班級', r['班級']);
    const x = m.cls(c);
    const own = PB.rows('3_應收帳款').filter((b) => str(b['報名']) === d.id && b['作廢'] !== true);
    const bills = own.length ? own : pvBills(x).filter((b) => b['作廢'] !== true);
    const label = (b) => str(b['項目說明']) + '（' + money(m.rec(b['應收ID']).due) + '）';
    const bal = PB.rows('3_堂數流水').filter((l) => str(l['報名']) === d.id).reduce((a, l) => a + num(l['堂數']), 0);
    const per = x.total ? Math.round(num(c['費用']) / x.total) : 0;
    const v = await ui.ask('退出：' + m.stuName(r['學員']), '剩下的 ' + bal + ' 堂會沖回。要退錢的話：先在這裡把帳單減少，再到帳單按「退款」登記退了多少。', {
      fields: [
        { k: 'reduce', label: '帳單減少', t: 'money', value: 0, hint: '參考：每人每堂 ' + money(per) + ' × 剩 ' + bal + ' 堂 ＝ ' + money(per * bal) + '；0＝不調整' },
        { k: 'bill', label: '從哪一筆帳單減', t: 'enum', opts: bills.map(label), value: bills[0] ? label(bills[0]) : '', when: { reduce: '*' } },
      ], danger: true, ok: '退出',
    });
    if (!v) return;
    const b = bills.find((y) => label(y) === v.bill);
    PB.run('privateRemoveStudent', { signup: d.id, reduce: num(v.reduce), bill: b ? b['應收ID'] : '' });
  };
  A.pvBill = async (d) => {
    const b = PB.get('3_應收帳款', d.id);
    const y = m.rec(d.id);
    const v = await ui.ask('改帳單金額', esc(str(b['項目說明'])) + '<br>目前 ' + money(y.due) + '、已收 ' + money(y.net), {
      fields: [{ k: 'amount', label: '新金額', t: 'money', req: true, value: y.due, hint: '不能低於已收' }, { k: 'note', label: '原因', t: 'text', req: true }], ok: '儲存',
    });
    if (v) PB.run('privateBillAdjust', { rid: d.id, amount: num(v.amount), note: v.note });
  };

  // ---------------- 報名操作 ----------------
  A.sigNew = async (d) => {
    const fields = d.stu ? [] : [{ k: 'stu', label: '學員', t: 'ref', ref: '1_學員', req: true, other: true, hint: '找不到就先到「學員」新增' }];
    let type = d.type;
    let target = d.target;
    if (!type) {
      fields.unshift({ k: 'target', label: '報名哪一班／哪一場', t: 'enum', req: true, opts: openTargets().map((o) => o.l) });
    }
    if (type === '球敘') {
      const x = m.game(target);
      if (x.courts.length > 1) fields.push({ k: 'court', label: '場地（球面）', t: 'enum', req: true, opts: x.courts.map((c) => c.name + '（' + c.list.length + '/' + c.cap + '）') });
    }
    // v3.2：球敘可以順便登記租球拍（費用由系統併入同一筆應收）
    const rkOn = PB.rows('2_報名').some((r) => '租拍數' in r);
    const venueOf = (gid) => PB.get('1_據點', (PB.get('2_球敘場次', gid) || {})['據點']) || {};
    const rkOff = (gid) => str(venueOf(gid)['可租球拍數']) !== '' && num(venueOf(gid)['可租球拍數']) === 0;
    // v4.22：課程（專項課／期制課）也能登記借球拍 — 免費、每人 1 支、和同時段球敘共用庫存
    const clsRkOff = (cid) => { const v = PB.get('1_據點', (PB.get('2_課程班級', cid) || {})['據點']) || {}; return str(v['可租球拍數']) !== '' && num(v['可租球拍數']) === 0; };
    if (rkOn && type === '課程') { if (!clsRkOff(target)) fields.push({ k: 'rackets', label: '借球拍（課程免費）', t: 'enum', opts: ['0', '1'], value: '0', hint: '課程本身提供球拍，不收費；每人 1 支，和同時段球敘共用據點庫存' }); }
    else if (rkOn && (type === '球敘' ? !rkOff(target) : !type)) fields.push({ k: 'rackets', label: '球拍（支）', t: 'enum', opts: ['0', '1', '2', '3', '4'], value: '0', hint: '球敘：每支每場依系統設定（預設 NT$50），費用併入報名的應收。課程：免費，只能選 0 或 1。同時段共用據點庫存' });
    // v4.43：有場主的球敘可選現場付現金（場主當天收款登錄）
    const cashCol = (PB.db.cols['2_報名'] || []).indexOf('付款選擇') >= 0;
    if (cashCol && type === '球敘' && m.cashOk(PB.get('2_球敘場次', target))) fields.push({ k: 'pay', label: '付款方式', t: 'enum', opts: ['線上轉帳', '現場付現金'], value: '線上轉帳', chips: true, hint: '現場付現金：沒有付款期限、不會逾期取消，當天交給場主' });
    if (isMgmt()) fields.push({ k: 'force', label: '額滿也直接報名（超收，管理層）', t: 'bool' });
    const v = await ui.ask('後台報名' + (target ? '：' + m.sigTarget({ 報名類型: type, 班級: target, 球敘: target }) : '：' + m.stuName(d.stu)), '學員真的不會操作才代建；報名後系統會建立應收並推播付款資訊。', { fields: fields, ok: '報名' });
    if (!v) return;
    if (!type) {
      const t = openTargets().find((o) => o.l === v.target);
      if (!t) return;
      type = t.type; target = t.id;
    }
    let court = '';
    if (type === '球敘') {
      const x = m.game(target);
      const label = (c) => c.name + '（' + c.list.length + '/' + c.cap + '）';
      if (x.courts.length > 1 && !v.court) {
        const v2 = await ui.ask('選場地（球面）', esc(m.label('2_球敘場次', x.g)), { fields: [{ k: 'court', label: '場地', t: 'enum', req: true, opts: x.courts.map(label) }], ok: '報名' });
        if (!v2) return;
        v.court = v2.court;
      }
      court = x.courts.length === 1 ? x.courts[0].id : (x.courts.find((c) => v.court === label(c)) || {}).id || '';
    }
    const stu = d.stu || v.stu;
    if (!stu || stu.charAt(0) === '?') return ui.toast('請從清單選學員', 'bad');
    const rackets = Number(v.rackets) || 0; // v4.22：課程也送（後端檢查課程最多 1 支）
    PB.run('signupNew', { type: type, target: target, studentIds: [stu], court: court, force: v.force === true, rackets: rackets, cash: v.pay === '現場付現金' });
  };
  function openTargets() {
    const t = today();
    // v4.33（11/25 Tammy）：修正 — 球敘那行的註解把 .sort().map() 一起註解掉，學員頁「＋報名」只剩課程可選（v4.14 起）
    const gs = PB.rows('2_球敘場次').filter((g) => day(g['日期']) >= t && ['開放報名', '已額滿'].indexOf(str(g['狀態'])) >= 0 && !m.isCharter(g)) // v4.14：包場不能後台報名
      .sort((a, b) => byKey(day(a['日期']) + str(a['開始時間']), day(b['日期']) + str(b['開始時間'])))
      .map((g) => ({ type: '球敘', id: g['球敘ID'], l: '球敘｜' + m.label('2_球敘場次', g) + (str(g['狀態']) === '已額滿' ? '｜已額滿' : '') }));
    const cls = PB.rows('2_課程班級').filter((c) => ['籌備中', '確定開課', '進行中'].indexOf(str(c['課程狀態'])) >= 0 && !(m.isSingle(c) && day(c['開課日期']) < t))
      .sort((a, b) => byKey(day(a['開課日期']) + str(a['開始時間']), day(b['開課日期']) + str(b['開始時間'])))
      .map((c) => ({ type: '課程', id: c['班級ID'], l: '課程｜' + m.label('2_課程班級', c) }));
    return gs.concat(cls);
  }
  A.sigCancel = async (d) => {
    const r = PB.get('2_報名', d.id);
    const p = m.sigPay(d.id);
    const c = str(r['報名類型']) === '課程' ? PB.get('2_課程班級', r['班級']) : null;
    const x = c ? m.cls(c) : null;
    const formed = x && x.single && ['確定開課', '進行中'].indexOf(x.st) >= 0;
    const fields = (PB.db.cols['2_報名'] || []).indexOf('學員取消原因') >= 0 ? [{ k: 'why', label: '學員的取消原因（選填）', t: 'enum', opts: '學員取消原因', hint: '累積資料找出取消的真正原因' }] : [];
    // v4.37（11/26 Imperfect）：付款回報還沒確認入帳（待確認）→ 先問是否已付款；未付款＝回報改有誤、應收作廢
    const pend = Math.max(0, Math.min(p.pending || 0, p.net));
    const conf = p.net - pend;
    const text = esc(m.sigTarget(r)) + '<br>' + (formed ? '<b>這堂已成班：規則是不退費，可以改用「換人」。</b>確定要例外取消嗎？<br>' : '') +
      (p.net > 0 ? (pend > 0 ? '有 ' + money(pend) + ' 的付款回報還沒確認入帳。' : '已付 ' + money(p.net) + '：請在下面選怎麼處理。') : '未付款的應收會作廢。') + '學員會收到取消通知，候補自動遞補。';
    if (pend > 0) fields.push({ k: 'unconf', label: '這筆付款回報還沒確認入帳，請確定是否已付款？', t: 'enum', opts: ['未付款', '已付款'], req: true, chips: true, hint: '未付款：回報改成「有誤」、應收作廢，不留退款紀錄。已付款：當作已付，接著選怎麼處理' });
    // v4.24：已付款的，取消時直接選怎麼處理
    const PAID_OPTS = ['退款（開退款待辦）'].concat(PB.has('3_抵用金流水') ? ['轉課程抵用金'] : []).concat(['不退費']);
    const paidWhen = conf > 0 ? null : { unconf: ['已付款'] };
    if (p.net > 0) fields.push(Object.assign({ k: 'paid', label: '已付的款項怎麼處理', t: 'enum', opts: PAID_OPTS, value: formed ? '不退費' : PAID_OPTS[0], req: true, chips: true, hint: '退款：先開待辦，匯款後登記退款。轉抵用金：馬上轉入。不退費：留下紀錄，不開待辦' }, paidWhen ? { when: paidWhen } : {}),
      { k: 'keepNote', label: '不退費的原因', t: 'text', when: Object.assign({ paid: ['不退費'] }, paidWhen || {}), placeholder: '例：成班後取消，依規則不退' });
    const v = await ui.ask('取消報名：' + m.stuName(r['學員']), text, { fields: fields, danger: true, ok: '取消報名' });
    if (!v) return;
    const unpaid = pend > 0 && str(v.unconf) === '未付款';
    const keepPaid = conf > 0 || !unpaid;
    PB.run('signupCancel', { ids: [d.id], why: v.why || '', unconfirmed: unpaid ? 'unpaid' : '', paid: !keepPaid ? '' : str(v.paid) === '轉課程抵用金' ? 'credit' : str(v.paid) === '不退費' ? 'keep' : '', keepNote: keepPaid ? v.keepNote || '' : '' });
  };
  A.sigSwap = async (d) => {
    const r = PB.get('2_報名', d.id);
    const v = await ui.ask('換人上課：' + m.stuName(r['學員']), esc(m.sigTarget(r)) + '<br>費用仍算原學員付的；換成的人要先建好學員資料。', { fields: [{ k: 'to', label: '換成', t: 'ref', ref: '1_學員', req: true, other: true }, { k: 'note', label: '備註', t: 'text' }], ok: '換人' });
    if (!v) return;
    if (!v.to || v.to.charAt(0) === '?' || v.to === str(r['學員'])) return ui.toast('請從清單選另一位學員', 'bad');
    PB.run('signupSwap', { id: d.id, to: v.to, note: v.note });
  };
  A.sigPromote = (d) => PB.run('signupPromote', { ids: [d.id] }, { confirm: { title: '手動遞補', text: '不檢查名額，直接改為已報名；系統會建立應收並通知付款。', ok: '遞補' } });
  A.sigMove = async (d) => {
    const r = PB.get('2_報名', d.id);
    const fromC = PB.get('2_課程班級', r['班級']);
    const single = m.isSingle(fromC);
    // 專項課「改報」：只列籌備中、今天以後的專項課（依日期）；期制班「移班」：只列籌備中的期制班
    // v4.0（11/2）：原期制班取消／未成班（或報名是保留中）→ 也可以轉到籌備中的專項課，已付多少就算多少（差額不處理）
    const toSingleOk = !single && (str(r['報名狀態']) === '保留中' || ['取消', '未成班'].indexOf(str((fromC || {})['課程狀態'])) >= 0);
    const mine = new Set(PB.rows('2_報名').filter((x) => str(x['學員']) === str(r['學員']) && ['已報名', '候補', '保留中'].indexOf(str(x['報名狀態'])) >= 0).map((x) => str(x['班級'])));
    // v4.26（11/24 Imperfect）：選項只列同一個據點；同據點沒有可選的，才問要不要列出其他據點
    const sameVenue = (c) => str(c['據點']) === str((fromC || {})['據點']);
    let opts = PB.rows('2_課程班級').filter((c) => {
      if (str(c['課程狀態']) !== '籌備中' || str(c['班級ID']) === str(r['班級'])) return false;
      const cs = m.isSingle(c);
      if (cs && day(c['開課日期']) < today()) return false;
      if (cs === single) return true;
      return toSingleOk && cs && !mine.has(str(c['班級ID']));
    })
      .sort((a, b) => (m.isSingle(a) === m.isSingle(b) ? byKey(day(a['開課日期']) + str(a['開始時間']), day(b['開課日期']) + str(b['開始時間'])) : m.isSingle(a) ? 1 : -1))
      .map((c) => ({ id: c['班級ID'], here: sameVenue(c), l: (m.isSingle(c) ? (single ? '' : '【專項】') + m.singleLabel(c) + '｜' + m.venueName(c['據點']) + '｜' + money(c['費用']) : m.label('2_課程班級', c)) + '（' + m.cls(c).used + '/' + m.cls(c).limit + '）' }));
    if (opts.some((o) => o.here)) opts = opts.filter((o) => o.here);
    else if (opts.length && !(await ui.ask('同據點沒有可以' + (single ? '改報' : '移班') + '的課', esc(m.venueName((fromC || {})['據點'])) + ' 目前沒有其他籌備中的' + (single ? '專項課' : '班級') + '。要列出其他據點的嗎？', { ok: '列出其他據點' }))) return;
    if (!opts.length) return ui.toast(single ? '目前沒有其他招生中的專項課' : toSingleOk ? '目前沒有籌備中的期制班或專項課' : '目前沒有其他籌備中的班級（原班沒取消／未成班，不能轉專項課；請假請用「安排補課」）', 'bad');
    const fields = [{ k: 'to', label: '移到', t: 'enum', req: true, opts: opts.map((o) => o.l) }];
    if (isMgmt()) fields.push({ k: 'force', label: '目標班額滿也移入（管理層）', t: 'bool' });
    const paidNow = m.sigPay(r['報名ID']).net;
    const hint = single ? '已付的費用跟著報名一起移到新的一堂。學校 1,000／球館 1,200：價格不同時差額請另外收或轉抵用金。目標額滿時列入候補。'
      : '移到期制班：應收跟著報名一起移；候補／保留中會改為已報名（已付首堂自動折抵）。目標班額滿時列入候補。' +
        (toSingleOk ? '<br><br>移到【專項】：原班已取消／未成班，學員整個轉去上這堂專項課。<b>已付多少就算這堂的費用，差額不補收、也不退</b>' + '（目前已付 ' + money(paidNow) + '）' + '；一毛都沒付的會照專項課費用重新請款。之後這堂未成班時，學員照專項課規則選改報／抵用金／退款。' : '');
    const v = await ui.ask((single ? '改報：' : '移班：') + m.stuName(r['學員']), hint, { fields: fields, ok: single ? '改報' : '移班' });
    if (!v) return;
    const to = opts.find((o) => o.l === v.to);
    if (to) PB.run('signupMove', { ids: [d.id], classId: to.id, force: v.force === true });
  };

  // ---------------- 收款 ----------------
  A.notifyDone = (d) => PB.run('notifyDone', { ids: [d.id] }); // v4.25
  A.notifyDoneChecked = () => {
    const ids = checked('fail');
    if (!ids.length) return ui.toast('請先勾選');
    PB.run('notifyDone', { ids: ids }, { confirm: { title: '標記 ' + ids.length + ' 則為已處理', text: '這些通知不再列在待處理；通知紀錄還查得到。', ok: '已處理' } });
  };
  A.payConfirm = (d) => PB.run('payConfirm', { ids: [d.id] });
  A.payConfirmChecked = () => {
    const ids = checked('pay');
    if (!ids.length) return ui.toast('請先勾選');
    PB.run('payConfirm', { ids: ids }, { confirm: { title: '確認入帳 ' + ids.length + ' 筆', text: '總額 ' + money(sum(ids, (id) => (PB.get('3_收款明細', id) || {})['金額'])) + '。只確認銀行明細看得到的款項。', ok: '確認入帳' } });
  };
  A.payWrong = async (d) => {
    const v = await ui.ask('標記有誤', '這筆不再算已付（名額可能因此被釋出），請寫原因並聯絡學員。', { fields: [{ k: 'note', label: '原因', t: 'text', req: true }], danger: true, ok: '標記有誤' });
    if (v) PB.run('payWrong', { id: d.id, note: v.note });
  };
  // v4.16：場主交付
  A.handConfirm = (d) => PB.run('handConfirm', { ids: [d.id] });
  // v4.46：0 人專項課教練費確認（月結前）
  A.coach0Confirm = async (d) => {
    const s = PB.get('2_上課場次', d.id);
    if (!s) return null;
    const hasFee = (PB.db.cols['2_上課場次'] || []).indexOf('教練費') >= 0; // v4.47：營運工作台沒有教練費欄（成本只給管理層）→「照付」由伺服器照原本的教練費
    const v = await ui.ask('確認教練費：' + m.sesLabel(s), '這堂開課時 0 人、教練也沒登記現場報名。問過教練後選擇：<br>照付＝付這堂原本排的教練費' + (hasFee ? ' ' + esc(money(s['教練費'])) : '') + '；改金額＝填實際要付的；不付＝0（例如教練沒去）。<br>確認後月結才會結這堂。', {
      fields: [
        { k: 'mode', label: '教練費', t: 'enum', opts: ['照付', '改金額', '不付'], value: '照付', chips: true },
        { k: 'fee', label: '金額（選改金額才用）', t: 'num', value: hasFee ? num(s['教練費']) : '' },
        { k: 'note', label: '說明', t: 'text', hint: '例：教練有到場、等了 30 分鐘沒人來' },
      ], ok: '確認' });
    if (!v) return null;
    if (v.mode === '改金額' && (v.fee === '' || v.fee === null || v.fee === undefined)) return ui.toast('請填金額', 'bad');
    return PB.run('coachFeeConfirm', { id: d.id, mode: v.mode, fee: v.mode === '改金額' ? num(v.fee) : undefined, note: v.note || '' });
  };
  // v4.47（Imperfect 11/30）：場主沒簽到 → 補登到場／沒到
  A.hostSignIn = async (d) => {
    const du = PB.get('2_場主排班', d.duty);
    if (!du) return null;
    const v = await ui.ask('補登到場：' + m.staffName(du['人員']), '確認場主當天有到場後再補登（簽到時間記球敘開始時間）。補登後月結會算這場場主費。', { fields: [{ k: 'note', label: '說明', t: 'text', hint: '例：場主說忘了按、主理人確認有到' }], ok: '補登到場' });
    if (!v) return null;
    return PB.run('hostSignFix', { duty: d.duty, mode: 'in', note: v.note || '' });
  };
  A.hostSignNo = async (d) => {
    const du = PB.get('2_場主排班', d.duty);
    if (!du) return null;
    const v = await ui.ask('場主沒到：' + m.staffName(du['人員']), '這場不付場主費，之後也不再列在這裡。', { fields: [{ k: 'note', label: '原因', t: 'text', req: true }], danger: true, ok: '確認沒到' });
    if (!v) return null;
    return PB.run('hostSignFix', { duty: d.duty, mode: 'no', note: v.note || '' });
  };
  A.handConfirmChecked = () => {
    const ids = checked('hand');
    if (!ids.length) return ui.toast('請先勾選');
    PB.run('handConfirm', { ids: ids }, { confirm: { title: '確認交付 ' + ids.length + ' 筆', text: '總額 ' + money(sum(ids, (id) => (PB.get('3_場主交付', id) || {})['金額'])) + '。只確認已入帳或已收到的現金。', ok: '確認' } });
  };
  A.handWrong = async (d) => {
    const v = await ui.ask('交付有誤', '這筆不算已交付，請寫原因並聯絡場主。', { fields: [{ k: 'note', label: '原因', t: 'text', req: true }], danger: true, ok: '標記有誤' });
    if (v) PB.run('handWrong', { id: d.id, note: v.note });
  };
  A.payRemind = (d) => PB.run('payRemind', { ids: split(d.ids) });
  A.payAdd = async (d) => {
    if (!d.id) return ui.toast('沒有未收的應收', 'bad');
    const rec = PB.get('3_應收帳款', d.id);
    const x = m.rec(d.id);
    const v = await ui.ask('新增收款：' + m.stuName(str(rec['付款人']) || rec['學員']), esc(str(rec['項目說明'])) + '<br>應收 ' + money(x.due) + '、已付 ' + money(x.net) + '、未收 <b>' + money(x.left) + '</b>', {
      fields: [
        { k: 'amount', label: '金額', t: 'money', req: true, value: x.left },
        { k: 'date', label: '收款日期', t: 'date', req: true, value: today() },
        { k: 'method', label: '付款方式', t: 'enum', opts: '收款方式', value: '轉帳', req: true, chips: true },
        { k: 'last5', label: '帳號末五碼', t: 'text', when: { method: ['轉帳'] } },
        { k: 'status', label: '對帳', t: 'enum', opts: ['已確認', '待確認'], value: '已確認', hint: '已在銀行明細看到 → 已確認（學員會收到入帳通知）' },
        { k: 'note', label: '備註', t: 'text' },
      ], ok: '登記收款',
    });
    if (v) PB.run('payAdd', { rid: d.id, amount: v.amount, date: v.date, method: v.method, last5: v.last5, status: v.status, note: v.note });
  };
  /**
   * v4.24（11/23）：退款一條龍 — 退款帳戶獨立欄位（只顯示末五碼）、可先登記「待退款」、
   * 退款同時取消報名；全額退的應收作廢、部分退的應收改成留下的金額 → 學員不再顯示未付
   */
  A.refund = async (d) => {
    const rec = PB.get('3_應收帳款', d.id);
    const x = m.rec(d.id);
    const payer = str(rec['付款人']) || str(rec['學員']);
    const sg = str(rec['報名']) ? PB.get('2_報名', rec['報名']) : null;
    const live = !!sg && ['已報名', '候補', '保留中'].indexOf(str(sg['報名狀態'])) >= 0;
    const fields = [
      { k: 'amount', label: '退款金額', t: 'money', req: true, value: x.net },
      { k: 'state', label: '匯款狀態', t: 'enum', opts: ['已匯出', '還沒匯出（先登記待退款）'], value: '已匯出', req: true, hint: '還沒匯出的會列在待處理「待退款」，匯出後按「已匯出」' },
      { k: 'date', label: '退款日期', t: 'date', req: true, value: today() },
      { k: 'method', label: '方式', t: 'enum', opts: '收款方式', value: '轉帳' },
      { k: 'bank', label: '銀行代碼（3 碼）', t: 'text', when: { method: ['轉帳'] }, placeholder: '例：012' },
      { k: 'acct', label: '退款帳號', t: 'text', when: { method: ['轉帳'] }, hint: '完整帳號只有管理層看得到，其他畫面只顯示末五碼；不要寫在備註' },
      { k: 'note', label: '備註（核准人、原因）', t: 'text', req: true },
    ];
    if (live) fields.push({ k: 'cancel', label: '同時取消這筆報名（' + str(sg['報名狀態']) + '）', t: 'bool', value: true, hint: '不取消的話，退款後系統會當成還沒付款、繼續催繳' });
    if (live && (PB.db.cols['2_報名'] || []).indexOf('學員取消原因') >= 0) fields.push({ k: 'why', label: '學員的取消原因（選填）', t: 'enum', opts: '學員取消原因', when: { cancel: ['true', 'TRUE'] } });
    fields.push({ k: 'adjust', label: '部分退款時，把應收改成留下的金額', t: 'bool', value: true, hint: '例：上過 1 堂退 3 堂 → 應收改成 1 堂的錢，不再顯示未付' });
    const v = await ui.ask('建立退款：' + m.stuName(payer), esc(str(rec['項目說明'])) + '<br>已收 ' + money(x.net) + '。<b>退款金額與方式需主管核准。</b>', { fields: fields, ok: '登記退款', danger: true });
    if (!v) return;
    if (/\d{6,}/.test(str(v.note))) return ui.toast('備註裡看起來有帳號：請改填在「退款帳號」欄（備註所有人都看得到）', 'bad');
    PB.run('refund', { rid: d.id, amount: v.amount, date: v.date, method: v.method, note: v.note, taskId: d.task || '', bank: v.bank || '', acct: v.acct || '',
      state: str(v.state) === '已匯出' ? 'done' : 'todo', cancel: live && v.cancel === true, why: v.why || '', adjust: v.adjust !== false });
  };
  A.refundDone = async (d) => {
    const p = PB.get('3_收款明細', d.id);
    if (!p) return;
    const v = await ui.ask('退款已匯出', '退 ' + money(Math.abs(num(p['金額']))) + (str(p['帳號末五碼']) ? '（末五碼 ' + esc(p['帳號末五碼']) + '）' : '') + '。確認後這筆退款完成；全額退的應收會作廢。', { fields: [{ k: 'date', label: '匯出日期', t: 'date', req: true, value: today() }], ok: '已匯出' });
    if (v) PB.run('refundDone', { ids: [d.id], date: v.date });
  };
  // v4.26：補／改退款帳號（有帳號才會通知主理人）
  A.refundAcctSet = async (d) => {
    const v = await ui.ask('退款帳號', '填好後，下個通知時段（10、12、18、22 點）會透過場主 OA 通知主理人匯款。', { fields: [
      { k: 'bank', label: '銀行代碼（3 碼）', t: 'text', req: true },
      { k: 'acct', label: '帳號（8–16 碼數字）', t: 'text', req: true },
    ], ok: '儲存' });
    if (!v) return;
    const bank = String(v.bank || '').replace(/\D/g, '');
    const acct = String(v.acct || '').replace(/\D/g, '');
    if (bank.length !== 3) return ui.toast('銀行代碼要 3 碼數字', 'bad');
    if (acct.length < 8 || acct.length > 16) return ui.toast('帳號要 8–16 碼數字', 'bad');
    PB.run('refundAcctSet', { id: d.id, bank: bank, acct: acct });
  };
  A.refundAcct = async (d) => {
    const r = await PB.read('refundAcct', { id: d.id });
    if (!r) return;
    const line = (label, val) => '<tr><td class="mut" style="width:5em">' + label + '</td><td><b style="font-size:1.05rem">' + esc(val || '—') + '</b></td><td style="text-align:right">' + (val ? ui.btn('複製', 'copyText', { v: val, what: label }, 'sm ghost') : '') + '</td></tr>';
    ui.modal({ title: '退款帳號', body: (r.acct ? '' : '<div class="note warn">這筆只記了末五碼，沒有完整帳號。</div>') + '<div class="tbl-wrap"><table class="tbl"><tbody>' + line('銀行代碼', r.bank) + line('帳號', r.acct || r.last5) + line('金額', String(Math.round(r.amount))) + '</tbody></table></div>' });
  };
  A.copyText = (d) => PB.copy(d.v, d.what);

  // ================================================================
  // 上課場次（點名、請假、改期）
  // ================================================================
  function openSes(id) {
    ui.sheet(() => { const s = PB.get('2_上課場次', id); return s ? m.sesLabel(s) : null; }, () => sesBody(id), 'ses');
  }
  A.openSes = (d) => openSes(d.id);
  function sesBody(id) {
    const s = PB.get('2_上課場次', id);
    const c = PB.get('2_課程班級', s['班級']);
    const st = str(s['場次狀態']);
    const att = PB.ix.attBySes[id] || [];
    const attBy = {};
    att.forEach((a) => { attBy[str(a['學員'])] = a; });
    const x = m.cls(c);
    const mkSes = m.isMakeupSes(s);
    const roster = mkSes ? [] : (x ? x.active : []).map((r) => r['學員']); // v2.6：期末補課堂只列排了補課的學員
    att.filter((a) => roster.indexOf(str(a['學員'])) < 0).forEach((a) => roster.push(str(a['學員'])));
    const can = st === '預定' && PB.forms['2_課程班級'];
    const acts = can ? [ui.btn('改期', 'sesMove', { id: id }, 'pri'), ui.btn('換教練', 'sesCoach', { id: id }), ui.btn('停課', 'sesCancel', { id: id }, 'bad')] : [];
    // v3.3：改期後的新場次（還沒點名）可以修正或撤銷
    if (can && str(s['原場次']) && !str(s['點名確認時間'])) acts.push(ui.btn('修正改期', 'sesMoveFix', { id: id }), ui.btn('撤銷改期', 'sesMoveUndo', { id: id }, 'ghost'));
    acts.push(ui.btn('班級', 'openClass', { id: s['班級'] }, 'ghost'));
    if (st === '已完成') acts.push(ui.btn('看日誌', 'journal', { id: id }, 'ghost'));
    const fixable = st === '已完成' && day(s['日期']) >= addDays(today(), -(PB.cfg.fixDays || 120)) && !!PB.forms['2_課程班級'];
    const orig = str(s['原場次']) ? PB.get('2_上課場次', s['原場次']) : null;
    const moved = st === '改期' ? PB.rows('2_上課場次').find((n) => str(n['原場次']) === id) : null;
    const rows = roster.map((sid) => {
      const a = attBy[sid];
      const ast = a ? str(a['狀態']) : '';
      const reg = x && x.active.find((r) => str(r['學員']) === sid);
      const leaves = reg ? (PB.ix.attByStu[sid] || []).filter((y) => str(y['報名']) === str(reg['報名ID']) && str(y['狀態']) === '請假').length : 0;
      const b = [];
      if (st === '預定' && !a && reg) b.push(btn('登記請假', 'leave', { ses: id, stu: sid }));
      if (st === '預定' && ast === '請假') b.push(btn('取消請假', 'leaveCancel', { id: a['出缺勤ID'] }, 'ghost'));
      if (st === '預定' && ast === '補課出席' && str(a['補課來源'])) b.push(btn('取消補課', 'makeupCancel', { id: a['出缺勤ID'] }, 'ghost'));
      if (ast === '請假' && !(PB.ix.attBySrc[str(a['出缺勤ID'])] || []).length) b.push(btn('安排補課', 'makeup', { id: a['出缺勤ID'] }));
      // v4.42：專項課 24 小時內突發意外、急症 → 行政審核後發球敘券（不補課）
      if (x && x.single && reg && st !== '取消' && (!a || ast === '缺席') && !(a && /特殊請假/.test(str(a['備註'])))) b.push(btn('特殊請假', 'leaveSpecial', { ses: id, stu: sid }, 'ghost'));
      if (st === '已完成' && fixable && a) b.push(btn('修正', 'attFix', { id: a['出缺勤ID'] }, 'ghost'));
      if (st === '已完成' && fixable && !a && reg) b.push(btn('補登', 'attFix', { ses: id, stu: sid }));
      const tag = ast ? '<span class="badge ' + ({ 出席: 'ok', 補課出席: 'info', 請假: 'warn', 缺席: 'bad' }[ast] || '') + '">' + esc(ast === '補課出席' && st === '預定' ? '補課（預定）' : ast) + '</span>' : (st === '已完成' ? '<span class="badge">未記錄</span>' : '');
      return row({ act: 'openStu', id: sid, t: esc(m.stuName(sid)) + ' ' + tag, s: esc((leaves ? '本期已請假 ' + leaves + ' 次' : '') + (a && str(a['到場時間']) ? '・到場 ' + str(a['到場時間']).slice(11, 16) : '') + (a && day(a['補課期限']) ? '・補課期限 ' + fmtD(a['補課期限']) : '')), r: b.join('') });
    }).join('');
    return '<div class="acts">' + acts.join('') + '</div>' + kv([
      ['狀態', st === '取消' ? '<span class="badge bad">停課</span>' : '<span class="badge ' + (st === '已完成' ? 'ok' : '') + '">' + esc(st) + '</span>' + (st === '已完成' && str(s['點名確認時間']) ? ' <span class="mut">' + esc(m.staffName(s['點名確認人']) + ' ' + fmtDT(s['點名確認時間'])) + '</span>' : '')],
      ['班級', esc(m.classLabel(c)) + ' ' + m.classBadge(str(c && c['課程狀態']))],
      ['時間', esc(fmtD(s['日期']) + ' ' + m.hm(s['開始時間'], s['結束時間']))],
      ['地點', esc(m.venueName(s['據點']) + '・' + m.courtName(s['使用場地']))],
      ['教練', esc(m.staffName(s['授課教練']) || '未排')],
      ['改期', orig ? esc('由 ' + fmtD(orig['日期']) + ' 改到這天（' + str(s['改期原因']) + '）') : moved ? esc('已改到 ' + fmtD(moved['日期'])) : ''],
      ['日誌', (PB.ix.journalBySes[id] || []).length ? '已寫' : st === '已完成' ? '<span class="badge warn">未寫</span>' : ''],
      ['補課堂', mkSes ? '期末補課堂：只有排了補課的學員要來（系統依請假自動安排）' : ''],
      ['備註', esc(s['備註'])],
    ]) + sec('學員', roster.length + ' 人') + card(rows || ui.empty('沒有學員'));
  }
  A.leave = (d) => {
    const s = PB.get('2_上課場次', d.ses);
    const c = s ? PB.get('2_課程班級', s['班級']) : null;
    const single = c && m.isSingle(c);
    PB.run('leave', { sessionId: d.ses, studentIds: [d.stu] }, { confirm: { title: '登記請假：' + m.stuName(d.stu), text: single
      ? '專項課請假：保留一次補課（請假日起 60 天，安排同程度的專項課，差額不收）；名額會釋出給別人報名。後台登記不受 LINE 的 24 小時限制（例外情況）；24 小時內的突發狀況請改用「特殊請假」發球敘券。'
      : '後台登記不受 LINE 的 8 小時與次數限制（例外情況）。補課期限由系統依課程類型補上，並通知教練。', ok: '登記請假' } });
  };
  // v4.42（11/28 業主制度）：專項課上課前 24 小時內遇突發意外、急症，經行政審核 → 不補課、發一張球敘券（免費一場球敘，1 個月內）
  A.leaveSpecial = async (d) => {
    const s = PB.get('2_上課場次', d.ses);
    const v = await ui.ask('特殊請假：' + m.stuName(d.stu), esc(m.sesLabel(s)) + '<br>上課前 24 小時內遇突發意外或急症，審核通過後：這堂記為缺席、<b>不補課</b>，發一張<b>球敘券</b>（免費參加一場球敘，學校、球館都可以，不含租球拍；1 個月內有效）。<br>同一堂只能發一張；系統會用 LINE 通知學員。', {
      fields: [{ k: 'note', label: '審核內容', t: 'text', req: true, hint: '例如：急症，已看到就醫證明' }], ok: '審核通過，發球敘券',
    });
    if (v) PB.run('leaveSpecial', { sessionId: d.ses, studentId: d.stu, note: v.note });
  };
  A.leaveCancel = (d) => PB.run('leaveCancel', { id: d.id }, { confirm: { title: '取消請假', text: '學員改為照常上課。' } });
  A.makeupCancel = (d) => PB.run('makeupCancel', { id: d.id }, { confirm: { title: '取消補課安排', text: '這次請假會回到「待補課」。' } });
  A.makeup = async (d) => {
    const lv = PB.get('2_出缺勤', d.id);
    const fromSes = PB.get('2_上課場次', lv['上課場次']);
    const fromCls = fromSes ? PB.get('2_課程班級', fromSes['班級']) : null;
    const t = today();
    const fromSingle = !!fromCls && m.isSingle(fromCls); // v4.42：專項課請假 → 只補同程度的專項課、任何據點
    // v3.8（10/31）：已安排的補課（例：系統自動排的期末補課堂）可以改排；原本那筆一起取消
    const cur = (PB.ix.attBySrc[str(lv['出缺勤ID'])] || [])[0] || null;
    const curSes = cur ? PB.get('2_上課場次', cur['上課場次']) : null;
    if (cur && curSes && str(curSes['場次狀態']) !== '預定') return ui.toast('原本安排的補課已點名，不能改排', 'bad');
    const opts = PB.rows('2_上課場次').filter((s) => str(s['場次狀態']) === '預定' && day(s['日期']) >= t && (!day(lv['補課期限']) || day(s['日期']) <= day(lv['補課期限'])) && str(s['場次ID']) !== str(lv['上課場次']) && (!cur || str(s['場次ID']) !== str(cur['上課場次'])))
      .map((s) => {
        const c = PB.get('2_課程班級', s['班級']);
        if (!c) return null;
        const x = m.cls(c);
        const single = m.isSingle(c);
        // v3.8：專項課（籌備中／確定開課）也可以補課，不另外收費（扣原班 1 堂）
        if ((single ? ['籌備中', '確定開課'] : ['確定開課', '進行中']).indexOf(str(c['課程狀態'])) < 0) return null;
        const att = PB.ix.attBySes[str(s['場次ID'])] || [];
        const n = single ? x.used : x.active.length - att.filter((a) => str(a['狀態']) === '請假').length + att.filter((a) => str(a['狀態']) === '補課出席').length;
        if (single && n >= x.limit) return null; // 專項課額滿不列
        if (fromSingle && (!single || str(c['班級ID']) === str(fromCls['班級ID']) || (str(fromCls['程度']) && str(c['程度']) && str(c['程度']) !== str(fromCls['程度'])))) return null; // v4.42
        const same = fromCls && (single ? str(c['程度']) === str(fromCls['程度']) : str(c['課程類型']) === str(fromCls['課程類型']) && str(c['程度']) === str(fromCls['程度']));
        const tag = single ? '【專項】' + str(c['課程名稱']) + (str(c['課程狀態']) === '籌備中' ? '（待成班）' : '') + '｜' : '';
        return { id: s['場次ID'], same: same, here: !fromSes || str(s['據點']) === str(fromSes['據點']), l: (same ? '★ ' : '') + tag + m.sesLabel(s) + '｜' + m.venueName(s['據點']) + '｜' + n + '/' + x.limit + ' 人', d: day(s['日期']) };
      }).filter(Boolean).sort((a, b) => (a.same === b.same ? byKey(a.d, b.d) : a.same ? -1 : 1));
    if (!opts.length) return ui.toast('補課期限內沒有可安排的場次', 'bad');
    // v4.26（11/24）：只列同據點；同據點沒有才問要不要列其他據點
    let list = fromSingle ? opts : opts.filter((o) => o.here); // v4.42：專項課請假任何據點都可以
    if (!list.length) { if (!(await ui.ask('同據點沒有可以補課的場次', '補課期限內 ' + esc(m.venueName(fromSes && fromSes['據點'])) + ' 沒有可安排的場次。要列出其他據點的嗎？', { ok: '列出其他據點' }))) return; list = opts; }
    const head = '請假：' + esc(m.sesLabel(fromSes)) + (cur ? '<br>目前補課：' + esc(m.sesLabel(curSes)) + '（改排後這筆會取消）' : '') +
      (fromSingle ? '<br>專項課請假：只列同程度的專項課（任何據點、差額不收）；補課那堂再請假就視同用掉。' : '<br>★＝同課程類型、同程度（專項課看程度）。教練點名確認後才扣原班 1 堂。') + '<br>【專項】＝單堂專項課：不另外收費；佔名額、算成班人數；未成班時補課自動取消並通知學員。';
    const v = await ui.ask((cur ? '改排補課：' : '安排補課：') + m.stuName(lv['學員']), head, { fields: [{ k: 's', label: '補課場次', t: 'enum', req: true, opts: list.map((o) => o.l) }, { k: 'note', label: '備註', t: 'text' }], ok: cur ? '改排' : '安排' });
    if (!v) return;
    const o = list.find((x) => x.l === v.s);
    if (o) PB.run('makeup', { leaveId: d.id, sessionId: o.id, note: v.note, replace: cur ? str(cur['出缺勤ID']) : '' });
  };
  A.sesMove = async (d) => {
    const s = PB.get('2_上課場次', d.id);
    const courts = (PB.ix.courtByVenue[str(s['據點'])] || []).map((c) => ({ v: str(c['場地ID']), l: str(c['場地名稱']) }));
    const fields = [
      { k: 'date', label: '新日期', t: 'date', req: true, hint: '要是這班時段的「可用」日；沒有的話請特助先新增可用日' },
      { k: 'start', label: '開始時間', t: 'time', value: str(s['開始時間']).slice(0, 5) },
      { k: 'end', label: '結束時間', t: 'time', value: str(s['結束時間']).slice(0, 5) },
      { k: 'court', label: '場地', t: 'enum', opts: courts.map((c) => c.l), value: m.courtName(s['使用場地']) },
      { k: 'coach', label: '授課教練', t: 'enum', opts: coaches().map((c) => c.l), value: m.staffName(s['授課教練']) },
      { k: 'reason', label: '改期原因（會通知學員）', t: 'text', req: true, hint: '例：教練請假、場地被借用、颱風停課' },
    ];
    if (isMgmt()) fields.push({ k: 'force', label: '略過可用日與場地檢查（管理層）', t: 'bool' });
    const v = await ui.ask('改期：' + m.sesLabel(s), '原場次會標記「改期」保留紀錄，另建一堂新場次；學員與教練約 ' + PB.cfg.scanMin + ' 分鐘內收到改期通知。', { fields: fields, ok: '改期' });
    if (!v) return;
    PB.run('sessionReschedule', { id: d.id, date: v.date, start: v.start, end: v.end, court: (courts.find((c) => c.l === v.court) || {}).v, coach: (coaches().find((c) => c.l === v.coach) || {}).v, reason: v.reason, force: v.force === true });
  };
  // v3.3：修正改期 — 改期時日期／時間填錯，直接改這一堂（不再多建一列）
  A.sesMoveFix = async (d) => {
    const s = PB.get('2_上課場次', d.id);
    const o = PB.get('2_上課場次', s['原場次']);
    const courts = (PB.ix.courtByVenue[str(s['據點'])] || []).map((c) => ({ v: str(c['場地ID']), l: str(c['場地名稱']) }));
    const fields = [
      { k: 'date', label: '正確日期', t: 'date', req: true, value: day(s['日期']) },
      { k: 'start', label: '開始時間', t: 'time', value: str(s['開始時間']).slice(0, 5) },
      { k: 'end', label: '結束時間', t: 'time', value: str(s['結束時間']).slice(0, 5) },
      { k: 'court', label: '場地', t: 'enum', opts: courts.map((c) => c.l), value: m.courtName(s['使用場地']) },
      { k: 'coach', label: '授課教練', t: 'enum', opts: coaches().map((c) => c.l), value: m.staffName(s['授課教練']) },
      { k: 'reason', label: '改期原因（要改才填）', t: 'text', hint: '目前：' + (str(s['改期原因']) || '未填') },
      { k: 'note', label: '修正說明（記在備註）', t: 'text', hint: '例：原本誤填 11/7，應為 11/14' },
    ];
    if (isMgmt()) fields.push({ k: 'force', label: '略過可用日與場地檢查（管理層）', t: 'bool' });
    const v = await ui.ask('修正改期：' + m.sesLabel(s), '原場次 ' + esc(o ? fmtD(o['日期']) : '') + ' 改到 ' + esc(fmtD(s['日期'])) + '，日期或時間填錯時用這裡直接改，不會再多一筆改期紀錄。<br>改期通知還沒發出 → 學員只會收到一則（修正後的時間）；已經發出 → 會再收到一則時間異動。日曆約 15 分鐘內更新。<br>要改回原本的時間請用「撤銷改期」。', { fields: fields, ok: '修正' });
    if (!v) return;
    PB.run('sessionRescheduleFix', { id: d.id, date: v.date, start: v.start, end: v.end, court: (courts.find((c) => c.l === v.court) || {}).v, coach: (coaches().find((c) => c.l === v.coach) || {}).v, reason: v.reason, note: v.note, force: v.force === true });
  };
  // v3.3：撤銷改期 — 不該改期時，刪掉這一堂、原場次恢復預定
  A.sesMoveUndo = async (d) => {
    const s = PB.get('2_上課場次', d.id);
    const o = PB.get('2_上課場次', s['原場次']);
    if (!o) return ui.toast('找不到原場次', 'bad');
    const fields = [{ k: 'note', label: '原因（記在原場次備註）', t: 'text', hint: '例：誤按改期、颱風沒來照常上課' }];
    if (isMgmt()) fields.push({ k: 'force', label: '略過原時間的場地檢查（管理層）', t: 'bool' });
    const v = await ui.ask('撤銷改期：' + m.sesLabel(s), '刪除這一堂（' + esc(fmtD(s['日期'])) + '），原場次 <b>' + esc(fmtD(o['日期']) + ' ' + m.hm(o['開始時間'], o['結束時間'])) + '</b> 恢復上課。<br>學員與教練約 ' + PB.cfg.scanMin + ' 分鐘內收到「照原時間上課」通知；日曆約 15 分鐘內更新。', { fields: fields, danger: true, ok: '撤銷改期' });
    if (!v) return;
    PB.run('sessionRescheduleUndo', { id: d.id, note: v.note, force: v.force === true });
  };
  /** 教練這天這段時間能不能排（不可排日期、同時段已有課）；可以 → '' */
  function coachBusy(coachId, dk, start, end, skipSes) {
    const p = PB.get('1_人員', coachId);
    if (p && str(p['在職狀態']) && str(p['在職狀態']) !== '在職') return str(p['在職狀態']);
    const un = PB.rows('2_教練不可排日期').find((r) => str(r['教練']) === coachId && day(r['開始日期']) && day(r['開始日期']) <= dk && (day(r['結束日期']) || day(r['開始日期'])) >= dk);
    if (un) return '登記不可排' + (str(un['原因']) ? '（' + str(un['原因']) + '）' : '');
    const mins = (t) => { const x = str(t).match(/(\d{1,2}):(\d{2})/); return x ? +x[1] * 60 + +x[2] : 0; };
    const hit = (PB.ix.sesByDay[dk] || []).find((x) => str(x['授課教練']) === coachId && str(x['場次ID']) !== skipSes && ['取消', '改期'].indexOf(str(x['場次狀態'])) < 0 && mins(x['開始時間']) < mins(end) && mins(start) < mins(x['結束時間']));
    return hit ? '已排 ' + m.classLabel(PB.get('2_課程班級', hit['班級'])) : '';
  }
  PB.coachBusy = coachBusy;
  A.sesCoach = async (d) => {
    const s = PB.get('2_上課場次', d.id);
    const list = coaches().filter((c) => c.v !== str(s['授課教練'])).map((c) => {
      const why = coachBusy(c.v, day(s['日期']), s['開始時間'], s['結束時間'], str(s['場次ID']));
      return Object.assign({}, c, { why: why, l2: c.l + (why ? '（' + why + '）' : '（可排）') });
    }).sort((a, b) => (!!a.why === !!b.why ? a.l.localeCompare(b.l, 'zh-Hant') : a.why ? 1 : -1));
    const c = PB.get('2_課程班級', s['班級']);
    const formed = c && ['確定開課', '進行中'].indexOf(str(c['課程狀態'])) >= 0;
    const fields = [{ k: 'coach', label: '新教練', t: 'enum', req: true, opts: list.map((x) => x.l2), hint: '括號裡是這個時段能不能排' }];
    if (isMgmt()) fields.push({ k: 'force', label: '教練不能排也照樣指派（管理層）', t: 'bool' });
    const v = await ui.ask('換教練：' + m.sesLabel(s), '目前：' + esc(m.staffName(s['授課教練']) || '未排') + '。教練費依新教練的費率重算。' + (formed ? '新舊教練與學員約 ' + PB.cfg.scanMin + ' 分鐘內收到通知。' : '這堂還沒成班：成班後教練才會在明日課表看到，需要的話請先私訊告知。'), { fields: fields, ok: '更換' });
    if (!v) return;
    const pick = list.find((x) => x.l2 === v.coach);
    if (!pick) return;
    if (pick.why && v.force !== true) return ui.toast(pick.l + ' 不能排：' + pick.why, 'bad');
    PB.run('sessionCoach', { id: d.id, coach: pick.v, force: v.force === true });
  };
  A.sesCancel = async (d) => {
    const s = PB.get('2_上課場次', d.id);
    const v = await ui.ask('停課：' + m.sesLabel(s), '這一堂不上、不補（要補請用「改期」）。學員與教練會收到通知。', { fields: [{ k: 'reason', label: '原因', t: 'text', req: true }], danger: true, ok: '停課' });
    if (v) PB.run('sessionCancel', { id: d.id, reason: v.reason });
  };

  // ================================================================
  // 球敘
  // ================================================================
  const Games = {
    id: 'games', label: '球敘', icon: 'ball', show: isOps, nav: false,
    render(p) {
      const tab = p.tab || '近期';
      const t = today();
      const kw = str(p.q).toLowerCase();
      let list = PB.rows('2_球敘場次');
      if (tab === '近期') list = list.filter((g) => day(g['日期']) >= t && str(g['狀態']) !== '草稿');
      else if (tab === '草稿') list = list.filter((g) => str(g['狀態']) === '草稿' && day(g['日期']) >= t);
      else list = list.filter((g) => day(g['日期']) < t && day(g['日期']) >= addDays(t, -45));
      if (kw) list = list.filter((g) => m.label('2_球敘場次', g).toLowerCase().indexOf(kw) >= 0);
      list.sort((a, b) => (tab === '過去' ? -1 : 1) * byKey(day(a['日期']) + str(a['開始時間']), day(b['日期']) + str(b['開始時間'])));
      const drafts = PB.rows('2_球敘場次').filter((g) => str(g['狀態']) === '草稿' && day(g['日期']) >= t).length;
      const top = '<div class="ptop"><h1>球敘</h1><span class="sp"></span>' + (PB.forms['2_課程班級'] ? ui.btn('包場', 'pvNew', { kind: '包場球敘' }, '', 'plus') : '') + (PB.forms['2_球敘場次'] ? ui.btn('新增球敘', 'gameNew', {}, 'pri', 'plus') : '') + '</div>' + // v4.14：包場
        '<div class="ptop"><div class="chips">' + ['近期', '草稿', '過去'].map((k) => '<button class="chip' + (k === tab ? ' on' : '') + '" data-act="param" data-k="tab" data-v="' + k + '">' + k + (k === '草稿' && drafts ? '<span class="c">' + drafts + '</span>' : '') + '</button>').join('') + '</div><span class="sp"></span>' +
        '<label class="search">' + PB.icon('search') + '<input placeholder="搜尋據點、日期" value="' + esc(p.q || '') + '" data-input="gameSearch"></label></div>';
      const gRow = (g) => {
        const x = m.game(g);
        return row({ act: 'openGame', id: g['球敘ID'], when: m.hm(g['開始時間']) + '<small>' + m.hm(g['結束時間']).slice(0, 5) + '</small>', t: esc(m.venueName(g['據點']) + '・' + m.gameLabel(g)) + ' ' + m.gameBadge(x.st, g) + (x.cancelPending ? ' <span class="badge info">取消處理中</span>' : ''), s: esc(x.courts.map((c) => c.name).join('、') + '・' + (str(g['費用']) !== '' ? money(g['費用']) : '未填費用') + (x.hostless && !x.hosts.length ? '・無場主' : '・場主 ' + (x.hosts.map((h) => h.name).join('、') || '未排'))), r: '<span class="badge">' + x.active.length + '/' + x.limit + '</span>' + (x.wait.length ? '<span class="badge warn">候補 ' + x.wait.length + '</span>' : '') });
      };
      // 依日期分組，點日期展開（搜尋時全部展開）
      const groups = uniq(list.map((g) => day(g['日期']))).map((d) => {
        const gs = list.filter((g) => day(g['日期']) === d);
        const xs = gs.map((g) => m.game(g));
        const venues = uniq(gs.map((g) => m.venueName(g['據點'])));
        const wait = sum(xs, (x) => x.wait.length);
        return {
          id: d, title: fmtD(d) + (d === t ? '（今天）' : ''), count: gs.length,
          meta: esc(venues.join('、')) + '・報名 ' + sum(xs, (x) => x.active.length) + '/' + sum(xs, (x) => x.limit) + (wait ? ' <span class="badge warn">候補 ' + wait + '</span>' : ''),
          body: () => card(gs.map(gRow).join('')),
        };
      });
      const view = ui.groups(groups, {}, { key: 'games:' + tab, menu: false, unit: '場', forceOpen: !!kw });
      return top + (view || card(ui.empty(tab === '草稿' ? '沒有待開放的草稿' : '沒有球敘')));
    },
  };
  function openGame(id) {
    ui.sheet(() => { const g = PB.get('2_球敘場次', id); return g ? fmtD(g['日期']) + ' ' + m.venueName(g['據點']) : null; }, () => gameBody(id), 'game');
  }
  A.openGame = (d) => openGame(d.id);
  const gameStartMs = (g) => { const d = day(g['日期']); return d ? new Date(d.replace(/-/g, '/') + ' ' + (str(g['開始時間']).slice(0, 5) || '00:00')).getTime() : 0; };
  A.gameForm = (d) => {
    const g = PB.get('2_球敘場次', d.id);
    const x = m.game(g);
    const min = num(g['人數下限']) || (m.gameType(g['球敘類型']).min || 4) * Math.max(1, x.courts.length);
    const paid = x.active.filter((r) => m.sigPay(r['報名ID']).left <= 0).length;
    const host = x.hosts.length ? 1 : 0;
    const short = x.active.length + host < min;
    return PB.run('gameFormConfirm', { id: d.id }, { confirm: { title: '確認成團：' + m.gameLabel(g),
      text: (short ? '<div class="note warn" style="margin-bottom:8px"><b>目前 ' + (x.active.length + host) + ' 人（含場主），成團人數 ' + min + ' 人</b>，仍要成團。</div>' : '') +
        '已報名 ' + x.active.length + ' 人（已付 ' + paid + '）' + (host ? '＋場主' : '') + '。<br>確認後系統<b>不會再自動取消或合併面數</b>，報名頁顯示「已成團，歡迎加入」；不會另外通知學員。<br>開始前 24 小時以前都可以「撤回成團」。不成團請用「取消球敘」。',
      ok: '確認成團' } });
  };
  A.gameFormUndo = (d) => PB.run('gameFormUndo', { id: d.id }, { confirm: { title: '撤回成團', text: '清掉成團紀錄：開始前 24 小時照常由系統自動檢查（人數不足會合併面數或取消）。', ok: '撤回' } });
  function gameBody(id) { return gameTiles(id) + gameBodyMain(id) + gameNotify(id); }
  function gameBodyMain(id) {
    const g = PB.get('2_球敘場次', id);
    if (m.isCharter(g)) return charterBody(id); // v4.14
    const x = m.game(g);
    const t = today();
    const acts = [];
    const can = !!PB.forms['2_球敘場次'];
    if (can && x.st === '草稿') acts.push(ui.btn('開放報名', 'gameOpen', { id: id }, 'pri'));
    if (['開放報名', '已額滿'].indexOf(x.st) >= 0 && day(g['日期']) >= t) acts.push(ui.btn('後台報名', 'sigNew', { type: '球敘', target: id }, '', 'plus'), ui.btn('報名連結', 'copyLink', { type: '球敘', id: id }, 'ghost', 'link'));
    if (can && ['取消', '已結束'].indexOf(x.st) < 0 && day(g['日期']) >= t && !x.cancelPending) acts.push(ui.btn(x.st === '草稿' ? '取消草稿' : '取消球敘', 'gameCancel', { id: id }, 'bad'));
    // v4.32（11/24 Imperfect）：自己判斷成團，不必等開始前 24 小時的自動檢查
    const formCol = (PB.db.cols['2_球敘場次'] || []).indexOf('成團檢查時間') >= 0;
    if (PB.GAME_FORM_AUTO && formCol && ['開放報名', '已額滿'].indexOf(x.st) >= 0 && !str(g['取消請求時間']) && !m.isCharter(g)) { // v4.43：業主 11/30 球敘不判斷成團 → 不顯示確認／撤回成團
      if (!str(g['成團檢查時間']) && day(g['日期']) >= t) acts.push(ui.btn('確認成團', 'gameForm', { id: id }, 'pri'));
      else if (str(g['成團檢查時間']) && gameStartMs(g) - Date.now() > 24 * 3600000) acts.push(ui.btn('撤回成團', 'gameFormUndo', { id: id }, 'ghost'));
    }
    if (can && x.st === '草稿' && !x.sigs.length) acts.push(ui.btn('刪除草稿', 'gameDelete', { id: id }, 'ghost'));
    if (can && ['草稿', '開放報名', '已額滿'].indexOf(x.st) >= 0) acts.push(ui.btn('編輯', 'gameEdit', { id: id }, 'ghost'));
    if (PB.ksOk('game', id)) acts.push(ui.btn('更換種類', 'kindSwap', { t: 'game', id: id }, 'ghost')); // v4.12
    if (PB.has('3_抵用金流水') && x.st !== '草稿') acts.push(ui.btn('補償抵用金', 'compGroup', { type: '球敘', id: id }, 'ghost')); // v4.28
    if (x.sigs.some(tfCanMove)) acts.push(ui.btn('移班', 'tfGroup', { type: '球敘', id: id }, 'ghost')); // v4.33
    const lv = split(g['程度']).map(m.levelName).join('、');
    const courts = x.courts.map((c) => sec(c.name, c.list.length + '／' + c.cap + ' 人') + card(c.list.map((r) => sigRow(r, 'game')).join('') || ui.empty('還沒有人'))).join('');
    const noCourt = x.active.filter((r) => !split(g['使用場地']).some((c) => c === str(r['場地'])));
    return '<div class="acts">' + acts.join('') + '</div>' + kv([
      ['狀態', m.gameBadge(x.st, g) + (x.cancelPending ? ' <span class="badge info">取消處理中：系統正在通知學員</span>' : '')],
      ['時間', esc(fmtD(g['日期']) + ' ' + m.hm(g['開始時間'], g['結束時間']))],
      ['地點', esc(m.venueName(g['據點']) + '・' + x.courts.map((c) => c.name).join('、'))],
      x.active.some((r) => m.isCashPay(r) && m.sigPay(r['報名ID']).left > 0) ? ['現場付現金', (() => { const cs = x.active.filter((r) => m.isCashPay(r) && m.sigPay(r['報名ID']).left > 0); return cs.length + ' 人・未收 ' + money(cs.reduce((t, r) => t + m.sigPay(r['報名ID']).left, 0)) + ' <span class="mut">（場主當天收款登錄）</span>'; })()] : null, // v4.43
      ['類型', esc(m.gameKind(g)) + (m.gameType(g['球敘類型']).legacy || m.gameType(g['球敘類型']).unknown ? ' <span class="badge warn" title="0_球敘類型 找不到這個值；特助執行 migrateGameTypes() 後會換成新類型">舊類型</span>' : '')], // v3.6
      ['程度', lv ? esc(lv) + (m.gameType(g['球敘類型']).rule === '分級' ? ' <span class="mut">（分級：依程度擋，往上相容）</span>' : ' <span class="mut">（建議，不擋報名）</span>') : '<span class="mut">不指定</span>'], // v4.1
      ['費用', str(g['費用']) !== '' ? esc(money(g['費用']) + '／人') : '<span class="badge bad">未填（不能開放報名）</span>'],
      ...(x.rackets !== null ? [['球拍租借', esc('已報名的人租 ' + x.rackets + ' 支') + (x.racketStock !== null ? esc('・據點庫存 ' + x.racketStock + ' 支（同時段共用）') : '')]] : []), // v3.0
      PB.GAME_FORM_AUTO ? ['成團', str(g['成團檢查時間']) && !str(g['取消請求時間']) ? '<span class="badge ok">已成團</span> ' + esc('確認時間 ' + fmtDT(g['成團檢查時間'])) : str(g['成團檢查時間']) ? esc('已檢查 ' + fmtDT(g['成團檢查時間'])) : ['開放報名', '已額滿'].indexOf(x.st) >= 0 ? '<span class="mut">開始前 24 小時依已付款人數檢查（每面 ' + esc(String(m.gameType(g['球敘類型']).min || 6)) + ' 人；不足先合併面數，仍不足就取消）</span>' : '<span class="mut">—</span>'] : null, // v3.7；v4.43 不判斷成團時不顯示
      ['名額', esc('已報名 ' + x.active.length + '／上限 ' + x.limit + '・剩 ' + x.left) + (x.walkin.length ? ' <span class="badge warn">現場待確認 ' + x.walkin.length + '</span>' : '') + (x.checked ? ' <span class="badge ok">簽到 ' + x.checked + '</span>' : '')],
      ['場主', hostCell(g, x, can && ['草稿', '開放報名', '已額滿'].indexOf(x.st) >= 0 && day(g['日期']) >= t)],
      ['計分', esc((str(g['每場分數']) || '15') + ' 分' + (g['需贏2分'] === false ? '・不需贏 2 分' : ''))],
    ]) + courts + (noCourt.length ? sec('未分面', noCourt.length + ' 人') + card(noCourt.map((r) => sigRow(r, 'game')).join('')) : '') +
      (x.wait.length ? sec('候補', x.wait.length + ' 人') + card(x.wait.map((r) => sigRow(r, 'game')).join('')) : '');
  }
  // ---- v4.14（11/11）包場球敘詳情 ----
  const chSig = (x) => x.sigs.find((r) => /^charter/.test(str(r['來源代碼'])) && str(r['報名狀態']) !== '已取消') || x.sigs.find((r) => /^charter/.test(str(r['來源代碼']))) || x.sigs[0] || null;
  /** 同一組包場（2_報名.同行批次 相同）的球敘，依日期排 */
  const chGroup = (g, sig) => {
    const batch = sig ? str(sig['同行批次']) : '';
    if (!batch) return [{ g: g, sig: sig }];
    return PB.rows('2_報名').filter((r) => str(r['同行批次']) === batch && str(r['報名類型']) === '球敘').map((r) => ({ g: PB.get('2_球敘場次', r['球敘']), sig: r })).filter((o) => o.g)
      .sort((a, b) => byKey(day(a.g['日期']) + hmOf(a.g['開始時間']), day(b.g['日期']) + hmOf(b.g['開始時間'])));
  };
  function charterBody(id) {
    const g = PB.get('2_球敘場次', id);
    const x = m.game(g);
    const t = today();
    const can = !!PB.forms['2_球敘場次'];
    const sig = chSig(x);
    const contact = sig ? str(sig['學員']) : '';
    const group = chGroup(g, sig);
    const acts = [];
    if (can && ['取消'].indexOf(x.st) < 0) acts.push(ui.btn('加一場', 'chAddGame', { id: id }, 'pri', 'plus'));
    if (can && ['開放報名', '已額滿'].indexOf(x.st) >= 0) acts.push(ui.btn('編輯', 'gameEdit', { id: id }, 'ghost'));
    if (can && ['取消', '已結束'].indexOf(x.st) < 0 && day(g['日期']) >= t && !x.cancelPending) acts.push(ui.btn('取消這場', 'gameCancel', { id: id }, 'bad'));
    const billsOf = (o) => (o.sig ? PB.rows('3_應收帳款').filter((b) => str(b['報名']) === str(o.sig['報名ID'])) : []);
    const bx = group.reduce((a, o) => a.concat(billsOf(o).map((b) => ({ b: b, o: o, y: m.rec(b['應收ID']) }))), []);
    const live = bx.filter((v) => !v.y.voided && str(v.o.g['狀態']) !== '取消');
    const due = sum(live, (v) => v.y.due);
    const net = sum(live, (v) => v.y.net);
    const left = sum(live, (v) => Math.max(0, v.y.left));
    const mine = bx.filter((v) => v.o.g === g && !v.y.voided);
    const hostHtml = hostCell(g, x, can && ['開放報名', '已額滿'].indexOf(x.st) >= 0 && day(g['日期']) >= t).replace('無場主球敘（不需要場主）', '自由球敘（不派場主）');
    const info = kv([
      ['類型', '包場球敘 <span class="badge">不公開</span>'],
      ['狀態', m.gameBadge(x.st, g) + (x.cancelPending ? ' <span class="badge info">取消處理中：系統正在通知聯絡人</span>' : '') + (sig && str(sig['來源代碼']) === 'charter-new' ? ' <span class="badge info">LINE 通知排程中</span>' : '')],
      ['時間', esc(fmtD(g['日期']) + ' ' + m.hm(g['開始時間'], g['結束時間']))],
      ['地點', esc(m.venueName(g['據點']) + '・' + x.courts.map((c) => c.name).join('、') + '（' + x.courts.length + ' 面）')],
      ['聯絡人', contact ? esc(m.stuName(contact)) + ' ' + ui.tel(m.phone(PB.get('1_學員', contact))) : '<span class="badge bad">沒有聯絡人</span>'],
      ['包場人數', esc((str(g['人數上限']) || '—') + ' 人') + ' <span class="mut">（場主費依人數級距；要改請按「編輯」改人數上限）</span>'],
      ['球拍', sig && num(sig['租拍數']) ? esc(num(sig['租拍數']) + ' 支（同時段共用據點庫存）') : '<span class="mut">沒有租</span>'],
      ['場主', hostHtml],
      ['這場', mine.length ? money(sum(mine, (v) => v.y.due)) + '・已收 ' + money(sum(mine, (v) => v.y.net)) + (sum(mine, (v) => Math.max(0, v.y.left)) > 0 ? ' <span class="badge warn">未收 ' + money(sum(mine, (v) => Math.max(0, v.y.left))) + '</span>' : ' <span class="badge ok">收齊</span>') : '<span class="mut">沒有帳單</span>'],
      ['整組', group.length + ' 場・' + money(due) + '・已收 ' + money(net) + (left > 0 ? ' <span class="badge warn">未收 ' + money(left) + '</span>' : ' <span class="badge ok">收齊</span>')],
    ]);
    const billRows = bx.map((v) => {
      const b = v.b;
      const y = v.y;
      const st = y.voided ? '<span class="badge">作廢</span>' : y.left > 0 ? '<span class="badge warn">未收 ' + money(y.left) + '</span>' : '<span class="badge ok">已收齊</span>';
      const bt = [];
      if (!y.voided && y.left > 0) bt.push(btn('收款', 'payAdd', { id: b['應收ID'] }, 'pri'));
      if (!y.voided) bt.push(btn('改金額', 'pvBill', { id: b['應收ID'] }, 'ghost'));
      if (!y.voided && y.net > 0 && y.net > y.due) bt.push(btn('退款', 'refund', { id: b['應收ID'] }, 'ghost'));
      const pays = (PB.ix.payByRec[str(b['應收ID'])] || []).map((p) => fmtD(p['收款日期']).replace(/（.）/, '') + ' ' + money(p['金額']) + ' ' + str(p['付款方式']) + (str(p['帳號末五碼']) ? '・' + str(p['帳號末五碼']) : '') + (str(p['對帳狀態']) === '待確認' ? '（待確認）' : '')).join('；');
      return row({ t: esc(fmtD(v.o.g['日期']).replace(/（.）/, '')) + ' <span class="num">' + money(y.due) + '</span> ' + st + (v.o.g === g ? ' <span class="badge brand">這場</span>' : ''), s: esc(str(b['項目說明'])) + (pays ? '<br><span class="mut">' + esc(pays) + '</span>' : ''), r: bt.join('') });
    }).join('');
    const games = group.map((o) => row({ act: o.g === g ? '' : 'openGame', id: o.g['球敘ID'], when: esc(fmtD(o.g['日期']).replace(/（.）/, '')) + '<small>週' + wd(o.g['日期']) + '</small>', t: esc(m.hm(o.g['開始時間'], o.g['結束時間'])) + ' ' + m.gameBadge(str(o.g['狀態']), o.g) + (o.g === g ? ' <span class="badge brand">這場</span>' : ''), s: esc(split(o.g['使用場地']).map(m.courtName).join('、') + '・' + ((PB.ix.dutyByGame[str(o.g['球敘ID'])] || []).map((d) => m.staffName(d['人員'])).join('、') || '不派場主')) })).join('');
    return '<div class="acts">' + acts.join('') + '</div>' + info +
      sec('帳單', bx.length + ' 筆') + card(billRows || ui.empty('沒有帳單')) +
      sec('同一組包場', group.length + ' 場') + card(games);
  }
  A.chAddGame = async (d) => {
    const g = PB.get('2_球敘場次', d.id);
    const x = m.game(g);
    const sig = chSig(x);
    const group = chGroup(g, sig);
    const have = group.filter((o) => str(o.g['狀態']) !== '取消').map((o) => day(o.g['日期']));
    const courts = split(g['使用場地']);
    const start = hmOf(g['開始時間']);
    const end = hmOf(g['結束時間']);
    const opts = [];
    CH.slots(str(g['據點'])).filter((sl) => courts.every((c) => split(sl['使用場地']).indexOf(c) >= 0) && minOf(sl['開始時間']) <= minOf(start) && endMin(sl['結束時間']) >= endMin(end)).forEach((sl) => {
      PB.rows('1_據點_可用日').filter((a) => str(a['時段']) === str(sl['時段ID']) && str(a['狀態']) === '可用').map((a) => day(a['日期'])).forEach((dd) => {
        if (dd >= today() && have.indexOf(dd) < 0 && !opts.some((o) => o.d === dd) && !CH.busy(dd, start, end, courts)) opts.push({ d: dd, l: mdw(dd) + ' ' + start + '–' + end });
      });
    });
    opts.sort((a, b) => byKey(a.d, b.d));
    const hasHost = (PB.ix.dutyByGame[str(g['球敘ID'])] || []).length > 0;
    const v = await ui.ask('加一場：' + m.gameLabel(g), esc(m.venueName(g['據點']) + '・' + courts.map(m.courtName).join('、')) + '・同時間；聯絡人 ' + esc(sig ? m.stuName(sig['學員']) : ''), {
      fields: XR.askFields(opts, '每場').concat([
        { k: 'people', label: '包場人數', t: 'num', value: num(g['人數上限']) || '' },
        { k: 'rackets', label: '租球拍（支）', t: 'num', value: sig ? num(sig['租拍數']) : 0, hint: '每支算進帳單；和同時段球敘共用庫存' },
        { k: 'host', label: '場主', t: 'enum', opts: ['派場主（同時段場主或據點場主）', '自由球敘（不派場主）'], value: hasHost ? '派場主（同時段場主或據點場主）' : '自由球敘（不派場主）' },
        { k: 'amount', label: '這場收費', t: 'money', value: num(g['費用']) - num(g['場地成本']) * (str(g['時段']) ? 0 : 1), hint: '含租拍費；0＝不另收；額外租借的場地費另外加' },
        { k: 'paid', label: '已收這場的錢', t: 'bool', when: { amount: '*' } },
        { k: 'pmethod', label: '收款方式', t: 'enum', opts: ['轉帳', '現金', 'LINEPay'], value: '轉帳', when: { paid: [true] } },
        { k: 'plast5', label: '末五碼', t: 'text', when: { pmethod: ['轉帳'] } },
        { k: 'notify', label: 'LINE 通知聯絡人', t: 'bool', value: true },
      ]), ok: '加一場',
    });
    if (!v) return;
    const pk = XR.pick(v, opts);
    if (!pk.date) return ui.toast('請選日期', 'bad');
    const r = await PB.run('charterAddGame', {
      id: d.id, date: pk.date, extra: pk.extra, extraFee: pk.extraFee, people: v.people === '' ? '' : num(v.people), rackets: v.rackets === '' ? '' : num(v.rackets), host: !/^自由/.test(v.host),
      amount: num(v.amount), notify: v.notify !== false, payment: v.paid === true && num(v.amount) > 0 ? { amount: num(v.amount), date: today(), method: v.pmethod, last5: v.plast5 } : null,
    });
    if (r && r.data && r.data.id) setTimeout(() => openGame(r.data.id), 50);
  };
  // ---- v3.5：球敘場主（加／換／移除）----
  function hostCell(g, x, edit) {
    const gid = str(g['球敘ID']);
    const list = x.hosts.map((h) => {
      const locked = h.in || str(h.d['費用結算']) || num(h.d['現場收款金額']) > 0;
      // v4.3（11/3）：場主讓出名額 — 顯示讓出時間；管理層可還原（日期未過、開放報名／已額滿）
      // v4.45（業主 11/30）：佔不佔名額開關 — 開打前、開放報名／已額滿（草稿也可以改成不佔）
      const notStarted = (day(g['日期']) + ' ' + str(g['開始時間']).slice(0, 5)) > PB.nowText();
      const rel = h.rel ? ' <span class="badge info">不佔名額 ' + esc(str(h.rel['讓出名額時間']).slice(5, 16).replace('-', '/')) + '</span>' +
        (['開放報名', '已額滿'].indexOf(x.st) >= 0 && notStarted ? btn('改回佔名額', 'hostUnrelease', { duty: h.rel['排班ID'] }, 'ghost') : '')
        : x.hostSeat && ['開放報名', '已額滿', '草稿'].indexOf(x.st) >= 0 && notStarted ? ' ' + btn('改成不佔名額', 'hostRelease', { duty: h.d['排班ID'] }, 'ghost') : '';
      const cov = str(h.d['原場主']) ? ' <span class="badge warn">代班・' + esc(m.staffName(h.d['原場主'])) + ' 請假</span>' : ''; // v4.29
      return '<span class="host-i">' + esc(h.name) + cov + (h.in ? ' <span class="badge ok">已到場</span>' : '') + rel +
        (edit && !locked ? ' ' + btn('換人', 'hostSwap', { duty: h.d['排班ID'] }, 'ghost') + btn('移除', 'hostDel', { duty: h.d['排班ID'] }, 'ghost') : '') + '</span>';
    }).join('');
    const empty = x.hosts.length ? '' : '<span class="mut">' + (x.hostless ? '無場主球敘（不需要場主）' : x.st === '草稿' ? '開放報名後自動排（也可以先指定）' : '未排') + '</span> ';
    const seat = x.hostSeat && x.hosts.length ? '<span class="mut">（場主免費打球，佔 1 個名額）</span>' : x.hosts.some((h) => h.rel) ? '<span class="mut">（場主已讓出名額，這場不佔）</span>' : !x.hostless && x.hosts.length ? '<span class="mut">' + (m.gameType(x.g['球敘類型']).gender ? '（場主不能下場（限' + esc(m.gameType(x.g['球敘類型']).gender) + '性）或同時段已在另一場佔名額，這場不佔）' : '（場主同時段已在同據點另一場佔名額，這場不佔）') + '</span>' : ''; // v3.9
    return '<div class="host-list">' + list + empty + seat + (edit ? btn('加場主', 'hostAdd', { id: gid }, '', 'plus') : '') + '</div>';
  }
  /** 可排的場主：在職人員；據點的場主排前面；同時段已在別場當場主的標出來 */
  function hostChoices(g, except) {
    const v = PB.get('1_據點', g['據點']) || {};
    const venueHosts = split(v['場主']);
    const dk = day(g['日期']);
    const mine = (PB.ix.dutyByGame[str(g['球敘ID'])] || []).map((d) => str(d['人員']));
    return PB.rows('1_人員').filter((p) => (!str(p['在職狀態']) || str(p['在職狀態']) === '在職') && mine.indexOf(str(p['人員ID'])) < 0 && str(p['人員ID']) !== except).map((p) => {
      const pid = str(p['人員ID']);
      const busy = PB.rows('2_場主排班').filter((d) => str(d['人員']) === pid && str(d['球敘']) !== str(g['球敘ID'])).map((d) => PB.get('2_球敘場次', d['球敘']))
        .find((o) => o && str(o['狀態']) !== '取消' && day(o['日期']) === dk && hm5(o['開始時間']) < hm5(g['結束時間']) && hm5(g['開始時間']) < hm5(o['結束時間']));
      const why = busy && str(busy['據點']) !== str(g['據點']) ? '同時段在' + m.venueName(busy['據點']) : ''; // v3.8：同據點同時段可同一人兼顧（只佔一個名額）
      const tag = venueHosts.indexOf(pid) >= 0 ? '據點場主' : '';
      return { v: pid, l: str(p['姓名']), why: why, l2: str(p['姓名']) + (tag ? '・' + tag : '') + (why ? '（' + why + '）' : '') };
    }).sort((a, b) => (!!a.why !== !!b.why ? (a.why ? 1 : -1) : (venueHosts.indexOf(b.v) >= 0) - (venueHosts.indexOf(a.v) >= 0) || a.l.localeCompare(b.l, 'zh-Hant')));
  }
  const hm5 = (v) => str(v).slice(0, 5);
  async function hostPick(title, text, g, except) {
    const list = hostChoices(g, except);
    if (!list.length) { ui.toast('沒有可以排的在職人員', 'bad'); return null; }
    const fields = [{ k: 'who', label: '場主', t: 'enum', req: true, opts: list.map((x) => x.l2), hint: '據點場主排在前面；括號是同時段已有其他球敘' }];
    if (isMgmt()) fields.push({ k: 'force', label: '同時段有其他球敘也照樣指派（管理層）', t: 'bool' });
    const v = await ui.ask(title, text, { fields: fields, ok: '確定' });
    if (!v) return null;
    const pick = list.find((x) => x.l2 === v.who);
    if (!pick) return null;
    if (pick.why && v.force !== true) { ui.toast(pick.l + ' 不能排：' + pick.why, 'bad'); return null; }
    return { staff: pick.v, force: v.force === true };
  }
  A.hostAdd = async (d) => {
    const g = PB.get('2_球敘場次', d.id);
    const r = await hostPick('加場主：' + m.gameLabel(g), esc(fmtD(g['日期']) + ' ' + m.hm(g['開始時間'], g['結束時間']) + '・' + m.venueName(g['據點'])) + '。合作方案依人員自動帶入；場主會在場主 OA 收到排班通知。', g, '');
    if (r) PB.run('gameHostAdd', { id: d.id, staff: r.staff, force: r.force });
  };
  A.hostSwap = async (d) => {
    const du = PB.get('2_場主排班', d.duty);
    const g = PB.get('2_球敘場次', du['球敘']);
    const r = await hostPick('換場主：' + m.gameLabel(g), '目前：' + esc(m.staffName(du['人員'])) + '。換人後新場主收到排班通知、原場主收到取消通知；場主費由月結依新場主的合作方案計算。', g, str(du['人員']));
    if (r) PB.run('gameHostReplace', { duty: d.duty, staff: r.staff, force: r.force });
  };
  A.hostDel = (d) => {
    const du = PB.get('2_場主排班', d.duty);
    const g = PB.get('2_球敘場次', du['球敘']);
    const left = (PB.ix.dutyByGame[str(g['球敘ID'])] || []).length - 1;
    return PB.run('gameHostRemove', { duty: d.duty }, { confirm: { title: '移除場主：' + m.staffName(du['人員']), text: '他會在場主 OA 收到「排班取消」。' + (left || m.game(PB.get('2_球敘場次', du['球敘'])).hostless ? '' : '<br><b>移除後這場沒有場主，請記得補排。</b>'), danger: true, ok: '移除' } });
  };
  A.gameNew = () => ui.form('2_球敘場次', { onSaved: (id) => id && openGame(id) });
  A.gameEdit = (d) => ui.form('2_球敘場次', { id: d.id });
  // v4.3（11/3）：還原場主讓出的名額；v4.45 改名「改回佔名額」，行政客服也可以，管理層可超收
  A.hostUnrelease = async (d) => {
    const du = PB.get('2_場主排班', d.duty);
    if (!du) return null;
    const fields = isMgmt() ? [{ k: 'force', label: '已報名放不下也改回（超收，管理層）', t: 'bool' }] : [];
    const v = await ui.ask('改回佔名額：' + m.staffName(du['人員']), '場主又佔 1 個名額，這場（同時段他當場主的球敘）學員名額少 1 位；已報名人數要放得下才能改。<br>場主 OA 會重新出現「讓出我的名額」按鈕。', { fields: fields, ok: '改回佔名額' });
    if (!v) return null;
    return PB.run('gameHostUnrelease', { duty: d.duty, force: v.force === true });
  };
  // v4.45（業主 11/30）：改成場主不佔名額
  A.hostRelease = (d) => {
    const du = PB.get('2_場主排班', d.duty);
    if (!du) return null;
    return PB.run('gameHostRelease', { duty: d.duty }, { confirm: { title: '場主不佔名額：' + m.staffName(du['人員']), text: '同時段他當場主的球敘都不佔名額，學員名額 +1；有候補會自動遞補。<br>場主費照算；之後可以按「改回佔名額」。', ok: '改成不佔' } });
  };
  A.gameOpen = (d) => PB.run('gameOpen', { ids: [d.id] }, { confirm: { title: '開放報名', text: '開放後學員就看得到並可報名；系統會排場主、建行事曆。請先核對日期、時間、據點、面數、費用、程度。', ok: '開放報名' } });
  A.gameOpenChecked = () => {
    const ids = checked('draft');
    if (!ids.length) return ui.toast('請先勾選');
    PB.run('gameOpen', { ids: ids }, { confirm: { title: '開放 ' + ids.length + ' 場球敘', text: '請確認每場的費用與場地都已核對。', ok: '開放報名' } });
  };
  A.gameCancel = (d) => {
    const x = m.game(d.id);
    return PB.run('gameCancel', { id: d.id }, { guard: [{ kind: 'game', id: d.id }], confirm: { title: x.st === '草稿' ? '取消草稿' : '取消球敘', text: x.st === '草稿' ? '草稿直接取消。' : '已報名 ' + x.active.length + ' 人、候補 ' + x.wait.length + ' 人都會收到取消通知；已付款的學員可以在 LINE 選改報其他球敘／課程抵用金／退款（3 天未選自動轉抵用金）；場主也會收到通知。', danger: true, ok: '確定取消' } });
  };
  A.gameDelete = (d) => PB.run('gameDelete', { id: d.id }, { confirm: { title: '刪除草稿', text: '刪除後無法復原。', danger: true, ok: '刪除' } }).then((r) => r && ui.closeSheet());

  // 可用日
  A.availConfirm = (d) => PB.run('availConfirm', { ids: [d.id] });
  A.availConfirmChecked = () => { const ids = checked('avail'); if (!ids.length) return ui.toast('請先勾選'); PB.run('availConfirm', { ids: ids }); };
  A.availCancel = async (d) => {
    const v = await ui.ask('這天不能用', '系統會寄出當天受影響的課程與球敘；課程請逐堂「改期」，球敘請「取消球敘」。', { fields: [{ k: 'reason', label: '原因', t: 'text', req: true, hint: '例：學校活動借用、颱風' }], danger: true, ok: '取消這天' });
    if (v) PB.run('availCancel', { ids: [d.id], reason: v.reason });
  };

  // ================================================================
  // v4.10（11/9）場地停用：某據點一段期間都不能用 → 一次取消球敘、專項課、期制／私人課停課、可用日
  // 清單在瀏覽器算（不多一個請求）；送出後伺服器用最新資料再檢查（VenueClose.gs）
  // ================================================================
  const VC_ACTIVE = ['已報名', '候補', '保留中', '現場待確認'];
  const vcState = { venue: '', from: '', to: '', slots: [], reason: '', off: {} };
  function vcCollect(o) {
    const t = today();
    const from = o.from && o.from > t ? o.from : t;
    const inR = (v, d, slot) => !!o.venue && str(v) === o.venue && !!day(d) && day(d) >= from && (!o.to || day(d) <= o.to) &&
      (!o.slots.length || split(slot).some((x) => o.slots.indexOf(x) >= 0));
    const byDay = (a, b) => byKey(a.d + a.t, b.d + b.t);
    const games = PB.rows('2_球敘場次')
      .filter((g) => inR(g['據點'], g['日期'], g['時段']) && ['取消', '已結束'].indexOf(str(g['狀態'])) < 0 && !str(g['取消請求時間']))
      .map((g) => {
        const x = m.game(g);
        const people = x.sigs.filter((r) => VC_ACTIVE.indexOf(str(r['報名狀態'])) >= 0);
        const paid = people.filter((r) => m.sigPay(r['報名ID']).net > 0).length;
        const draft = str(g['狀態']) === '草稿';
        return {
          k: 'games', id: str(g['球敘ID']), d: day(g['日期']), t: m.hm(g['開始時間'], g['結束時間']),
          title: m.gameLabel(g) + '・' + split(g['使用場地']).map(m.courtName).join('、'),
          what: draft ? '草稿直接取消' : people.length ? '通知 ' + people.length + ' 人' + (paid ? '（已付 ' + paid + ' 人可選改報／抵用金／退款）' : '') + '＋場主' : '沒人報名，直接取消',
          warn: people.length > 0, hosts: draft ? [] : x.hosts.map((h) => h.name).filter(Boolean),
        };
      }).sort(byDay);
    const classes = [];
    const sessions = [];
    PB.rows('2_上課場次').forEach((s) => {
      const c = PB.get('2_課程班級', s['班級']);
      if (!c || !inR(s['據點'], s['日期'], s['時段'])) return;
      if (m.isSingle(c)) {
        if (str(s['場次狀態']) !== '預定' || ['籌備中', '確定開課'].indexOf(str(c['課程狀態'])) < 0) return;
        const x = m.cls(c);
        const people = x.active.length + x.hold.length + x.wait.length;
        const att = x.ses.reduce((n, z) => n.concat(PB.ix.attBySes[str(z['場次ID'])] || []), []);
        const block = x.pending ? '開班動作還在處理中' : x.ses.some((z) => str(z['場次狀態']) === '已完成' || str(z['點名確認時間'])) ? '已經上過或點過名' : att.length > x.makeups ? '有補課以外的出缺勤，請先處理' : '';
        classes.push({
          k: 'classes', id: str(c['班級ID']), d: day(s['日期']), t: m.hm(s['開始時間'], s['結束時間']),
          title: str(c['課程名稱']) + '・' + m.courtName(s['使用場地']) + '・' + m.staffName(s['授課教練']),
          what: block || (people || x.makeups ? '通知 ' + people + ' 人' + (x.makeups ? '、補課 ' + x.makeups + ' 人改回待補課' : '') + '＋教練' : '沒人報名，直接取消'),
          warn: people + x.makeups > 0, block: block,
        });
      } else if (str(s['場次狀態']) === '預定') {
        const x = m.cls(c);
        sessions.push({
          k: 'sessions', id: str(s['場次ID']), d: day(s['日期']), t: m.hm(s['開始時間'], s['結束時間']),
          title: (m.isPrivate(c) ? '【私人】' : '【期制】') + str(c['課程名稱']) + (s['第幾堂'] ? ' 第 ' + s['第幾堂'] + ' 堂' : ''),
          what: '停課，通知 ' + x.active.length + ' 位學員與教練；之後要補請「改期」', warn: true,
        });
      }
    });
    const slotOf = {};
    PB.rows('1_據點_時段').forEach((s) => { slotOf[str(s['時段ID'])] = s; });
    const avail = PB.rows('1_據點_可用日')
      .filter((a) => { const s = slotOf[str(a['時段'])]; return s && str(a['狀態']) !== '取消' && inR(s['據點'], a['日期'], a['時段']); })
      .map((a) => ({ k: 'avail', id: str(a['可用日ID']), d: day(a['日期']), t: m.hm(slotOf[str(a['時段'])]['開始時間'], slotOf[str(a['時段'])]['結束時間']), title: '可用日（' + str(a['狀態']) + '）', what: '' }))
      .sort(byDay);
    return { games: games, classes: classes.sort(byDay), sessions: sessions.sort(byDay), avail: avail, from: from };
  }
  const VC_SEC = [['games', '球敘'], ['classes', '專項課'], ['sessions', '期制／私人課（停課）'], ['avail', '可用日']];
  function vcListHtml() {
    const o = vcState;
    if (!o.venue) return '<p class="mut">先選據點</p>';
    const r = vcCollect(o);
    const n = VC_SEC.reduce((s, x) => s + r[x[0]].length, 0);
    if (!n) return '<p class="mut">這段期間沒有要取消的項目</p>';
    return VC_SEC.filter((x) => r[x[0]].length).map((x) => {
      const items = r[x[0]];
      const on = items.filter((it) => !it.block && !o.off[it.k + ':' + it.id]).length;
      return '<div class="vc-sec"><label class="vc-h"><input type="checkbox" data-vcall="' + x[0] + '"' + (on === items.filter((it) => !it.block).length && on ? ' checked' : '') + '> <b>' + esc(x[1]) + '</b> <span class="mut">' + on + '／' + items.length + '</span></label>' +
        items.map((it) => '<label class="vc-row' + (it.block ? ' off' : '') + '"><input type="checkbox" data-vc="' + it.k + '" value="' + esc(it.id) + '"' + (it.block ? ' disabled' : !o.off[it.k + ':' + it.id] ? ' checked' : '') + '>' +
          '<span class="vc-d">' + esc(fmtD(it.d)) + '<br><span class="mut">' + esc(it.t) + '</span></span><span class="vc-t">' + esc(it.title) + (it.what ? '<br><span class="' + (it.block ? 'bad' : it.warn ? 'warnc' : 'mut') + '">' + esc(it.what) + '</span>' : '') + '</span></label>').join('') + '</div>';
    }).join('');
  }
  function vcSlotsHtml() {
    if (!vcState.venue) return '';
    const list = PB.rows('1_據點_時段').filter((s) => str(s['據點']) === vcState.venue && str(s['狀態']) !== '停用');
    if (list.length < 2) return '';
    return '<div class="fld"><label>只停這些時段（不勾＝全部）</label><div class="vc-slots">' + list.map((s) => '<label class="chk"><input type="checkbox" data-vcslot value="' + esc(s['時段ID']) + '"' + (vcState.slots.indexOf(str(s['時段ID'])) >= 0 ? ' checked' : '') + '> ' + esc(m.slotLabel(s).split('｜')[0]) + '</label>').join('') + '</div></div>';
  }
  A.vcOpen = (d) => {
    Object.assign(vcState, { venue: str(d && d.venue), from: today(), to: '', slots: [], reason: '', off: {} });
    const venues = PB.rows('1_據點').filter((v) => str(v['狀態']) !== '停用' && str(v['狀態']) !== '已結束').sort((a, b) => byKey(str(a['區域']) + str(a['據點名稱']), str(b['區域']) + str(b['據點名稱'])));
    const body = '<p style="margin:4px 0 10px">學校借不到、場地維修、颱風…整個據點一段時間不能用時，一次取消這段期間的球敘、專項課、期制／私人課（停課）與可用日。有人報名的會照原本的取消流程通知學員、場主與教練。</p>' +
      '<div class="fld"><label>據點</label><select data-vcf="venue"><option value="">請選擇</option>' + venues.map((v) => '<option value="' + esc(v['據點ID']) + '"' + (str(v['據點ID']) === vcState.venue ? ' selected' : '') + '>' + esc(v['據點名稱']) + '</option>').join('') + '</select></div>' +
      '<div class="vc-2"><div class="fld"><label>從</label><input type="date" data-vcf="from" value="' + esc(vcState.from) + '" min="' + today() + '"></div>' +
      '<div class="fld"><label>到（空白＝之後全部）</label><input type="date" data-vcf="to" value=""></div></div>' +
      '<div data-vcslots>' + vcSlotsHtml() + '</div>' +
      '<div class="fld"><label>原因（會寫進備註、可用日取消原因）</label><input type="text" data-vcf="reason" placeholder="例：學校工程，光電戶外球場全面暫停"></div>' +
      '<div class="vc-list" data-vclist>' + vcListHtml() + '</div>';
    const refresh = (el, slots) => {
      if (slots) el.querySelector('[data-vcslots]').innerHTML = vcSlotsHtml();
      el.querySelector('[data-vclist]').innerHTML = vcListHtml();
    };
    return ui.modal({
      title: '場地停用（批次取消）', body: body, sticky: true,
      onOpen: (el) => {
        el.addEventListener('change', (e) => {
          const t = e.target;
          if (t.dataset.vcf) {
            vcState[t.dataset.vcf] = t.value;
            if (t.dataset.vcf === 'venue') { vcState.slots = []; vcState.off = {}; }
            if (t.dataset.vcf !== 'reason') refresh(el, t.dataset.vcf === 'venue');
          } else if (t.hasAttribute('data-vcslot')) {
            vcState.slots = Array.from(el.querySelectorAll('[data-vcslot]:checked')).map((i) => i.value);
            refresh(el);
          } else if (t.dataset.vcall) {
            el.querySelectorAll('[data-vc="' + t.dataset.vcall + '"]:not(:disabled)').forEach((i) => { vcState.off[t.dataset.vcall + ':' + i.value] = !t.checked; });
            refresh(el);
          } else if (t.dataset.vc) {
            vcState.off[t.dataset.vc + ':' + t.value] = !t.checked;
            refresh(el);
          }
        });
        el.addEventListener('input', (e) => { if (e.target.dataset.vcf === 'reason') vcState.reason = e.target.value; });
      },
      actions: [
        { label: '取消' },
        {
          label: '確定取消勾選的項目', kind: 'bad fill',
          click: async (el) => {
            const pick = {};
            VC_SEC.forEach((x) => { pick[x[0]] = Array.from(el.querySelectorAll('[data-vc="' + x[0] + '"]:checked')).map((i) => i.value); });
            const n = VC_SEC.reduce((s, x) => s + pick[x[0]].length, 0);
            if (!vcState.venue) { ui.toast('請選據點', 'bad'); return false; }
            if (!str(vcState.reason)) { ui.toast('請寫原因', 'bad'); return false; }
            if (!n) { ui.toast('沒有勾選要取消的項目', 'bad'); return false; }
            const r0 = vcCollect(vcState);
            const notify = VC_SEC.reduce((s, x) => s + r0[x[0]].filter((it) => it.warn && pick[x[0]].indexOf(it.id) >= 0).length, 0);
            const sure = await ui.ask('確定取消 ' + n + ' 項？', esc(m.venueName(vcState.venue)) + ' ' + esc(fmtD(r0.from)) + (vcState.to ? '～' + esc(fmtD(vcState.to)) : ' 起') + '<br>' +
              VC_SEC.filter((x) => pick[x[0]].length).map((x) => esc(x[1]) + ' ' + pick[x[0]].length).join('、') + (notify ? '<br><b>其中 ' + notify + ' 項有學員，系統會發 LINE 通知。</b>' : '<br>都沒有學員報名，不會發通知給學員。') + '<br>取消後不能一鍵復原。', { danger: true, ok: '確定取消' });
            if (!sure) return false;
            const res = await PB.run('venueClose', Object.assign({ venue: vcState.venue, from: vcState.from, to: vcState.to, slots: vcState.slots, reason: vcState.reason }, pick));
            if (!res) return false;
            const hosts = (res.data && res.data.hosts) || [];
            if (hosts.length) setTimeout(() => vcHostNote(hosts), 50);
            return true;
          },
        },
      ],
    });
  };
  // 沒人報名的球敘不推播場主 → 給一段可以直接貼到 LINE 的文字
  function vcHostNote(hosts) {
    const v = m.venueName(vcState.venue);
    const text = hosts.map((h) => m.staffName(h.id) + ' 您好，' + v + (vcState.reason ? '（' + vcState.reason + '）' : '') + '，以下場次取消，不用到場：\n' + h.dates.map((x) => '・' + x).join('\n')).join('\n\n');
    ui.modal({
      title: '請通知場主', body: '<p>這些球敘沒有學員報名，系統沒有推播給場主。可以複製下面的文字傳給場主：</p><textarea readonly style="width:100%;min-height:180px">' + esc(text) + '</textarea>',
      actions: [{ label: '關閉' }, { label: '複製', kind: 'pri', click: () => { PB.copy(text, '通知文字'); return false; } }],
    });
  }

  // ================================================================
  // 學員
  // ================================================================
  const STU_FILTERS = { 全部: () => true, 課程學員: (s) => str(s['身分']) === '課程學員', 有未收: (s) => m.stu(s).owed > 0, 剩堂1以下: (s) => str(s['身分']) === '課程學員' && m.stu(s).lessons <= 1, 跟進中: (s) => openLeads(s).length > 0, 已流失: (s) => str(s['目前狀態']) === '流失' };
  // v4.21：已流失的學員只在「已流失」分類出現（其他分類、搜尋都不列）；拿掉「待合併」分類
  // v2.6：招生跟進還沒結束的（含下次跟進日在未來的）；待處理只列「今天該跟進」的
  const openLeads = (s) => (PB.ix.leadByStu[str(s['學員ID'])] || []).filter((l) => ['已報名', '未成交'].indexOf(str(l['跟進狀態'])) < 0);
  const Students = {
    id: 'students', label: '學員', icon: 'users', show: isOps,
    render(p) {
      const f = p.f || '全部';
      const kw = str(p.q).toLowerCase();
      let list = PB.rows('1_學員').filter((s) => (str(s['目前狀態']) === '流失') === (f === '已流失'));
      list = list.filter(STU_FILTERS[f] || (() => true));
      // v4.27（11/24）：搜尋含家人關係 —— 打任何一位的姓名／電話，管理人與家人都列出來
      const hay = (s) => (str(s['姓名']) + str(s['電話']).replace(/\D/g, '') + str(s['電話']) + str(s['LINE顯示名稱'])).toLowerCase();
      const kin = (s) => { const g = str(s['管理人']) ? PB.get('1_學員', s['管理人']) : null; return (g ? [g].concat(PB.ix.stuByGuardian[str(g['學員ID'])] || []) : []).concat(PB.ix.stuByGuardian[str(s['學員ID'])] || []).filter((x) => x && x !== s); };
      if (kw) { const k2 = kw.replace(/-/g, ''); list = list.filter((s) => hay(s).indexOf(k2) >= 0 || kin(s).some((x) => hay(x).indexOf(k2) >= 0)); }
      list.sort((a, b) => byKey(str(b['建立時間']), str(a['建立時間'])));
      const total = list.length;
      const top = '<div class="ptop"><h1>學員</h1><span class="cnt mut">' + total + ' 位</span><span class="sp"></span>' + ui.btn('新增學員', 'stuNew', {}, 'pri', 'plus') + '</div>' +
        '<div class="ptop"><div class="chips">' + Object.keys(STU_FILTERS).map((k) => '<button class="chip' + (k === f ? ' on' : '') + '" data-act="param" data-k="f" data-v="' + k + '">' + k + '</button>').join('') + '</div><span class="sp"></span>' +
        '<label class="search">' + PB.icon('search') + '<input placeholder="姓名、電話、LINE 名稱" value="' + esc(p.q || '') + '" data-input="stuSearch"></label></div>';
      const rows = list.slice(0, num(p.n) || 80).map((s) => {
        const x = m.stu(s);
        return row({ act: 'openStu', id: s['學員ID'], av: (str(s['姓名']) || str(s['LINE顯示名稱']) || '？').charAt(0), t: esc(str(s['姓名']) || str(s['LINE顯示名稱']) || '（未填姓名）') + (str(s['身分']) ? ' <span class="badge">' + esc(s['身分']) + '</span>' : '') + (x.guardian ? ' <span class="badge info">' + esc(m.stuName(s['管理人']) + '的' + (str(s['與管理人關係']) || '家人')) + '</span>' : '') + (x.family.length ? ' <span class="badge info">家人 ' + x.family.length + ' 位</span>' : '') + (f === '跟進中' ? (() => { const L = openLeads(s).map((l) => day(l['下次跟進日期'])).filter(Boolean).sort(); return ' <span class="badge ' + (L[0] && L[0] <= today() ? 'warn' : 'info') + '">' + (L[0] ? '下次跟進 ' + esc(fmtD(L[0])) : '跟進中') + '</span>'; })() : ''), s: esc([str(s['電話']), str(s['LINE顯示名稱']) ? 'LINE ' + s['LINE顯示名稱'] : '', m.levelName(s['程度'])].filter(Boolean).join('・')), r: (x.owed > 0 ? '<span class="badge bad">未收 ' + money(x.owed) + '</span>' : '') + (x.lessons ? '<span class="badge">剩 ' + x.lessons + ' 堂</span>' : '') });
      }).join('');
      const rec = !kw ? stuRecent().filter((k) => PB.get('1_學員', k)) : [];
      const recHtml = rec.length ? '<div class="recent"><span class="mut" style="font-size:.85rem">最近查過</span>' + rec.map((k) => '<button class="chip" data-act="openStu" data-id="' + esc(k) + '">' + esc(m.stuName(k)) + '</button>').join('') + '</div>' : '';
      return top + recHtml + card((rows || ui.empty('找不到學員', '可以用電話或 LINE 名稱搜尋')) + (total > (num(p.n) || 80) ? '<div class="empty">' + ui.btn('顯示更多', 'param', { k: 'n', v: (num(p.n) || 80) + 200 }) + '</div>' : ''));
    },
  };
  // v4.32：最近查過的學員（這台裝置，最多 6 位）
  const STU_RECENT_KEY = 'pb.stuRecent';
  function stuRecent() { try { return JSON.parse(localStorage.getItem(STU_RECENT_KEY) || '[]') || []; } catch (e) { return []; } }
  function stuRecentAdd(id) { try { localStorage.setItem(STU_RECENT_KEY, JSON.stringify([id].concat(stuRecent().filter((k) => k !== id)).slice(0, 6))); } catch (e) { /* 私密模式 */ } }
  function openStu(id) {
    stuRecentAdd(String(id));
    ui.sheet(() => { const s = PB.get('1_學員', id); return s ? str(s['姓名']) || str(s['LINE顯示名稱']) || '學員' : null; }, () => stuBody(id), 'stu');
  }
  A.openStu = (d) => { if (d.id) openStu(d.id); };
  // ---------------- v4.32（11/24）球敘／課程明細的「最近通知」（依 9_通知紀錄.關聯ID：場次＋報名＋排班） ----------------
  const REL_NOTIFY = {};
  function relNotify(key, refs) {
    const c = REL_NOTIFY[key];
    if (!c || (!c.loading && Date.now() - c.at > 300000)) {
      REL_NOTIFY[key] = { loading: true, at: c ? c.at : 0, r: c && c.r };
      PB.read('notifyQuery', { refs: refs, limit: 8 }).then((r) => { REL_NOTIFY[key] = { at: Date.now(), r: r || { rows: [], total: 0, err: !r } }; PB.render(); })
        .catch(() => { REL_NOTIFY[key] = { at: Date.now(), r: { rows: [], total: 0, err: true } }; });
    }
    const r = (REL_NOTIFY[key] || {}).r;
    const head = sec('最近通知', r && r.total ? r.total : undefined);
    if (!r) return head + card('<div class="empty">讀取中…</div>');
    if (r.err) return head + card(ui.empty('通知紀錄讀不到'));
    if (!r.rows.length) return head + card(ui.empty('還沒有發過通知'));
    const RES = { 成功: ['ok', '✓ 已送到'], 失敗: ['bad', '✗ 沒送到'], 略過: ['warn', '略過'] };
    return head + card(r.rows.map((x) => {
      const who = str(x['對象學員']) ? m.stuName(x['對象學員']) : str(x['對象人員']) ? m.staffName(x['對象人員']) : '';
      const res = RES[str(x['發送結果'])] || ['', str(x['發送結果'])];
      return row({ act: str(x['對象學員']) ? 'openStu' : '', id: x['對象學員'], t: esc(str(x['通知類型']) || '通知') + (who ? ' → ' + esc(who) : ''), s: esc([fmtDT(x['發送時間']), str(x['官方帳號']) ? x['官方帳號'] + ' OA' : '', str(x['錯誤訊息'])].filter(Boolean).join('・')), r: '<span class="badge ' + res[0] + '">' + esc(res[1]) + '</span>' });
    }).join(''));
  }
  // v4.32：明細最上面三格（一眼看人數與收款）
  const tiles3 = (list) => '<div class="stu-tiles dt-tiles">' + list.map((t) => '<div class="stu-tile ' + (t[2] || '') + '"><span>' + esc(t[0]) + '</span><b>' + t[1] + '</b></div>').join('') + '</div>';
  function gameTiles(id) {
    const g = PB.get('2_球敘場次', id);
    if (!g || m.isCharter(g)) return '';
    const x = m.game(g);
    const unpaid = x.active.filter((r) => m.sigPay(r['報名ID']).left > 0).length;
    return tiles3([['已報名', x.active.length + '／' + x.limit], ['未付', unpaid, unpaid ? 'bad' : ''], ['候補', x.wait.length, x.wait.length ? 'warn' : '']]);
  }
  function classTiles(id) {
    const c = PB.get('2_課程班級', id);
    if (!c) return '';
    const x = m.cls(c);
    return tiles3([['已報名', x.active.length + '／' + x.limit], ['已付', x.paid + (x.need && x.st === '籌備中' ? '（差 ' + x.need + '）' : ''), x.need && x.st === '籌備中' ? 'warn' : 'ok'], ['候補', x.wait.length, x.wait.length ? 'warn' : '']]);
  }
  function gameNotify(id) {
    const g = PB.get('2_球敘場次', id);
    if (!g) return '';
    const refs = [id].concat(PB.rows('2_報名').filter((r) => str(r['球敘']) === str(id)).map((r) => str(r['報名ID'])), (PB.ix.dutyByGame[str(id)] || []).map((x) => str(x['排班ID'])));
    return relNotify('g:' + id, refs);
  }
  function classNotify(id) {
    if (!PB.get('2_課程班級', id)) return '';
    const refs = [id].concat(PB.rows('2_報名').filter((r) => str(r['班級']) === str(id)).map((r) => str(r['報名ID'])), PB.rows('2_上課場次').filter((s) => str(s['班級']) === str(id)).map((s) => str(s['場次ID'])));
    return relNotify('c:' + id, refs);
  }
  // ---------------- v4.32（11/24）學員頁：分頁、底下固定按鈕、一筆報名的動作清單 ----------------
  const STU_TABS = ['接下來', '帳', '通知', '經過'];
  const stuTab = {};
  const STU_NOTIFY = {}; // 學員ID → { at, r }（通知紀錄 5 分鐘內不重抓）
  const sigDay = (r) => {
    if (str(r['報名類型']) === '課程') { const c = PB.get('2_課程班級', r['班級']) || {}; return day(c['開課日期']) + str(c['開始時間']); }
    const g = PB.get('2_球敘場次', r['球敘']) || {};
    return day(g['日期']) + str(g['開始時間']);
  };
  A.stuTab = (d) => { stuTab[d.id] = d.v; PB.render(); };
  function stuNotifyTab(id) {
    const c = STU_NOTIFY[id];
    if (!c || Date.now() - c.at > 300000) {
      if (!c || !c.loading) {
        STU_NOTIFY[id] = Object.assign({}, c || {}, { loading: true, at: (c && c.at) || 0 });
        PB.read('notifyQuery', { student: id, limit: 50 }).then((r) => { STU_NOTIFY[id] = { at: Date.now(), r: r || { rows: [], total: 0 } }; PB.render(); })
          .catch(() => { STU_NOTIFY[id] = { at: Date.now(), r: { rows: [], total: 0, err: true } }; PB.render(); });
      }
      if (!c || !c.r) return card('<div class="empty">讀取通知紀錄中…</div>');
    }
    const r = c.r;
    const RES = { 成功: 'ok', 失敗: 'bad', 略過: 'warn' };
    if (r.err) return card(ui.empty('通知紀錄讀不到', '稍後再切回這一頁'));
    if (!r.rows.length) return card(ui.empty('沒有通知紀錄'));
    return '<p class="mut" style="margin:0 2px 8px;font-size:.85rem">共 ' + r.total + ' 則' + (r.total > r.rows.length ? '，顯示最近 ' + r.rows.length + ' 則' : '') + '（新到舊）</p>' +
      card(r.rows.map((x) => row({ t: esc(x['通知類型'] || '通知') + ' <span class="badge ' + (RES[str(x['發送結果'])] || '') + '">' + esc(x['發送結果']) + '</span>', s: esc([fmtDT(x['發送時間']), str(x['官方帳號']), str(x['內容'] || '').replace(/\s+/g, ' ').slice(0, 80), str(x['錯誤訊息'])].filter(Boolean).join('・')) })).join(''));
  }
  /** 學員頁「收款」：只有一筆未收 → 直接收；多筆 → 先選 */
  A.stuPay = (d) => {
    const x = m.stu(d.id);
    const list = x.payRecs.filter((r) => { const y = m.rec(r['應收ID']); return !y.voided && y.left > 0; });
    if (!list.length) return ui.toast('這位學員沒有未收的帳');
    if (list.length === 1) return A.payAdd({ id: list[0]['應收ID'] });
    ui.actions('收哪一筆？', esc(m.stuName(d.id)) + ' 有 ' + list.length + ' 筆未收', list.map((r) => ({ label: (str(r['項目說明']) || str(r['收入來源'])) + '・未收 ' + money(m.rec(r['應收ID']).left), sub: str(r['學員']) !== d.id ? '替 ' + m.stuName(r['學員']) + ' 付' : '', act: 'payAdd', data: { id: r['應收ID'] } })));
  };
  A.stuMore = (d) => {
    const x = m.stu(d.id);
    ui.actions(m.stuName(d.id), '', [
      { label: '新增招生跟進', act: 'leadNew', data: { stu: d.id } },
      { label: '編輯學員資料', act: 'stuEdit', data: { id: d.id } },
      x.guardian ? null : { label: '新增家人', act: 'stuFamily', data: { id: d.id } },
      PB.has('3_抵用金流水') ? { label: '補償抵用金', act: 'compStu', data: { id: d.id } } : null,
      couponOn() ? { label: '手動發折價券', act: 'couponGive', data: { id: d.id } } : null,
      x.owed > 0 ? { label: '提醒付款（全部未收）', act: 'payRemind', data: { ids: x.payRecs.filter((r) => m.rec(r['應收ID']).left > 0 && !m.rec(r['應收ID']).voided).map((r) => r['應收ID']).join(',') } } : null,
      { label: '通知紀錄', act: 'stuTab', data: { id: d.id, v: '通知' } },
    ]);
  };
  /** 一筆報名的動作（學員頁點一筆） */
  A.sigActs = (d) => {
    const r = PB.get('2_報名', d.id);
    if (!r) return;
    const st = str(r['報名狀態']);
    const p = m.sigPay(d.id);
    const isC = str(r['報名類型']) === '課程';
    const c = isC ? PB.get('2_課程班級', r['班級']) : null;
    const g = isC ? null : PB.get('2_球敘場次', r['球敘']);
    const single = isC && m.isSingle(c);
    const cst = str((c || {})['課程狀態']);
    const live = ['已報名', '候補', '保留中'].indexOf(st) >= 0;
    const owe = p.recs.filter((x) => { const y = m.rec(x['應收ID']); return !y.voided && y.left > 0; });
    const payer = owe.length ? str(owe[0]['付款人']) : '';
    const sub = esc([str(r['報名類型']) + (st !== '已報名' ? '・' + st : ''), g && str(r['場地']) ? m.courtName(r['場地']) : '', p.left > 0 ? '未付 ' + money(p.left) + (payer && payer !== str(r['學員']) ? '（由 ' + m.stuName(payer) + ' 付）' : '') : p.status].filter(Boolean).join('・'));
    ui.actions(m.stuName(r['學員']) + '・' + m.sigTarget(r), sub, [
      owe.length && st === '已報名' ? { label: '收款 ' + money(p.left), act: 'payAdd', data: { id: owe[0]['應收ID'] }, cls: 'pri' } : null,
      owe.length && st === '已報名' ? { label: '提醒付款', act: 'payRemind', data: { ids: owe.map((x) => x['應收ID']).join(',') } } : null,
      st === '候補' ? { label: '手動遞補', act: 'sigPromote', data: { id: d.id } } : null,
      tfCanMove(r) ? { label: '移班', sub: isC ? '換到別堂課程（費用不同會先列差額）' : '換到別場球敘（費用不同會先列差額）', act: 'sigTransfer', data: { id: d.id } } : null, // v4.33
      live && !isC && g && split(g['使用場地']).length > 1 ? { label: '換球面', act: 'sigCourt', data: { id: d.id } } : null,
      live && isC && !tfCanMove(r) && (!single || ['籌備中', '未成班'].indexOf(cst) >= 0) ? { label: single ? '改報別堂' : '移班', sub: '未成班／保留中', act: 'sigMove', data: { id: d.id } } : null,
      st === '已報名' ? { label: '換人', act: 'sigSwap', data: { id: d.id } } : null,
      PB.has('3_抵用金流水') ? { label: '補償抵用金', act: 'compStu', data: { id: str(r['學員']) } } : null,
      { label: isC ? '開這班' : '開這場的名單', act: isC ? 'openClass' : 'openGame', data: { id: isC ? r['班級'] : r['球敘'] } },
      live ? { label: '取消報名…', act: 'sigCancel', data: { id: d.id }, cls: 'bad' } : null,
    ]);
  };
  const courtOpts = (g, selfId) => split(g['使用場地']).map((cid) => {
    const used = PB.rows('2_報名').filter((x) => str(x['報名ID']) !== selfId && str(x['球敘']) === str(g['球敘ID']) && str(x['場地']) === cid && ['已報名', '現場待確認'].indexOf(str(x['報名狀態'])) >= 0).length;
    const cap = num((PB.get('1_據點_場地', cid) || {})['人數上限']);
    return { id: cid, l: m.courtName(cid) + '（' + used + (cap ? '/' + cap : '') + ' 人）' };
  });
  A.sigCourt = async (d) => {
    const r = PB.get('2_報名', d.id);
    const g = PB.get('2_球敘場次', r['球敘']);
    const opts = courtOpts(g, d.id).filter((o) => o.id !== str(r['場地']));
    if (!opts.length) return ui.toast('這場只有一面', 'bad');
    const fields = [{ k: 'court', label: '換到', t: 'enum', req: true, opts: opts.map((o) => o.l) }];
    if (isMgmt()) fields.push({ k: 'force', label: '那一面滿了也換（管理層）', t: 'bool' });
    const v = await ui.ask('換球面：' + m.stuName(r['學員']), esc(m.sigTarget(r)) + '<br>目前在 ' + esc(m.courtName(r['場地']) || '—') + '。學員不會自動收到通知，請另外告知。', { fields: fields, ok: '換球面' });
    if (!v) return;
    const o = opts.find((x) => x.l === v.court);
    if (o) PB.run('signupCourt', { id: d.id, court: o.id, force: v.force === true });
  };
  A.sigGameMove = async (d) => {
    const r = PB.get('2_報名', d.id);
    const from = PB.get('2_球敘場次', r['球敘']);
    const t = today();
    const mine = new Set(PB.rows('2_報名').filter((x) => str(x['學員']) === str(r['學員']) && ['已報名', '候補', '保留中', '現場待確認'].indexOf(str(x['報名狀態'])) >= 0).map((x) => str(x['球敘'])));
    const games = PB.rows('2_球敘場次').filter((g) => str(g['據點']) === str(from['據點']) && str(g['球敘ID']) !== str(from['球敘ID']) && day(g['日期']) >= t && ['開放報名', '已額滿'].indexOf(str(g['狀態'])) >= 0 && !m.isCharter(g) && !mine.has(str(g['球敘ID'])))
      .sort((a, b) => byKey(day(a['日期']) + str(a['開始時間']), day(b['日期']) + str(b['開始時間'])));
    if (!games.length) return ui.toast(m.venueName(from['據點']) + ' 目前沒有其他開放報名的球敘', 'bad');
    const gl = (g) => m.label('2_球敘場次', g) + (num(g['費用']) !== num(from['費用']) ? '｜' + money(g['費用']) : '');
    const v = await ui.ask('換到別場：' + m.stuName(r['學員']), esc(m.sigTarget(r)) + '<br>只列 ' + esc(m.venueName(from['據點'])) + ' 的球敘。已付的錢跟著報名走；費用不同時差額請另外處理。學員不會自動收到通知。', {
      fields: [{ k: 'game', label: '換到哪一場', t: 'enum', req: true, opts: games.map(gl) }].concat(isMgmt() ? [{ k: 'force', label: '那場滿了也換入（管理層）', t: 'bool' }] : []),
      ok: '下一步',
    });
    if (!v) return;
    const g = games.find((x) => gl(x) === v.game);
    if (!g) return;
    let court = '';
    const cs = courtOpts(g, d.id);
    if (cs.length > 1) {
      const v2 = await ui.ask('選球面', esc(m.label('2_球敘場次', g)), { fields: [{ k: 'court', label: '球面', t: 'enum', req: true, opts: cs.map((o) => o.l) }], ok: '換場' });
      if (!v2) return;
      court = (cs.find((o) => o.l === v2.court) || {}).id || '';
    } else court = cs.length ? cs[0].id : '';
    PB.run('signupGameMove', { id: d.id, gameId: g['球敘ID'], court: court, force: v.force === true });
  };
  // ---------------- v4.33（11/25）移班：球敘轉球敘、課程轉課程；費用不同也能移，先跳警告、學員會收到要補的差額（後端 Transfer.gs） ----------------
  const TF_LIVE = ['已報名', '候補', '保留中'];
  /** 原本的移班／改報（未成班、取消、保留中：差額不處理）還用舊流程 */
  const tfOldFlow = (r) => {
    if (str(r['報名類型']) !== '課程') return false;
    const c = PB.get('2_課程班級', r['班級']);
    return str(r['報名狀態']) === '保留中' || ['未成班', '取消'].indexOf(str((c || {})['課程狀態'])) >= 0;
  };
  const tfCanMove = (r) => !!r && TF_LIVE.indexOf(str(r['報名狀態'])) >= 0 && !tfOldFlow(r) &&
    (str(r['報名類型']) === '球敘' ? !m.isCharter(PB.get('2_球敘場次', r['球敘'])) : !m.isPrivate(PB.get('2_課程班級', r['班級'])));
  function tfTargets(type, from, selfIds) {
    const t = today();
    const venue = str((from || {})['據點']);
    if (type === '球敘') {
      return PB.rows('2_球敘場次').filter((g) => str(g['球敘ID']) !== str((from || {})['球敘ID']) && day(g['日期']) >= t && ['開放報名', '已額滿'].indexOf(str(g['狀態'])) >= 0 && !m.isCharter(g))
        .map((g) => ({ id: str(g['球敘ID']), here: str(g['據點']) === venue, sort: day(g['日期']) + str(g['開始時間']), fee: num(g['費用']), row: g,
          l: m.label('2_球敘場次', g) + '｜' + money(g['費用']) + (str(g['狀態']) === '已額滿' ? '｜已額滿' : '') }));
    }
    return PB.rows('2_課程班級').filter((c) => str(c['班級ID']) !== str((from || {})['班級ID']) && day(c['開課日期']) >= t && ['籌備中', '確定開課'].indexOf(str(c['課程狀態'])) >= 0 && !m.isPrivate(c))
      .map((c) => { const x = m.cls(c); return { id: str(c['班級ID']), here: str(c['據點']) === venue, sort: day(c['開課日期']) + str(c['開始時間']), fee: num(c['費用']), row: c,
        l: (m.isSingle(c) ? '【專項】' : '【期制】') + m.label('2_課程班級', c) + '｜' + money(c['費用']) + '（' + x.used + '/' + x.limit + '）' }; });
  }
  A.sigTransfer = (d) => {
    const r = PB.get('2_報名', d.id);
    if (!r) return;
    const isG = str(r['報名類型']) === '球敘';
    tfOpen({ type: isG ? '球敘' : '課程', id: str(r[isG ? '球敘' : '班級']), pick: [d.id] });
  };
  A.tfGroup = (d) => tfOpen({ type: d.type, id: d.id, pick: [] });
  async function tfOpen(o) {
    const isG = o.type === '球敘';
    const from = PB.get(isG ? '2_球敘場次' : '2_課程班級', o.id);
    if (!from) return;
    const sigs = PB.rows('2_報名').filter((r) => str(r[isG ? '球敘' : '班級']) === str(o.id) && str(r['報名類型']) === o.type && tfCanMove(r));
    if (!sigs.length) return ui.toast('這' + (isG ? '場' : '班') + '沒有可以移班的報名（未成班／保留中的請用原本的「移班／改報」）', 'bad');
    const all = tfTargets(o.type, from).sort((a, b) => (a.here === b.here ? byKey(a.sort, b.sort) : a.here ? -1 : 1));
    if (!all.length) return ui.toast('目前沒有可以移入的' + (isG ? '球敘' : '課程'), 'bad');
    const opt = (x) => '<option value="' + esc(x.id) + '">' + esc(x.l) + '</option>';
    const here = all.filter((x) => x.here);
    const other = all.filter((x) => !x.here);
    const sel = '<select name="tfTo"><option value="">請選擇</option>' + (here.length ? '<optgroup label="同據點（' + esc(m.venueName(from['據點'])) + '）">' + here.map(opt).join('') + '</optgroup>' : '') +
      (other.length ? '<optgroup label="其他據點">' + other.map(opt).join('') + '</optgroup>' : '') + '</select>';
    const pick = new Set(o.pick || []);
    const body = '<p style="margin-top:0">從：' + esc(isG ? m.label('2_球敘場次', from) : m.label('2_課程班級', from)) + '</p>' +
      '<div style="margin:6px 0;font-weight:600">要移的學員<a href="#" data-tf-all style="font-size:.84rem;font-weight:400;margin-left:8px">全選／全不選</a></div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow:auto;padding:2px">' + sigs.map((r) => {
        const p = m.sigPay(r['報名ID']);
        return '<label style="display:flex;gap:8px;align-items:center;font-size:.9rem"><input type="checkbox" data-tf="' + esc(r['報名ID']) + '"' + (pick.has(str(r['報名ID'])) ? ' checked' : '') + '><span>' + esc(m.stuName(r['學員'])) + ' <span class="mut">' + esc(str(r['報名狀態']) + '・已付 ' + money(p.net)) + '</span></span></label>';
      }).join('') + '</div>' +
      '<div class="fld" style="margin-top:10px"><label>移到<b>*</b></label>' + sel + '<span class="hint">' + (isG ? '球敘只能轉球敘' : '課程只能轉課程（專項、期制可以互轉）') + '；同據點的排在前面。費用不同也可以移，下一步會先列出差額。</span></div>' +
      (isG ? '<div class="fld" data-tf-court style="display:none"><label>球面</label><select name="tfCourt"></select></div>' : '') +
      '<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;font-size:.9rem"><label style="display:flex;gap:8px"><input type="checkbox" name="tfNotify" checked><span>LINE 通知學員（新的時間地點、要補的差額；沒有 LINE 的通知家長）</span></label>' +
      (isMgmt() ? '<label style="display:flex;gap:8px"><input type="checkbox" name="tfForce"><span>目標額滿也移入（管理層）</span></label>' : '') + '</div>';
    await ui.modal({
      title: '移班',
      body: body,
      sticky: true,
      onOpen: (el) => {
        el.querySelector('[data-tf-all]').addEventListener('click', (ev) => { ev.preventDefault(); const cs = Array.prototype.slice.call(el.querySelectorAll('input[data-tf]')); const to = !cs.every((i) => i.checked); cs.forEach((i) => { i.checked = to; }); });
        if (!isG) return;
        el.querySelector('[name=tfTo]').addEventListener('change', (ev) => {
          const x = all.find((y) => y.id === ev.target.value);
          const box = el.querySelector('[data-tf-court]');
          const cs = x ? courtOpts(x.row, '') : [];
          box.style.display = cs.length > 1 ? '' : 'none';
          box.querySelector('select').innerHTML = cs.map((c) => '<option value="' + esc(c.id) + '">' + esc(c.l) + '</option>').join('');
        });
      },
      actions: [{ label: '取消' }, {
        label: '下一步', kind: 'pri',
        click: async (el) => {
          const ids = Array.prototype.slice.call(el.querySelectorAll('input[data-tf]:checked')).map((i) => i.dataset.tf);
          if (!ids.length) { ui.toast('請勾選要移班的學員', 'bad'); return false; }
          const to = el.querySelector('[name=tfTo]').value;
          if (!to) { ui.toast('請選要移到哪' + (isG ? '一場' : '一班'), 'bad'); return false; }
          const x = all.find((y) => y.id === to);
          let court = '';
          if (isG) { const cs = courtOpts(x.row, ''); court = cs.length > 1 ? el.querySelector('[name=tfCourt]').value : (cs[0] || {}).id || ''; }
          const fo = el.querySelector('[name=tfForce]');
          const args = { ids: ids, type: o.type, to: to, court: court, force: !!(fo && fo.checked), notify: el.querySelector('[name=tfNotify]').checked };
          const sc = await PB.run('transferScan', args, { quiet: true });
          if (!sc) return false;
          return tfConfirm(args, sc.data || sc);
        },
      }],
    });
  }
  /** 第二步：列出每個人的差額；費用不同時顯示警告，按「確認移班」才送 */
  async function tfConfirm(args, sc) {
    const items = sc.items || [];
    const okI = items.filter((x) => !x.block);
    const bad = items.filter((x) => x.block);
    if (!okI.length) { await ui.ask('沒辦法移班', bad.map((x) => esc(x.name) + '：' + esc(x.block)).join('<br>'), { ok: '知道了' }); return false; }
    const warn = okI.some((x) => x.ack);
    const cell = (v, strong) => '<td style="text-align:right;padding:4px 6px;white-space:nowrap">' + (strong ? '<b>' + v + '</b>' : v) + '</td>';
    const table = '<table style="width:100%;border-collapse:collapse;font-size:.86rem"><thead><tr style="border-bottom:1px solid var(--line,#ddd)"><th style="text-align:left;padding:4px 6px">學員</th><th style="text-align:right;padding:4px 6px">原費用</th><th style="text-align:right;padding:4px 6px">新費用</th><th style="text-align:right;padding:4px 6px">已付</th><th style="text-align:right;padding:4px 6px">還要付</th><th style="text-align:right;padding:4px 6px">轉抵用金</th></tr></thead><tbody>' +
      okI.map((x) => '<tr style="border-bottom:1px solid var(--line,#eee)"><td style="padding:4px 6px">' + esc(x.name) + (x.wait ? ' <span class="badge warn">候補</span>' : '') + (x.full && !x.wait ? ' <span class="badge warn">額滿強制</span>' : '') + '</td>' +
        cell(money(x.oldFee)) + cell(money(x.newFee), x.diff !== 0) + cell(money(x.paid)) + cell(x.due > 0 ? money(x.due) : '—', x.due > 0) + cell(x.credit > 0 ? money(x.credit) : '—', x.credit > 0) + '</tr>' +
        (x.later > 0 || x.racketCut > 0 || !x.billed ? '<tr><td colspan="6" class="mut" style="padding:0 6px 6px;font-size:.8rem">' + [x.later > 0 ? '期制班確認成班後再收尾款 ' + money(x.later) : '', x.racketCut > 0 ? '新' + (args.type === '球敘' ? '場' : '班') + '球拍不夠，少' + (args.type === '球敘' ? '租' : '借') + ' ' + x.racketCut + ' 支' : '', !x.billed && !x.wait ? '還沒有應收：系統依新費用請款' : ''].filter(Boolean).join('・') + '</td></tr>' : '')).join('') + '</tbody></table>';
    const dues = okI.filter((x) => x.due > 0);
    const credits = okI.filter((x) => x.credit > 0);
    const note = (warn ? '<div class="note warn" style="margin-bottom:10px"><b>⚠ 費用不同</b>：' + esc(sc.to) + ' 每人 ' + money(sc.fee) + '。' +
      (dues.length ? '<br>・' + dues.map((x) => esc(x.name)).join('、') + ' 要補差額，付款期限重算；開始前 6 小時還沒補，名額會取消、已付的轉課程抵用金。' : '') +
      (credits.length ? '<br>・' + credits.map((x) => esc(x.name)).join('、') + ' 多付的' + (sc.creditOn ? '轉成課程抵用金（家人的記在管理人）' : '要另外退款（目前沒有抵用金表）') + '。' : '') + '</div>' : '') +
      '<div style="margin-bottom:6px">移到：<b>' + esc(sc.to) + '</b>（' + esc(sc.venue) + '）</div>' + table +
      (bad.length ? '<div class="note" style="margin-top:8px">不會移：' + bad.map((x) => esc(x.name) + '（' + esc(x.block) + '）').join('、') + '</div>' : '') +
      '<p class="mut" style="font-size:.84rem;margin-bottom:0">' + (args.notify && sc.canNotify ? '學員約 15 分鐘內會收到 LINE：新的時間地點' + (dues.length ? '、要補的差額與期限' : '') + (credits.length ? '、轉入的抵用金' : '') + '（夜間隔天早上發）。' : args.notify ? '試算表 2_報名 還沒有「移班紀錄」欄，學員不會收到通知，請另外告知。' : '不通知學員，請另外告知' + (dues.length ? '要補的差額' : '') + '。') + '</p>';
    const done = await ui.modal({
      title: warn ? '確認移班（費用不同）' : '確認移班',
      body: note,
      actions: [{ label: '返回' }, { label: '確認移班', kind: warn ? 'bad fill' : 'pri', click: async () => !!(await PB.run('transferApply', Object.assign({}, args, { ack: true }))) }],
    });
    return !!done;
  }
  function stuBody(id) {
    const s = PB.get('1_學員', id);
    const x = m.stu(s);
    const t = today();
    // v4.26（11/24 Imperfect）：學員合併的資訊（待合併、已合併、合併按鈕）全部不顯示
    const active = x.sigs.filter((r) => ['已報名', '候補', '保留中', '現場待確認'].indexOf(str(r['報名狀態'])) >= 0 && (str(r['報名類型']) === '課程' ? !!PB.get('2_課程班級', r['班級']) && ['已結束', '取消'].indexOf(str(PB.get('2_課程班級', r['班級'])['課程狀態'])) < 0 : day((PB.get('2_球敘場次', r['球敘']) || {})['日期']) >= t));
    const past = x.sigs.filter((r) => active.indexOf(r) < 0);
    const recs = x.payRecs.slice().sort((a, b) => byKey(day(b['建立日期']), day(a['建立日期'])));
    const creditOn = PB.has('3_抵用金流水');
    const CT = { 轉入: 'ok', 折抵: 'info', 退現: 'warn', 調整: '', 補償: 'ok' };
    const creditRows = x.credits.slice(0, 30).map((c) => row({ t: '<span class="badge ' + (CT[str(c['類型'])] || '') + '">' + esc(c['類型']) + '</span> <span class="num">' + (num(c['金額']) > 0 ? '+' : '') + money(c['金額']) + '</span>', s: esc([fmtDT(c['建立時間']), str(c['付款人']) !== id ? '記在 ' + m.stuName(c['付款人']) : '', str(c['來源報名']) && PB.get('2_報名', c['來源報名']) ? m.sigTarget(PB.get('2_報名', c['來源報名'])) : '', m.staffName(c['經手人']), str(c['備註'])].filter(Boolean).join('・')) })).join('');
    const recRows = recs.map((r) => {
      const y = m.rec(r['應收ID']);
      const b = [];
      if (!y.voided && y.left > 0) b.push(btn('收款', 'payAdd', { id: r['應收ID'] }, 'pri'), btn('提醒', 'payRemind', { ids: r['應收ID'] }, 'ghost'));
      if (!y.voided && y.left > 0 && creditOn && m.stu(m.creditOwner(str(r['付款人'] || r['學員']))).credit > 0 && m.creditOwner(str(r['付款人'] || r['學員'])) === x.creditOwner) b.push(btn('用抵用金付', 'creditUse', { id: r['應收ID'] }));
      if (y.net > 0 && creditOn && sigEnded(PB.get('2_報名', r['報名']))) b.push(btn('轉抵用金', 'creditIn', { id: r['應收ID'] }, 'ghost'));
      if (!y.voided && y.net > 0) b.push(btn('退款', 'refund', { id: r['應收ID'] }, 'ghost')); // v4.28（11/24）：學員頁每筆已收款的帳都能登記退款
      const pays = (PB.ix.payByRec[str(r['應收ID'])] || []).map((p) => fmtD(p['收款日期']) + ' ' + money(p['金額']) + ' ' + str(p['付款方式']) + (str(p['對帳狀態']) !== '已確認' ? '（' + str(p['對帳狀態']) + '）' : '')).join('；');
      return row({ t: esc(str(r['項目說明']) || str(r['收入來源'])) + ' ' + m.payBadge(y.status) + (str(r['學員']) !== id ? ' <span class="badge info">替 ' + esc(m.stuName(r['學員'])) + ' 付</span>' : ''), s: esc('應收 ' + money(y.due) + (y.net ? '・已付 ' + money(y.net) : '') + (y.left ? '・未收 ' + money(y.left) : '') + (pays ? '・' + pays : '')), r: b.join('') });
    }).join('');
    const leaves = x.att.filter((a) => str(a['狀態']) === '請假').sort((a, b) => byKey(str(b['請假時間']), str(a['請假時間'])));
    const attRows = leaves.slice(0, 20).map((a) => {
      const mk = (PB.ix.attBySrc[str(a['出缺勤ID'])] || [])[0];
      return row({ t: esc(m.sesLabel(PB.get('2_上課場次', a['上課場次']))), s: esc('請假 ' + fmtDT(a['請假時間']) + (mk ? '・補課 ' + m.sesLabel(PB.get('2_上課場次', mk['上課場次'])) : day(a['補課期限']) ? '・補課期限 ' + fmtD(a['補課期限']) : '')), r: mk ? '<span class="badge info">已安排補課</span>' + (str((PB.get('2_上課場次', mk['上課場次']) || {})['場次狀態']) === '預定' ? btn('改排', 'makeup', { id: a['出缺勤ID'] }, 'ghost') : '') : ((!day(a['補課期限']) || day(a['補課期限']) >= t) ? btn('安排補課', 'makeup', { id: a['出缺勤ID'] }) : '<span class="badge">逾期</span>') + btn(day(a['補課期限']) && day(a['補課期限']) < t ? '延長期限' : '改期限', 'makeupDue', { id: a['出缺勤ID'] }, 'ghost') });
    }).join('');
    const leads = (PB.ix.leadByStu[id] || []).slice().sort((a, b) => byKey(day(b['跟進日期']), day(a['跟進日期'])));
    const fam = x.family.map((f) => '<a href="#" data-act="openStu" data-id="' + esc(f['學員ID']) + '">' + esc(m.stuName(f['學員ID'])) + '</a>（' + esc(str(f['與管理人關係']) || '家人') + '）').join('、');
    // v4.27（11/24）：全家總覽（管理人看家人；家人看管理人與其他家人）＋家人頁顯示「由家人付款的帳」
    const kinIds = (x.guardian ? [str(s['管理人'])].concat((PB.ix.stuByGuardian[str(s['管理人'])] || []).map((f) => str(f['學員ID']))) : x.family.map((f) => str(f['學員ID']))).filter((k) => k && k !== id);
    const famSec = kinIds.length ? sec('全家', kinIds.length + ' 位') + card(kinIds.map((k) => {
      const y = m.stu(k);
      if (!y) return '';
      const act = y.sigs.filter((r) => ['已報名', '候補', '保留中', '現場待確認'].indexOf(str(r['報名狀態'])) >= 0);
      const lv = y.att.filter((a) => str(a['狀態']) === '請假' && !(PB.ix.attBySrc[str(a['出缺勤ID'])] || []).length).length;
      return row({ act: 'openStu', id: k, t: esc(m.stuName(k)) + ' <span class="badge info">' + esc(k === str(s['管理人']) ? '管理人' : str(y.s['與管理人關係']) || '家人') + '</span>',
        s: esc(['目前報名 ' + act.length, '剩餘堂數 ' + y.lessons, lv ? '待補課 ' + lv : '', str(y.s['電話'])].filter(Boolean).join('・')) + (act.length ? '<br><span class="mut">' + esc(act.slice(0, 4).map((r) => m.sigTarget(r)).join('；')) + '</span>' : ''),
        r: y.owed > 0 ? '<span class="badge bad">未收 ' + money(y.owed) + '</span>' : '' });
    }).join('')) : '';
    const paidBy = (PB.ix.recByStu[id] || []).filter((r) => str(r['付款人']) && str(r['付款人']) !== id && r['作廢'] !== true);
    const kidRecSec = paidBy.length ? sec('由家人付款的帳', paidBy.length + ' 筆') + card(paidBy.map((r) => {
      const y = m.rec(r['應收ID']);
      return row({ act: 'openStu', id: str(r['付款人']), t: esc(str(r['項目說明'])) + ' <span class="num">' + money(r['應收金額']) + '</span>', s: esc('付款人 ' + m.stuName(r['付款人'])), r: y.left > 0 ? '<span class="badge bad">未收 ' + money(y.left) + '</span>' : '<span class="badge ok">已付</span>' });
    }).join('')) : '';
    const friend = !str(s['LINE_userId']) ? '<span class="badge">未綁 LINE</span>' : s['好友狀態'] === false ? '<span class="badge bad">未加好友（收不到通知）</span>' : '<span class="badge ok">已加好友</span>';
    // v4.32（11/24）手機優先：上面三格 → 分頁（接下來／帳／通知／經過）→ 底下固定「＋報名／收款／更多」
    const tab = STU_TABS.indexOf(stuTab[id]) >= 0 ? stuTab[id] : '接下來';
    const owedN = recs.filter((r) => { const y = m.rec(r['應收ID']); return !y.voided && y.left > 0; }).length;
    const tiles = [['還沒付', money(x.owed), x.owed > 0 ? 'bad' : '', '帳']];
    if (creditOn) tiles.push(['抵用金', money(x.credit), x.credit > 0 ? 'ok' : '', '帳']);
    if (kinIds.length) tiles.push(['全家', (kinIds.length + 1) + ' 人', '', '接下來']);
    tiles.push(['剩餘堂數', x.lessons, '', '經過'], ['報名', active.length, '', '接下來']);
    const tileHtml = '<div class="stu-tiles">' + tiles.slice(0, 3).map((t) => '<button class="stu-tile ' + t[2] + '" data-act="stuTab" data-id="' + esc(id) + '" data-v="' + t[3] + '"><span>' + esc(t[0]) + '</span><b>' + t[1] + '</b></button>').join('') + '</div>';
    const meta = '<div class="stu-meta">' + (str(s['電話']) ? ui.tel(str(s['電話'])) : x.guardian && m.phone(s) ? '<span class="mut">家長 ' + esc(m.phone(s)) + '</span>' : '<span class="mut">沒有電話</span>') + friend +
      (x.guardian ? '<span class="mut">由 <a href="#" data-act="openStu" data-id="' + esc(s['管理人']) + '">' + esc(m.stuName(s['管理人'])) + '</a> 管理</span>' : '') + (str(s['身分']) ? '<span class="badge">' + esc(s['身分']) + '</span>' : '') + '</div>';
    const cnt = { 接下來: active.length, 帳: owedN ? '未付 ' + owedN : '', 通知: '', 經過: '' };
    const tabs = '<div class="stu-tabs">' + STU_TABS.map((t) => '<button class="chip' + (t === tab ? ' on' : '') + '" data-act="stuTab" data-id="' + esc(id) + '" data-v="' + t + '">' + t + (cnt[t] !== '' && cnt[t] !== 0 ? ' ' + cnt[t] : '') + '</button>').join('') + '</div>';
    const sigCard = (r) => {
      const p = m.sigPay(r['報名ID']);
      const owe = p.left > 0 && str(r['報名狀態']) === '已報名';
      const isC = str(r['報名類型']) === '課程';
      const g = isC ? null : PB.get('2_球敘場次', r['球敘']);
      const court = !isC && str(r['場地']) && g && split(g['使用場地']).length > 1 ? m.courtName(r['場地']) : '';
      return '<button class="stu-sig' + (owe ? ' owe' : '') + '" data-act="sigActs" data-id="' + esc(r['報名ID']) + '"><span class="t"><b>' + esc(m.sigTarget(r)) + '</b>' + (str(r['報名狀態']) !== '已報名' ? m.sigBadge(str(r['報名狀態'])) : '') + (str(r['報名狀態']) === '候補' ? '' : owe ? '<span class="badge bad">未付 ' + money(p.left) + '</span>' : m.payBadge(p.status)) + '</span>' +
        '<span class="s">' + esc([str(r['報名類型']), court, str(r['代報名人']) ? m.stuName(r['代報名人']) + ' 代報' : '', '報名 ' + fmtDT(r['報名時間'])].filter(Boolean).join('・')) + '</span></button>';
    };
    let body = '';
    if (tab === '接下來') {
      body = (active.length ? active.slice().sort((a, b) => byKey(sigDay(a), sigDay(b))).map(sigCard).join('') : card(ui.empty('沒有進行中的報名', '按下面「＋報名」幫學員報名'))) + famSec;
    } else if (tab === '帳') {
      body = sec('帳務', recs.length + ' 筆') + card(recRows || ui.empty('沒有應收')) + kidRecSec +
        (creditOn && (x.credits.length || x.credit) ? sec('課程抵用金', '餘額 ' + money(x.credit), x.credit > 0 ? ui.btn('申請退現', 'creditTask', { id: id }, 'sm ghost') + ui.btn('退現（已匯款）', 'creditCash', { id: id }, 'sm') : '') + card(creditRows || ui.empty('沒有紀錄')) : '') +
        couponSec(id, x);
    } else if (tab === '通知') {
      body = stuNotifyTab(id);
    } else {
      body = kv([
        ['電話', ui.tel(str(s['電話'])) + (!str(s['電話']) && x.guardian ? ' <span class="mut">（家長 ' + esc(m.phone(s)) + '）</span>' : '')],
        ['LINE', esc(str(s['LINE顯示名稱'])) + ' ' + friend],
        ['身分／程度', esc([str(s['身分']), m.levelName(s['程度']), str(s['DUPR雙打']) ? 'DUPR ' + s['DUPR雙打'] : ''].filter(Boolean).join('・'))],
        ['來源', esc(str(s['來源']) + (str(s['推薦人']) ? '・推薦人 ' + m.stuName(s['推薦人']) : ''))],
        ['常去據點', esc(split(s['常去據點']).map(m.venueName).join('、'))],
        ['管理人', x.guardian ? '<a href="#" data-act="openStu" data-id="' + esc(s['管理人']) + '">' + esc(m.stuName(s['管理人'])) + '</a>（' + esc(str(s['與管理人關係'])) + '）' : ''],
        ['家人', fam],
        ['生日', esc(fmtD(s['生日']))],
        ['狀態', esc(str(s['目前狀態']))],
        ['備註', esc(s['備註'])],
      ]) +
        (leaves.length ? sec('請假與補課', leaves.length + ' 次') + card(attRows) : '') +
        sec('招生跟進', leads.length, ui.btn('新增', 'leadNew', { stu: id }, 'sm ghost', 'plus')) + card(leads.map((l) => row({ act: 'leadEdit', id: l['跟進ID'], t: esc(fmtD(l['跟進日期']) + '・' + str(l['跟進狀態'])), s: esc((str(l['需求']) || '') + (day(l['下次跟進日期']) ? '・下次 ' + fmtD(l['下次跟進日期']) : '')) })).join('') || ui.empty('沒有跟進紀錄')) +
        sec('過去的報名', past.length) + card(past.slice(0, 50).map((r) => row({ t: esc(m.sigTarget(r)) + ' ' + m.sigBadge(str(r['報名狀態'])), s: esc(fmtDT(r['報名時間']) + (str(r['取消原因']) ? '・' + r['取消原因'] : '')) })).join('') || ui.empty('沒有'));
    }
    const bar = '<div class="stu-bar">' + ui.btn('報名', 'sigNew', { stu: id }, 'pri', 'plus') + ui.btn(owedN ? '收款' : '收款', 'stuPay', { id: id }, owedN ? '' : 'ghost') + ui.btn('更多…', 'stuMore', { id: id }, 'ghost') + '</div>';
    return meta + tileHtml + tabs + '<div class="stu-body" data-tab="' + esc(tab) + '">' + body + '</div>' + bar;
  }
  // ---------------- v4.25：簽到折價券（規則在學員 OA；這裡只看、手動補發、作廢） ----------------
  const couponOn = () => PB.has('3_優惠券') && (PB.db.cols['3_優惠券'] || []).indexOf('狀態') >= 0;
  function couponSec(id, x) {
    if (!couponOn()) return '';
    const t = today();
    const list = PB.rows('3_優惠券').filter((c) => m.creditOwner(str(c['持有人'])) === x.creditOwner).sort((a, b) => byKey(str(b['發放日期']), str(a['發放日期'])));
    const live = list.filter((c) => str(c['狀態']) === '可用' && (!day(c['有效期限']) || day(c['有效期限']) >= t));
    const rowsHtml = list.slice(0, 30).map((c) => {
      const st = str(c['狀態']);
      const expired = st === '可用' && day(c['有效期限']) && day(c['有效期限']) < t;
      const usedSig = str(c['使用報名']) ? PB.get('2_報名', c['使用報名']) : null;
      return row({ t: '<span class="badge ' + (expired ? '' : st === '可用' ? 'ok' : st === '已使用' ? 'info' : '') + '">' + esc(expired ? '已過期' : st) + '</span> <span class="num">' + (str(c['類型']) === '球敘券' ? '球敘券（免費一場）' : money(c['面額'])) + '</span> ' + esc(str(c['適用據點']) ? m.venueName(c['適用據點']) + ' 球敘' : '所有據點球敘'),
        s: esc([day(c['有效期限']) ? fmtD(c['有效期限']) + ' 以前的場次' : '', str(c['發放原因']), usedSig ? '用在 ' + m.sigTarget(usedSig) : '', str(c['備註'])].filter(Boolean).join('・')),
        r: st === '可用' && !expired ? btn('作廢', 'couponVoid', { id: c['券ID'] }, 'ghost') : '' });
    }).join('');
    return sec('折價券', '可用 ' + live.length + ' 張', ui.btn('手動發券', 'couponGive', { id: id }, 'sm ghost')) +
      (x.guardian ? '<div class="s mut" style="margin:0 2px 6px">家人的折價券算在管理人 ' + esc(m.stuName(x.creditOwner)) + ' 名下</div>' : '') +
      card(rowsHtml || ui.empty('沒有折價券', '有設定「簽到折價券」的據點，球敘簽到又付清就會自動發'));
  }
  A.couponGive = async (d) => {
    const venues = PB.rows('1_據點').filter((v) => num(v['簽到折價券']) > 0);
    const v = await ui.ask('手動發折價券：' + m.stuName(d.id), '平常由系統在球敘簽到後自動發；這裡用來補發（例如現場漏點名）。學員下次報名會自動折抵，每場用一張。', {
      fields: [
        { k: 'venue', label: '適用據點', t: 'ref', ref: '1_據點', value: venues.length === 1 ? str(venues[0]['據點ID']) : '', hint: '不選＝所有據點的球敘都能用' },
        { k: 'face', label: '面額', t: 'money', req: true, value: venues.length ? num(venues[0]['簽到折價券']) : 20 },
        { k: 'until', label: '有效期限（這天以前的場次）', t: 'date', req: true, value: addDays(today(), 30) },
        { k: 'note', label: '發券原因', t: 'text', req: true },
      ], ok: '發券',
    });
    if (v) PB.run('couponGive', { stu: d.id, venue: v.venue || '', face: v.face, until: v.until, note: v.note });
  };
  A.couponVoid = async (d) => {
    const v = await ui.ask('作廢折價券', '作廢後學員就不能用這張券。', { fields: [{ k: 'note', label: '原因', t: 'text', req: true }], danger: true, ok: '作廢' });
    if (v) PB.run('couponVoid', { id: d.id, note: v.note });
  };
  function sigEnded(r) {
    if (!r) return false;
    if (str(r['報名狀態']) === '已取消') return true;
    if (str(r['報名類型']) === '課程') { const c = PB.get('2_課程班級', r['班級']); return !!c && ['未成班', '取消'].indexOf(str(c['課程狀態'])) >= 0; }
    const g = PB.get('2_球敘場次', r['球敘']);
    return !!g && str(g['狀態']) === '取消';
  }
  // ---------------- 抵用金 ----------------
  A.creditIn = async (d) => {
    if (!d.id) return ui.toast('找不到已付款的應收', 'bad');
    const rec = PB.get('3_應收帳款', d.id);
    const y = m.rec(d.id);
    const payer = str(rec['付款人']) || str(rec['學員']);
    const v = await ui.ask('轉課程抵用金：' + m.stuName(payer), esc(str(rec['項目說明'])) + '<br>已收 ' + money(y.net) + '。轉入後這筆應收顯示「已轉抵用金」，' + esc(m.stuName(payer)) + ' 之後報名可以折抵；不設到期日，也可以申請退現。', {
      fields: [{ k: 'amount', label: '轉入金額', t: 'money', req: true, value: y.net }, { k: 'note', label: '備註', t: 'text', hint: '例：未成班選抵用金、成班前取消' }], ok: '轉入',
    });
    if (v) PB.run('creditIn', { rid: d.id, amount: v.amount, note: v.note, taskId: d.task || '' });
  };
  A.creditUse = async (d) => {
    const rec = PB.get('3_應收帳款', d.id);
    const payer = m.creditOwner(str(rec['付款人']) || str(rec['學員'])); // v4.9+：家人的抵用金算管理人
    const bal = m.stu(payer).credit;
    const y = m.rec(d.id);
    const v = await ui.ask('用抵用金付：' + m.stuName(payer), esc(str(rec['項目說明'])) + '<br>未收 ' + money(y.left) + '、抵用金餘額 ' + money(bal), { fields: [{ k: 'amount', label: '折抵金額', t: 'money', req: true, value: Math.min(y.left, bal) }], ok: '折抵' });
    if (v) PB.run('creditUse', { rid: d.id, amount: v.amount });
  };
  A.creditCash = async (d) => {
    const x = m.stu(d.id);
    const v = await ui.ask('抵用金退現：' + m.stuName(d.id), '餘額 ' + money(x.credit) + '。<b>主管核准、匯款完成後再登記。</b>', {
      fields: [
        { k: 'amount', label: '退現金額', t: 'money', req: true, value: x.credit },
        { k: 'date', label: '匯款日期', t: 'date', req: true, value: today() },
        { k: 'method', label: '方式', t: 'enum', opts: '收款方式', value: '轉帳' },
        { k: 'note', label: '帳戶、核准人', t: 'text', req: true },
      ], danger: true, ok: '登記退現',
    });
    if (v) PB.run('creditCash', { payer: d.id, amount: v.amount, date: v.date, method: v.method, note: v.note, taskId: d.task || '' });
  };
  /** 學員申請退現 → 建退款待辦（核准、匯款後在待辦按「抵用金退現」） */
  A.creditTask = async (d) => {
    const x = m.stu(d.id);
    const v = await ui.ask('建立退現待辦：' + m.stuName(d.id), '抵用金餘額 ' + money(x.credit) + '。待辦會出現在「我的任務（含退款待辦）」，匯款後按「抵用金退現」完成。', { fields: [{ k: 'amount', label: '申請金額', t: 'money', req: true, value: x.credit }, { k: 'note', label: '學員提供的帳戶／原因', t: 'text' }], ok: '建立待辦' });
    if (!v) return;
    PB.run('save', { table: '4_工作任務', values: { 工作名稱: '退款｜' + m.stuName(d.id) + ' 抵用金退現 NT$' + Math.round(num(v.amount)), 工作內容: '學員：' + m.stuName(d.id) + '\n申請金額：NT$' + Math.round(num(v.amount)) + (v.note ? '\n' + v.note : '') + '\n[CREDIT ' + d.id + ']', 負責人: PB.me.id, Deadline: addDays(today(), 3), 優先級: '中', 狀態: '待處理' } });
  };
  // ================================================================
  // v4.28（11/24 Imperfect）補償抵用金：客服直接給學員抵用金（後端 Compensate.gs）
  //   球敘／班級明細 → 一次補償整場（預設每人＝已付金額，可改、可不勾）；學員頁 → 補償一位
  // ================================================================
  A.compGroup = async (d) => {
    const isGame = d.type === '球敘';
    const tgt = PB.get(isGame ? '2_球敘場次' : '2_課程班級', d.id);
    if (!tgt) return;
    const fee = num(tgt['費用']);
    const sigs = PB.rows('2_報名').filter((r) => str(r[isGame ? '球敘' : '班級']) === str(d.id) && str(r['報名類型']) === d.type && ['已報名', '現場待確認', '保留中'].indexOf(str(r['報名狀態'])) >= 0);
    if (!sigs.length) return ui.toast('這場沒有報名的人', 'bad');
    const done = new Set(PB.rows('3_抵用金流水').filter((c) => str(c['類型']) === '補償').map((c) => str(c['來源報名'])));
    const title = isGame ? m.label('2_球敘場次', tgt) : str(tgt['課程名稱']);
    const list = sigs.map((r) => { const p = m.sigPay(r['報名ID']); return { sig: str(r['報名ID']), stu: str(r['學員']), paid: p.net, had: done.has(str(r['報名ID'])) }; });
    const body = '<p style="margin-top:0">' + esc(title) + '</p>' +
      '<div class="fld"><label>補償原因<b>*</b></label><input name="cpReason" placeholder="例：場地時間臨時更動"><span class="hint">會寫在抵用金紀錄，勾通知時也會寫在給學員的訊息裡</span></div>' +
      '<div class="fld-row"><div class="fld"><label>每人金額</label><input type="number" name="cpAll" min="0" placeholder="空白＝各自已付的金額"></div><div class="fld" style="align-self:flex-end"><button type="button" class="btn sm" data-cp-fill>套用到勾選的人</button></div></div>' +
      '<div style="margin:10px 0 6px;font-weight:600">補償對象（' + list.length + '）<a href="#" data-cp-all style="font-size:.84rem;font-weight:400;margin-left:8px">全選／全不選</a></div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;max-height:260px;overflow:auto;padding:2px">' + list.map((x) =>
        '<label style="display:flex;gap:8px;align-items:center;font-size:.9rem"><input type="checkbox" data-cp="' + esc(x.sig) + '" data-stu="' + esc(x.stu) + '"' + (x.had || !(x.paid > 0) ? '' : ' checked') + '><span style="flex:1">' + esc(m.stuName(x.stu)) + '<br><span class="mut">已付 ' + money(x.paid) + (x.had ? '・已經補償過' : x.paid > 0 ? '' : '・還沒付款（預設不勾）') + '</span></span><input type="number" min="0" data-cp-amt="' + esc(x.sig) + '" data-paid="' + (x.paid || fee) + '" value="' + (x.paid || fee) + '" style="width:96px"></label>').join('') + '</div>' +
      '<div style="margin-top:12px;display:flex;flex-direction:column;gap:6px;font-size:.9rem"><label style="display:flex;gap:8px"><input type="checkbox" name="cpNotify" checked><span>LINE 通知學員（沒有 LINE 的通知家長）</span></label>' +
      (isMgmt() ? '<label style="display:flex;gap:8px"><input type="checkbox" name="cpAgain"><span>已補償過的再補一次（管理層）</span></label>' : '') + '</div>' +
      '<p class="mut" style="font-size:.84rem;margin-bottom:0">補償是另外給的課程抵用金：原本的報名、收款不會動，下次報名自動折抵。家人的抵用金記在管理人名下。' + (isMgmt() ? '' : '每人上限＝已付金額或活動費用，超過請找管理層。') + '</p>';
    await ui.modal({
      title: '補償抵用金',
      body: body,
      sticky: true,
      onOpen: (el) => {
        el.querySelector('[data-cp-all]').addEventListener('click', (ev) => { ev.preventDefault(); const cs = Array.prototype.slice.call(el.querySelectorAll('input[data-cp]')); const to = !cs.every((i) => i.checked); cs.forEach((i) => { i.checked = to; }); });
        el.querySelector('[data-cp-fill]').addEventListener('click', () => { const v = el.querySelector('[name=cpAll]').value; Array.prototype.slice.call(el.querySelectorAll('input[data-cp]:checked')).forEach((i) => { const inp = el.querySelector('input[data-cp-amt="' + CSS.escape(i.dataset.cp) + '"]'); inp.value = v === '' ? inp.dataset.paid : v; }); });
      },
      actions: [{ label: '取消' }, {
        label: '補償', kind: 'pri',
        click: async (el) => {
          const reason = str(el.querySelector('[name=cpReason]').value);
          if (!reason) { ui.toast('請寫補償原因', 'bad'); return false; }
          const items = Array.prototype.slice.call(el.querySelectorAll('input[data-cp]:checked')).map((i) => ({ sig: i.dataset.cp, stu: i.dataset.stu, amount: num(el.querySelector('input[data-cp-amt="' + CSS.escape(i.dataset.cp) + '"]').value) })).filter((x) => x.amount > 0);
          if (!items.length) { ui.toast('沒有勾選的人，或金額是 0', 'bad'); return false; }
          const sum = items.reduce((n, x) => n + x.amount, 0);
          if (!(await ui.ask('確定補償？', items.length + ' 位，共 ' + money(sum) + ' 課程抵用金。<br>原因：' + esc(reason), { ok: '確定補償' }))) return false;
          const ag = el.querySelector('[name=cpAgain]');
          const r = await PB.run('compensate', { reason: reason, notify: el.querySelector('[name=cpNotify]').checked, again: !!(ag && ag.checked), target: { type: d.type, id: d.id }, items: items });
          return !!r;
        },
      }],
    });
  };
  A.compStu = async (d) => {
    const v = await ui.ask('補償抵用金：' + m.stuName(d.id), '直接給這位學員課程抵用金（下次報名自動折抵）。家人的抵用金記在管理人名下。' + (isMgmt() ? '' : '<br>一次上限 NT$2,000，超過請找管理層。'), {
      fields: [{ k: 'amount', label: '金額', t: 'money', req: true }, { k: 'reason', label: '補償原因', t: 'text', req: true, hint: '例：場地時間臨時更動' }, { k: 'notify', label: 'LINE 通知學員', t: 'bool', value: true }], ok: '補償',
    });
    if (v) PB.run('compensate', { reason: v.reason, notify: v.notify === true, items: [{ stu: d.id, amount: v.amount }] });
  };

  A.stuNew = () => ui.form('1_學員', { onSaved: (id) => id && openStu(id) });
  A.stuEdit = (d) => ui.form('1_學員', { id: d.id });
  A.stuFamily = (d) => ui.form('1_學員', { values: { 管理人: d.id, 與管理人關係: '子女', 身分: str((PB.get('1_學員', d.id) || {})['身分']) }, title: '新增家人（' + m.stuName(d.id) + ' 代管）' });
  A.merge = async (d) => {
    const v = await ui.ask('合併學員：' + m.stuName(d.id), '這筆的報名、帳務、堂數會搬到你選的學員，這筆改為「流失」。兩筆都有綁 LINE 時系統不會合併。', { fields: [{ k: 'to', label: '合併到', t: 'ref', ref: '1_學員', req: true, other: true }], danger: true, ok: '合併' });
    if (!v) return;
    if (!v.to || v.to.charAt(0) === '?' || v.to === d.id) return ui.toast('請從清單選另一位學員', 'bad');
    PB.run('studentMerge', { id: d.id, into: v.to });
  };
  A.leadNew = (d) => ui.form('2_招生跟進', { values: d.stu ? { 學員: d.stu } : {} });
  A.leadEdit = (d) => ui.form('2_招生跟進', { id: d.id });
  A.taskNew = () => ui.form('4_工作任務', {});
  A.taskEdit = (d) => ui.form('4_工作任務', { id: d.id });
  A.taskDone = async (d) => {
    const v = await ui.ask('完成任務', esc(str((PB.get('4_工作任務', d.id) || {})['工作名稱'])), { fields: [{ k: 'r', label: '完成成果', t: 'text' }], ok: '完成' });
    if (v) PB.run('taskDone', { id: d.id, result: v.r });
  };
  A.taskApprove = (d) => PB.run('taskApprove', { id: d.id });
  A.taskReject = async (d) => {
    const v = await ui.ask('退回任務', '', { fields: [{ k: 'n', label: '原因', t: 'text', req: true }], danger: true, ok: '退回' });
    if (v) PB.run('taskApprove', { id: d.id, reject: true, note: v.n });
  };
  A.incNew = () => ui.form('4_異常事件', {});
  A.incEdit = (d) => ui.form('4_異常事件', { id: d.id });

  // ================================================================
  // 社群：發布資訊（公開資訊＋報名連結）
  // ================================================================
  const SRC_PLATFORM = { ig: 'Instagram', fb: 'Facebook', th: 'Threads', line: 'LINE 社群', ad: '廣告', qr: '海報 QR', host: '場主轉發' };
  const SRC_FORM = { post: '貼文', reel: 'Reels', story: '限動', bio: '個人檔案', poster: '海報' };
  function srcCode() { return PB.LS.get('pb:src') || ''; }
  function classStatusWord(c) {
    const x = m.cls(c);
    if (x.st === '籌備中') return x.used >= x.limit ? '目前額滿，可登記候補' : '招生中・達 ' + x.min + ' 人開班（開課日期確定後通知）';
    if (x.st === '確定開課') return '確定開課・' + fmtD(c['開課日期']) + ' 開課' + (x.used >= x.limit ? '・目前額滿，可登記候補' : '');
    return x.st;
  }
  function venueLine(id) {
    const v = PB.get('1_據點', id) || {};
    return str(v['據點名稱']) + (str(v['地址']) ? '（' + str(v['地址']) + '）' : str(v['地點']) ? '（' + str(v['地點']) + '）' : '');
  }
  // v4.32（11/24 Tammy）：貼文只留 名稱📍據點／日期時間／程度／費用／報名連結
  function postText(type, row, src) {
    const fee = (n) => Math.round(num(n)).toLocaleString('en-US');
    if (type === '課程') {
      const c = row;
      const single = m.isSingle(c);
      const name = single ? str(c['課程名稱']) : m.classLabel(c);
      const when = single || !day(c['開課日期'])
        ? (day(c['開課日期']) ? fmtD(c['開課日期']) : m.classWhen(c).split(' ')[0] + ' ') + m.hm(c['開始時間'], c['結束時間'])
        : fmtD(c['開課日期']) + '起・' + m.classWhen(c);
      const n = num(c['總堂數']);
      const unit = str(c['計費方式']) === '每小時' ? '/人・每小時' : '/人' + (!single && n > 1 ? '（共 ' + n + ' 堂）' : '');
      return [name + '📍' + m.venueName(c['據點']), when, c['程度'] ? '程度：' + m.levelName(c['程度']) : '', '費用：' + fee(c['費用']) + unit, '報名🔗：' + m.signupUrl('課程', c['班級ID'], src)].filter(Boolean).join('\n');
    }
    const g = row;
    const glv = m.gameLevel(g);
    return [m.gameKind(g) + '📍' + m.venueName(g['據點']), fmtD(g['日期']) + m.hm(g['開始時間'], g['結束時間']), glv && m.gameType(g['球敘類型']).rule !== '分級' ? '程度：' + glv : '', '費用：' + fee(g['費用']) + '/人', '報名🔗：' + m.signupUrl('球敘', g['球敘ID'], src)].filter(Boolean).join('\n');
  }
  const Publish = {
    id: 'publish', label: '發布資訊', icon: 'mega', show: isSocial,
    render(p) {
      const t = today();
      const src = srcCode();
      // v4.0（11/2）：課程、球敘、已過期 三區可展開／收合；開課日或球敘日期已過 → 移到「已過期」（只列近 30 天）
      const past30 = addDays(t, -30);
      const byDate = (k) => (a, b) => byKey(day(a[k]) + str(a['開始時間']), day(b[k]) + str(b['開始時間']));
      const cls = PB.rows('2_課程班級').filter((c) => ['籌備中', '確定開課'].indexOf(str(c['課程狀態'])) >= 0 && !(day(c['開課日期']) && day(c['開課日期']) < t)).sort(byDate('開課日期'));
      const gs = PB.rows('2_球敘場次').filter((g) => day(g['日期']) >= t && day(g['日期']) <= addDays(t, 30) && ['開放報名', '已額滿'].indexOf(str(g['狀態'])) >= 0).sort(byDate('日期'));
      const oldC = PB.rows('2_課程班級').filter((c) => day(c['開課日期']) && day(c['開課日期']) < t && day(c['開課日期']) >= past30 && ['籌備中', '確定開課', '進行中', '已結束'].indexOf(str(c['課程狀態'])) >= 0).map((c) => ({ type: '課程', r: c, d: day(c['開課日期']) + str(c['開始時間']) }));
      const oldG = PB.rows('2_球敘場次').filter((g) => day(g['日期']) && day(g['日期']) < t && day(g['日期']) >= past30 && ['開放報名', '已額滿', '已結束', '進行中'].indexOf(str(g['狀態'])) >= 0).map((g) => ({ type: '球敘', r: g, d: day(g['日期']) + str(g['開始時間']) }));
      const old = oldC.concat(oldG).sort((a, b) => byKey(b.d, a.d)); // 新的在上
      const builder = '<div class="card" style="padding:12px 14px"><div class="fld-row">' +
        '<div class="fld"><label>平台</label><select id="srcP">' + Object.keys(SRC_PLATFORM).map((k) => '<option value="' + k + '"' + (src.indexOf(k + '_') === 0 ? ' selected' : '') + '>' + k + '｜' + SRC_PLATFORM[k] + '</option>').join('') + '</select></div>' +
        '<div class="fld"><label>形式</label><select id="srcF">' + Object.keys(SRC_FORM).map((k) => '<option value="' + k + '"' + (src.split('_')[1] === k ? ' selected' : '') + '>' + k + '｜' + SRC_FORM[k] + '</option>').join('') + '</select></div></div>' +
        '<div class="ptop" style="margin:4px 0 0"><div class="fld" style="margin:0;flex:1"><label>這篇內容的來源碼</label><input id="srcCode" value="' + esc(src) + '" placeholder="例：ig_reel_1105"></div>' + ui.btn('依平台＋今天產生', 'srcMake', {}, '') + ui.btn('套用', 'srcSet', {}, 'pri') + '</div>' +
        '<p class="mut" style="font-size:.8rem;margin:6px 0 0">每篇內容一個來源碼（平台_形式_月日，小寫英數與底線）；同一篇的不同場次用同一個來源碼。成效頁會依來源碼統計報名。</p></div>';
      const check = '<details style="margin:10px 0"><summary class="mut">發布前檢核</summary><div class="card" style="padding:10px 14px;font-size:.88rem"><ul style="margin:0;padding-left:18px">' +
        ['日期＋星期對得上；時間寫開始～結束', '據點完整名稱（不要只寫簡稱）；土城的公開貼文不寫學校名稱，寫「永寧捷運站步行約 7 分鐘」', '程度與類型（新手場、分級、DUPR、基礎班…）', '費用：球敘每人每場；課程每堂 × 堂數＝整期', '籌備中只能寫「招生中、達人數後開班」，不能寫已開班或開課日', '新產品、價格、異動一定先給行政客服看過', '不寫銀行帳號、個人電話、學員全名或未同意的照片'].map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div></details>';
      const item = (type, r) => {
        const isC = type === '課程';
        const title = isC ? m.classLabel(r) + '｜' + m.venueName(r['據點']) : fmtD(r['日期']) + ' ' + m.hm(r['開始時間'], r['結束時間']) + '｜' + m.venueName(r['據點']);
        const sub = isC ? m.classWhen(r) + '・' + classStatusWord(r) : m.gameLabel(r) + '・' + money(r['費用']) + '・' + (m.game(r).left > 0 ? '剩 ' + m.game(r).left + ' 位' : '額滿');
        const id = isC ? r['班級ID'] : r['球敘ID'];
        return row({ t: esc(title), s: esc(sub), r: btn('複製貼文資訊', 'copyPost', { type: type, id: id }, 'pri', 'copy') + btn('複製連結', 'copyLinkSrc', { type: type, id: id }, '', 'link') });
      };
      // 已過期：只顯示，不給複製（避免把過期的報名連結貼出去）
      const oldItem = (o) => {
        const r = o.r;
        const isC = o.type === '課程';
        const title = (isC ? '課程｜' + m.classLabel(r) : '球敘｜' + fmtD(r['日期']) + ' ' + m.hm(r['開始時間'], r['結束時間'])) + '｜' + m.venueName(r['據點']);
        const st = isC ? str(r['課程狀態']) : str(r['狀態']);
        return row({ t: '<span class="mut">' + esc(title) + '</span>', s: esc((isC ? m.classWhen(r) : m.gameLabel(r)) + '・' + st), r: '<span class="badge">已過期</span>' });
      };
      const groups = [
        { id: 'cls', title: '招生中的課程', count: cls.length, body: () => card(cls.map((c) => item('課程', c)).join('')) },
        { id: 'game', title: '30 天內開放報名的球敘', count: gs.length, body: () => card(gs.map((g) => item('球敘', g)).join('')) },
        { id: 'old', title: '已過期（近 30 天）', count: old.length, hint: '開課日或球敘日期已經過了，不要再發布這些連結', body: () => card(old.map(oldItem).join('')) },
      ];
      const view = ui.groups(groups, {}, { key: 'publish', menu: false, unit: '筆', defaultOpen: ['cls', 'game'] });
      return '<div class="ptop"><h1>發布資訊</h1></div>' + builder + check +
        (src ? '<div class="note" style="margin:8px 0">目前來源碼：<b>' + esc(src) + '</b>（複製的連結都會帶這個來源碼）</div>' : '<div class="note warn" style="margin:8px 0">還沒設定來源碼：複製的連結不會記錄來源</div>') +
        (view || card(ui.empty('目前沒有招生中的課程或開放報名的球敘')));
    },
  };
  A.srcMake = () => {
    const pf = document.getElementById('srcP').value;
    const fm = document.getElementById('srcF').value;
    document.getElementById('srcCode').value = pf + '_' + fm + '_' + today().slice(5).replace('-', '');
  };
  A.srcSet = () => {
    const v = str(document.getElementById('srcCode').value).toLowerCase();
    if (v && !/^[a-z0-9_]+$/.test(v)) return ui.toast('來源碼只能用小寫英文、數字、底線', 'bad');
    PB.LS.set('pb:src', v);
    PB.render();
    ui.toast(v ? '來源碼：' + v : '已清除來源碼');
  };
  A.copyPost = (d) => {
    const r = d.type === '課程' ? PB.get('2_課程班級', d.id) : PB.get('2_球敘場次', d.id);
    PB.copy(postText(d.type, r, srcCode()), '貼文資訊');
  };
  A.copyLinkSrc = (d) => PB.copy(m.signupUrl(d.type, d.id, srcCode()), '報名連結' + (srcCode() ? '（' + srcCode() + '）' : ''));

  // ================================================================
  // 社群：來源成效
  // ================================================================
  const Sources = {
    id: 'sources', label: '來源成效', icon: 'chart', show: isSocial,
    render(p) {
      const mon = p.m || today().slice(0, 7);
      const sigs = PB.rows('2_報名').filter((r) => str(r['報名時間']).slice(0, 7) === mon && str(r['報名狀態']) !== '現場待確認');
      const by = {};
      sigs.forEach((r) => {
        const k = str(r['來源代碼']) || '（未帶來源碼）';
        const o = (by[k] = by[k] || { k: k, n: 0, ok: 0, cancel: 0, nw: 0, cls: 0, game: 0, targets: {} });
        o.n += 1;
        if (str(r['報名狀態']) === '已取消') o.cancel += 1; else o.ok += 1;
        if (r['是否新人'] === true) o.nw += 1;
        if (str(r['報名類型']) === '課程') o.cls += 1; else o.game += 1;
        const tk = m.sigTarget(r);
        o.targets[tk] = (o.targets[tk] || 0) + 1;
      });
      const list = Object.keys(by).map((k) => by[k]).sort((a, b) => b.ok - a.ok);
      const months = uniq(PB.rows('2_報名').map((r) => str(r['報名時間']).slice(0, 7)).filter(Boolean).concat([today().slice(0, 7)])).sort().reverse().slice(0, 12);
      const plat = (k) => SRC_PLATFORM[k.split('_')[0]] || '';
      return '<div class="ptop"><h1>來源成效</h1><span class="sp"></span><select class="btn" data-input="srcMonth">' + months.map((x) => '<option' + (x === mon ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></div>' +
        '<div class="kpis"><div class="kpi"><div class="l">' + mon + ' 報名</div><div class="v">' + sigs.length + '</div></div><div class="kpi"><div class="l">有效（未取消）</div><div class="v">' + sum(list, (o) => o.ok) + '</div></div><div class="kpi"><div class="l">新人</div><div class="v">' + sum(list, (o) => o.nw) + '</div></div><div class="kpi"><div class="l">帶來源碼的比例</div><div class="v">' + (sigs.length ? Math.round((sigs.filter((r) => str(r['來源代碼'])).length / sigs.length) * 100) : 0) + '%</div></div></div>' +
        sec('依來源碼', list.length + ' 個') +
        // v4.32（11/24）手機：卡片清單（表格太寬）
        '<div class="only-m">' + card(list.map((o) => row({ t: '<b>' + esc(o.k) + '</b> <span class="mut">' + esc(plat(o.k)) + '</span>', s: esc('有效 ' + o.ok + '／報名 ' + o.n + '・新人 ' + o.nw + '・課程 ' + o.cls + '・球敘 ' + o.game) + (Object.keys(o.targets).length ? '<br><span style="font-size:.8rem">' + esc(Object.keys(o.targets).slice(0, 4).map((t) => t + ' ×' + o.targets[t]).join('；') + (Object.keys(o.targets).length > 4 ? '…' : '')) + '</span>' : ''), r: '<span class="badge ok">' + o.ok + ' 人</span>' })).join('') || ui.empty('這個月還沒有報名')) + '</div>' +
        '<div class="tbl-wrap only-d"><table class="tbl"><thead><tr><th>來源碼</th><th>平台</th><th class="num">報名</th><th class="num">有效</th><th class="num">新人</th><th class="num">課程</th><th class="num">球敘</th><th>帶來的場次</th></tr></thead><tbody>' +
        (list.map((o) => '<tr><td><b>' + esc(o.k) + '</b></td><td>' + esc(plat(o.k)) + '</td><td class="num">' + o.n + '</td><td class="num">' + o.ok + '</td><td class="num">' + o.nw + '</td><td class="num">' + o.cls + '</td><td class="num">' + o.game + '</td><td style="white-space:normal;min-width:220px;font-size:.82rem">' + esc(Object.keys(o.targets).map((t) => t + ' ×' + o.targets[t]).join('；')) + '</td></tr>').join('') || '<tr><td colspan="8" class="mut">這個月還沒有報名</td></tr>') +
        '</tbody></table></div><p class="mut" style="font-size:.8rem">只統計報名紀錄上的來源碼（不含學員個資）；成交以「有效」為準，不看粉絲數。</p>';
    },
  };
  PB.inputs.srcMonth = (v) => PB.setParam('m', v);


  // ================================================================
  // 知識庫（v2）：讀「客服知識庫」試算表（按了才讀；本機保存，下次先顯示）＋文件中心
  // 試算表新增欄位或分頁不用改程式：已知分頁有專用畫面，其他分頁照欄名顯示
  // ================================================================
  const KB = { data: null, err: '', busy: false, at: 0 };
  const KB_KEY = 'pb:kb';
  const KB_ST = { 可用: 'ok', 查詢: 'info', 轉人工: 'warn', 規劃: '' };
  const KB_TABS = [['faq', '問答'], ['irule', '內部規則'], ['tpl', '訊息模板'], ['info', '價格與據點'], ['rules', '準則與轉人工'], ['docs', '文件']];
  const KB_KNOWN = ['問答', '內部規則', '訊息模板', '價格', '據點', '準則', '轉人工', '設定'];
  try { const c = JSON.parse(PB.LS.get(KB_KEY) || 'null'); if (c && c.tabs) KB.data = c; } catch (e) { /* 忽略 */ }
  const kbTab = (n) => (KB.data && KB.data.tabs[n]) || [];
  async function kbLoad(fresh) {
    if (KB.busy || !PB.cfg.kb) return;
    KB.busy = true;
    if (!KB.data) PB.render();
    const r = await PB.read('kb', { ver: KB.data && !fresh ? KB.data.ver : '', fresh: !!fresh });
    KB.busy = false;
    KB.at = Date.now();
    if (r && !r.same) { KB.data = r; KB.err = ''; PB.LS.set(KB_KEY, JSON.stringify(r)); }
    if (!r && !KB.data) KB.err = '知識庫讀取失敗，請按重新讀取';
    if (fresh && r) ui.toast('已重新讀取知識庫');
    if (PB.params && location.hash.indexOf('#/kb') === 0) PB.render();
  }
  const kbShow = () => !!PB.cfg.kb || PB.has('4_文件');
  const hit = (o, kw) => !kw || Object.keys(o).map((k) => str(o[k])).join(' ').toLowerCase().indexOf(kw) >= 0;
  const nl = (t) => esc(t).replace(/\n/g, '<br>');
  const kbSet = (k) => str((kbTab('設定').find((r) => str(r['項目']) === k) || {})['內容']);
  const callout = (t) => (t ? '<div class="kb-call">' + nl(t) + '</div>' : '');
  const copyBtn = (tab, i) => btn('複製', 'kbCopy', { tab: tab, i: i }, 'ghost', 'copy');

  const Kb = {
    id: 'kb', label: '知識庫', icon: 'kb', show: kbShow,
    render(p) {
      if (PB.cfg.kb && !KB.busy && Date.now() - KB.at > 5 * 60000) setTimeout(() => kbLoad(false), 0);
      const tab = KB_TABS.some((t) => t[0] === p.tab) ? p.tab : (PB.cfg.kb ? 'faq' : 'docs');
      const extra = KB.data ? KB.data.order.filter((n) => KB_KNOWN.indexOf(n) < 0) : [];
      const tabs = KB_TABS.filter((t) => (t[0] === 'docs' ? PB.has('4_文件') : PB.cfg.kb)).concat(extra.map((n) => ['x:' + n, n]));
      const cur = p.tab && p.tab.indexOf('x:') === 0 && extra.indexOf(p.tab.slice(2)) >= 0 ? p.tab : tab;
      const ver = (kbTab('設定').find((r) => str(r['項目']) === '版本說明') || {})['內容'];
      const head = '<div class="ptop"><h1>知識庫</h1><span class="sp"></span>' +
        (PB.cfg.kb ? '<span class="mut" style="font-size:.8rem">' + (KB.busy ? '讀取中…' : KB.data ? '資料 ' + esc(str(KB.data.at).slice(5, 16)) : '') + '</span>' + ui.btn('重新讀取', 'kbReload', {}, 'sm ghost', 'refresh') : '') + '</div>' +
        (ver ? '<p class="mut" style="margin:-6px 0 10px;font-size:.82rem">' + esc(ver) + '｜內部使用，勿轉貼給學員</p>' : '') +
        '<div class="chips" style="margin-bottom:12px">' + tabs.map((t) => '<button class="chip' + (t[0] === cur ? ' on' : '') + '" data-act="kbTab" data-v="' + esc(t[0]) + '">' + esc(t[1]) + '</button>').join('') + '</div>';
      if (cur === 'docs') return head + kbDocs(p);
      if (!PB.cfg.kb) return head + '<div class="err-box">尚未設定知識庫試算表（請特助在 API 專案設定 KB_SHEET_ID）</div>';
      if (!KB.data) return head + (KB.err ? '<div class="err-box">' + esc(KB.err) + '</div>' : '<div class="loading"><span class="spin"></span>讀取知識庫…</div>');
      const kw = str(p.q).toLowerCase();
      const search = '<label class="search kb-search">' + PB.icon('search') + '<input placeholder="搜尋問題、回覆、關鍵字" value="' + esc(p.q || '') + '" data-input="kbSearch"></label>';
      if (cur === 'faq') return head + ui.safe(() => kbFaq(p, kw, search), '問答');
      if (cur === 'irule') return head + ui.safe(() => kbIrule(p, kw, search), '內部規則');
      if (cur === 'tpl') return head + ui.safe(() => kbTpl(kw, search), '訊息模板');
      if (cur === 'info') return head + ui.safe(() => kbInfo(kw, search), '價格與據點');
      if (cur === 'rules') return head + ui.safe(() => kbRules(), '準則與轉人工');
      return head + ui.safe(() => kbGeneric(cur.slice(2), kw, search), cur.slice(2));
    },
  };
  function kbFaq(p, kw, search) {
    const all = kbTab('問答');
    const cats = uniq(all.map((r) => str(r['分類'])).filter(Boolean));
    const list = all.map((r, i) => ({ r: r, i: i })).filter((o) => (!p.cat || str(o.r['分類']) === p.cat) && (!p.st || str(o.r['狀態']) === p.st) && hit(o.r, kw));
    const chip = (k, v, label, n) => '<button class="chip' + (str(p[k]) === v ? ' on' : '') + '" data-act="param" data-k="' + k + '" data-v="' + esc(str(p[k]) === v ? '' : v) + '">' + esc(label) + (n !== undefined ? '<span class="c">' + n + '</span>' : '') + '</button>';
    return '<div class="ptop">' + search + '<span class="sp"></span><span class="mut">' + list.length + ' 題</span></div>' +
      '<div class="chips" style="margin-bottom:6px">' + cats.map((c) => chip('cat', c, c, all.filter((r) => str(r['分類']) === c).length)).join('') + '</div>' +
      '<div class="chips" style="margin-bottom:12px">' + Object.keys(KB_ST).map((x) => chip('st', x, x)).join('') + '</div>' +
      (p.st && kbSet('狀態說明｜' + p.st) ? '<p class="mut" style="margin:-4px 0 10px;font-size:.84rem"><span class="badge ' + (KB_ST[p.st] || '') + '">' + esc(p.st) + '</span> ' + esc(kbSet('狀態說明｜' + p.st)) + '</p>' : '') +
      card(list.map((o) => {
        const r = o.r;
        const st = str(r['狀態']);
        return '<div class="kb-item"><div class="kb-q"><div class="kb-t"><b>' + esc(r['問題']) + '</b> ' + (st ? '<span class="badge ' + (KB_ST[st] || '') + '">' + esc(st) + '</span>' : '') + ' <span class="mut" style="font-size:.78rem">' + esc(str(r['編號']) + (str(r['分類']) ? '・' + str(r['分類']) : '')) + '</span></div>' + (str(r['回覆']) ? copyBtn('問答', o.i) : '') + '</div>' +
          (str(r['回覆']) ? '<div class="kb-a">' + nl(r['回覆']) + '</div>' : '') +
          (str(r['內部備註']) ? '<div class="kb-n">內部：' + nl(r['內部備註']) + '</div>' : '') + '</div>';
      }).join('') || ui.empty('找不到符合的問答', '換個關鍵字，或清除分類／狀態篩選'));
  }
  // ----------------------------------------------------------------
  // 內部規則（v4.41）：試算表「內部規則」分頁，一列一條規則
  // 重點直接顯示；細節、流程圖收合（搜尋時自動展開）；依主題分組
  // 流程欄：一行一步，「？」結尾＝判斷，往右縮排兩格＝分支／下一層，「是：」「否：」等＝分支標籤
  // ----------------------------------------------------------------
  const IR_ST = { 現行: 'ok', 未上線: 'info', 待定: 'warn' };
  const irLines = (t) => str(t).split('\n').map((x) => x.replace(/\s+$/, '')).filter((x) => x.trim());
  const irList = (t) => '<ul class="ir-ul">' + irLines(t).map((x) => '<li>' + esc(x.trim().replace(/^[・•‧\-]\s*/, '')) + '</li>').join('') + '</ul>';
  function kbIrule(p, kw, search) {
    const all = kbTab('內部規則');
    if (!all.length) return ui.empty('還沒有內部規則', '請在知識庫試算表的「內部規則」分頁新增');
    const topics = uniq(all.map((r) => str(r['主題'])).filter(Boolean));
    const list = all.filter((r) => (!p.cat || str(r['主題']) === p.cat) && (!p.st || str(r['狀態']) === p.st) && hit(r, kw));
    const chip = (k, v, label, n) => '<button class="chip' + (str(p[k]) === v ? ' on' : '') + '" data-act="param" data-k="' + k + '" data-v="' + esc(str(p[k]) === v ? '' : v) + '">' + esc(label) + (n !== undefined ? '<span class="c">' + n + '</span>' : '') + '</button>';
    const groups = topics.filter((t) => list.some((r) => str(r['主題']) === t));
    const other = list.filter((r) => !str(r['主題']));
    return '<div class="ptop">' + search + '<span class="sp"></span><span class="mut">' + list.length + ' 條</span></div>' +
      '<p class="mut" style="margin:-4px 0 10px;font-size:.84rem">系統目前實際怎麼運作。回覆學員請用「問答」的話術。</p>' +
      '<div class="chips" style="margin-bottom:6px">' + topics.map((t) => chip('cat', t, t, all.filter((r) => str(r['主題']) === t).length)).join('') + '</div>' +
      '<div class="chips" style="margin-bottom:12px">' + Object.keys(IR_ST).map((x) => chip('st', x, x, all.filter((r) => str(r['狀態']) === x).length)).join('') + '</div>' +
      (groups.map((t) => { const rs = list.filter((r) => str(r['主題']) === t); return sec(t, rs.length) + card(rs.map((r) => irItem(r, !!kw)).join('')); }).join('') +
        (other.length ? sec('其他', other.length) + card(other.map((r) => irItem(r, !!kw)).join('')) : '') ||
        ui.empty('找不到符合的規則', '換個關鍵字，或清除主題／狀態篩選'));
  }
  function irItem(r, open) {
    const st = str(r['狀態']);
    const o = open ? ' open' : '';
    return '<div class="kb-item ir-item"><div class="kb-t"><b>' + esc(r['標題']) + '</b> ' + (st && st !== '現行' ? '<span class="badge ' + (IR_ST[st] || '') + '">' + esc(st) + '</span> ' : '') +
      '<span class="mut" style="font-size:.78rem">' + esc(r['編號']) + '</span></div>' +
      (str(r['重點']) ? '<div class="ir-key">' + irList(r['重點']) + '</div>' : '') +
      (str(r['流程']) ? '<details class="ir-d"' + o + '><summary>流程圖</summary>' + kbFlow(r['流程']) + '</details>' : '') +
      (str(r['內容']) ? '<details class="ir-d"' + o + '><summary>細節</summary>' + irList(r['內容']) + '</details>' : '') + '</div>';
  }
  /** 流程文字 → 由上到下的步驟圖（手機也能看；不依賴外部套件） */
  function kbFlow(t) {
    const root = { kids: [] };
    const stack = [{ lv: -1, n: root }];
    str(t).split('\n').forEach((line) => {
      if (!line.trim()) return;
      const lead = line.match(/^[ \t　]*/)[0].replace(/\t/g, '  ').replace(/　/g, '  ').length;
      const lv = Math.floor(lead / 2);
      const n = { t: line.trim(), kids: [] };
      while (stack.length > 1 && stack[stack.length - 1].lv >= lv) stack.pop();
      stack[stack.length - 1].n.kids.push(n);
      stack.push({ lv: lv, n: n });
    });
    return '<div class="ir-flow">' + flowSeq(root.kids) + '</div>';
  }
  const FLOW_BR = /^([^：:\s]{1,8})[：:]\s*(.*)$/;
  const FLOW_NO = /^(否|沒有|無|不|未|有問題)/;
  function flowSeq(nodes) {
    return nodes.map((n, i) => flowNode(n) + (i < nodes.length - 1 ? '<div class="ir-arrow" aria-hidden="true">↓</div>' : '')).join('');
  }
  function flowNode(n) {
    const brs = n.kids.filter((k) => FLOW_BR.test(k.t));
    const rest = n.kids.filter((k) => !FLOW_BR.test(k.t));
    let h = '<div class="ir-step' + (/[？?]$/.test(n.t) ? ' q' : '') + '">' + esc(n.t) + '</div>';
    if (brs.length) {
      h += '<div class="ir-brs">' + brs.map((b) => {
        const m = b.t.match(FLOW_BR);
        return '<div class="ir-br' + (FLOW_NO.test(m[1]) ? ' no' : '') + '"><span class="ir-lab">' + esc(m[1]) + '</span>' +
          (m[2] ? '<div class="ir-step">' + esc(m[2]) + '</div>' : '') + (b.kids.length ? '<div class="ir-sub">' + flowSeq(b.kids) + '</div>' : '') + '</div>';
      }).join('') + '</div>';
    }
    if (rest.length) h += '<div class="ir-sub">' + flowSeq(rest) + '</div>';
    return h;
  }
  function kbTpl(kw, search) {
    const list = kbTab('訊息模板').map((r, i) => ({ r: r, i: i })).filter((o) => hit(o.r, kw));
    return '<div class="ptop">' + search + '<span class="sp"></span><span class="mut">' + list.length + ' 則</span></div>' + callout(kbSet('提醒｜模板')) +
      card(list.map((o) => '<div class="kb-item"><div class="kb-q"><div class="kb-t"><b>' + esc(o.r['名稱']) + '</b> <span class="mut" style="font-size:.78rem">' + esc(o.r['編號']) + '</span></div>' + copyBtn('訊息模板', o.i) + '</div><div class="kb-a">' + nl(o.r['內容']) + '</div></div>').join('') || ui.empty('找不到符合的模板'));
  }
  function kbTable(rows, cols, cls) {
    if (!rows.length) return ui.empty('沒有資料');
    return '<div class="tbl-wrap"><table class="tbl ' + (cls || '') + '"><thead><tr>' + cols.map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map((r) => '<tr>' + cols.map((c) => '<td>' + (c === '狀態' && str(r[c]) ? '<span class="badge ' + (KB_ST[str(r[c])] || '') + '">' + esc(r[c]) + '</span>' : nl(r[c])) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  }
  const colsOf = (rows, prefer) => uniq(prefer.filter((c) => rows.some((r) => c in r)).concat(rows.reduce((a, r) => a.concat(Object.keys(r)), [])));
  function kbInfo(kw, search) {
    const price = kbTab('價格').filter((r) => hit(r, kw));
    const venue = kbTab('據點').filter((r) => hit(r, kw));
    return '<div class="ptop">' + search + '</div>' + callout(kbSet('提醒｜價格')) +
      sec('價格基準（查核用，對外以報名頁為準）', price.length) + kbTable(price, colsOf(price, ['產品', '目前基準', '狀態', '注意']), 'kb-tbl') +
      sec('據點', venue.length) + kbTable(venue, colsOf(venue, ['據點', '地址與入口', '時段']), 'kb-tbl') + callout(kbSet('提醒｜據點'));
  }
  function kbRules() {
    const rules = kbTab('準則');
    const esc2 = kbTab('轉人工');
    const tpls = kbTab('訊息模板');
    const fi = tpls.findIndex((r) => str(r['編號']) === 'ESC' || str(r['名稱']) === '轉人工格式');
    const stNote = Object.keys(KB_ST).filter((k) => kbSet('狀態說明｜' + k));
    return sec('客服準則', rules.length) + card('<ol class="kb-rules">' + rules.map((r) => '<li>' + nl(r['內容']) + '</li>').join('') + '</ol>') +
      sec('什麼情況交給誰', esc2.length) + kbTable(esc2, colsOf(esc2, ['案件', '客服可以做', '交給誰', '不可以']), 'kb-tbl') +
      (fi >= 0 ? sec('轉人工格式') + card('<div class="kb-item"><div class="kb-q"><div class="kb-t mut">貼給特助／主理人</div>' + copyBtn('訊息模板', fi) + '</div><div class="kb-a">' + nl(tpls[fi]['內容']) + '</div></div>') : '') +
      (stNote.length ? sec('問答狀態') + card(stNote.map((k) => '<div class="kb-item"><span class="badge ' + (KB_ST[k] || '') + '">' + esc(k) + '</span> ' + esc(kbSet('狀態說明｜' + k)) + '</div>').join('')) : '');
  }
  function kbGeneric(name, kw, search) {
    const rows = kbTab(name).filter((r) => hit(r, kw));
    return '<div class="ptop">' + search + '<span class="sp"></span><span class="mut">' + rows.length + ' 筆</span></div>' + kbTable(rows, colsOf(rows, []), 'kb-tbl');
  }
  function kbDocs(p) {
    const kw = str(p.q).toLowerCase();
    const list = PB.rows('4_文件').filter((d) => str(d['連結']) && hit({ a: d['文件名稱'], b: d['類別'], c: d['版本'], e: m.venueName(d['相關據點']) }, kw))
      .sort((a, b) => byKey(str(a['類別']) + str(a['文件名稱']), str(b['類別']) + str(b['文件名稱'])));
    const cats = uniq(list.map((d) => str(d['類別']) || '其他'));
    const t = today();
    return '<div class="ptop"><label class="search kb-search">' + PB.icon('search') + '<input placeholder="文件名稱、類別、據點" value="' + esc(p.q || '') + '" data-input="kbSearch"></label><span class="sp"></span><span class="mut">' + list.length + ' 份</span></div>' +
      (cats.map((c) => sec(c, list.filter((d) => (str(d['類別']) || '其他') === c).length) + card(list.filter((d) => (str(d['類別']) || '其他') === c).map((d) => {
        const exp = day(d['合約到期日']);
        const tag = exp ? (exp < t ? '<span class="badge bad">已到期 ' + esc(fmtD(exp)) + '</span>' : exp <= addDays(t, 30) ? '<span class="badge warn">' + esc(fmtD(exp)) + ' 到期</span>' : '<span class="badge">' + esc(fmtD(exp)) + ' 到期</span>') : '';
        return '<a class="row click" href="' + esc(d['連結']) + '" target="_blank" rel="noopener"><div class="main-c"><div class="t">' + esc(d['文件名稱']) + ' ' + tag + '</div><div class="s">' + esc([str(d['版本']), str(d['相關據點']) ? m.venueName(d['相關據點']) : '', day(d['更新日期']) ? '更新 ' + fmtD(d['更新日期']) : ''].filter(Boolean).join('・')) + '</div></div><div class="r">' + PB.icon('ext') + '</div></a>';
      }).join(''))).join('') || ui.empty('沒有文件', '文件由特助在管理後台新增（只放 Google Drive 連結）'));
  }
  A.kbTab = (d) => PB.go('kb', { tab: d.v });
  A.kbReload = () => kbLoad(true);
  A.kbCopy = (d) => {
    const r = kbTab(d.tab)[Number(d.i)];
    if (r) PB.copy(str(r['回覆'] || r['內容']), d.tab === '問答' ? '回覆' : '模板');
  };
  let kbTimer;
  PB.inputs.kbSearch = (v) => { clearTimeout(kbTimer); kbTimer = setTimeout(() => { PB.setParam('q', v); const el = document.querySelector('[data-input="kbSearch"]'); if (el) { el.focus(); el.setSelectionRange(v.length, v.length); } }, 250); };

  // ================================================================
  // 出缺勤事後修正、課程日誌、通知紀錄（v2）
  // ================================================================
  A.attFix = async (d) => {
    const a = d.id ? PB.get('2_出缺勤', d.id) : null;
    const s = PB.get('2_上課場次', a ? a['上課場次'] : d.ses);
    const sid = a ? str(a['學員']) : d.stu;
    const isMk = a && str(a['補課來源']);
    const opts = isMk ? ['補課出席', '缺席'] : ['出席', '缺席', '請假'];
    const cur = a ? str(a['狀態']) : '';
    const rule = '出席、補課出席' + (PB.cfg.deductAbsent !== false ? '、缺席' : '') + '扣 1 堂；請假不扣堂（改成請假後系統會補上補課期限並通知教練）。';
    const v = await ui.ask((a ? '修正出缺勤：' : '補登出缺勤：') + m.stuName(sid), esc(m.sesLabel(s)) + (cur ? '<br>目前：<b>' + esc(cur) + '</b>' : '<br>教練點名時沒有這位學員的紀錄') + '<br><span class="mut">' + esc(rule) + '堂數會一起更新。</span>',
      { fields: [{ k: 'status', label: '改成', t: 'enum', req: true, opts: opts.filter((x) => x !== cur || !a), value: '' }, { k: 'reason', label: '修正原因（會記在備註）', t: 'text', req: true, hint: '例：教練點錯、學員事前已請假' }], ok: a ? '修正' : '補登' });
    if (!v) return;
    PB.run('attendFix', a ? { id: d.id, status: v.status, reason: v.reason } : { sessionId: d.ses, studentId: sid, status: v.status, reason: v.reason });
  };
  // v3.8（10/31）：改補課期限（已逾期的也能延長）
  A.makeupDue = async (d) => {
    const a = PB.get('2_出缺勤', d.id);
    if (!a) return;
    const s = PB.get('2_上課場次', a['上課場次']);
    const cur = day(a['補課期限']);
    const v = await ui.ask('改補課期限：' + m.stuName(a['學員']), esc('請假：' + m.sesLabel(s)) + '<br>目前期限：<b>' + esc(cur ? fmtD(cur) : '未設定') + '</b>' + (cur && cur < today() ? ' <span class="badge">已逾期</span>' : '') + '<br><span class="mut">改了之後學員 LINE「我的課程」、待補課清單都照新期限；舊→新期限會記在備註。</span>',
      { fields: [{ k: 'date', label: '新的補課期限', t: 'date', req: true, value: cur && cur >= today() ? cur : '' }, { k: 'reason', label: '原因（選填，會記在備註）', t: 'text', hint: '例：學員出國、班級停課' }], ok: '更改' });
    if (!v) return;
    PB.run('makeupDue', { id: d.id, date: v.date, reason: v.reason });
  };
  A.journal = async (d) => {
    const r = await PB.read('journalGet', { sessionId: d.id });
    if (!r) return;
    const s = PB.get('2_上課場次', d.id);
    const SKIP = ['日誌ID', '上課場次', '教練', '填寫時間', '_students'];
    const body = r.journals.map((j) => '<p class="mut" style="margin:0 0 6px">' + esc(m.staffName(j['教練']) + '・' + fmtDT(j['填寫時間'])) + '</p>' +
      kv(Object.keys(j).filter((k) => SKIP.indexOf(k) < 0 && str(j[k])).map((k) => [k, nl(split(j[k]).length > 1 ? split(j[k]).join('、') : j[k])])) +
      (j._students.length ? '<h4 style="margin:12px 0 6px">個別學員</h4>' + j._students.map((x) => '<div class="kb-item"><b>' + esc(m.stuName(x['學員'])) + '</b>' + (str(x['程度建議']) ? ' <span class="badge info">' + esc(x['程度建議']) + '</span>' : '') + kv(Object.keys(x).filter((k) => ['紀錄ID', '課程日誌', '學員', '程度建議'].indexOf(k) < 0 && str(x[k])).map((k) => [k, nl(x[k])])) + '</div>').join('') : '')).join('<hr>');
    ui.modal({ title: '課程日誌｜' + m.sesLabel(s), body: body || ui.empty('這堂還沒有日誌', '請提醒教練在教練官方帳號填寫；不要代填') });
  };
  A.notifyOf = async (d) => {
    const r = await PB.read('notifyQuery', { student: d.id, limit: 100 });
    if (!r) return;
    const RES = { 成功: 'ok', 失敗: 'bad', 略過: 'warn' };
    const body = '<p class="mut" style="margin:0 0 8px">共 ' + r.total + ' 則' + (r.total > r.rows.length ? '，顯示最近 ' + r.rows.length + ' 則' : '') + '（新到舊）</p>' +
      (r.rows.map((x) => '<div class="kb-item"><div class="kb-q"><b>' + esc(x['通知類型'] || '通知') + '</b> <span class="badge ' + (RES[str(x['發送結果'])] || '') + '">' + esc(x['發送結果']) + '</span><span class="sp"></span><span class="mut" style="font-size:.8rem">' + esc(fmtDT(x['發送時間']) + (str(x['官方帳號']) ? '・' + str(x['官方帳號']) : '')) + '</span></div><div class="kb-a">' + nl(x['內容']) + '</div>' + (str(x['錯誤訊息']) ? '<div class="kb-n">錯誤：' + esc(x['錯誤訊息']) + '</div>' : '') + '</div>').join('') || ui.empty('沒有通知紀錄'));
    ui.modal({ title: '通知紀錄｜' + m.stuName(d.id), body: body });
  };

  // ================================================================
  // v4.12（11/10）更換種類：已發布、沒人報名的課程／球敘 → 選 專項／期制／球敘 → 細項；名稱、費用、人數一起換（後端 KindSwap.gs）
  // ================================================================
  const KS_KINDS = [['專項', '專項課'], ['期制', '期制課程'], ['球敘', '球敘']];
  const ksVenueKind = (vid) => { const v = PB.get('1_據點', vid) || {}; return str(v['據點類別']) || (/國小|國中|高中|大學|科大|學校|中學/.test(str(v['據點名稱'])) ? '學校' : '球館'); };
  const ksSingleType = () => str((PB.rows('0_課程類型').find((t) => str(t['課程類型']) === str(PB.cfg.singleType || '單堂專項')) || {})['類型ID']);
  const ksOff = (v) => v === false || str(v).toUpperCase() === 'FALSE';
  /** 能不能換：回傳 null（可以）或原因 */
  function ksWhyNot(t, id) {
    const t0 = today();
    if (PB.rows('2_報名').some((r) => str(t === 'class' ? r['班級'] : r['球敘']) === str(id))) return '已有報名紀錄';
    if (t === 'class') {
      const c = PB.get('2_課程班級', id);
      if (!c || str(c['課程狀態']) !== '籌備中' || m.isPrivate(c)) return '只有籌備中的課程';
      if (str(c['開班動作']) && !str(c['開班處理時間'])) return '排程處理中';
      const ses = PB.rows('2_上課場次').filter((s) => str(s['班級']) === str(id) && ['取消', '改期'].indexOf(str(s['場次狀態'])) < 0);
      if (!ses.length || ses.some((s) => str(s['場次狀態']) === '已完成' || str(s['點名確認時間']))) return '已上課';
      const ids = ses.map((s) => str(s['場次ID']));
      if (PB.rows('2_出缺勤').some((a) => ids.indexOf(str(a['上課場次'])) >= 0)) return '已有出缺勤（補課生）';
      if (ses.map((s) => day(s['日期'])).sort()[0] < t0) return '日期已過';
      return null;
    }
    const g = PB.get('2_球敘場次', id);
    if (!g || ['草稿', '開放報名'].indexOf(str(g['狀態'])) < 0 || str(g['取消請求時間'])) return '只有草稿或開放報名';
    if (day(g['日期']) < t0) return '日期已過';
    return null;
  }
  PB.ksOk = (t, id) => !!PB.forms['2_課程班級'] && !!PB.forms['2_球敘場次'] && !ksWhyNot(t, id);
  /** 原本這一筆的資料 */
  function ksSource(t, id) {
    if (t === 'class') {
      const c = PB.get('2_課程班級', id);
      const ses = PB.rows('2_上課場次').filter((s) => str(s['班級']) === str(id) && ['取消', '改期'].indexOf(str(s['場次狀態'])) < 0).sort((a, b) => byKey(day(a['日期']), day(b['日期'])));
      const s0 = ses[0] || {};
      const single = !!str(c['專項']) || str(c['課程類型']) === ksSingleType();
      return { t: t, id: id, row: c, venue: str(c['據點']), day: day(s0['日期'] || c['開課日期']), start: s0['開始時間'] || c['開始時間'], end: s0['結束時間'] || c['結束時間'],
        courts: [str(s0['使用場地'] || c['使用場地'])].filter(Boolean), kind: single ? '專項' : '期制', ref: single ? str(c['專項']) : str(c['課程模板']),
        coach: str(s0['授課教練'] || c['主教練']), host: '', level: '', name: str(c['課程名稱']), fee: c['費用'], min: c['人數下限'], max: c['人數上限'], n: ses.length };
    }
    const g = PB.get('2_球敘場次', id);
    const duty = (PB.ix.dutyByGame[str(id)] || [])[0];
    return { t: t, id: id, row: g, venue: str(g['據點']), day: day(g['日期']), start: g['開始時間'], end: g['結束時間'], courts: split(g['使用場地']), kind: '球敘', ref: str(g['球敘類型']),
      coach: '', host: str(duty && duty['人員']), level: split(g['程度'])[0] || '', name: str(g['球敘名稱']), fee: g['費用'], min: g['人數下限'], max: g['人數上限'] };
  }
  /** 細項選單 */
  function ksOptions(kind) {
    if (kind === '專項') {
      const lvSort = (r) => num((PB.get('0_程度', r['程度']) || {})['排序']);
      return PB.rows('0_專項').filter((r) => !ksOff(r['是否啟用'])).sort((a, b) => lvSort(a) - lvSort(b) || str(a['專項名稱']).localeCompare(str(b['專項名稱']), 'zh-Hant'))
        .map((r) => ({ v: str(r['專項ID']), l: (m.levelName(r['程度']) ? m.levelName(r['程度']) + '｜' : '') + str(r['專項名稱']) }));
    }
    if (kind === '期制') {
      const st = ksSingleType();
      return PB.rows('0_課程模板').filter((r) => str(r['課程類型']) !== st && num(r['總堂數']) > 0 && !m.isPrivate(r))
        .map((r) => ({ v: str(r['模板ID']), l: str(r['模板名稱']) + '（' + num(r['總堂數']) + ' 堂' + (str(r['費用']) ? '・' + money(r['費用']) : '') + '）' }));
    }
    return m.gameTypes().map((t) => ({ v: t.id, l: t.name + (t.host ? '' : '（無場主）') }));
  }
  /** 依新種類算出名稱、費用、人數（後端用同一套規則；畫面可再手改） */
  function ksDefaults(S, kind, ref, courts) {
    const vk = ksVenueKind(S.venue);
    const cMin = PB.cfg.classMin || 5;
    const cMax = PB.cfg.classMax || 6;
    if (kind === '專項') {
      const sp = PB.get('0_專項', ref) || {};
      const p = PB.cfg.specPrice || { 學校: 1000, 球館: 1200 };
      return { 名稱: str(sp['專項名稱']), 費用: num(sp['費用']) > 0 ? num(sp['費用']) : num(p[vk]) || 1000, 人數下限: num(sp['人數下限']) || cMin, 人數上限: num(sp['人數上限']) || cMax, note: '單堂（' + fmtD(S.day) + '）' };
    }
    if (kind === '期制') {
      const tp = PB.get('0_課程模板', ref) || {};
      return { 名稱: str(tp['模板名稱']), 費用: str(tp['費用']) !== '' ? num(tp['費用']) : '', 人數下限: num(tp['人數下限']) || cMin, 人數上限: num(tp['人數上限']) || cMax, note: fmtD(S.day) + ' 起 ' + num(tp['總堂數']) + ' 堂（依這一面之後的可用日）' };
    }
    const t = m.gameType(ref);
    const n = courts.length || 1;
    const capSum = courts.reduce((a, c) => a + num((PB.get('1_據點_場地', c) || {})['人數上限']), 0);
    const fee = num(vk === '學校' ? t.school : t.gym);
    return { 名稱: [m.venueName(S.venue), t.name].filter(Boolean).join('・'), 費用: fee > 0 ? fee : num(S.fee), 人數下限: t.min > 0 ? t.min * n : '', 人數上限: t.max > 0 ? t.max * n : capSum, note: n + ' 面' + (t.host ? '' : '・無場主') };
  }
  const ksCrossOk = (S, kind) => (S.t === 'game' ? kind !== '球敘' : !(kind === '專項' && S.kind === '專項'));
  A.kindSwap = async (d) => {
    const t = d.t === 'game' ? 'game' : 'class';
    const why = ksWhyNot(t, d.id);
    if (why) return ui.toast('不能更換種類：' + why, 'bad');
    const S = ksSource(t, d.id);
    const st = { kind: S.kind, ref: S.ref };
    const sel = (name, opts, cur, blank) => '<select name="' + name + '">' + (blank !== undefined ? '<option value="">' + esc(blank) + '</option>' : '') + opts.map((o) => '<option value="' + esc(o.v) + '"' + (o.v === cur ? ' selected' : '') + '>' + esc(o.l) + '</option>').join('') + '</select>';
    const fld = (label, inner, hint, k) => '<div class="fld"' + (k ? ' data-k="' + k + '"' : '') + '><label>' + esc(label) + '</label>' + inner + (hint ? '<span class="hint">' + esc(hint) + '</span>' : '') + '</div>';
    const K = 'ks:';
    const from = (t === 'class' ? (S.kind === '專項' ? '專項課' : '期制課程') : '球敘') + '「' + S.name + '」・' + fmtD(S.day) + ' ' + m.hm(S.start, S.end) + '・' + m.venueName(S.venue) + ' ' + S.courts.map(m.courtName).join('、') + (S.n > 1 ? '・共 ' + S.n + ' 堂' : '');
    const body = '<p class="ks-from">原本：' + esc(from) + '</p>' + ui.fsecBar() +
      ui.fsec(K + '種類', '1　種類',
        ui.fsec(K + '種類/類別', '類別', '<div class="ks-kinds">' + KS_KINDS.map((x) => '<label class="' + (x[0] === st.kind ? 'on' : '') + '"><input type="radio" name="kind" value="' + x[0] + '"' + (x[0] === st.kind ? ' checked' : '') + '>' + x[1] + '</label>').join('') + '</div>', { sub: true }) +
        ui.fsec(K + '種類/細項', '細項', '<div data-ks="opt"></div><div class="hint" data-ks="note"></div>', { sub: true })) +
      ui.fsec(K + '內容', '2　名稱、費用、人數',
        ui.fsec(K + '內容/名稱費用', '名稱與費用', '<div class="ks-grid">' + fld('名稱', '<input name="名稱">', '', '名稱') + fld('費用（每人）', '<input type="number" name="費用" min="0">', '', '費用') + '</div>', { sub: true }) +
        ui.fsec(K + '內容/人數', '人數', '<div class="ks-grid">' + fld('人數下限', '<input type="number" name="人數下限" min="0">', '', '人數下限') + fld('人數上限', '<input type="number" name="人數上限" min="0">', '', '人數上限') + '</div>', { sub: true }) +
        '<p class="hint" style="margin:4px 0 8px">換類別或細項時，這裡會依新的種類重新帶入；帶入後可以再改。</p>') +
      ui.fsec(K + '人員', '3　人員與球面', '<div data-ks="people"></div>') +
      '<div data-ks="warn"></div>';
    const fill = (el, reset) => {
      const kind = st.kind;
      el.querySelectorAll('.ks-kinds label').forEach((l) => l.classList.toggle('on', l.querySelector('input').value === kind));
      const opts = ksOptions(kind);
      if (!opts.some((o) => o.v === st.ref)) st.ref = '';
      el.querySelector('[data-ks="opt"]').innerHTML = fld(kind === '專項' ? '專項' : kind === '期制' ? '課程模板' : '球敘類型', opts.length ? sel('ref', opts, st.ref, '請選擇') : '<div class="note warn">還沒有可以選的' + (kind === '專項' ? '專項' : kind === '期制' ? '期制課程模板（要填總堂數）' : '球敘類型') + '</div>');
      const toClass = kind !== '球敘';
      const courts = toClass ? S.courts.slice(0, 1) : S.courts;
      const pickCourt = toClass && S.courts.length > 1;
      const ppl = [];
      if (toClass) ppl.push(fld('教練', sel('coach', coaches().map((c) => ({ v: c.v, l: c.l })), S.coach, '（未定）')));
      else if (st.ref && m.gameType(st.ref).host) {
        const hs = hostChoices(Object.assign({}, S.row, { 球敘ID: t === 'game' ? S.id : '', 日期: S.day, 開始時間: S.start, 結束時間: S.end }), '').map((h) => ({ v: h.v, l: h.l2 }));
        const cur = S.host || split((PB.get('1_據點', S.venue) || {})['場主'])[0] || '';
        if (cur && !hs.some((h) => h.v === cur)) hs.unshift({ v: cur, l: m.staffName(cur) });
        ppl.push(fld('場主', sel('host', hs, cur, '（不排）'), '預設＝原本的場主或據點場主'));
      }
      if (!toClass) ppl.push(fld('建議程度', sel('level', PB.rows('0_程度').map((r) => ({ v: str(r['程度ID']), l: str(r['程度名稱']) })), S.level, '（不指定）'), '學員報名頁顯示，不擋報名'));
      ppl.push(fld('球面', pickCourt ? sel('court', S.courts.map((c) => ({ v: c, l: m.courtName(c) })), S.courts[0]) : '<div class="ro">' + esc((toClass ? courts : S.courts).map(m.courtName).join('、') || '—') + '</div>', pickCourt ? '課程一班只用一面' : ''));
      el.querySelector('[data-ks="people"]').innerHTML = ppl.join('');
      const cross = ksCrossOk(S, kind);
      el.querySelector('[data-ks="warn"]').innerHTML = cross
        ? '<div class="note warn">會建立新的' + (toClass ? (kind === '專項' ? '專項課' : '期制課程') : '球敘') + '，原本的改成「取消」（不會通知任何人）。<b>報名連結會換新</b>，已經貼出去的連結要重貼。</div>'
        : '<div class="note">同一筆直接更新，報名連結不變。</div>';
      const D = st.ref ? ksDefaults(S, kind, st.ref, toClass ? courts : S.courts) : null;
      el.querySelector('[data-ks="note"]').textContent = D ? D.note : '';
      if (D && reset) ['名稱', '費用', '人數下限', '人數上限'].forEach((k) => { const i = el.querySelector('[name="' + k + '"]'); if (i) i.value = D[k] === undefined ? '' : D[k]; });
    };
    const ok = await ui.modal({
      title: '更換種類',
      body: body,
      sticky: true,
      actions: [{ label: '取消' }, {
        label: '確定更換', kind: 'pri',
        click: async (el) => {
          const v = (k) => { const i = el.querySelector('[name="' + k + '"]'); return i ? i.value : undefined; };
          if (!st.ref) { ui.fsecReveal(el, '名稱'); ui.toast('請選擇細項', 'bad'); return false; }
          if (!str(v('名稱'))) { ui.fsecReveal(el, '名稱'); ui.toast('請填名稱', 'bad'); return false; }
          if (str(v('費用')) === '') { ui.fsecReveal(el, '費用'); ui.toast('請填費用', 'bad'); return false; }
          const lo = v('人數下限');
          const hi = v('人數上限');
          if (str(lo) !== '' && str(hi) !== '' && num(lo) > num(hi)) { ui.fsecReveal(el, '人數下限'); ui.toast('人數下限不能大於上限', 'bad'); return false; }
          const args = { t: t, id: S.id, kind: st.kind, ref: st.ref, vals: { 名稱: v('名稱'), 費用: v('費用'), 人數下限: lo, 人數上限: hi } };
          ['coach', 'host', 'level', 'court'].forEach((k) => { const x = v(k); if (x !== undefined) args[k] = x; });
          const r = await PB.run('kindSwap', args);
          if (!r) return false;
          return r.data || true;
        },
      }],
      onOpen: (el) => {
        fill(el, false);
        if (st.ref) { const D = ksDefaults(S, st.kind, st.ref, st.kind === '球敘' ? S.courts : S.courts.slice(0, 1)); ['名稱', '費用', '人數下限', '人數上限'].forEach((k) => { const i = el.querySelector('[name="' + k + '"]'); const cur = { 名稱: S.name, 費用: S.fee, 人數下限: S.min, 人數上限: S.max }[k]; if (i) i.value = str(cur) !== '' ? cur : D[k]; }); }
        el.addEventListener('change', (e) => {
          if (e.target.name === 'kind') { st.kind = e.target.value; st.ref = ''; fill(el, true); }
          else if (e.target.name === 'ref') { st.ref = e.target.value; fill(el, true); }
          else if (e.target.name === 'court' && st.kind !== '球敘') { /* 一面：人數不變 */ }
        });
      },
    });
    if (ok && ok.id && ok.moved) (ok.t === 'game' ? openGame(ok.id) : openClass(ok.id)); // 換成另一張表 → 直接打開新的那一筆
  };

  // ================================================================
  PB.app({
    app: 'ops',
    title: '營運工作台',
    version: '4.35',
    // v4.12：排課、主檔與紀錄從管理後台移過來（行政客服、管理層；社群行銷看不到）
    screens: [Today, Queue, PB.hostLeaveScreen, PB.Timetable, PB.schedScreen, Classes, Games, Students, PB.ledgerScreen, Kb, Publish, Sources, PB.dataScreen, PB.moreScreen].filter(Boolean), // v4.29：場主請假放在待處理下一個
    // v4.31：選單分組；手機下方只放 tabs＋「更多」
    groups: [{ name: '今天', ids: ['today', 'queue'] }, { name: '找人找場', ids: ['students', 'timetable', 'ledger'] }, { name: '排課與場主', ids: ['sched', 'hostLeave'] }, { name: '社群', ids: ['publish', 'sources'] }, { name: '資料', ids: ['kb', 'data'] }],
    tabs: ['queue', 'students', 'today'], // 11/10：排課放在課表下一個
    links: () => (!PB.cfg.kb && PB.cfg.kbUrl ? [{ label: '知識庫', url: PB.cfg.kbUrl, icon: 'kb', mobile: true }] : []),
  });
})();
