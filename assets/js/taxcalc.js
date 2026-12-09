/* =============================================================================
   부가세(VAT)·프리랜서 3.3% 원천징수 역산 계산기 (taxcalc.js)
   - ① 부가세 10%: 공급가액 → 합계 / 합계금액 → 공급가액·부가세 역산
   - ② 프리랜서 3.3%: 세전 → 실수령액 / 실수령액 → 세전 청구금액 역산
     (소득세 3% + 지방소득세 0.3%, 원 단위 절사)
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var VAT_RATE = 0.1;
  var INCOME_RATE = 0.03;
  var LOCAL_RATE = 0.1; // 지방소득세 = 소득세의 10%

  var state = { vatSummary: '', freeSummary: '' };

  /* ---------- 계산 ---------- */
  function floorWon(n) {
    var v = Number(n);
    if (!isFinite(v)) return 0;
    return Math.floor(v + 1e-9);
  }

  function vatFromSupply(supply) {
    supply = Math.max(0, DT.num(supply));
    var vat = floorWon(supply * VAT_RATE);
    return { supply: supply, vat: vat, total: supply + vat };
  }

  function vatFromTotal(total) {
    total = Math.max(0, DT.num(total));
    var supply = Math.round(total / (1 + VAT_RATE));
    var vat = total - supply;
    return { supply: supply, vat: vat, total: total };
  }

  function freeFromGross(gross) {
    gross = Math.max(0, Math.round(DT.num(gross)));
    var income = floorWon(gross * INCOME_RATE);
    var local = floorWon(income * LOCAL_RATE);
    var withheld = income + local;
    return {
      gross: gross,
      income: income,
      local: local,
      withheld: withheld,
      net: gross - withheld,
      rate: gross > 0 ? withheld / gross * 100 : 0
    };
  }

  function freeFromNet(targetNet) {
    var net = Math.max(0, Math.round(DT.num(targetNet)));
    if (!net) return freeFromGross(0);
    // 3.3%를 뺀 금액이 목표 실수령액 이상이 되는 가장 작은 세전 금액을 찾습니다.
    var guess = Math.max(net, Math.round(net / (1 - INCOME_RATE * (1 + LOCAL_RATE))));
    var start = Math.max(net, guess - 5);
    for (var i = 0; i < 20; i++) {
      var r = freeFromGross(start + i);
      if (r.net >= net) return r;
    }
    return freeFromGross(guess);
  }

  /* ---------- 표시 도우미 ---------- */
  function setText(sel, text) {
    var el = DT.$(sel);
    if (el) el.textContent = text;
  }

  function won(n) { return DT.won(n); }

  /* ---------- 탭 ---------- */
  function initTabs() {
    var tabs = DT.$$('[data-tax-tab]');
    if (!tabs.length) return;
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = tab.getAttribute('data-tax-tab');
        tabs.forEach(function (t) {
          var on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        DT.$$('[data-tax-panel]').forEach(function (p) {
          p.hidden = p.getAttribute('data-tax-panel') !== target;
        });
      });
    });
  }

  /* ---------- ① 부가세 ---------- */
  function renderVat() {
    var modeEl = DT.$('input[name="vatDirection"]:checked');
    var mode = modeEl ? modeEl.value : 'excl';
    var input = DT.$('#vatAmount');
    var amount = DT.num(input && input.value);
    var r = mode === 'excl' ? vatFromSupply(amount) : vatFromTotal(amount);
    var has = amount > 0;

    setText('#vatAmountLabel', mode === 'excl' ? '공급가액 (부가세 별도)' : '합계금액 (부가세 포함)');
    setText('#vatSupplyOut', has ? won(r.supply) : '—');
    setText('#vatTaxOut', has ? won(r.vat) : '—');
    setText('#vatTotalOut', has ? won(r.total) : '—');
    setText('#vatHero', has ? won(mode === 'excl' ? r.total : r.supply) : '—');
    setText('#vatHeroLabel', mode === 'excl' ? '부가세 포함 합계금액' : '공급가액 (부가세 제외)');
    setText('#vatSub', has
      ? (mode === 'excl'
        ? '공급가액 ' + won(r.supply) + ' + 부가세 10% ' + won(r.vat)
        : '합계 ' + won(r.total) + ' ÷ 1.1 = 공급가액 ' + won(r.supply))
      : '금액을 입력하면 바로 계산됩니다.');

    var vatRateEl = DT.$('#vatRateOut');
    if (vatRateEl) vatRateEl.textContent = has && r.total > 0 ? DT.fmt(r.vat / r.total * 100, 1) + '%' : '—';

    state.vatSummary = has
      ? (mode === 'excl'
        ? '공급가액 ' + won(r.supply) + ' / 부가세 ' + won(r.vat) + ' / 합계 ' + won(r.total)
        : '합계 ' + won(r.total) + ' / 공급가액 ' + won(r.supply) + ' / 부가세 ' + won(r.vat))
      : '';
  }

  /* ---------- ② 3.3% ---------- */
  function renderFree() {
    var modeEl = DT.$('input[name="freeDirection"]:checked');
    var mode = modeEl ? modeEl.value : 'gross';
    var input = DT.$('#freeAmount');
    var amount = DT.num(input && input.value);
    var r = mode === 'gross' ? freeFromGross(amount) : freeFromNet(amount);
    var has = amount > 0;

    setText('#freeAmountLabel', mode === 'gross' ? '세전 금액 (청구금액)' : '원하는 실수령액');
    setText('#freeGrossOut', has ? won(r.gross) : '—');
    setText('#freeIncomeOut', has ? won(r.income) : '—');
    setText('#freeLocalOut', has ? won(r.local) : '—');
    setText('#freeWithheldOut', has ? won(r.withheld) : '—');
    setText('#freeNetOut', has ? won(r.net) : '—');
    setText('#freeHero', has ? won(mode === 'gross' ? r.net : r.gross) : '—');
    setText('#freeHeroLabel', mode === 'gross' ? '실수령액 (3.3% 공제 후)' : '세전 청구금액');
    setText('#freeSub', has
      ? (mode === 'gross'
        ? '세전 ' + won(r.gross) + ' − 원천징수 ' + won(r.withheld)
        : '실수령 ' + won(r.net) + '이 되려면 ' + won(r.gross) + '으로 청구하세요')
      : '금액을 입력하면 바로 계산됩니다.');

    var rateEl = DT.$('#freeRateOut');
    if (rateEl) rateEl.textContent = has ? DT.fmt(r.rate, 2) + '%' : '—';

    var noteEl = DT.$('#freeRoundNote');
    if (noteEl) {
      noteEl.textContent = has && mode === 'net'
        ? '역산 결과는 원 단위 절사 기준이며, 실제 지급액과 1~2원 차이가 날 수 있습니다.'
        : '소득세 3% + 지방소득세 0.3%를 원 단위로 절사해 계산합니다.';
    }

    state.freeSummary = has
      ? '세전 ' + won(r.gross) + ' − 소득세 ' + won(r.income) + ' − 지방소득세 ' + won(r.local) + ' = 실수령 ' + won(r.net)
      : '';
  }

  /* ---------- 이벤트 ---------- */
  function init() {
    if (!DT.$('#vatAmount')) return;
    initTabs();
    DT.initMoneyInputs(document);

    DT.$$('input[name="vatDirection"]').forEach(function (el) {
      el.addEventListener('change', function () {
        var input = DT.$('#vatAmount');
        renderVat();
        if (input) input.focus();
      });
    });
    DT.$$('input[name="freeDirection"]').forEach(function (el) {
      el.addEventListener('change', function () {
        var input = DT.$('#freeAmount');
        renderFree();
        if (input) input.focus();
      });
    });

    var vatInput = DT.$('#vatAmount');
    if (vatInput) vatInput.addEventListener('input', renderVat);
    var freeInput = DT.$('#freeAmount');
    if (freeInput) freeInput.addEventListener('input', renderFree);

    var vatCopy = DT.$('#vatCopyBtn');
    if (vatCopy) vatCopy.addEventListener('click', function () {
      if (!state.vatSummary) { DT.toast('금액을 먼저 입력해 주세요.'); return; }
      DT.copy(state.vatSummary);
    });
    var freeCopy = DT.$('#freeCopyBtn');
    if (freeCopy) freeCopy.addEventListener('click', function () {
      if (!state.freeSummary) { DT.toast('금액을 먼저 입력해 주세요.'); return; }
      DT.copy(state.freeSummary);
    });

    DT.$$('form').forEach(function (f) {
      f.addEventListener('submit', function (e) { e.preventDefault(); });
    });

    renderVat();
    renderFree();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
