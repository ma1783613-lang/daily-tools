/* =============================================================================
   퍼센트 · 증감률 계산기 (percent.js)
   - X% of Y / Y는 X의 몇 % / A → B 증감률 / 비율식 a:b = c:x / 할인 계산
   - 0으로 나누기·음수·소수·최대값(1e15) 가드를 두고, 계산식 문장을 함께 보여줍니다.
   - 모든 계산은 브라우저 안에서만 이루어집니다.
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var MAX = 1e15;
  var VALUE_DIGITS = 3;   // 일반 값: 소수 셋째 자리까지
  var PCT_DIGITS = 3;     // 퍼센트: 소수 셋째 자리까지

  /* ---------------------------- 숫자 도우미 ---------------------------- */
  function parse(v) {
    if (v === null || v === undefined) return NaN;
    var s = String(v).replace(/,/g, '').replace(/\s/g, '');
    if (s === '' || s === '-' || s === '+' || s === '.' || s === '-.' || s === '+.') return NaN;
    if (!/^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(s)) return NaN;
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  function inRange(n) { return typeof n === 'number' && isFinite(n) && Math.abs(n) <= MAX; }

  function roundTo(n, digits) {
    if (!isFinite(n)) return n;
    // 1e9 이상은 부동소수 오차가 커지므로 소수 반올림을 생략합니다.
    if (Math.abs(n) >= 1e9) return n;
    var f = Math.pow(10, digits);
    return Math.round(n * f) / f;
  }

  function fmtNum(n, digits) {
    if (!isFinite(n)) return '—';
    var d = digits == null ? VALUE_DIGITS : digits;
    var r = roundTo(n, d);
    return r.toLocaleString('ko-KR', { maximumFractionDigits: d });
  }

  function fmtPct(n, digits) {
    if (!isFinite(n)) return '—';
    var d = digits == null ? PCT_DIGITS : d;
    return fmtNum(n, d) + '%';
  }

  // 숫자 뒤에 붙는 조사(은/는 등)를 골라 문장이 자연스럽게 읽히도록 합니다.
  function hasBatchim(n) {
    var s = String(Math.abs(n)).replace(/[^0-9]/g, '');
    if (!s) return false;
    var d = s.charAt(s.length - 1);
    return '013678'.indexOf(d) !== -1; // 0·1·3·6·7·8은 받침이 있고, 2·4·5·9는 없습니다(끝자리 기준).
  }
  function josa(n, pair) {
    var withB = hasBatchim(n);
    if (pair === '은는') return withB ? '은' : '는';
    if (pair === '이가') return withB ? '이' : '가';
    if (pair === '을를') return withB ? '을' : '를';
    if (pair === '으로로') return withB ? '으로' : '로';
    return '';
  }

  /* ---------------------------- 계산 ---------------------------- */
  // X% of Y
  function of(base, rate) {
    var value = base * rate / 100;
    return { base: base, rate: rate, value: value, up: base + value, down: base - value };
  }

  // Y는 X의 몇 %인가 (whole 기준)
  function ratioOf(part, whole) {
    if (whole === 0) return null;
    return { part: part, whole: whole, pct: part / whole * 100, diff: part - whole };
  }

  // A → B 증감률
  function changeOf(from, to) {
    if (from === 0) return null;
    var diff = to - from;
    return {
      from: from,
      to: to,
      diff: diff,
      pct: diff / Math.abs(from) * 100,
      multiple: to / from
    };
  }

  // 비율식 a : b = c : x  →  x = b × c ÷ a  (a ≠ 0)
  function solveProportion(a, b, c) {
    if (a === 0) return null;
    var x = b * c / a;
    return { a: a, b: b, c: c, x: x, innerProduct: b * c, outerProduct: a * x };
  }

  // 정가 + 할인율 → 판매가
  function discountByRate(price, rate) {
    var saved = price * rate / 100;
    return { price: price, rate: rate, saved: saved, sale: price - saved };
  }

  // 정가 + 판매가 → 할인율
  function discountBySale(price, sale) {
    if (price === 0) return null;
    var saved = price - sale;
    return { price: price, sale: sale, saved: saved, rate: saved / price * 100 };
  }

  DT.percentCalc = {
    MAX: MAX,
    parse: parse,
    fmtNum: fmtNum,
    fmtPct: fmtPct,
    josa: josa,
    of: of,
    ratioOf: ratioOf,
    changeOf: changeOf,
    solveProportion: solveProportion,
    discountByRate: discountByRate,
    discountBySale: discountBySale
  };

  /* ---------------------------- 화면 ---------------------------- */
  function el(id) { return document.getElementById(id); }
  function setText(id, text) { var e = el(id); if (e) e.textContent = text; }
  function inputVal(id) { var e = el(id); return e ? parse(e.value) : NaN; }
  function checkedVal(name) { var e = DT.$('input[name="' + name + '"]:checked'); return e ? e.value : ''; }

  function clearOut(ids) {
    ids.forEach(function (id) { setText(id, '—'); });
  }

  var MSG = {
    empty: '값을 입력해 주세요',
    zeroBase: '기준값이 0이면 비율을 계산할 수 없습니다',
    zeroFrom: '비교 기준(시작값)이 0이면 증감률을 계산할 수 없습니다',
    zeroA: '비율식에서 a가 0이면 x를 구할 수 없습니다',
    zeroPrice: '정가가 0이면 할인율을 계산할 수 없습니다',
    big: '입력할 수 있는 최대값은 1,000,000,000,000,000(1e15)입니다',
    rateRange: '할인율은 0% ~ 100% 사이로 입력해 주세요'
  };

  /* ---- ① X% of Y ---- */
  function renderOf() {
    var base = inputVal('pcBase');
    var rate = inputVal('pcRate');
    var ids = ['pcBaseOut', 'pcUpOut', 'pcDownOut', 'pcLineOut'];

    if (!inRange(base) || !inRange(rate)) {
      setText('pcHeroLabel', 'X% of Y');
      setText('pcHeroValue', '—');
      setText('pcHeroSub', (!isFinite(base) || !isFinite(rate)) ? MSG.empty : MSG.big);
      clearOut(ids);
      return;
    }

    var r = of(base, rate);
    setText('pcHeroLabel', fmtNum(base) + '의 ' + fmtNum(rate) + '%');
    setText('pcHeroValue', fmtNum(r.value));
    setText('pcHeroSub', fmtNum(base) + '의 ' + fmtNum(rate) + '% = ' + fmtNum(r.value));
    setText('pcBaseOut', fmtNum(base));
    setText('pcUpOut', fmtNum(r.up));
    setText('pcDownOut', fmtNum(r.down));
    setText('pcLineOut', fmtNum(base) + ' × ' + fmtNum(rate) + ' ÷ 100 = ' + fmtNum(r.value));
  }

  /* ---- ② Y는 X의 몇 % ---- */
  function renderRatio() {
    var part = inputVal('prPart');
    var whole = inputVal('prWhole');
    var ids = ['prPartOut', 'prWholeOut', 'prDiffOut', 'prLineOut'];

    if (!inRange(part) || !inRange(whole)) {
      setText('prHeroLabel', 'Y는 X의 몇 %');
      setText('prHeroValue', '—');
      setText('prHeroSub', (!isFinite(part) || !isFinite(whole)) ? MSG.empty : MSG.big);
      clearOut(ids);
      return;
    }

    var r = ratioOf(part, whole);
    if (!r) {
      setText('prHeroLabel', 'Y는 X의 몇 %');
      setText('prHeroValue', '—');
      setText('prHeroSub', MSG.zeroBase);
      clearOut(ids);
      return;
    }

    setText('prHeroLabel', '비교값 ÷ 기준값 × 100');
    setText('prHeroValue', fmtPct(r.pct));
    setText('prHeroSub', fmtNum(part) + josa(part, '은는') + ' ' + fmtNum(whole) + '의 ' + fmtPct(r.pct) + '입니다');
    setText('prPartOut', fmtNum(part));
    setText('prWholeOut', fmtNum(whole));
    setText('prDiffOut', (r.diff > 0 ? '+' : '') + fmtNum(r.diff));
    setText('prLineOut', fmtNum(part) + ' ÷ ' + fmtNum(whole) + ' × 100 = ' + fmtPct(r.pct));
  }

  /* ---- ③ A → B 증감률 ---- */
  function renderChange() {
    var from = inputVal('chFrom');
    var to = inputVal('chTo');
    var ids = ['chDiffOut', 'chMultOut', 'chLineOut'];

    if (!inRange(from) || !inRange(to)) {
      setText('chHeroLabel', '증감률');
      setText('chHeroValue', '—');
      setText('chHeroSub', (!isFinite(from) || !isFinite(to)) ? MSG.empty : MSG.big);
      clearOut(ids);
      return;
    }

    var r = changeOf(from, to);
    if (!r) {
      setText('chHeroLabel', '증감률');
      setText('chHeroValue', '—');
      setText('chHeroSub', MSG.zeroFrom);
      clearOut(ids);
      return;
    }

    var word = r.pct > 0 ? '증가' : (r.pct < 0 ? '감소' : '변화 없음');
    setText('chHeroLabel', fmtNum(from) + ' → ' + fmtNum(to));
    setText('chHeroValue', (r.pct > 0 ? '+' : '') + fmtPct(r.pct));
    setText('chHeroSub', r.pct === 0
      ? fmtNum(from) + ' → ' + fmtNum(to) + ' · 변화가 없습니다'
      : fmtNum(from) + ' → ' + fmtNum(to) + ' · ' + fmtPct(Math.abs(r.pct)) + ' ' + word);
    setText('chDiffOut', (r.diff > 0 ? '+' : '') + fmtNum(r.diff));
    setText('chMultOut', fmtNum(r.multiple, 4) + '배');
    setText('chLineOut', '(' + fmtNum(to) + ' − ' + fmtNum(from) + ') ÷ |' + fmtNum(from) + '| × 100 = ' +
      (r.pct > 0 ? '+' : '') + fmtPct(r.pct));
  }

  /* ---- ④ 비율식 a : b = c : x ---- */
  function renderProp() {
    var a = inputVal('bpA');
    var b = inputVal('bpB');
    var c = inputVal('bpC');
    var ids = ['bpInnerOut', 'bpOuterOut', 'bpLineOut'];

    if (!inRange(a) || !inRange(b) || !inRange(c)) {
      setText('bpHeroLabel', 'a : b = c : x');
      setText('bpHeroValue', '—');
      setText('bpHeroSub', (!isFinite(a) || !isFinite(b) || !isFinite(c)) ? MSG.empty : MSG.big);
      clearOut(ids);
      return;
    }

    var r = solveProportion(a, b, c);
    if (!r) {
      setText('bpHeroLabel', 'a : b = c : x');
      setText('bpHeroValue', '—');
      setText('bpHeroSub', MSG.zeroA);
      clearOut(ids);
      return;
    }

    setText('bpHeroLabel', 'x의 값');
    setText('bpHeroValue', fmtNum(r.x));
    setText('bpHeroSub', fmtNum(a) + ' : ' + fmtNum(b) + ' = ' + fmtNum(c) + ' : ' + fmtNum(r.x));
    setText('bpInnerOut', fmtNum(r.innerProduct) + ' (b × c)');
    setText('bpOuterOut', fmtNum(r.outerProduct) + ' (a × x)');
    setText('bpLineOut', 'b × c ÷ a = ' + fmtNum(b) + ' × ' + fmtNum(c) + ' ÷ ' + fmtNum(a) + ' = ' + fmtNum(r.x));
  }

  /* ---- ⑤ 할인 ---- */
  function renderDisc() {
    var mode = checkedVal('discMode') || 'rate';
    var rateWrap = el('dcRateWrap');
    var saleWrap = el('dcSaleWrap');
    if (rateWrap) rateWrap.hidden = mode !== 'rate';
    if (saleWrap) saleWrap.hidden = mode !== 'price';

    var price = inputVal('dcPrice');
    var ids = ['dcSavedOut', 'dcRateOut', 'dcSaleOut', 'dcLineOut'];

    if (!inRange(price)) {
      setText('dcHeroLabel', '할인 후 가격');
      setText('dcHeroValue', '—');
      setText('dcHeroSub', isFinite(price) ? MSG.big : MSG.empty);
      clearOut(ids);
      return;
    }

    var r;
    if (mode === 'rate') {
      var rate = inputVal('dcRate');
      if (!inRange(rate)) {
        setText('dcHeroLabel', '할인 후 가격');
        setText('dcHeroValue', '—');
        setText('dcHeroSub', isFinite(rate) ? MSG.big : MSG.empty);
        clearOut(ids);
        return;
      }
      if (rate < 0 || rate > 100) {
        setText('dcHeroLabel', '할인 후 가격');
        setText('dcHeroValue', '—');
        setText('dcHeroSub', MSG.rateRange);
        clearOut(ids);
        return;
      }
      r = discountByRate(price, rate);
      setText('dcLineOut', fmtNum(price) + ' × (1 − ' + fmtNum(rate) + ' ÷ 100) = ' + fmtNum(r.sale));
    } else {
      var sale = inputVal('dcSale');
      if (!inRange(sale)) {
        setText('dcHeroLabel', '할인율');
        setText('dcHeroValue', '—');
        setText('dcHeroSub', isFinite(sale) ? MSG.big : MSG.empty);
        clearOut(ids);
        return;
      }
      r = discountBySale(price, sale);
      if (!r) {
        setText('dcHeroLabel', '할인율');
        setText('dcHeroValue', '—');
        setText('dcHeroSub', MSG.zeroPrice);
        clearOut(ids);
        return;
      }
      setText('dcLineOut', '(' + fmtNum(price) + ' − ' + fmtNum(sale) + ') ÷ ' + fmtNum(price) + ' × 100 = ' + fmtPct(r.rate));
    }

    if (mode === 'rate') {
      setText('dcHeroLabel', '할인 후 가격');
      setText('dcHeroValue', fmtNum(r.sale));
      setText('dcHeroSub', fmtNum(price) + '에서 ' + fmtPct(r.rate) + ' 할인하면 ' + fmtNum(r.sale) + '입니다');
    } else {
      setText('dcHeroLabel', '할인율');
      setText('dcHeroValue', fmtPct(r.rate));
      setText('dcHeroSub', r.rate < 0
        ? '판매가가 정가보다 ' + fmtNum(Math.abs(r.saved)) + ' 높습니다(할인율 음수)'
        : fmtNum(price) + ' → ' + fmtNum(r.sale) + ' (' + fmtPct(r.rate) + ' 할인)');
    }
    setText('dcSavedOut', fmtNum(r.saved));
    setText('dcRateOut', fmtPct(r.rate));
    setText('dcSaleOut', fmtNum(r.sale));
  }

  var RENDER = { of: renderOf, ratio: renderRatio, change: renderChange, prop: renderProp, disc: renderDisc };
  var TABS = ['of', 'ratio', 'change', 'prop', 'disc'];

  function currentTab() {
    var active = DT.$('[data-pc-tab].is-active');
    var name = active ? active.getAttribute('data-pc-tab') : 'of';
    return TABS.indexOf(name) === -1 ? 'of' : name;
  }

  function render(name) {
    var fn = RENDER[name || currentTab()];
    if (fn) fn();
  }

  function activate(name, run) {
    if (TABS.indexOf(name) === -1) name = 'of';
    DT.$$('[data-pc-tab]').forEach(function (t) {
      var on = t.getAttribute('data-pc-tab') === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    DT.$$('[data-pc-panel]').forEach(function (p) {
      p.hidden = p.getAttribute('data-pc-panel') !== name;
    });
    if (run !== false) render(name);
  }

  DT.percentUI = { activate: activate, currentTab: currentTab, render: render };

  function init() {
    if (!el('pcBase')) return;

    DT.$$('[data-pc-tab]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        activate(tab.getAttribute('data-pc-tab'), true);
      });
    });

    DT.$$('[data-pc-input]').forEach(function (input) {
      input.addEventListener('input', function () { render(currentTab()); });
      input.addEventListener('change', function () { render(currentTab()); });
    });

    DT.$$('[data-pc-panel] form').forEach(function (f) {
      f.addEventListener('submit', function (e) { e.preventDefault(); });
    });

    activate(currentTab(), true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
