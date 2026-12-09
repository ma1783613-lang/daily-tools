/* =============================================================================
   퇴직금 · 실업급여 계산기 (severancecalc.js)
   - ① 퇴직금: 재직일수 · 3개월 임금 · 상여/연차수당 → 1일 평균임금 → 세전 퇴직금
   - ② 실업급여: 나이 · 고용보험 가입기간 · 3개월 평균월급 → 소정급여일수 · 1일 구직급여 · 총액
   - 100% 브라우저 내 계산 (2026년 기준 상한 68,100원 / 하한 66,048원)
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  /* ---------- 기준값 (2026.1.1 이후 이직자) ---------- */
  var CAP_DAILY = 68100;        // 1일 구직급여 상한 = 기초일액 상한 113,500원 × 60%
  var CAP_BASE = 113500;        // 급여기초임금일액 상한
  var FLOOR_DAILY = 66048;      // 하한 = 2026 최저임금 10,320원 × 8시간 × 80%
  var MIN_WAGE_HOURLY = 10320;
  var DAYS_PER_MONTH = 365 / 12;

  var BENEFIT_DAYS = {
    under50: { lt1: 120, '1to3': 150, '3to5': 180, '5to10': 210, ge10: 240 },
    over50: { lt1: 120, '1to3': 180, '3to5': 210, '5to10': 240, ge10: 270 }
  };

  /* ---------- DOM ---------- */
  var hireDate = DT.$('#hireDate');
  var leaveDate = DT.$('#leaveDate');
  var workDays = DT.$('#workDays');
  var wageSum = DT.$('#wageSum');
  var annualBonus = DT.$('#annualBonus');
  var annualLeave = DT.$('#annualLeave');

  var sevHero = DT.$('#sevHero');
  var sevSub = DT.$('#sevSub');
  var sevDaysOut = DT.$('#sevDays');
  var sevPeriodDaysOut = DT.$('#sevPeriodDays');
  var sevWageTotalOut = DT.$('#sevWageTotal');
  var sevAvgDailyOut = DT.$('#sevAvgDaily');
  var sevAvgMonthOut = DT.$('#sevAvgMonth');
  var sevYearBadge = DT.$('#sevYearBadge');
  var sevWarn = DT.$('#sevWarn');
  var sevCopyBtn = DT.$('#sevCopyBtn');

  var avgMonthly = DT.$('#avgMonthly');
  var insuredPeriod = DT.$('#insuredPeriod');
  var unHero = DT.$('#unHero');
  var unSub = DT.$('#unSub');
  var unDaysOut = DT.$('#unDays');
  var unDailyOut = DT.$('#unDaily');
  var unBaseOut = DT.$('#unBase');
  var unRawOut = DT.$('#unRaw');
  var unCapOut = DT.$('#unCap');
  var unMonthsOut = DT.$('#unMonths');
  var unCopyBtn = DT.$('#unCopyBtn');
  var unTableBody = DT.$('#unTableBody');

  if (!hireDate || !unHero) return;

  var lastSev = null;
  var lastUn = null;

  /* ---------- 날짜 도우미 ---------- */
  function parseDate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!m) return null;
    var d = new Date(Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)));
    return isNaN(d.getTime()) ? null : d;
  }

  function dayDiff(from, to) {
    return Math.round((to.getTime() - from.getTime()) / 86400000);
  }

  function addMonths(date, months) {
    var y = date.getUTCFullYear();
    var m = date.getUTCMonth() + months;
    var day = date.getUTCDate();
    var lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(day, lastDay)));
  }

  function ymdText(from, to) {
    var y = to.getUTCFullYear() - from.getUTCFullYear();
    var m = to.getUTCMonth() - from.getUTCMonth();
    var d = to.getUTCDate() - from.getUTCDate();
    if (d < 0) {
      m--;
      var prevMonthLast = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), 0)).getUTCDate();
      d += prevMonthLast;
    }
    if (m < 0) { y--; m += 12; }
    var parts = [];
    if (y > 0) parts.push(y + '년');
    if (m > 0) parts.push(m + '개월');
    if (d > 0 || !parts.length) parts.push(d + '일');
    return parts.join(' ');
  }

  /* ---------- ① 퇴직금 ---------- */
  function calcSeverance() {
    var hire = parseDate(hireDate.value);
    var leave = parseDate(leaveDate.value);

    // 날짜가 바뀌면 재직일수를 자동으로 채웁니다.
    var autoDays = null;
    if (hire && leave && dayDiff(hire, leave) >= 0) {
      autoDays = dayDiff(hire, leave) + 1; // 입사일 포함
    }

    var days = DT.int(workDays.value);
    if ((!days || isNaN(days)) && autoDays != null) days = autoDays;

    if (hire && leave && dayDiff(hire, leave) < 0) {
      lastSev = null;
      sevHero.textContent = '—';
      sevSub.textContent = '퇴사일이 입사일보다 앞서면 계산할 수 없습니다.';
      sevDaysOut.textContent = '—';
      sevPeriodDaysOut.textContent = '—';
      sevWageTotalOut.textContent = '—';
      sevAvgDailyOut.textContent = '—';
      sevAvgMonthOut.textContent = '—';
      sevYearBadge.textContent = '—';
      sevWarn.hidden = false;
      sevWarn.innerHTML = '<strong>퇴사일이 입사일보다 앞섭니다.</strong> 두 날짜를 다시 확인해 주세요.';
      return;
    }

    var wage3 = DT.num(wageSum.value);
    var bonus = DT.num(annualBonus.value);
    var leaveAllow = DT.num(annualLeave.value);

    var periodDays = 91;
    if (leave) {
      var periodStart = addMonths(leave, -3);
      periodDays = dayDiff(periodStart, leave);
    }

    var bonusPortion = (bonus + leaveAllow) * 3 / 12;
    var wageTotal = wage3 + bonusPortion;
    var avgDaily = periodDays > 0 ? wageTotal / periodDays : 0;
    var severance = Math.floor(avgDaily * 30 * (days / 365));

    lastSev = {
      days: days,
      periodDays: periodDays,
      wageTotal: Math.round(wageTotal),
      avgDaily: Math.round(avgDaily),
      severance: severance
    };

    if (days <= 0 || avgDaily <= 0) {
      sevHero.textContent = '—';
      sevSub.textContent = '입사일·퇴사일과 급여를 입력하면 바로 계산됩니다.';
      sevDaysOut.textContent = '—';
      sevPeriodDaysOut.textContent = '—';
      sevWageTotalOut.textContent = '—';
      sevAvgDailyOut.textContent = '—';
      sevAvgMonthOut.textContent = '—';
      sevYearBadge.textContent = '—';
      sevWarn.hidden = true;
      return;
    }

    sevHero.textContent = DT.fmt(severance) + '원';
    sevSub.textContent = '1일 평균임금 ' + DT.fmt(Math.round(avgDaily)) + '원 × 30일 × ' + DT.fmt(days) + '일 ÷ 365일';

    sevDaysOut.textContent = DT.fmt(days) + '일';
    sevDaysOut.innerHTML = DT.fmt(days) + '일 <small>' + (hire && leave && days === autoDays ? ymdText(hire, leave) : '직접 입력') + '</small>';
    sevPeriodDaysOut.textContent = DT.fmt(periodDays) + '일';
    sevWageTotalOut.textContent = DT.won(wageTotal);
    sevAvgDailyOut.textContent = DT.won(Math.round(avgDaily));
    sevAvgMonthOut.textContent = DT.won(Math.round(avgDaily * DAYS_PER_MONTH));

    var underYear = days < 365;
    sevYearBadge.innerHTML = underYear
      ? '<span class="badge badge-warn">1년 미만</span>'
      : '<span class="badge badge-good">1년 이상</span>';

    if (underYear) {
      sevWarn.hidden = false;
      sevWarn.innerHTML = '<strong>1년 미만</strong> 재직이면 법정 퇴직금(근로자퇴직급여보장법)은 발생하지 않습니다. 위 금액은 근로계약·사내 규정에 별도 퇴직금이 있을 때의 참고값입니다.';
    } else {
      sevWarn.hidden = true;
      sevWarn.textContent = '';
    }
  }

  /* ---------- ② 실업급여 ---------- */
  function currentAgeGroup() {
    var el = document.querySelector('input[name="ageGroup"]:checked');
    return el ? el.value : 'under50';
  }

  function highlightTable(ageGroup, period) {
    if (!unTableBody) return;
    DT.$$('tr', unTableBody).forEach(function (tr) {
      var on = tr.getAttribute('data-row') === period;
      tr.style.background = on ? 'var(--brand-soft)' : '';
      tr.style.fontWeight = on ? '800' : '';
    });
  }

  function calcUnemployment() {
    var ageGroup = currentAgeGroup();
    var period = insuredPeriod.value;
    var monthly = DT.num(avgMonthly.value);

    var days = (BENEFIT_DAYS[ageGroup] && BENEFIT_DAYS[ageGroup][period]) || 0;
    highlightTable(ageGroup, period);

    if (monthly <= 0 || !days) {
      unHero.textContent = '—';
      unSub.textContent = '월급과 가입기간을 넣으면 바로 계산됩니다.';
      unDaysOut.textContent = days ? days + '일' : '—';
      unDailyOut.textContent = '—';
      unBaseOut.textContent = '—';
      unRawOut.textContent = '—';
      unCapOut.textContent = '—';
      unMonthsOut.textContent = '—';
      return;
    }

    var baseDaily = monthly * 12 / 365;            // 월평균임금 → 1일 평균임금
    var cappedBase = Math.min(baseDaily, CAP_BASE);
    var raw = cappedBase * 0.6;
    var daily = Math.max(raw, FLOOR_DAILY);
    daily = Math.min(daily, CAP_DAILY);
    daily = Math.floor(daily);

    var total = daily * days;
    lastUn = {
      ageGroup: ageGroup,
      period: period,
      days: days,
      baseDaily: Math.round(baseDaily),
      raw: Math.round(raw),
      daily: daily,
      total: total
    };

    unHero.textContent = DT.fmt(total) + '원';
    unSub.textContent = '1일 ' + DT.fmt(daily) + '원 × ' + days + '일';

    unDaysOut.textContent = days + '일';
    unDailyOut.textContent = DT.won(daily) + ' ';
    unBaseOut.textContent = DT.won(Math.round(baseDaily));
    unRawOut.textContent = DT.won(raw);

    var capText = '적용 없음';
    var capClass = 'badge badge-neutral';
    if (baseDaily > CAP_BASE) capText = '상한 적용';
    else if (raw < FLOOR_DAILY) capText = '하한 적용';
    if (baseDaily > CAP_BASE) capClass = 'badge badge-warn';
    else if (raw < FLOOR_DAILY) capClass = 'badge badge-neutral';
    else capClass = 'badge badge-good';
    unCapOut.innerHTML = '<span class="' + capClass + '">' + capText + '</span>';

    var months = days / 30.4167;
    unMonthsOut.textContent = '약 ' + DT.fmt(months, 1) + '개월';
  }

  /* ---------- 복사 ---------- */
  function copyText(text) {
    if (!text) { DT.toast('먼저 값을 입력해 주세요.'); return; }
    DT.copy(text);
  }

  /* ---------- 이벤트 ---------- */
  var tabButtons = DT.$$('[data-sev-tab]');
  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-sev-tab');
      tabButtons.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      DT.$$('[data-sev-panel]').forEach(function (panel) {
        panel.hidden = panel.getAttribute('data-sev-panel') !== key;
      });
    });
  });

  function syncDaysFromDates() {
    var hire = parseDate(hireDate.value);
    var leave = parseDate(leaveDate.value);
    if (hire && leave && dayDiff(hire, leave) >= 0) {
      workDays.value = DT.fmt(dayDiff(hire, leave) + 1);
    }
    calcSeverance();
  }

  [hireDate, leaveDate].forEach(function (el) {
    el.addEventListener('change', syncDaysFromDates);
    el.addEventListener('input', syncDaysFromDates);
  });
  [workDays, wageSum, annualBonus, annualLeave].forEach(function (el) {
    el.addEventListener('input', calcSeverance);
    el.addEventListener('change', calcSeverance);
  });

  [avgMonthly].forEach(function (el) {
    el.addEventListener('input', calcUnemployment);
    el.addEventListener('change', calcUnemployment);
  });
  insuredPeriod.addEventListener('change', calcUnemployment);
  DT.$$('input[name="ageGroup"]').forEach(function (el) {
    el.addEventListener('change', calcUnemployment);
  });

  sevCopyBtn.addEventListener('click', function () {
    if (!lastSev) { copyText(''); return; }
    copyText(
      '[퇴직금 모의계산] ' + hireDate.value + ' ~ ' + leaveDate.value + '\n' +
      '재직일수: ' + DT.fmt(lastSev.days) + '일\n' +
      '3개월 총일수: ' + lastSev.periodDays + '일\n' +
      '3개월 임금 총액: ' + DT.won(lastSev.wageTotal) + '\n' +
      '1일 평균임금: ' + DT.won(lastSev.avgDaily) + '\n' +
      '예상 퇴직금(세전): ' + DT.won(lastSev.severance)
    );
  });

  unCopyBtn.addEventListener('click', function () {
    if (!lastUn) { copyText(''); return; }
    copyText(
      '[실업급여 모의계산] ' + (lastUn.ageGroup === 'over50' ? '만 50세 이상' : '만 50세 미만') + ' · ' +
      insuredPeriod.options[insuredPeriod.selectedIndex].text + '\n' +
      '소정급여일수: ' + lastUn.days + '일\n' +
      '1일 구직급여액: ' + DT.won(lastUn.daily) + '\n' +
      '예상 총 수령액(세전): ' + DT.won(lastUn.total)
    );
  });

  calcSeverance();
  calcUnemployment();
})();
