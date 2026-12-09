/* =============================================================================
   비밀번호 생성기 & 텍스트 정리기 (textpw.js)
   - ① 랜덤 비밀번호: 길이 6~64, 문자 종류 선택, 유사문자 제외, 강도 표시
   - ② 텍스트 정리: 공백/빈 줄/중복 줄 제거, 정렬, 줄 번호, 한 번에 복사
   - 생성·정리는 모두 브라우저 안에서만 처리되며 어디에도 전송되지 않습니다.
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var LOWER = 'abcdefghijklmnopqrstuvwxyz';
  var DIGITS = '0123456789';
  var SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/';
  var AMBIGUOUS = /[il1I|LoO0`]/g;

  /* ---------- 탭 ---------- */
  function initTabs() {
    var tabs = DT.$$('[data-pw-tab]');
    if (!tabs.length) return;
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = tab.getAttribute('data-pw-tab');
        tabs.forEach(function (t) {
          var on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        DT.$$('[data-pw-panel]').forEach(function (p) {
          p.hidden = p.getAttribute('data-pw-panel') !== target;
        });
      });
    });
  }

  /* ---------- 비밀번호 ---------- */
  var lengthRange = DT.$('#pwLength');
  var lengthVal = DT.$('#pwLengthVal');
  var outInput = DT.$('#pwOut');
  var genBtn = DT.$('#pwGenBtn');
  var copyBtn = DT.$('#pwCopyBtn');
  var strengthBar = DT.$('#pwStrengthBar');
  var strengthLabel = DT.$('#pwStrengthLabel');
  var entropyLabel = DT.$('#pwEntropy');

  function randomInt(max) {
    if (max <= 0) return 0;
    if (window.crypto && window.crypto.getRandomValues) {
      var limit = Math.floor(0xFFFFFFFF / max) * max;
      var arr = new Uint32Array(1);
      var guard = 0;
      do {
        window.crypto.getRandomValues(arr);
        guard++;
      } while (arr[0] >= limit && guard < 20);
      return arr[0] % max;
    }
    return Math.floor(Math.random() * max);
  }

  function pick(str) {
    return str.charAt(randomInt(str.length));
  }

  function selectedSets() {
    var noAmb = DT.$('#pwNoAmbiguous');
    var skip = noAmb && noAmb.checked;
    function clean(s) { return skip ? s.replace(AMBIGUOUS, '') : s; }
    var sets = [];
    if (DT.$('#pwUpper') && DT.$('#pwUpper').checked) sets.push(clean(UPPER));
    if (DT.$('#pwLower') && DT.$('#pwLower').checked) sets.push(clean(LOWER));
    if (DT.$('#pwDigit') && DT.$('#pwDigit').checked) sets.push(clean(DIGITS));
    if (DT.$('#pwSymbol') && DT.$('#pwSymbol').checked) sets.push(clean(SYMBOLS));
    return sets.filter(function (s) { return s.length > 0; });
  }

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = randomInt(i + 1);
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function buildPassword() {
    var len = DT.clamp(parseInt((lengthRange && lengthRange.value) || '16', 10) || 16, 6, 64);
    var sets = selectedSets();
    if (!sets.length) {
      var lowerEl = DT.$('#pwLower');
      if (lowerEl) lowerEl.checked = true;
      sets = [LOWER];
      DT.toast('문자 종류를 하나 이상 골라 주세요. 소문자를 자동으로 켰어요.');
    }
    var pool = sets.join('');
    var chars = sets.map(function (s) { return pick(s); });
    while (chars.length < len) chars.push(pick(pool));
    return shuffle(chars).slice(0, len).join('');
  }

  function strengthOf(password) {
    if (!password) return { level: 0, label: '대기', bits: 0 };
    var poolSize = 0;
    if (/[a-z]/.test(password)) poolSize += 26;
    if (/[A-Z]/.test(password)) poolSize += 26;
    if (/[0-9]/.test(password)) poolSize += 10;
    if (/[^a-zA-Z0-9]/.test(password)) poolSize += 24;
    var bits = password.length * Math.log2(Math.max(2, poolSize));
    var level = 1;
    var label = '매우 약함';
    if (bits >= 80) { level = 4; label = '매우 강함'; }
    else if (bits >= 60) { level = 3; label = '강함'; }
    else if (bits >= 40) { level = 2; label = '보통'; }
    return { level: level, label: label, bits: bits };
  }

  function renderStrength() {
    var pw = outInput ? outInput.value : '';
    var s = strengthOf(pw);
    if (strengthLabel) {
      strengthLabel.textContent = s.label;
      strengthLabel.className = 'badge ' + (
        s.level >= 3 ? 'badge-good' : s.level === 2 ? 'badge-warn' : s.level === 1 ? 'badge-bad' : 'badge-neutral'
      );
    }
    if (strengthBar) {
      strengthBar.setAttribute('data-level', String(s.level || 0));
      var fill = strengthBar.querySelector('i');
      if (fill) fill.style.width = (s.level / 4 * 100) + '%';
    }
    if (entropyLabel) {
      entropyLabel.textContent = pw
        ? '길이 ' + pw.length + '자 · 예상 조합 강도 약 ' + Math.round(s.bits) + '비트'
        : '길이와 문자 종류를 고르면 강도가 표시됩니다.';
    }
  }

  function regenerate() {
    if (!outInput) return;
    outInput.value = buildPassword();
    renderStrength();
  }

  /* ---------- 텍스트 정리 ---------- */
  var cleanIn = DT.$('#cleanIn');
  var cleanOut = DT.$('#cleanOut');
  var cleanStats = DT.$('#cleanStats');
  var cleanCopyBtn = DT.$('#cleanCopyBtn');
  var cleanClearBtn = DT.$('#cleanClearBtn');

  function processText() {
    if (!cleanIn || !cleanOut) return;
    var raw = cleanIn.value;
    var lines = raw.split(/\r\n|\r|\n/);

    if (DT.$('#clTrim') && DT.$('#clTrim').checked) {
      lines = lines.map(function (l) { return l.trim(); });
    }
    if (DT.$('#clEmpty') && DT.$('#clEmpty').checked) {
      lines = lines.filter(function (l) { return l.trim() !== ''; });
    }
    if (DT.$('#clDedupe') && DT.$('#clDedupe').checked) {
      var seen = Object.create(null);
      lines = lines.filter(function (l) {
        var key = l;
        if (seen[key]) return false;
        seen[key] = true;
        return true;
      });
    }

    var sortMode = DT.$('#clSort') ? DT.$('#clSort').value : 'none';
    if (sortMode === 'asc') {
      lines = lines.slice().sort(function (a, b) { return a.localeCompare(b, 'ko', { numeric: true }); });
    } else if (sortMode === 'desc') {
      lines = lines.slice().sort(function (a, b) { return b.localeCompare(a, 'ko', { numeric: true }); });
    }

    if (DT.$('#clNumber') && DT.$('#clNumber').checked) {
      lines = lines.map(function (l, i) { return (i + 1) + '. ' + l; });
    }

    cleanOut.value = lines.join('\n');

    var chars = cleanOut.value.replace(/\n/g, '').length;
    if (cleanStats) {
      cleanStats.textContent = '줄 ' + lines.length + '개 · 글자 ' + DT.fmt(chars) + '자' +
        (raw.length !== cleanOut.value.length ? ' (원본 ' + DT.fmt(raw.replace(/\n/g, '').length) + '자)' : '');
    }
  }

  /* ---------- 초기화 ---------- */
  function init() {
    initTabs();

    if (lengthRange) {
      lengthRange.addEventListener('input', function () {
        if (lengthVal) lengthVal.textContent = lengthRange.value;
        regenerate();
      });
    }
    ['#pwUpper', '#pwLower', '#pwDigit', '#pwSymbol', '#pwNoAmbiguous'].forEach(function (sel) {
      var el = DT.$(sel);
      if (el) el.addEventListener('change', regenerate);
    });
    if (genBtn) genBtn.addEventListener('click', regenerate);
    if (copyBtn) copyBtn.addEventListener('click', function () {
      if (!outInput || !outInput.value) { DT.toast('먼저 비밀번호를 만들어 주세요.'); return; }
      DT.copy(outInput.value);
    });

    ['#clTrim', '#clEmpty', '#clDedupe', '#clNumber'].forEach(function (sel) {
      var el = DT.$(sel);
      if (el) el.addEventListener('change', processText);
    });
    var sortSelect = DT.$('#clSort');
    if (sortSelect) sortSelect.addEventListener('change', processText);
    if (cleanIn) cleanIn.addEventListener('input', processText);
    if (cleanCopyBtn) cleanCopyBtn.addEventListener('click', function () {
      var text = cleanOut ? cleanOut.value : '';
      if (!text) { DT.toast('복사할 내용이 없어요.'); return; }
      DT.copy(text);
    });
    if (cleanClearBtn) cleanClearBtn.addEventListener('click', function () {
      if (cleanIn) cleanIn.value = '';
      processText();
      if (cleanIn) cleanIn.focus();
    });

    if (lengthVal && lengthRange) lengthVal.textContent = lengthRange.value;
    regenerate();
    processText();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
