/* =============================================================================
   해외직구 관부가세 계산기 (customscalc.js)
   - 물품 가격(USD/CNY/JPY/EUR) + 현지 배송비 + 적용 환율 → 원화 과세가격
   - 목록통관 면세 한도 자동 판별 (일반 $150 / 미국 $200)
   - 품목별 기본 관세율 프리셋 + 부가세 10% → 예상 관세·부가세·총 결제액
   - 모든 계산은 브라우저 안에서만 이루어집니다.
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var VAT_RATE = 0.1;

  // 기본 환율은 예시값입니다. 실제 결제 시점 환율로 바꿔 쓰세요.
  var CURRENCIES = {
    usd: { label: '미국 달러 (USD)', symbol: '$', rate: 1340, decimals: 2 },
    cny: { label: '중국 위안 (CNY)', symbol: '¥', rate: 185, decimals: 2 },
    jpy: { label: '일본 엔 (JPY)', symbol: '¥', rate: 8.7, decimals: 0, note: '100엔 = 870원' },
    eur: { label: '유로 (EUR)', symbol: '€', rate: 1450, decimals: 2 }
  };

  var DUTY_RATES = {
    apparel: { label: '의류·패션잡화', rate: 13 },
    shoes: { label: '신발', rate: 13 },
    electronics: { label: '전자제품·PC부품', rate: 8 },
    supplement: { label: '건강기능식품', rate: 8 },
    cosmetics: { label: '화장품', rate: 8 },
    general: { label: '일반잡화·생활용품', rate: 8 },
    custom: { label: '직접 입력', rate: 8 }
  };

  var DEFAULT_USD_RATE = 1340;

  var currencySelect = DT.$('#ccCurrency');
  var rateInput = DT.$('#ccRate');
  var rateLabel = DT.$('#ccRateLabel');
  var rateHint = DT.$('#ccRateHint');
  var usdRateWrap = DT.$('#ccUsdRateWrap');
  var usdRateInput = DT.$('#ccUsdRate');
  var goodsInput = DT.$('#ccGoods');
  var shipInput = DT.$('#ccShip');
  var countrySelect = DT.$('#ccCountry');
  var categorySelect = DT.$('#ccCategory');
  var customDutyWrap = DT.$('#ccCustomDutyWrap');
  var customDutyInput = DT.$('#ccCustomDuty');

  if (!currencySelect || !goodsInput) return;

  var UNIT_WORDS = { usd: '달러', cny: '위안', jpy: '엔', eur: '유로' };

  function floorTo(n, unit) {
    var v = Number(n);
    if (!isFinite(v) || v <= 0) return 0;
    return Math.floor(v / unit) * unit;
  }

  function formatMoney(n, digits) {
    return DT.fmt(n, digits == null ? 0 : digits);
  }

  function currentCurrency() {
    return CURRENCIES[currencySelect.value] || CURRENCIES.usd;
  }

  function currentDutyRate() {
    var key = categorySelect ? categorySelect.value : 'general';
    if (key === 'custom') {
      var v = customDutyInput ? DT.num(customDutyInput.value) : 0;
      return DT.clamp(v, 0, 100) / 100;
    }
    return ((DUTY_RATES[key] || DUTY_RATES.general).rate) / 100;
  }

  function dutyRateLabel() {
    var key = categorySelect ? categorySelect.value : 'general';
    if (key === 'custom') return DT.fmt(currentDutyRate() * 100, 1) + '%';
    return (DUTY_RATES[key] || DUTY_RATES.general).rate + '%';
  }

  function setText(sel, text) {
    var el = DT.$(sel);
    if (el) el.textContent = text;
  }

  function syncCurrencyUI() {
    var cur = currentCurrency();
    var key = currencySelect.value;
    var unit = UNIT_WORDS[key] || '단위';
    if (rateLabel) rateLabel.textContent = '환율 (1' + unit + ' = ? 원)';
    var goodsUnit = DT.$('#ccGoodsUnit');
    if (goodsUnit) goodsUnit.textContent = cur.symbol;
    var shipUnit = DT.$('#ccShipUnit');
    if (shipUnit) shipUnit.textContent = cur.symbol;
    if (rateHint) {
      rateHint.textContent = currencySelect.value === 'jpy'
        ? '100엔 기준 환율이면 100을 곱한 값을 넣으세요. (예: 100엔 = 870원 → 8.7)'
        : '기본값은 예시입니다. 결제 예정일의 실제 환율로 바꿔 주세요.';
    }
    if (usdRateWrap) usdRateWrap.hidden = currencySelect.value === 'usd';
    if (customDutyWrap) customDutyWrap.hidden = !categorySelect || categorySelect.value !== 'custom';
  }

  function onCurrencyChange() {
    var cur = currentCurrency();
    if (rateInput) rateInput.value = String(cur.rate);
    syncCurrencyUI();
    render();
  }

  function render() {
    var cur = currentCurrency();
    var isUsd = currencySelect.value === 'usd';
    var rate = rateInput ? DT.num(rateInput.value) : cur.rate;
    if (rate <= 0) rate = cur.rate;

    var goods = Math.max(0, DT.num(goodsInput.value));
    var ship = Math.max(0, DT.num(shipInput ? shipInput.value : 0));
    var goodsKrw = goods * rate;
    var shipKrw = ship * rate;
    var cif = goodsKrw + shipKrw;

    var usdRate = isUsd ? rate : (usdRateInput ? DT.num(usdRateInput.value) : 0) || DEFAULT_USD_RATE;
    var goodsUsd = usdRate > 0 ? goodsKrw / usdRate : 0;
    var limitUsd = countrySelect && countrySelect.value === 'us' ? 200 : 150;
    var taxable = goodsUsd > limitUsd + 1e-9;

    var duty = 0;
    var vat = 0;
    if (taxable) {
      duty = floorTo(cif * currentDutyRate(), 10);
      vat = floorTo((cif + duty) * VAT_RATE, 10);
    }
    var taxTotal = duty + vat;
    var grandTotal = cif + taxTotal;
    var remainingUsd = limitUsd - goodsUsd;

    setText('#ccUsdValue', '$' + formatMoney(goodsUsd, 2));
    setText('#ccCif', cif > 0 ? DT.won(cif) : '—');
    setText('#ccDuty', taxable ? DT.won(duty) : '—');
    setText('#ccDutyRate', dutyRateLabel());
    setText('#ccVat', taxable ? DT.won(vat) : '—');
    setText('#ccTaxTotal', taxable ? DT.won(taxTotal) : '0원');
    setText('#ccGrandTotal', cif > 0 ? DT.won(grandTotal) : '—');
    setText('#ccHero', taxable ? DT.won(taxTotal) : (cif > 0 ? '0원' : '—'));
    setText('#ccHeroLabel', taxable ? '예상 관세 + 부가세' : '납부할 세액 (면세 한도 이내)');

    var badge = DT.$('#ccBadge');
    if (badge) {
      if (cif <= 0) {
        badge.textContent = '대기';
        badge.className = 'badge badge-neutral';
      } else if (taxable) {
        badge.textContent = '과세 대상';
        badge.className = 'badge badge-warn';
      } else {
        badge.textContent = '면세 (한도 이내)';
        badge.className = 'badge badge-good';
      }
    }

    setText('#ccSub', cif > 0
      ? (taxable
        ? '물품가 $' + formatMoney(goodsUsd, 2) + ' — 한도 $' + limitUsd + '를 $' + formatMoney(goodsUsd - limitUsd, 2) + ' 초과'
        : '물품가 $' + formatMoney(goodsUsd, 2) + ' — 한도 $' + limitUsd + '까지 $' + formatMoney(Math.max(0, remainingUsd), 2) + ' 남음')
      : '물품 가격을 입력하면 바로 계산됩니다.');

    setText('#ccLimitNote', countrySelect && countrySelect.value === 'us'
      ? '미국에서 발송된 물품은 목록통관 기준 $200까지 면세입니다. (단, 목록통관이 불가한 품목은 $150 기준)'
      : '일반 해외직구는 물품가격 $150까지 면세입니다. 배송비는 면세 판정에는 들어가지 않지만, 과세 시 과세가격에는 포함됩니다.');
  }

  function init() {
    syncCurrencyUI();
    if (rateInput) rateInput.value = String(currentCurrency().rate);
    if (usdRateInput && !usdRateInput.value) usdRateInput.value = String(DEFAULT_USD_RATE);

    currencySelect.addEventListener('change', onCurrencyChange);
    [goodsInput, shipInput, rateInput, usdRateInput, customDutyInput].forEach(function (el) {
      if (!el) return;
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });
    [countrySelect, categorySelect].forEach(function (el) {
      if (!el) return;
      el.addEventListener('change', function () {
        syncCurrencyUI();
        render();
      });
    });

    DT.$$('[data-duty-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!categorySelect) return;
        var picked = btn.getAttribute('data-duty-preset');
        categorySelect.value = picked;
        syncCurrencyUI();
        render();
        DT.$$('[data-duty-preset]').forEach(function (b) {
          b.classList.toggle('is-active', b === btn);
        });
      });
    });

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
