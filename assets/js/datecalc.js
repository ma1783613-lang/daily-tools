/* =============================================================================
   날짜 · D-Day · 영업일 계산기 (datecalc.js)
   - 두 날짜 사이 일수 & 주말 제외 평일(영업일) 계산
   - 기준일 + N일 전/후 날짜 계산
   - D-Day 카운터
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

  var startDateEl = DT.$('#startDate');
  var endDateEl = DT.$('#endDate');
  var includeStartEl = DT.$('#includeStart');
  var diffDaysEl = DT.$('#diffDays');
  var diffWeekdaysEl = DT.$('#diffWeekdays');
  var diffWeeksEl = DT.$('#diffWeeks');
  var diffSubEl = DT.$('#diffSub');

  var baseDateEl = DT.$('#baseDate');
  var offsetDaysEl = DT.$('#offsetDays');
  var offsetDirEl = DT.$('#offsetDir');
  var offsetResultEl = DT.$('#offsetResult');
  var offsetWeekdayEl = DT.$('#offsetWeekday');
  var presetBtns = DT.$$('[data-day-preset]');

  var ddayTargetEl = DT.$('#ddayTarget');
  var ddayBadgeEl = DT.$('#ddayBadge');
  var ddaySubEl = DT.$('#ddaySub');

  function toYmd(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function parseYmd(str) {
    if (!str) return null;
    var p = str.split('-');
    if (p.length !== 3) return null;
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function formatKo(d) {
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WEEKDAYS[d.getDay()] + ')';
  }

  function calcDiff() {
    var d1 = parseYmd(startDateEl.value);
    var d2 = parseYmd(endDateEl.value);
    if (!d1 || !d2) return;

    var from = d1 <= d2 ? d1 : d2;
    var to = d1 <= d2 ? d2 : d1;
    var rawDays = Math.round((to - from) / 86400000);
    var totalDays = includeStartEl.checked ? rawDays + 1 : rawDays;

    // 주말 제외 평일 계산
    var weekdays = 0;
    var cur = new Date(from.getTime());
    if (!includeStartEl.checked) cur.setDate(cur.getDate() + 1);
    while (cur <= to) {
      var day = cur.getDay();
      if (day !== 0 && day !== 6) weekdays++;
      cur.setDate(cur.getDate() + 1);
    }

    diffDaysEl.textContent = DT.fmt(totalDays) + '일';
    diffWeekdaysEl.textContent = DT.fmt(weekdays) + '일';
    diffWeeksEl.textContent = Math.floor(totalDays / 7) + '주 ' + (totalDays % 7) + '일';
    diffSubEl.textContent = formatKo(from) + ' ~ ' + formatKo(to);
  }

  function calcOffset() {
    var base = parseYmd(baseDateEl.value);
    var n = Math.max(0, Math.round(DT.num(offsetDaysEl.value)));
    if (!base) return;
    var sign = offsetDirEl.value === 'before' ? -1 : 1;
    var res = new Date(base.getTime());
    res.setDate(res.getDate() + sign * n);
    offsetResultEl.textContent = formatKo(res);
    offsetWeekdayEl.textContent = toYmd(res) + ' · ' + (sign > 0 ? n + '일 후' : n + '일 전');
  }

  function calcDday() {
    var target = parseYmd(ddayTargetEl.value);
    if (!target) return;
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var diff = Math.round((target - today) / 86400000);
    if (diff === 0) {
      ddayBadgeEl.textContent = 'D-Day';
      ddaySubEl.textContent = '오늘이 바로 목표일입니다!';
    } else if (diff > 0) {
      ddayBadgeEl.textContent = 'D-' + DT.fmt(diff);
      ddaySubEl.textContent = formatKo(target) + '까지 ' + DT.fmt(diff) + '일 남았습니다.';
    } else {
      ddayBadgeEl.textContent = 'D+' + DT.fmt(Math.abs(diff));
      ddaySubEl.textContent = formatKo(target) + '로부터 ' + DT.fmt(Math.abs(diff)) + '일 지났습니다.';
    }
  }

  var today = new Date();
  var nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, today.getDate());
  startDateEl.value = toYmd(today);
  endDateEl.value = toYmd(nextMonth);
  baseDateEl.value = toYmd(today);
  ddayTargetEl.value = toYmd(new Date(today.getFullYear(), 11, 31));

  [startDateEl, endDateEl, includeStartEl].forEach(function (el) {
    el.addEventListener('input', calcDiff);
    el.addEventListener('change', calcDiff);
  });
  [baseDateEl, offsetDaysEl, offsetDirEl].forEach(function (el) {
    el.addEventListener('input', calcOffset);
    el.addEventListener('change', calcOffset);
  });
  ddayTargetEl.addEventListener('input', calcDday);
  ddayTargetEl.addEventListener('change', calcDday);

  presetBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      offsetDaysEl.value = btn.getAttribute('data-day-preset');
      calcOffset();
    });
  });

  calcDiff();
  calcOffset();
  calcDday();
})();
