/* =============================================================================
   연봉 실수령액 계산기 (2026년 기준 근사)
   - 4대보험: 국민연금 4.75%, 건강보험 3.595%, 장기요양(건보료의 13.14%), 고용보험 0.9%
   - 소득세: 근로소득공제·인적공제·연금/특별소득공제·표준세액공제 후 기본세율로 계산한
     연간 세액을 12로 나눈 '간이세액 근사' 방식입니다. (원천징수 간이세액표와 소액 차이 가능)
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var RATES = {
    pensionEmployee: 0.0475,      // 국민연금 근로자 4.75% (2026)
    pensionMinBase: 410000,       // 기준소득월액 하한 (2026.7~2027.6) / 2026.1~6월은 400,000원
    pensionMaxBase: 6590000,      // 기준소득월액 상한 (2026.7~2027.6) / 2026.1~6월은 6,370,000원
    healthEmployee: 0.03595,      // 건강보험 근로자 3.595% (총 7.19%)
    healthMaxBase: 127725731,     // 보수월액 상한
    ltcOfHealth: 0.1314,          // 장기요양 = 건강보험료 × 13.14%
    employmentEmployee: 0.009,    // 고용보험(실업급여) 근로자 0.9%
    personalDeduction: 1500000,   // 인적공제 1인당 150만원
    standardTaxCredit: 130000,    // 표준세액공제 13만원 — 보험료 특별소득공제를 반영하므로 적용하지 않습니다
    childCredit1: 250000,
    childCredit2: 550000,
    childCreditExtra: 300000
  };

  // 근로소득공제 (소득세법 제47조)
  function workDeduction(gross) {
    if (gross <= 0) return 0;
    if (gross <= 5000000) return gross * 0.7;
    if (gross <= 15000000) return 3500000 + (gross - 5000000) * 0.4;
    if (gross <= 45000000) return 7500000 + (gross - 15000000) * 0.15;
    if (gross <= 100000000) return 12000000 + (gross - 45000000) * 0.05;
    return 14750000 + (gross - 100000000) * 0.02;
  }

  // 기본세율 (2023년 개정, 2024년 귀속 이후 적용)
  var BRACKETS = [
    { limit: 14000000, rate: 0.06, sub: 0 },
    { limit: 50000000, rate: 0.15, sub: 1260000 },
    { limit: 88000000, rate: 0.24, sub: 5760000 },
    { limit: 150000000, rate: 0.35, sub: 15440000 },
    { limit: 300000000, rate: 0.38, sub: 19940000 },
    { limit: 500000000, rate: 0.40, sub: 25940000 },
    { limit: 1000000000, rate: 0.42, sub: 35940000 },
    { limit: Infinity, rate: 0.45, sub: 65940000 }
  ];

  function progressiveTax(base) {
    if (base <= 0) return 0;
    for (var i = 0; i < BRACKETS.length; i++) {
      if (base <= BRACKETS[i].limit) {
        return Math.max(0, base * BRACKETS[i].rate - BRACKETS[i].sub);
      }
    }
    return 0;
  }

  function childCredit(children) {
    if (children <= 0) return 0;
    if (children === 1) return RATES.childCredit1;
    if (children === 2) return RATES.childCredit2;
    return RATES.childCredit2 + (children - 2) * RATES.childCreditExtra;
  }

  // 근로소득세액공제 (산출세액 기준, 총급여에 따른 한도)
  function workTaxCredit(tax, gross) {
    if (tax <= 0) return 0;
    var credit = tax * 0.55;
    if (gross > 33000000) credit -= (gross - 33000000) * 0.005;
    var cap = gross <= 33000000 ? 740000
      : gross <= 70000000 ? 660000
      : gross <= 120000000 ? 500000
      : 200000;
    return Math.max(0, Math.min(credit, cap));
  }

  function calc(opts) {
    opts = opts || {};
    var annualGross = Math.max(0, DT.num(opts.annualGross));
    var dependents = Math.max(1, Math.round(DT.num(opts.dependents) || 1));
    var children = Math.max(0, Math.round(DT.num(opts.children) || 0));
    var monthlyNontaxable = Math.max(0, DT.num(opts.monthlyNontaxable));

    var monthlyGross = Math.round(annualGross / 12);
    var monthlyTaxable = Math.max(0, monthlyGross - monthlyNontaxable);

    // 4대보험 (근로자 부담) — 월 과세소득이 0이면 부과할 보험료가 없습니다.
    var hasIncome = monthlyTaxable > 0;
    // 국민연금은 신고 소득이 하한보다 적어도 하한액(41만원)을 기준으로 부과합니다(국민연금법 시행령상 기준소득월액).
    var pensionBase = hasIncome
      ? DT.clamp(DT.floorTo(monthlyTaxable, 1000), RATES.pensionMinBase, RATES.pensionMaxBase)
      : 0;
    var pension = hasIncome ? DT.floorTo(pensionBase * RATES.pensionEmployee, 10) : 0;
    var healthBase = Math.min(monthlyTaxable, RATES.healthMaxBase);
    var health = hasIncome ? Math.floor(healthBase * RATES.healthEmployee) : 0;
    var ltc = hasIncome ? Math.floor(health * RATES.ltcOfHealth) : 0;
    var employment = hasIncome ? Math.floor(monthlyTaxable * RATES.employmentEmployee) : 0;
    var insuranceTotal = pension + health + ltc + employment;
    var pensionFloorApplied = hasIncome && DT.floorTo(monthlyTaxable, 1000) < RATES.pensionMinBase;

    // 연간 소득세
    var annualTaxablePay = Math.max(0, annualGross - monthlyNontaxable * 12);
    var wd = workDeduction(annualTaxablePay);
    var personal = RATES.personalDeduction * dependents;
    var pensionDeduction = pension * 12;
    var specialDeduction = (health + ltc + employment) * 12; // 건강·장기요양·고용보험료 특별소득공제
    // 표준세액공제 13만원은 보험료 특별소득공제와 함께 받을 수 없어 과세표준에서 빼지 않습니다.
    var taxBase = Math.max(0, annualTaxablePay - wd - personal - pensionDeduction - specialDeduction);

    var taxBeforeCredit = Math.floor(progressiveTax(taxBase));
    var childCr = childCredit(children);
    var workCr = workTaxCredit(taxBeforeCredit, annualTaxablePay);
    var annualIncomeTax = Math.max(0, Math.floor(taxBeforeCredit - childCr - workCr));
    var annualLocalTax = Math.floor(annualIncomeTax * 0.1);

    var monthlyIncomeTax = Math.round(annualIncomeTax / 12);
    var monthlyLocalTax = Math.round(annualLocalTax / 12);

    var totalDeduction = insuranceTotal + monthlyIncomeTax + monthlyLocalTax;
    var netMonthly = monthlyGross - totalDeduction;
    var netAnnual = netMonthly * 12;
    var effectiveRate = monthlyGross > 0 ? (totalDeduction / monthlyGross) * 100 : 0;

    return {
      annualGross: annualGross,
      monthlyGross: monthlyGross,
      monthlyNontaxable: monthlyNontaxable,
      monthlyTaxable: monthlyTaxable,
      pension: pension,
      health: health,
      ltc: ltc,
      employment: employment,
      insuranceTotal: insuranceTotal,
      annualTaxablePay: annualTaxablePay,
      workDeduction: Math.floor(wd),
      personalDeduction: personal,
      pensionDeduction: pensionDeduction,
      specialDeduction: specialDeduction,
      standardTaxCredit: 0,
      standardCreditApplied: false,
      pensionFloorApplied: pensionFloorApplied,
      taxableBase: Math.floor(taxBase),
      taxBeforeCredit: taxBeforeCredit,
      childCredit: childCr,
      workTaxCredit: Math.floor(workCr),
      annualIncomeTax: annualIncomeTax,
      annualLocalTax: annualLocalTax,
      monthlyIncomeTax: monthlyIncomeTax,
      monthlyLocalTax: monthlyLocalTax,
      totalDeduction: totalDeduction,
      netMonthly: netMonthly,
      netAnnual: netAnnual,
      effectiveRate: effectiveRate
    };
  }

  DT.salary = { calc: calc, RATES: RATES, workDeduction: workDeduction, progressiveTax: progressiveTax };

  /* ---------------------------- UI ---------------------------- */
  function won(n) { return DT.won(n); }

  function render() {
    var annualEl = DT.$('#annual');
    if (!annualEl) return;
    var annualMan = DT.num(annualEl.value);
    var dependents = DT.num((DT.$('#dependents') || {}).value) || 1;
    var children = DT.num((DT.$('#children') || {}).value) || 0;
    var nontaxMan = DT.num((DT.$('#nontaxable') || {}).value) || 0;

    var r = calc({
      annualGross: annualMan * 10000,
      dependents: dependents,
      children: children,
      monthlyNontaxable: nontaxMan * 10000
    });

    var empty = annualMan <= 0;
    DT.$$('[data-salary-out]').forEach(function (el) {
      var key = el.getAttribute('data-salary-out');
      if (empty) { el.textContent = '—'; return; }
      var v = r[key];
      if (key === 'taxWithLocal') el.textContent = won(r.monthlyIncomeTax + r.monthlyLocalTax);
      else if (typeof v === 'number') {
        if (key === 'effectiveRate') el.textContent = DT.fmt(v, 1) + '%';
        else if (key === 'netAnnual' || key === 'annualGross') el.textContent = DT.fmt(Math.round(v / 10000)) + '만원';
        else el.textContent = won(v);
      }
    });

    var netEl = DT.$('#netMonthly');
    var netAnnualEl = DT.$('#netAnnualLabel');
    if (netEl) netEl.textContent = empty ? '—' : won(r.netMonthly);
    if (netAnnualEl) netAnnualEl.textContent = empty ? '연봉을 입력해 주세요' : '연 ' + won(r.netAnnual) + ' · 월 공제 ' + won(r.totalDeduction);

    var floorNote = DT.$('#salaryFloorNote');
    if (floorNote) {
      if (!empty && r.pensionFloorApplied) {
        floorNote.hidden = false;
        floorNote.innerHTML = '<strong>국민연금 하한</strong> 월 과세소득이 ' + DT.fmt(RATES.pensionMinBase) +
          '원보다 낮아 하한액을 기준으로 보험료를 계산했습니다. (2026.1~6월 40만원 / 2026.7~2027.6월 41만원) ' +
          '월 소득이 없으면 보험료도 0원입니다.';
      } else if (empty) {
        floorNote.hidden = false;
        floorNote.innerHTML = '<strong>참고</strong> 연봉이 0원이면 공제 내역도 0원입니다. 국민연금 하한은 월 소득이 있을 때만 적용됩니다.';
      } else {
        floorNote.hidden = true;
      }
    }

    var badge = DT.$('#salaryBadge');
    if (badge) {
      if (empty) { badge.textContent = '대기'; badge.className = 'badge badge-neutral'; }
      else if (r.effectiveRate < 12) { badge.textContent = '공제율 ' + DT.fmt(r.effectiveRate, 1) + '%'; badge.className = 'badge badge-good'; }
      else if (r.effectiveRate < 20) { badge.textContent = '공제율 ' + DT.fmt(r.effectiveRate, 1) + '%'; badge.className = 'badge badge-warn'; }
      else { badge.textContent = '공제율 ' + DT.fmt(r.effectiveRate, 1) + '%'; badge.className = 'badge badge-bad'; }
    }

    // 연봉별 요약 표
    var tbody = DT.$('#salaryTableBody');
    if (tbody) {
      var rows = [3000, 4000, 5000, 6000, 8000, 10000];
      tbody.innerHTML = rows.map(function (man) {
        var x = calc({ annualGross: man * 10000, dependents: 1, children: 0, monthlyNontaxable: 200000 });
        return '<tr><td>' + DT.fmt(man) + '만원</td><td>' + won(x.netMonthly) + '</td><td>' + won(x.netAnnual) + '</td><td>' + DT.fmt(x.effectiveRate, 1) + '%</td></tr>';
      }).join('');
    }
  }

  function init() {
    if (!DT.$('#annual')) return;
    DT.initMoneyInputs(document);
    DT.$$('#salaryForm input, #salaryForm select').forEach(function (el) {
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });
    var form = DT.$('#salaryForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
