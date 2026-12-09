/* =============================================================================
   중고 부품 가성비 체크
   - 신품 최저가 대비 중고가 할인율
   - 사용 기간에 따른 감가 참고가 + 잔여 A/S 프리미엄으로 '적정가 범위' 제시
   - 후보를 저장해 여러 매물을 한눈에 비교 (브라우저 localStorage)
   ※ 감가 곡선은 시장 평균을 단순화한 참고 모델입니다. 실제 시세는 모델·인기·상태에 따라 달라집니다.
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  // 사용 개월 → 신품가 대비 잔존가치 계수 (선형 보간)
  var CURVE = [
    [0, 0.92], [3, 0.88], [6, 0.82], [9, 0.79], [12, 0.75],
    [18, 0.68], [24, 0.62], [30, 0.57], [36, 0.52], [42, 0.47],
    [48, 0.42], [60, 0.33], [72, 0.26]
  ];

  function depreciationFactor(ageMonths) {
    var age = Math.max(0, DT.num(ageMonths));
    if (age <= CURVE[0][0]) return CURVE[0][1];
    for (var i = 1; i < CURVE.length; i++) {
      if (age <= CURVE[i][0]) {
        var x0 = CURVE[i - 1][0], y0 = CURVE[i - 1][1];
        var x1 = CURVE[i][0], y1 = CURVE[i][1];
        return y0 + (y1 - y0) * (age - x0) / (x1 - x0);
      }
    }
    return CURVE[CURVE.length - 1][1];
  }

  function evaluate(opts) {
    opts = opts || {};
    var newPrice = Math.max(0, DT.num(opts.newPrice));
    var usedPrice = Math.max(0, DT.num(opts.usedPrice));
    var age = Math.max(0, DT.num(opts.ageMonths));
    var total = Math.max(1, DT.num(opts.warrantyTotal) || 36);
    var left = DT.clamp(DT.num(opts.warrantyLeft), 0, total);

    var factor = depreciationFactor(age);
    var warrantyPremium = (left / total) * 0.08;
    var fair = newPrice * (factor + warrantyPremium);
    var low = fair * 0.93;
    var high = fair * 1.07;
    var discountRate = newPrice > 0 ? (newPrice - usedPrice) / newPrice * 100 : 0;
    var ratio = fair > 0 ? usedPrice / fair : 0;

    var verdict;
    if (newPrice <= 0 || usedPrice <= 0) verdict = { label: '대기', cls: 'badge-neutral' };
    else if (ratio <= 0.9) verdict = { label: '아주 좋은 딜', cls: 'badge-good' };
    else if (ratio <= 1.03) verdict = { label: '적정가', cls: 'badge-good' };
    else if (ratio <= 1.12) verdict = { label: '조금 비쌈', cls: 'badge-warn' };
    else verdict = { label: '비쌈', cls: 'badge-bad' };

    return {
      newPrice: newPrice,
      usedPrice: usedPrice,
      ageMonths: age,
      warrantyTotal: total,
      warrantyLeft: left,
      factor: factor,
      warrantyPremium: warrantyPremium,
      fair: fair,
      low: low,
      high: high,
      diff: usedPrice - fair,
      discountRate: discountRate,
      ratio: ratio,
      verdict: verdict,
      warrantyValuePerMonth: newPrice * 0.08 / total
    };
  }

  DT.usedPc = { evaluate: evaluate, depreciationFactor: depreciationFactor, CURVE: CURVE };

  var STORE_KEY = 'usedpc-candidates';

  function won(n) { return DT.won(n); }

  function currentInput() {
    return {
      name: ((DT.$('#usedName') || {}).value || '').trim(),
      newPrice: DT.num((DT.$('#usedNewPrice') || {}).value),
      usedPrice: DT.num((DT.$('#usedPrice') || {}).value),
      ageMonths: DT.num((DT.$('#usedAge') || {}).value),
      warrantyTotal: DT.num((DT.$('#usedWarrantyTotal') || {}).value) || 36,
      warrantyLeft: DT.num((DT.$('#usedWarrantyLeft') || {}).value),
      memo: ((DT.$('#usedMemo') || {}).value || '').trim()
    };
  }

  function render() {
    if (!DT.$('#usedNewPrice')) return;
    var input = currentInput();
    var r = evaluate(input);
    var empty = r.newPrice <= 0 || r.usedPrice <= 0;

    var fairEl = DT.$('#usedFair');
    if (fairEl) fairEl.textContent = empty ? '—' : won(r.fair);
    var rangeEl = DT.$('#usedRange');
    if (rangeEl) rangeEl.textContent = empty ? '—' : won(r.low) + ' ~ ' + won(r.high);
    var discountEl = DT.$('#usedDiscount');
    if (discountEl) discountEl.textContent = empty ? '—' : DT.fmt(r.discountRate, 1) + '%';
    var factorEl = DT.$('#usedFactor');
    if (factorEl) factorEl.textContent = empty ? '—' : DT.fmt(r.factor * 100, 0) + '%';
    var wvEl = DT.$('#usedWarrantyValue');
    if (wvEl) wvEl.textContent = empty ? '—' : won(r.warrantyValuePerMonth) + '/월';
    var diffEl = DT.$('#usedDiff');
    if (diffEl) {
      if (empty) diffEl.textContent = '—';
      else if (r.diff > 0) diffEl.textContent = '+' + won(r.diff) + ' 비쌈';
      else if (r.diff < 0) diffEl.textContent = won(Math.abs(r.diff)) + ' 저렴';
      else diffEl.textContent = '적정가와 동일';
    }

    var badge = DT.$('#usedVerdict');
    if (badge) {
      badge.textContent = r.verdict.label;
      badge.className = 'badge ' + r.verdict.cls;
    }

    var sub = DT.$('#usedSub');
    if (sub) {
      if (empty) sub.textContent = '신품가와 중고가를 입력해 주세요';
      else sub.textContent = '신품 ' + won(r.newPrice) + ' → 중고 ' + won(r.usedPrice) + ' · ' + DT.fmt(r.ageMonths) + '개월 사용 · A/S ' + DT.fmt(r.warrantyLeft) + '개월 남음';
    }

    var tbody = DT.$('#usedBreakdown');
    if (tbody) {
      if (empty) {
        tbody.innerHTML = '<tr><td colspan="2" class="center muted">값을 입력하면 계산 근거가 표시됩니다.</td></tr>';
      } else {
        var rows = [
          ['신품 최저가', won(r.newPrice)],
          ['사용 기간 감가 계수', DT.fmt(r.factor * 100, 1) + '% (' + DT.fmt(r.ageMonths) + '개월)'],
          ['잔여 A/S 프리미엄', '+' + DT.fmt(r.warrantyPremium * 100, 1) + '%p (보증 ' + DT.fmt(r.warrantyLeft) + '/' + DT.fmt(r.warrantyTotal) + '개월)'],
          ['감가 반영 기준가', won(r.newPrice * (r.factor + r.warrantyPremium))],
          ['적정가 범위(±7%)', won(r.low) + ' ~ ' + won(r.high)],
          ['A/S 1개월 가치', won(r.warrantyValuePerMonth)],
          ['신품가 대비 할인율', DT.fmt(r.discountRate, 1) + '%'],
          ['적정가 대비 차이', (r.diff > 0 ? '+' : '') + won(r.diff)]
        ];
        tbody.innerHTML = rows.map(function (row) {
          return '<tr><td>' + row[0] + '</td><td>' + row[1] + '</td></tr>';
        }).join('');
      }
    }
  }

  /* ---------- 후보 저장/비교 ---------- */
  function loadList() {
    var list = DT.store.get(STORE_KEY, []);
    return Array.isArray(list) ? list : [];
  }
  function saveList(list) { DT.store.set(STORE_KEY, list); }

  function renderList() {
    var box = DT.$('#savedList');
    if (!box) return;
    var list = loadList();
    if (!list.length) {
      box.innerHTML = '<div class="saved-empty">저장된 후보가 없습니다. 위에서 계산한 뒤 <strong>후보 저장</strong>을 눌러 보세요.</div>';
    } else {
      box.innerHTML = list.map(function (item) {
        var badgeCls = item.verdictCls || 'badge-neutral';
        return '<div class="saved-item" data-id="' + item.id + '">' +
          '<div><div class="name">' + DT.escapeHtml(item.name || '이름 없음') + '</div>' +
          '<div class="meta">신품 ' + won(item.newPrice) + ' · 적정가 ' + won(item.fair) + ' · ' + DT.fmt(item.discountRate, 1) + '% 할인</div></div>' +
          '<div class="right"><div class="price">' + won(item.usedPrice) + '</div><span class="badge ' + badgeCls + '">' + DT.escapeHtml(item.verdict) + '</span><div><button class="btn btn-ghost btn-sm" data-del="' + item.id + '" type="button">삭제</button></div></div>' +
          (item.memo ? '<div class="memo">' + DT.escapeHtml(item.memo) + '</div>' : '') +
          '</div>';
      }).join('');
    }
    var countEl = DT.$('#savedCount');
    if (countEl) countEl.textContent = list.length + '개';
  }

  function addCurrent() {
    var input = currentInput();
    var r = evaluate(input);
    if (r.newPrice <= 0 || r.usedPrice <= 0) { DT.toast('신품가와 중고가를 먼저 입력해 주세요'); return; }
    var list = loadList();
    list.unshift({
      id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: input.name || '이름 없음',
      newPrice: r.newPrice,
      usedPrice: r.usedPrice,
      fair: Math.round(r.fair),
      discountRate: r.discountRate,
      verdict: r.verdict.label,
      verdictCls: r.verdict.cls,
      memo: input.memo,
      savedAt: new Date().toISOString()
    });
    saveList(list.slice(0, 30));
    renderList();
    DT.toast('후보를 저장했어요');
  }

  function copyList() {
    var list = loadList();
    if (!list.length) { DT.toast('복사할 후보가 없어요'); return; }
    var lines = list.map(function (item, i) {
      return (i + 1) + '. ' + (item.name || '이름 없음') + ' — 중고 ' + won(item.usedPrice) + ' / 적정가 ' + won(item.fair) + ' / ' + DT.fmt(item.discountRate, 1) + '% 할인 / ' + item.verdict + (item.memo ? ' / 메모: ' + item.memo : '');
    });
    DT.copy(lines.join('\n'));
  }

  function init() {
    if (!DT.$('#usedNewPrice')) return;
    DT.initMoneyInputs(document);
    DT.$$('#usedForm input, #usedForm textarea').forEach(function (el) {
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });
    var form = DT.$('#usedForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
    var addBtn = DT.$('#saveCandidate');
    if (addBtn) addBtn.addEventListener('click', addCurrent);
    var clearBtn = DT.$('#clearCandidates');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (!loadList().length) { DT.toast('목록이 이미 비어 있어요'); return; }
      if (window.confirm('저장한 후보를 모두 지울까요?')) {
        saveList([]); renderList(); DT.toast('목록을 비웠어요');
      }
    });
    var copyBtn = DT.$('#copyCandidates');
    if (copyBtn) copyBtn.addEventListener('click', copyList);
    var copyBtn2 = DT.$('#copyCandidates2');
    if (copyBtn2) copyBtn2.addEventListener('click', copyList);
    var listBox = DT.$('#savedList');
    if (listBox) listBox.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-del]');
      if (!btn) return;
      var id = btn.getAttribute('data-del');
      saveList(loadList().filter(function (x) { return x.id !== id; }));
      renderList();
    });
    render();
    renderList();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
