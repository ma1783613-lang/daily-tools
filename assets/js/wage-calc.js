/* =============================================================================
   시급 · 주휴수당 계산기 (wage-calc.js)
   - 시급 ↔ 월급 역산, 주 소정근로시간(일수 × 시간 또는 직접 입력)
   - 주 15시간 이상 개근 시 주휴수당 자동 계산 (주휴시간 = min(8, 주시간/5))
   - 월 환산 = (주 소정근로 + 주휴) × 4.345주
   - 공제: 세전 / 4대보험·소득세(간이) / 프리랜서 3.3%
   - 2026년 최저시급 10,320원 미달 여부 자동 표시
   - 모든 계산은 브라우저 안에서만 이루어집니다.
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var MIN_WAGE = 10320;         // 2026년 적용 최저임금 (고용노동부고시 제2025-47호)
  var MIN_WEEKS = 4.345;        // 평균 주 수
  var HOLIDAY_MIN_HOURS = 15;   // 주휴수당 발생 기준 주 소정근로시간

  var RATES = {
    pension: 0.0475,            // 국민연금 근로자 4.75% (2026)
    pensionMin: 410000,
    pensionMax: 6590000,
    health: 0.03595,            // 건강보험 근로자 3.595%
    ltcOfHealth: 0.1314,        // 장기요양 = 건보료 × 13.14%
    employment: 0.009,          // 고용보험 근로자 0.9%
    income: 0.03,               // 프리랜서 소득세 3%
    local: 0.003,               // 지방소득세 0.3%
    personalDeduction: 1500000,
    standardTaxCredit: 130000
  };

  /* ---------- 소득세 (연봉 계산기와 같은 근사식) ---------- */
  function workDeduction(gross) {
    if (gross <= 0) return 0;
    if (gross <= 5000000) return gross * 0.7;
    if (gross <= 15000000) return 3500000 + (gross - 5000000) * 0.4;
    if (gross <= 45000000) return 7500000 + (gross - 15000000) * 0.15;
    if (gross <= 100000000) return 12000000 + (gross - 45000000) * 0.05;
    return 14750000 + (gross - 100000000) * 0.02;
  }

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

  function monthlyIncomeTax(annualGross, pensionMonthly, otherInsuranceMonthly) {
    if (annualGross <= 0) return 0;
    var wd = workDeduction(annualGross);
    // 표준세액공제(13만원)는 보험료 특별소득공제를 받으면 중복 적용되지 않아 과세표준에서 빼지 않습니다.
    var taxBase = Math.max(0, annualGross - wd
      - RATES.personalDeduction
      - pensionMonthly * 12
      - otherInsuranceMonthly * 12);
    var tax = progressiveTax(taxBase);
    var credit = Math.min(tax * 0.55, annualGross <= 33000000 ? 740000 : 660000);
    var annualTax = Math.max(0, Math.floor(tax - credit));
    return Math.round(annualTax / 12);
  }

  /* ---------- 주휴 ---------- */
  function holidayHoursFor(weeklyHours) {
    if (weeklyHours < HOLIDAY_MIN_HOURS) return 0;
    return Math.min(8, weeklyHours / 5);
  }

  /* ---------- 계산 ---------- */
  function calc(opts) {
    opts = opts || {};
    var mode = opts.mode === 'monthly' ? 'monthly' : 'hourly';
    var deductMode = ['none', 'insured', 'freelance'].indexOf(opts.deduct) !== -1 ? opts.deduct : 'none';
    var weeklyHours = DT.clamp(DT.num(opts.wh), 0, 100);
    if (opts.wh == null || opts.wh === '') weeklyHours = DT.clamp(DT.num(opts.days) * DT.num(opts.hours), 0, 100);

    var includeHoliday = opts.holiday !== 0 && opts.holiday !== false;
    var eligible = weeklyHours >= HOLIDAY_MIN_HOURS && deductMode !== 'freelance';
    var holHours = (includeHoliday && eligible) ? holidayHoursFor(weeklyHours) : 0;

    var paidWeekly = weeklyHours + holHours;
    // 정부 최저임금 월 환산과 같도록 주 단위 유급시간 × 4.345주를 정수로 반올림합니다(주 48시간 → 209시간).
    var monthlyHours = Math.round(paidWeekly * MIN_WEEKS);

    var monthlyInput = DT.num(opts.monthly);
    var hourlyInput = DT.num(opts.hourly);

    var hourly = 0;
    var gross = 0;
    if (mode === 'monthly') {
      hourly = monthlyHours > 0 ? monthlyInput / monthlyHours : 0;
      gross = Math.round(monthlyInput);
    } else {
      hourly = hourlyInput;
      gross = Math.round(hourly * monthlyHours);
    }

    var holidayWeekly = Math.round(hourly * holHours);
    var holidayMonthly = Math.round(hourly * holHours * MIN_WEEKS);
    var weeklyPay = Math.round(hourly * paidWeekly);

    // 4대보험 (근로자 부담)
    // 국민연금은 신고 소득이 하한(41만원)보다 적어도 하한액 기준으로 부과합니다. 연봉 계산기와 같은 규칙입니다.
    var pensionBase = gross > 0 ? DT.clamp(DT.floorTo(gross, 1000), RATES.pensionMin, RATES.pensionMax) : 0;
    var pension = gross > 0 ? DT.floorTo(pensionBase * RATES.pension, 10) : 0;
    var health = Math.floor(gross * RATES.health);
    var ltc = Math.floor(health * RATES.ltcOfHealth);
    var employment = Math.floor(gross * RATES.employment);
    var insuranceTotal = pension + health + ltc + employment;

    var incomeTax = deductMode === 'insured'
      ? monthlyIncomeTax(gross * 12, pension, health + ltc + employment)
      : 0;

    var freelanceTax = deductMode === 'freelance' ? Math.floor(gross * (RATES.income + RATES.local)) : 0;

    var deduct = deductMode === 'insured' ? insuranceTotal + incomeTax
      : deductMode === 'freelance' ? freelanceTax
        : 0;
    var net = Math.max(0, gross - deduct);

    var deductLabel = deductMode === 'insured' ? '4대보험 + 소득세'
      : deductMode === 'freelance' ? '프리랜서 3.3%'
        : '세전';

    return {
      mode: mode,
      deductMode: deductMode,
      deductLabel: deductLabel,
      weeklyHours: weeklyHours,
      holidayHours: holHours,
      holidayEligible: eligible,
      paidWeekly: paidWeekly,
      monthlyHours: monthlyHours,
      hourly: hourly,
      gross: gross,
      monthlyGross: gross,
      holidayWeekly: holidayWeekly,
      holidayMonthly: holidayMonthly,
      weeklyPay: weeklyPay,
      pension: pension,
      pensionBase: pensionBase,
      pensionFloorApplied: gross > 0 && DT.floorTo(gross, 1000) < RATES.pensionMin,
      health: health,
      ltc: ltc,
      employment: employment,
      insuranceTotal: insuranceTotal,
      incomeTax: incomeTax,
      freelanceTax: freelanceTax,
      deduct: deduct,
      net: net,
      aboveMin: hourly + 0.001 >= MIN_WAGE,
      shortfallHourly: Math.max(0, MIN_WAGE - hourly),
      shortfallMonthly: Math.max(0, MIN_WAGE * monthlyHours - gross)
    };
  }

  DT.wage = { calc: calc, MIN_WAGE: MIN_WAGE, holidayHoursFor: holidayHoursFor };

  /* ---------- UI ---------- */
  function byId(id) { return document.getElementById(id); }
  function setText(id, text) { var el = byId(id); if (el) el.textContent = text; }

  function readForm() {
    return {
      mode: (DT.$('input[name="wageMode"]:checked') || {}).value || 'hourly',
      hourly: DT.num((byId('hourly') || {}).value),
      monthly: DT.num((byId('monthlyPay') || {}).value),
      days: DT.num((byId('workDays') || {}).value),
      hours: DT.num((byId('hoursPerDay') || {}).value),
      wh: DT.num((byId('weeklyHours') || {}).value),
      holiday: byId('holidayToggle') && byId('holidayToggle').checked ? 1 : 0,
      deduct: (DT.$('input[name="deductMode"]:checked') || {}).value || 'none'
    };
  }

  function syncModeUI() {
    var mode = (DT.$('input[name="wageMode"]:checked') || {}).value || 'hourly';
    var hWrap = byId('hourlyWrap');
    var mWrap = byId('monthlyWrap');
    if (hWrap) hWrap.hidden = mode !== 'hourly';
    if (mWrap) mWrap.hidden = mode !== 'monthly';
  }

  function row(label, value, cls) {
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td><td>' + value + '</td></tr>';
  }

  function render() {
    var hero = byId('wageNet');
    if (!hero) return;
    var f = readForm();
    var r = calc(f);
    var empty = !(r.gross > 0);

    /* 요약 */
    setText('wageNet', empty ? '—' : DT.won(r.net));
    setText('wageNetSub', empty
      ? (f.mode === 'monthly' ? '월급을 입력해 주세요' : '시급을 입력해 주세요')
      : '월 급여 세전 ' + DT.won(r.gross) + ' · 공제 ' + DT.won(r.deduct));

    setText('wageMonthlyHours', empty ? '—' : DT.fmt(r.monthlyHours) + '시간');
    setText('wageGross', empty ? '—' : DT.won(r.gross));
    setText('wageHoliday', empty ? '—' : (r.holidayMonthly > 0 ? DT.won(r.holidayMonthly) : '없음'));
    setText('wageDeduct', empty ? '—' : DT.won(r.deduct));
    setText('wageHourlyOut', empty ? '—' : DT.won(r.hourly));
    setText('wageWeeklyPayOut', empty ? '—' : DT.won(r.weeklyPay));

    /* 최저시급 배지 */
    var badge = byId('wageBadge');
    if (badge) {
      if (empty) {
        badge.textContent = '대기';
        badge.className = 'badge badge-neutral';
      } else if (r.aboveMin) {
        badge.textContent = '최저시급 이상';
        badge.className = 'badge badge-good';
      } else {
        badge.textContent = '최저시급 미달';
        badge.className = 'badge badge-bad';
      }
    }

    /* 주휴 안내 */
    var holNote = byId('holidayNote');
    if (holNote) {
      if (empty) {
        holNote.hidden = true;
      } else if (r.deductMode === 'freelance') {
        holNote.hidden = false;
        holNote.innerHTML = '<strong>프리랜서(3.3%)</strong>는 근로자가 아니어서 주휴수당이 발생하지 않습니다. 주휴 없이 계산했습니다.';
      } else if (r.weeklyHours < HOLIDAY_MIN_HOURS) {
        holNote.hidden = false;
        holNote.innerHTML = '<strong>주 ' + DT.fmt(r.weeklyHours, r.weeklyHours % 1 ? 1 : 0) + '시간</strong>은 주 15시간 미만이라 주휴수당이 발생하지 않습니다.';
      } else if (!f.holiday) {
        holNote.hidden = false;
        holNote.innerHTML = '주휴수당 포함을 꺼 두어 주휴 없이 계산했습니다. (주 15시간 이상이면 받을 수 있는 수당입니다)';
      } else {
        holNote.hidden = true;
      }
    }

    /* 최저임금 경고 */
    var warn = byId('wageMinWarn');
    if (warn) {
      if (!empty && !r.aboveMin) {
        warn.hidden = false;
        warn.innerHTML = '<strong>2026년 최저시급 ' + DT.fmt(MIN_WAGE) + '원보다 ' +
          DT.won(r.shortfallHourly) + ' 낮습니다.</strong> 같은 근무시간 기준으로 월 약 ' +
          DT.won(r.shortfallMonthly) + '을 더 받아야 최저임금을 충족합니다. (최저임금은 수습·도급 등 예외가 있을 수 있습니다)';
      } else {
        warn.hidden = true;
      }
    }

    /* 국민연금 하한 안내 */
    var penNote = byId('wagePensionNote');
    if (penNote) {
      if (!empty && r.deductMode === 'insured' && r.pensionFloorApplied) {
        penNote.hidden = false;
        penNote.innerHTML = '<strong>국민연금 하한</strong> 월 소득이 ' + DT.fmt(RATES.pensionMin) +
          '원보다 낮아 하한액을 기준으로 보험료를 계산했습니다. (2026.1~6월 40만원 / 2026.7~2027.6월 41만원)';
      } else {
        penNote.hidden = true;
      }
    }

    /* 상세 표 */
    var body = byId('wageDeductBody');
    if (!body) return;
    if (empty) {
      body.innerHTML = '<tr><td colspan="2" class="center muted">시급(또는 월급)을 입력하면 바로 계산됩니다.</td></tr>';
      return;
    }

    var rows = '';
    rows += row('시급', DT.won(r.hourly));
    rows += row('주 소정근로시간', DT.fmt(r.weeklyHours, r.weeklyHours % 1 ? 1 : 0) + '시간');
    rows += row('주휴시간 (주 1회)', r.holidayHours > 0 ? DT.fmt(r.holidayHours, 1) + '시간' : '없음');
    rows += row('주급 (주휴 포함)', DT.won(r.weeklyPay));
    rows += row('월 환산시간 (× ' + MIN_WEEKS + '주 반올림)', DT.fmt(r.monthlyHours) + '시간');
    rows += row('<strong>월 급여 (세전)</strong>', '<strong>' + DT.won(r.gross) + '</strong>');

    if (r.deductMode === 'insured') {
      rows += row('국민연금 (4.75%)', '-' + DT.won(r.pension));
      rows += row('건강보험 (3.595%)', '-' + DT.won(r.health));
      rows += row('장기요양 (건보의 13.14%)', '-' + DT.won(r.ltc));
      rows += row('고용보험 (0.9%)', '-' + DT.won(r.employment));
      rows += row('소득세 (간이)', '-' + DT.won(r.incomeTax));
    } else if (r.deductMode === 'freelance') {
      rows += row('사업소득세 (3%)', '-' + DT.won(Math.floor(r.gross * RATES.income)));
      rows += row('지방소득세 (0.3%)', '-' + DT.won(r.freelanceTax - Math.floor(r.gross * RATES.income)));
    } else {
      rows += row('공제', '없음 (세전 금액)');
    }

    rows += row('공제 합계', r.deduct > 0 ? '-' + DT.won(r.deduct) : '0원');
    rows += row('<strong>예상 실수령액</strong>', '<strong>' + DT.won(r.net) + '</strong>', 'is-total');
    body.innerHTML = rows;

    /* 역산 팁 */
    var tip = byId('wageTip');
    if (tip) {
      var minMonthly = Math.round(MIN_WAGE * r.monthlyHours);
      tip.innerHTML = '이 조건의 월 환산시간은 <strong>' + DT.fmt(r.monthlyHours) + '시간</strong>입니다. ' +
        '월급을 시급으로 바꾸려면 <code>월급 ÷ ' + DT.fmt(r.monthlyHours) + '</code> = <strong>' + DT.won(r.hourly) + '</strong>. ' +
        '같은 시간으로 최저시급을 받으면 월 <strong>' + DT.won(minMonthly) + '</strong>입니다.';
    }
  }

  /* 주 소정근로시간 자동 채우기 */
  function syncWeeklyHours() {
    var days = DT.num((byId('workDays') || {}).value);
    var hours = DT.num((byId('hoursPerDay') || {}).value);
    var wh = byId('weeklyHours');
    if (!wh) return;
    wh.value = String(Math.round(days * hours * 10) / 10);
  }

  function init() {
    if (!byId('wageNet')) return;
    DT.initMoneyInputs(document);

    DT.$$('input[name="wageMode"]').forEach(function (el) {
      el.addEventListener('change', function () {
        syncModeUI();
        render();
      });
    });
    DT.$$('input[name="deductMode"]').forEach(function (el) {
      el.addEventListener('change', render);
    });

    ['workDays', 'hoursPerDay'].forEach(function (id) {
      var el = byId(id);
      if (!el) return;
      el.addEventListener('input', function () {
        syncWeeklyHours();
        render();
      });
      el.addEventListener('change', function () {
        syncWeeklyHours();
        render();
      });
    });

    ['hourly', 'monthlyPay', 'weeklyHours'].forEach(function (id) {
      var el = byId(id);
      if (!el) return;
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });

    var hol = byId('holidayToggle');
    if (hol) hol.addEventListener('change', render);

    var form = byId('wageForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); render(); });

    syncModeUI();
    var wh = byId('weeklyHours');
    if (wh && !DT.num(wh.value)) syncWeeklyHours();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
