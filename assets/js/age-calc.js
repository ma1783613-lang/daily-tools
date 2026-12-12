/* =============================================================================
   만 나이 계산기 (age-calc.js)
   - 만 나이(민법 제158조·행정기본법 제7조의2) / 연 나이 / 세는 나이
   - 다음 생일 D-day, 1세 미만 개월수, 2월 29일생 평년 처리(3월 1일)
   - 2026년 출생연도별 표, 연 나이를 쓰는 법령(청소년보호법·병역법) 안내
   - 모든 계산은 브라우저 안에서만 이루어집니다.
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var DAY = 86400000;

  /* ---------------------------- 날짜 도우미 ---------------------------- */
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

  function parseYmd(str) {
    if (!str) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str));
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var date = new Date(y, mo - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
    return date;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toYmd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function formatKo(d) {
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WEEKDAYS[d.getDay()] + ')';
  }
  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  function daysBetween(a, b) { return Math.round((b.getTime() - a.getTime()) / DAY); }

  function addMonths(d, months) {
    var y = d.getFullYear();
    var m = d.getMonth() + months;
    var day = d.getDate();
    var last = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(day, last));
  }

  // 해당 연도의 '생일'. 2월 29일생이 평년을 만나면 3월 1일이 된다(민법 제160조 제3항).
  function birthdayIn(year, birth) {
    var mo = birth.getMonth();
    var d = birth.getDate();
    if (mo === 1 && d === 29 && !isLeap(year)) return new Date(year, 2, 1);
    return new Date(year, mo, d);
  }

  /* ---------------------------- 계산 ---------------------------- */
  function calc(birthDate, baseDate) {
    var birth = (birthDate instanceof Date) ? birthDate : parseYmd(birthDate);
    var base = (baseDate instanceof Date) ? baseDate : parseYmd(baseDate);
    if (!birth || !base) return { ok: false, reason: 'invalid-date' };
    if (birth > base) return { ok: false, reason: 'birth-after-base' };

    var birthYear = birth.getFullYear();
    var baseYear = base.getFullYear();

    // 만 나이
    var birthday = birthdayIn(baseYear, birth);
    var age = baseYear - birthYear;
    if (base < birthday) age -= 1;
    if (age < 0) age = 0;

    // 연 나이 / 세는 나이
    var yearAge = baseYear - birthYear;
    var countingAge = yearAge + 1;

    // 다음 생일 (오늘이 생일이면 오늘)
    var next = birthdayIn(baseYear, birth);
    if (next < base && !sameDay(next, base)) next = birthdayIn(baseYear + 1, birth);
    var dday = daysBetween(base, next);

    // 생일이 지났는지
    var passed = sameDay(birthday, base) ? true : (base > birthday);

    // 1세 미만 개월수
    var monthsInfo = null;
    if (age === 0) {
      var months = (baseYear - birthYear) * 12 + (base.getMonth() - birth.getMonth());
      var anchor = addMonths(birth, months);
      if (anchor > base) { months -= 1; anchor = addMonths(birth, months); }
      monthsInfo = { months: Math.max(0, months), days: Math.max(0, daysBetween(anchor, base)) };
    }

    // 지난 생일로부터 지난 개월 수(보험나이 참고)
    var lastBirthday = birthdayIn(baseYear, birth);
    if (lastBirthday > base) lastBirthday = birthdayIn(baseYear - 1, birth);
    var monthsSinceBirthday = (base.getFullYear() - lastBirthday.getFullYear()) * 12 + (base.getMonth() - lastBirthday.getMonth());
    if (base.getDate() < lastBirthday.getDate()) monthsSinceBirthday -= 1;
    if (monthsSinceBirthday < 0) monthsSinceBirthday = 0;

    return {
      ok: true,
      birth: birth,
      base: base,
      age: age,
      yearAge: yearAge,
      countingAge: countingAge,
      birthday: birthday,
      nextBirthday: next,
      dday: dday,
      passed: passed,
      isBirthdayToday: sameDay(next, base),
      months: monthsInfo,
      leapDay: birth.getMonth() === 1 && birth.getDate() === 29,
      monthsSinceBirthday: monthsSinceBirthday,
      insuranceAge: age + (monthsSinceBirthday >= 6 ? 1 : 0)
    };
  }

  DT.age = { calc: calc, isLeap: isLeap, parseYmd: parseYmd, birthdayIn: birthdayIn, toYmd: toYmd, formatKo: formatKo };

  /* ---------------------------- 화면 ---------------------------- */
  function el(id) { return document.getElementById(id); }
  function setText(id, text) { var e = el(id); if (e) e.textContent = text; }

  function clearOut() {
    ['ageHeroValue', 'ageCalendarOut', 'ageCountingOut', 'ageDdayOut', 'ageNextOut', 'ageMonthsOut', 'ageInsuranceOut', 'ageLineOut']
      .forEach(function (id) { setText(id, '—'); });
  }

  function render() {
    var birthEl = el('ageBirth');
    var baseEl = el('ageBase');
    if (!birthEl || !baseEl) return;

    var birthStr = birthEl.value;
    var baseStr = baseEl.value;
    var leapNote = el('ageLeapNote');
    if (leapNote) leapNote.hidden = true;

    if (!birthStr) {
      setText('ageHeroLabel', '만 나이');
      setText('ageHeroValue', '—');
      setText('ageHeroSub', '생년월일을 입력해 주세요');
      clearOut();
      highlightRow(null);
      return;
    }

    var r = calc(birthStr, baseStr);
    if (!r.ok) {
      setText('ageHeroLabel', '만 나이');
      setText('ageHeroValue', '—');
      setText('ageHeroSub', r.reason === 'birth-after-base'
        ? '기준일이 생년월일보다 빠릅니다. 기준일을 확인해 주세요'
        : '생년월일을 정확히 입력해 주세요');
      clearOut();
      highlightRow(null);
      return;
    }

    setText('ageHeroLabel', '만 나이 (민법 제158조)');
    setText('ageHeroValue', '만 ' + DT.fmt(r.age) + '세');
    setText('ageHeroSub', r.isBirthdayToday
      ? '오늘이 생일입니다. 만 ' + DT.fmt(r.age) + '세가 되었습니다 🎉'
      : (r.passed
        ? formatKo(r.base) + ' 기준 · 생일이 지나 만 ' + DT.fmt(r.age) + '세'
        : formatKo(r.base) + ' 기준 · 생일 전이라 만 ' + DT.fmt(r.age) + '세'));

    setText('ageCalendarOut', DT.fmt(r.yearAge) + '세');
    setText('ageCountingOut', DT.fmt(r.countingAge) + '세');
    setText('ageNextOut', formatKo(r.nextBirthday));
    setText('ageDdayOut', r.dday === 0 ? 'D-Day (오늘)' : 'D-' + DT.fmt(r.dday));
    setText('ageMonthsOut', r.months
      ? DT.fmt(r.months.months) + '개월 ' + DT.fmt(r.months.days) + '일'
      : '—');
    setText('ageInsuranceOut', DT.fmt(r.insuranceAge) + '세');

    var birthLabel = r.birth.getFullYear() + '.' + (r.birth.getMonth() + 1) + '.' + r.birth.getDate();
    var calcExpr = r.base.getFullYear() + ' − ' + r.birth.getFullYear() + (r.passed ? '' : ' − 1');
    setText('ageLineOut', '만 나이 = ' + calcExpr + ' = ' + DT.fmt(r.age) + '세 · 연 나이 = ' +
      r.base.getFullYear() + ' − ' + r.birth.getFullYear() + ' = ' + DT.fmt(r.yearAge) + '세');

    if (leapNote) {
      if (r.leapDay) {
        leapNote.hidden = false;
        leapNote.textContent = '2월 29일생입니다. 윤년에는 2월 29일에, 평년에는 3월 1일에 만 나이가 한 살 늘어납니다(민법 제158조·제160조 제3항).';
      } else {
        leapNote.hidden = true;
      }
    }

    highlightRow(r.birth.getFullYear(), birthLabel);
  }

  function highlightRow(year, birthLabel) {
    var body = el('ageTableBody');
    if (!body) return;
    DT.$$('tr', body).forEach(function (tr) {
      tr.classList.toggle('is-current', year != null && tr.getAttribute('data-year') === String(year));
    });
    var cap = el('ageTableCaption');
    if (cap) {
      cap.textContent = birthLabel
        ? '2026년 기준 출생연도별 만 나이 (내 출생연도 ' + birthLabel + ' 표시)'
        : '2026년 기준 출생연도별 만 나이';
    }
  }

  function buildTable() {
    var body = el('ageTableBody');
    if (!body) return;
    var rows = [];
    for (var y = 2025; y >= 1940; y--) {
      var before = 2026 - y - 1;   // 2026년 생일 전
      var after = 2026 - y;        // 2026년 생일 후
      var counting = after + 1;
      rows.push(
        '<tr data-year="' + y + '"><td>' + y + '년</td>' +
        '<td>' + (before < 0 ? '—' : '만 ' + DT.fmt(before) + '세') + '</td>' +
        '<td>만 ' + DT.fmt(after) + '세</td>' +
        '<td>' + DT.fmt(counting) + '세</td></tr>'
      );
    }
    body.innerHTML = rows.join('');
    highlightRow(null);
  }

  function init() {
    var birthEl = el('ageBirth');
    if (!birthEl) return;

    var baseEl = el('ageBase');
    if (baseEl && !baseEl.value) {
      baseEl.value = toYmd(new Date());
    }

    [birthEl, baseEl].forEach(function (input) {
      if (!input) return;
      input.addEventListener('input', render);
      input.addEventListener('change', render);
    });

    var todayBtn = el('ageTodayBtn');
    if (todayBtn) {
      todayBtn.addEventListener('click', function () {
        if (!baseEl) return;
        baseEl.value = toYmd(new Date());
        render();
        DT.toast('기준일을 오늘로 바꿨어요');
      });
    }

    buildTable();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
