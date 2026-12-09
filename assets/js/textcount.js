/* =============================================================================
   글자수 세기
   - 공백 포함/제외, 단어 수, 줄 수
   - 바이트: EUC-KR(CP949) 근사 / UTF-8 정확
   - 자기소개서·SNS 글자수 제한 진행률
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  function utf8Bytes(text) {
    if (window.TextEncoder) return new TextEncoder().encode(text).length;
    var bytes = 0;
    for (var i = 0; i < text.length; i++) {
      var c = text.charCodeAt(i);
      if (c < 0x80) bytes += 1;
      else if (c < 0x800) bytes += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length) { bytes += 4; i++; }
      else bytes += 3;
    }
    return bytes;
  }

  function eucKrBytes(text) {
    var bytes = 0;
    var chars = Array.from(text);
    for (var i = 0; i < chars.length; i++) {
      var cp = chars[i].codePointAt(0);
      if (cp < 0x80) bytes += 1;
      else if (cp > 0xffff) bytes += 4;
      else bytes += 2;
    }
    return bytes;
  }

  function calc(text) {
    text = text == null ? '' : String(text);
    var chars = Array.from(text);
    var withSpace = chars.length;
    var noSpace = Array.from(text.replace(/\s/g, '')).length;
    var trimmed = text.trim();
    var words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
    var lines = text === '' ? 0 : text.split(/\r\n|\r|\n/).length;
    return {
      withSpace: withSpace,
      noSpace: noSpace,
      words: words,
      lines: lines,
      eucKr: eucKrBytes(text),
      utf8: utf8Bytes(text),
      paragraphs: trimmed ? trimmed.split(/\n\s*\n/).filter(function (p) { return p.trim(); }).length : 0
    };
  }

  DT.textCount = { calc: calc, eucKrBytes: eucKrBytes, utf8Bytes: utf8Bytes };

  function render() {
    var ta = DT.$('#textInput');
    if (!ta) return;
    var r = calc(ta.value);

    DT.$$('[data-text-out]').forEach(function (el) {
      var key = el.getAttribute('data-text-out');
      if (typeof r[key] === 'number') el.textContent = DT.fmt(r[key]);
    });

    var limitSel = DT.$('#charLimit');
    var limit = limitSel ? DT.num(limitSel.value) : 0;
    var customWrap = DT.$('#customLimitWrap');
    if (customWrap) customWrap.hidden = !(limitSel && limitSel.value === 'custom');
    if (limitSel && limitSel.value === 'custom') {
      limit = DT.num((DT.$('#customLimit') || {}).value);
    }

    var progressWrap = DT.$('#limitProgressWrap');
    var progressBar = DT.$('#limitProgress');
    var remainingEl = DT.$('#charRemaining');
    var limitTextEl = DT.$('#limitText');
    if (progressWrap) progressWrap.hidden = !limit;
    if (limit > 0) {
      var used = r.withSpace;
      var pct = Math.min(100, used / limit * 100);
      if (progressBar) {
        progressBar.style.width = pct + '%';
        var parent = progressBar.parentElement;
        if (parent) parent.classList.toggle('is-over', used > limit);
      }
      if (remainingEl) {
        var remain = limit - used;
        remainingEl.textContent = remain >= 0 ? DT.fmt(remain) + '자 남음' : DT.fmt(-remain) + '자 초과';
        remainingEl.className = remain >= 0 ? 'small muted' : 'small';
        if (remain < 0) remainingEl.style.color = 'var(--bad)';
        else remainingEl.style.color = '';
      }
      if (limitTextEl) limitTextEl.textContent = DT.fmt(used) + ' / ' + DT.fmt(limit) + '자';
    } else {
      if (remainingEl) { remainingEl.textContent = ''; remainingEl.style.color = ''; }
      if (limitTextEl) limitTextEl.textContent = '';
    }
  }

  function init() {
    var ta = DT.$('#textInput');
    if (!ta) return;
    ta.addEventListener('input', render);
    var limitSel = DT.$('#charLimit');
    if (limitSel) limitSel.addEventListener('change', render);
    var custom = DT.$('#customLimit');
    if (custom) custom.addEventListener('input', render);
    var clearBtn = DT.$('#clearText');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      ta.value = '';
      render();
      ta.focus();
    });
    var copyBtn = DT.$('#copyStats');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var r = calc(ta.value);
      DT.copy('공백 포함 ' + DT.fmt(r.withSpace) + '자 / 공백 제외 ' + DT.fmt(r.noSpace) + '자 / 단어 ' + DT.fmt(r.words) + '개 / 줄 ' + DT.fmt(r.lines) + ' / EUC-KR ' + DT.fmt(r.eucKr) + '바이트 / UTF-8 ' + DT.fmt(r.utf8) + '바이트');
    });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
