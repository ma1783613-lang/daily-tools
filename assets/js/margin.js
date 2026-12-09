/* =============================================================================
   할인율 · 부가세 · 마진율 계산기
   - 할인: 정가 기준 할인율 ↔ 판매가 양방향
   - 부가세: 공급가액 ↔ 부가세 포함 금액 (10%)
   - 마진: 매입가·판매가의 마진액/마진율/마크업, 목표 마진율로 판매가 역산
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  function discountByRate(price, rate) {
    price = Math.max(0, DT.num(price));
    rate = DT.clamp(DT.num(rate), 0, 100);
    var saved = price * rate / 100;
    return { price: price, rate: rate, saved: saved, sale: price - saved };
  }
  function discountByPrice(price, sale) {
    price = Math.max(0, DT.num(price));
    sale = DT.clamp(DT.num(sale), 0, price);
    var saved = price - sale;
    return { price: price, sale: sale, saved: saved, rate: price > 0 ? saved / price * 100 : 0 };
  }
  function vatFromExcl(amount) {
    amount = Math.max(0, DT.num(amount));
    var vat = amount * 0.1;
    return { supply: amount, vat: vat, total: amount + vat };
  }
  function vatFromIncl(amount) {
    amount = Math.max(0, DT.num(amount));
    var supply = amount / 1.1;
    return { supply: supply, vat: amount - supply, total: amount };
  }
  function margin(cost, sale, vatIncluded) {
    cost = Math.max(0, DT.num(cost));
    sale = Math.max(0, DT.num(sale));
    var c = cost, s = sale;
    if (vatIncluded) { c = cost / 1.1; s = sale / 1.1; }
    var profit = s - c;
    return {
      cost: c,
      sale: s,
      profit: profit,
      marginRate: s > 0 ? profit / s * 100 : 0,
      markupRate: c > 0 ? profit / c * 100 : 0,
      vat: vatIncluded ? (sale - s) : (s * 0.1)
    };
  }
  function saleForTargetMargin(cost, targetRate, vatIncluded) {
    cost = Math.max(0, DT.num(cost));
    var t = DT.clamp(DT.num(targetRate), 0, 99);
    var c = vatIncluded ? cost / 1.1 : cost;
    var supply = t < 100 ? c / (1 - t / 100) : 0;
    return { supply: supply, total: supply * 1.1, profit: supply - c };
  }

  DT.marginCalc = {
    discountByRate: discountByRate,
    discountByPrice: discountByPrice,
    vatFromExcl: vatFromExcl,
    vatFromIncl: vatFromIncl,
    margin: margin,
    saleForTargetMargin: saleForTargetMargin
  };

  function setText(id, text) {
    var el = DT.$(id);
    if (el) el.textContent = text;
  }

  /* ---------------- 탭 ---------------- */
  function initTabs() {
    var tabs = DT.$$('[data-calc-tab]');
    if (!tabs.length) return;
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = tab.getAttribute('data-calc-tab');
        tabs.forEach(function (t) {
          var on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        DT.$$('[data-calc-panel]').forEach(function (p) {
          p.hidden = p.getAttribute('data-calc-panel') !== target;
        });
      });
    });
  }

  /* ---------------- 할인 ---------------- */
  function renderDiscount() {
    var modeEl = DT.$('input[name="discountMode"]:checked');
    var mode = modeEl ? modeEl.value : 'rate';
    var price = DT.num((DT.$('#discountPrice') || {}).value);
    var rateWrap = DT.$('#discountRateWrap');
    var saleWrap = DT.$('#discountSaleWrap');
    if (rateWrap) rateWrap.hidden = mode !== 'rate';
    if (saleWrap) saleWrap.hidden = mode !== 'price';

    var r;
    if (mode === 'rate') r = discountByRate(price, DT.num((DT.$('#discountRate') || {}).value));
    else r = discountByPrice(price, DT.num((DT.$('#discountSale') || {}).value));

    setText('#discountSaleOut', price > 0 ? DT.won(r.sale) : '—');
    setText('#discountSavedOut', price > 0 ? DT.won(r.saved) : '—');
    setText('#discountRateOut', price > 0 ? DT.fmt(r.rate, 1) + '%' : '—');
    setText('#discountSub', price > 0
      ? DT.won(r.price) + ' → ' + DT.won(r.sale) + ' (' + DT.fmt(r.rate, 1) + '% 할인)'
      : '정가를 입력해 주세요');
  }

  /* ---------------- 부가세 ---------------- */
  function renderVat() {
    var modeEl = DT.$('input[name="vatMode"]:checked');
    var mode = modeEl ? modeEl.value : 'excl';
    var amount = DT.num((DT.$('#vatAmount') || {}).value);
    setText('#vatAmountLabel', mode === 'excl' ? '공급가액 (부가세 별도)' : '부가세 포함 금액');
    var r = mode === 'excl' ? vatFromExcl(amount) : vatFromIncl(amount);
    setText('#vatSupplyOut', amount > 0 ? DT.won(r.supply) : '—');
    setText('#vatTaxOut', amount > 0 ? DT.won(r.vat) : '—');
    setText('#vatTotalOut', amount > 0 ? DT.won(r.total) : '—');
    setText('#vatSub', amount > 0
      ? (mode === 'excl' ? '공급가액의 10%가 부가세로 붙습니다' : '포함 금액을 1.1로 나누면 공급가액이 됩니다')
      : '금액을 입력해 주세요');
  }

  /* ---------------- 마진 ---------------- */
  function renderMargin() {
    var cost = DT.num((DT.$('#marginCost') || {}).value);
    var sale = DT.num((DT.$('#marginSale') || {}).value);
    var vatIncluded = !!(DT.$('#marginVat') && DT.$('#marginVat').checked);
    var r = margin(cost, sale, vatIncluded);

    setText('#marginProfitOut', cost > 0 && sale > 0 ? DT.won(r.profit) : '—');
    setText('#marginRateOut', cost > 0 && sale > 0 ? DT.fmt(r.marginRate, 1) + '%' : '—');
    setText('#marginMarkupOut', cost > 0 && sale > 0 ? DT.fmt(r.markupRate, 1) + '%' : '—');
    var badge = DT.$('#marginBadge');
    if (badge) {
      if (!(cost > 0 && sale > 0)) { badge.textContent = '대기'; badge.className = 'badge badge-neutral'; }
      else if (r.profit < 0) { badge.textContent = '손해'; badge.className = 'badge badge-bad'; }
      else if (r.marginRate < 10) { badge.textContent = '박리다매'; badge.className = 'badge badge-warn'; }
      else if (r.marginRate < 25) { badge.textContent = '보통'; badge.className = 'badge badge-neutral'; }
      else { badge.textContent = '고마진'; badge.className = 'badge badge-good'; }
    }
    setText('#marginSub', cost > 0 && sale > 0
      ? (vatIncluded ? '부가세 제외 공급가 기준: 매입 ' + DT.won(r.cost) + ' / 판매 ' + DT.won(r.sale) : '매입 ' + DT.won(r.cost) + ' / 판매 ' + DT.won(r.sale))
      : '매입가와 판매가를 입력해 주세요');

    // 목표 마진 역산
    var target = DT.num((DT.$('#targetMargin') || {}).value);
    var t = saleForTargetMargin(cost, target, vatIncluded);
    setText('#targetSaleOut', cost > 0 && target > 0 && target < 100 ? DT.won(t.total) : '—');
    setText('#targetSaleSub', cost > 0 && target > 0 && target < 100
      ? '공급가 ' + DT.won(t.supply) + ' + 부가세 ' + DT.won(t.supply * 0.1)
      : '매입가와 목표 마진율을 입력해 주세요');
  }

  function init() {
    if (!DT.$('#discountPrice')) return;
    initTabs();
    DT.initMoneyInputs(document);
    DT.$$('#discountPanel input').forEach(function (el) { el.addEventListener('input', renderDiscount); el.addEventListener('change', renderDiscount); });
    DT.$$('#vatPanel input').forEach(function (el) { el.addEventListener('input', renderVat); el.addEventListener('change', renderVat); });
    DT.$$('#marginPanel input').forEach(function (el) { el.addEventListener('input', renderMargin); el.addEventListener('change', renderMargin); });
    DT.$$('form').forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); }); });
    renderDiscount();
    renderVat();
    renderMargin();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
