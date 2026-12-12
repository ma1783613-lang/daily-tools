/* =============================================================================
   로또·연금복권 번호 생성 & 당첨금 실수령액 (lotto.js)
   - 로또 6/45: 완전 랜덤 / 고정수·제외수 / 5게임 일괄 / 번호별 색상 볼
   - 연금복권 720+: 조 + 6자리 번호 생성
   - 당첨금 세후 실수령액: 200만원 이하 비과세, 3억원 이하 22%, 3억원 초과분 33%
   - 복권 당첨을 보장하지 않는 순수 난수·참고 도구입니다. 모든 계산은 브라우저 안에서만.
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var LOTTO_MAX = 45;
  var PICK = 6;

  /* ---------------------------- 난수 ---------------------------- */
  function randInt(n) {
    if (!(n > 0)) return 0;
    var c = window.crypto || window.msCrypto;
    if (c && c.getRandomValues) {
      var buf = new Uint32Array(1);
      var limit = Math.floor(4294967296 / n) * n;
      for (var i = 0; i < 64; i++) {
        c.getRandomValues(buf);
        if (buf[0] < limit) return buf[0] % n;
      }
    }
    return Math.floor(Math.random() * n);
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = randInt(i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------------------------- 로또 6/45 ---------------------------- */
  // 고정수는 반드시 포함하고, 제외수는 절대 넣지 않습니다.
  function generateLotto(count, fixed, excluded) {
    var fixedArr = (fixed || []).filter(function (n) { return n >= 1 && n <= LOTTO_MAX; });
    var exSet = {};
    (excluded || []).forEach(function (n) { exSet[n] = true; });
    fixedArr = fixedArr.filter(function (n, i) {
      return fixedArr.indexOf(n) === i && !exSet[n];
    }).slice(0, PICK);

    var pool = [];
    for (var n = 1; n <= LOTTO_MAX; n++) {
      if (exSet[n]) continue;
      if (fixedArr.indexOf(n) !== -1) continue;
      pool.push(n);
    }
    var need = PICK - fixedArr.length;
    var games = [];
    var total = Math.max(1, Math.min(5, Math.round(count)));
    if (need > pool.length) need = pool.length;

    for (var g = 0; g < total; g++) {
      var picked = shuffle(pool).slice(0, need).concat(fixedArr.slice());
      picked.sort(function (a, b) { return a - b; });
      games.push(picked);
    }
    return games;
  }

  function ballClass(n) {
    if (n <= 10) return 'b1';
    if (n <= 20) return 'b2';
    if (n <= 30) return 'b3';
    if (n <= 40) return 'b4';
    return 'b5';
  }

  /* ---------------------------- 연금복권 720+ ---------------------------- */
  function generatePension(count, group) {
    var total = Math.max(1, Math.min(5, Math.round(count)));
    var g = Math.round(group);
    var games = [];
    for (var i = 0; i < total; i++) {
      var digits = '';
      for (var d = 0; d < 6; d++) digits += String(randInt(10));
      var grp = (g >= 1 && g <= 5) ? g : 1 + randInt(5);
      games.push({ group: grp, digits: digits });
    }
    return games;
  }

  /* ---------------------------- 당첨금 세금 ---------------------------- */
  // 기타소득세 20% + 지방소득세 2% = 22%, 3억원 초과분은 30% + 3% = 33%
  // 200만원 이하(비과세)는 세금 0원.
  var FREE_LIMIT = 2000000;
  var HIGH_LIMIT = 300000000;

  function taxOf(amount) {
    var a = Math.max(0, Math.round(Number(amount) || 0));
    var out = { amount: a, incomeTax: 0, localTax: 0, totalTax: 0, net: a, rate: 0, band: '비과세' };
    if (a <= FREE_LIMIT) return out;

    var base = Math.min(a, HIGH_LIMIT);
    var over = Math.max(0, a - HIGH_LIMIT);
    var income = base * 0.20 + over * 0.30;
    var local = base * 0.02 + over * 0.03;
    out.incomeTax = Math.round(income);
    out.localTax = Math.round(local);
    out.totalTax = out.incomeTax + out.localTax;
    out.net = a - out.totalTax;
    out.rate = a > 0 ? out.totalTax / a * 100 : 0;
    out.band = over > 0 ? '22% + 초과분 33%' : '22%';
    return out;
  }

  // 연금복권은 매 회차 수령액에 22%를 원천징수합니다.
  function pensionNet(monthly, years, ratePct) {
    var m = Math.max(0, Math.round(Number(monthly) || 0));
    var y = Math.max(0, Number(years) || 0);
    var rate = ratePct == null ? 0.22 : ratePct;
    var months = Math.round(y * 12);
    var total = m * months;
    var monthlyNet = Math.round(m * (1 - rate));
    var totalNet = monthlyNet * months;
    return {
      monthly: m,
      years: y,
      months: months,
      monthlyNet: monthlyNet,
      total: total,
      totalNet: totalNet,
      totalTax: total - totalNet,
      rate: rate * 100
    };
  }

  /* ---------------------------- 화면 ---------------------------- */
  function byId(id) { return document.getElementById(id); }
  function setText(id, text) { var el = byId(id); if (el) el.textContent = text; }
  function fmt(n, d) {
    if (!isFinite(n)) return '—';
    return Number(n).toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 0 : d });
  }

  var state = {
    tab: 'lotto',
    numState: {},      // 1~45: 0 없음 / 1 고정수 / 2 제외수
    games: 3,
    pensionGroup: 0,
    pensionGames: 3,
    prizeType: 'lotto',
    prizeAmount: 2000000000,
    lastLotto: [],
    lastPension: []
  };

  function fixedList() {
    return Object.keys(state.numState).filter(function (k) { return state.numState[k] === 1; }).map(Number).sort(function (a, b) { return a - b; });
  }
  function excludedList() {
    return Object.keys(state.numState).filter(function (k) { return state.numState[k] === 2; }).map(Number).sort(function (a, b) { return a - b; });
  }

  function renderNumGrid() {
    var grid = byId('lottoNumGrid');
    if (!grid) return;
    var html = '';
    for (var n = 1; n <= LOTTO_MAX; n++) {
      var s = state.numState[n] || 0;
      html += '<button type="button" class="num-chip' + (s === 1 ? ' is-on' : s === 2 ? ' is-off' : '') + '" data-num="' + n + '" aria-pressed="' + (s ? 'true' : 'false') + '" aria-label="' + n + '번 ' + (s === 1 ? '고정수' : s === 2 ? '제외수' : '선택 안 함') + '">' + n + '</button>';
    }
    grid.innerHTML = html;
    var f = fixedList(), e = excludedList();
    setText('lottoFixCount', f.length ? f.join(', ') : '없음');
    setText('lottoExCount', e.length ? e.join(', ') : '없음');
  }

  function renderLotto(games) {
    var box = byId('lottoResults');
    if (!box) return;
    state.lastLotto = games || [];
    if (!games || !games.length) {
      box.innerHTML = '<p class="note">번호를 만들면 여기에 표시됩니다.</p>';
      setText('lottoHeroLabel', '로또 6/45');
      setText('lottoHeroValue', '—');
      setText('lottoHeroSub', '번호 생성을 눌러 주세요');
      return;
    }
    var fixed = fixedList();
    box.innerHTML = games.map(function (g, i) {
      return '<div class="lotto-game">' +
        '<span class="lotto-index">' + (String.fromCharCode(65 + i)) + '</span>' +
        '<div class="ball-row">' + g.map(function (n) {
          return '<span class="ball ' + ballClass(n) + (fixed.indexOf(n) !== -1 ? ' is-fixed' : '') + '">' + n + '</span>';
        }).join('') + '</div>' +
      '</div>';
    }).join('');
    setText('lottoHeroLabel', '로또 6/45 · ' + games.length + '게임');
    setText('lottoHeroValue', games[0].map(function (n) { return n; }).join(' '));
    setText('lottoHeroSub', games[0].join(' · ') + (games.length > 1 ? ' 외 ' + (games.length - 1) + '게임' : ''));
  }

  function renderPension(games) {
    var box = byId('pensionResults');
    if (!box) return;
    state.lastPension = games || [];
    if (!games || !games.length) {
      box.innerHTML = '<p class="note">번호를 만들면 여기에 표시됩니다.</p>';
      setText('pensionHeroValue', '—');
      setText('pensionHeroSub', '번호 생성을 눌러 주세요');
      return;
    }
    box.innerHTML = games.map(function (g, i) {
      var spaced = g.digits.split('').join(' ');
      return '<div class="lotto-game">' +
        '<span class="lotto-index">' + (String.fromCharCode(65 + i)) + '</span>' +
        '<span class="pension-num">' + g.group + '조 <small>·</small> ' + spaced + '</span>' +
      '</div>';
    }).join('');
    setText('pensionHeroValue', games[0].group + '조 ' + games[0].digits);
    setText('pensionHeroSub', games.length > 1 ? '외 ' + (games.length - 1) + '게임' : '연금복권 720+');
  }

  var PRIZE_PRESET = {
    lotto: { title: '로또 6/45 당첨금', label: '세후 실수령액' },
    pension1: { title: '연금복권 1등 · 월 700만원 × 20년', label: '월 세후 수령액' },
    pension2: { title: '연금복권 2등 · 월 100만원 × 10년', label: '월 세후 수령액' }
  };

  function renderPrize() {
    var type = state.prizeType;
    var amountField = byId('prizeAmountField');
    var pensionBox = byId('prizePensionBox');
    var lottoBox = byId('prizeLottoBox');
    if (amountField) amountField.hidden = type !== 'lotto';
    if (pensionBox) pensionBox.hidden = type === 'lotto';
    if (lottoBox) lottoBox.hidden = type !== 'lotto';

    var preset = PRIZE_PRESET[type] || PRIZE_PRESET.lotto;

    if (type === 'lotto') {
      var amt = state.prizeAmount;
      var t = taxOf(amt);
      setText('prizeHeroLabel', '세후 실수령액');
      var hero = byId('prizeHeroValue');
      if (hero) hero.innerHTML = fmt(t.net) + ' <span class="unit">원</span>';
      setText('prizeHeroSub', '당첨금 ' + fmt(t.amount) + '원 · ' + t.band);
      setText('prizeAmountOut', fmt(t.amount) + '원');
      setText('prizeIncomeOut', fmt(t.incomeTax) + '원');
      setText('prizeLocalOut', fmt(t.localTax) + '원');
      setText('prizeTaxOut', fmt(t.totalTax) + '원');
      setText('prizeRateOut', fmt(t.rate, 1) + '%');
      setText('prizeNetOut', fmt(t.net) + '원');
    } else {
      var p = type === 'pension1' ? pensionNet(7000000, 20) : pensionNet(1000000, 10);
      var heroEl = byId('prizeHeroValue');
      if (heroEl) heroEl.innerHTML = fmt(p.monthlyNet) + ' <span class="unit">원 / 월</span>';
      setText('prizeHeroLabel', preset.label);
      setText('prizeHeroSub', preset.title + ' · 22% 원천징수');
      setText('prizeMonthGrossOut', fmt(p.monthly) + '원');
      setText('prizeMonthNetOut', fmt(p.monthlyNet) + '원');
      setText('prizeMonthTaxOut', fmt(p.monthly - p.monthlyNet) + '원');
      setText('prizeTotalGrossOut', fmt(p.total) + '원');
      setText('prizeTotalNetOut', fmt(p.totalNet) + '원');
      setText('prizeTotalTaxOut', fmt(p.totalTax) + '원 (' + fmt(p.months) + '회분)');
    }
  }

  /* --- 탭 --- */
  function activateTab(name) {
    if (['lotto', 'pension', 'prize'].indexOf(name) === -1) name = 'lotto';
    state.tab = name;
    DT.$$('[data-lotto-tab]').forEach(function (btn) {
      var on = btn.getAttribute('data-lotto-tab') === name;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    DT.$$('[data-lotto-panel]').forEach(function (panel) {
      panel.hidden = panel.getAttribute('data-lotto-panel') !== name;
    });
  }

  function doLotto() {
    var count = byId('lottoGames') ? Number(byId('lottoGames').value) : 3;
    var games = generateLotto(count, fixedList(), excludedList());
    renderLotto(games);
    if (DT.track) DT.track('lotto_generate', { games: games.length });
  }

  function doPension() {
    var count = byId('pensionGames') ? Number(byId('pensionGames').value) : 3;
    var group = byId('pensionGroup') ? Number(byId('pensionGroup').value) : 0;
    var games = generatePension(count, group);
    renderPension(games);
    if (DT.track) DT.track('pension_generate', { games: games.length });
  }

  function setPrizeAmount(v) {
    var amount = Math.max(0, Math.round(Number(v) || 0));
    state.prizeAmount = amount;
    var input = byId('prizeAmount');
    if (input) input.value = fmt(amount);
    DT.$$('[data-prize-amount]').forEach(function (btn) {
      btn.classList.toggle('is-active', Number(btn.getAttribute('data-prize-amount')) === amount);
    });
    renderPrize();
  }

  function init() {
    if (!byId('lottoNumGrid')) return;

    DT.$$('[data-lotto-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () { activateTab(btn.getAttribute('data-lotto-tab')); });
    });

    byId('lottoNumGrid').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-num]') : null;
      if (!btn) return;
      var n = Number(btn.getAttribute('data-num'));
      var cur = state.numState[n] || 0;
      var next = (cur + 1) % 3;
      if (next === 0) delete state.numState[n];
      else state.numState[n] = next;
      renderNumGrid();
      // 고정수·제외수를 바꾸면 이전 결과는 의미가 없으므로 비웁니다.
      renderLotto([]);
    });

    var gen = byId('lottoGenerateBtn');
    if (gen) gen.addEventListener('click', doLotto);
    var clr = byId('lottoClearBtn');
    if (clr) clr.addEventListener('click', function () {
      state.numState = {};
      renderNumGrid();
      renderLotto([]);
    });
    var gameSel = byId('lottoGames');
    if (gameSel) gameSel.addEventListener('change', function () { state.games = Number(gameSel.value); });

    var pgen = byId('pensionGenerateBtn');
    if (pgen) pgen.addEventListener('click', doPension);

    var typeSel = byId('prizeType');
    if (typeSel) typeSel.addEventListener('change', function () {
      state.prizeType = typeSel.value;
      renderPrize();
    });
    var amt = byId('prizeAmount');
    if (amt) amt.addEventListener('input', function () {
      setPrizeAmount(amt.value.replace(/[^0-9]/g, ''));
    });
    DT.$$('[data-prize-amount]').forEach(function (btn) {
      btn.addEventListener('click', function () { setPrizeAmount(btn.getAttribute('data-prize-amount')); });
    });

    renderNumGrid();
    renderLotto([]);
    renderPension([]);
    setPrizeAmount(state.prizeAmount);
    activateTab(state.tab);
  }

  DT.lotto = {
    taxOf: taxOf,
    pensionNet: pensionNet,
    generateLotto: generateLotto,
    generatePension: generatePension,
    ballClass: ballClass,
    setPrizeAmount: setPrizeAmount,
    renderLotto: renderLotto,
    renderPension: renderPension,
    activateTab: activateTab,
    generate: doLotto,
    generatePensionGames: doPension,
    getState: function () { return state; },
    setState: function (patch) {
      if (!patch) return;
      if (patch.tab) activateTab(patch.tab);
      if (patch.prizeType) {
        state.prizeType = patch.prizeType;
        var sel = byId('prizeType');
        if (sel) sel.value = patch.prizeType;
      }
      if (patch.prizeAmount != null) setPrizeAmount(patch.prizeAmount);
      if (patch.games && patch.games.length) renderLotto(patch.games);
      if (patch.pension && patch.pension.length) renderPension(patch.pension);
      if (patch.numState) { state.numState = patch.numState; renderNumGrid(); }
      renderPrize();
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
