/* =============================================================================
   데일리툴즈 공통 스크립트
   - 다크모드, 숫자 입력 콤마, 토스트, 광고 슬롯 로더
   - 모든 계산은 브라우저 안에서만 이루어집니다.
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT = window.DT || {};

  /* ---------- 선택자 ---------- */
  DT.$ = function (sel, root) { return (root || document).querySelector(sel); };
  DT.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- 숫자 ---------- */
  DT.num = function (v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  };
  DT.int = function (v) { return Math.round(DT.num(v)); };
  DT.fmt = function (n, digits) {
    n = Number(n);
    if (!isFinite(n)) n = 0;
    return n.toLocaleString('ko-KR', {
      minimumFractionDigits: digits || 0,
      maximumFractionDigits: digits == null ? 0 : digits
    });
  };
  DT.won = function (n) { return DT.fmt(Math.round(n)) + '원'; };
  DT.manwon = function (n) {
    // n = 원 단위
    var man = n / 10000;
    return (Math.abs(man) >= 100 ? DT.fmt(man) : DT.fmt(man, man % 1 ? 1 : 0)) + '만원';
  };
  DT.clamp = function (n, min, max) { return Math.min(max, Math.max(min, n)); };
  DT.roundTo = function (n, unit) { return Math.round(n / unit) * unit; };
  DT.floorTo = function (n, unit) { return Math.floor(n / unit) * unit; };
  DT.ceilTo = function (n, unit) { return Math.ceil(n / unit) * unit; };
  DT.pct = function (n, digits) { return DT.fmt(n, digits == null ? 1 : digits) + '%'; };
  DT.escapeHtml = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* ---------- 저장소 ---------- */
  DT.store = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem('dt:' + key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { localStorage.setItem('dt:' + key, JSON.stringify(value)); } catch (e) {}
    },
    remove: function (key) {
      try { localStorage.removeItem('dt:' + key); } catch (e) {}
    }
  };

  /* ---------- 토스트 ---------- */
  var toastEl = null;
  var toastTimer = null;
  DT.toast = function (msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-show'); }, 2200);
  };

  /* ---------- 클립보드 ---------- */
  DT.copy = function (text) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); DT.toast('복사했어요'); }
      catch (e) { DT.toast('복사하지 못했어요'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { DT.toast('복사했어요'); }, fallback);
    } else { fallback(); }
  };

  /* ---------- 콤마 입력 ---------- */
  DT.initMoneyInputs = function (root) {
    DT.$$('input[data-money]', root).forEach(function (input) {
      if (input.dataset.moneyReady) return;
      input.dataset.moneyReady = '1';
      input.setAttribute('inputmode', 'numeric');
      input.setAttribute('autocomplete', 'off');
      var format = function () {
        var digits = input.value.replace(/[^0-9]/g, '');
        if (digits === '') { input.value = ''; return; }
        // 앞자리 0 제거 (단, 0 자체는 유지)
        digits = digits.replace(/^0+(?=\d)/, '');
        input.value = Number(digits).toLocaleString('ko-KR');
      };
      input.addEventListener('input', format);
      input.addEventListener('blur', format);
      format();
    });
  };

  DT.moneyValue = function (input, multiplier) {
    return DT.num(input.value) * (multiplier || 1);
  };

  /* ---------- 다크모드 ---------- */
  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }
  function applyTheme(theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b1220' : '#f5f7fb');
    DT.$$('.theme-toggle').forEach(function (btn) {
      btn.textContent = theme === 'dark' ? '☀️' : '🌙';
      btn.setAttribute('aria-label', theme === 'dark' ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기');
      btn.setAttribute('title', theme === 'dark' ? '라이트 모드' : '다크 모드');
      btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    });
    if (persist) {
      try { localStorage.setItem('dt:theme', theme); } catch (e) {}
    }
  }
  function initTheme() {
    var saved = null;
    try { saved = (localStorage.getItem('dt:theme') || '').replace(/"/g, ''); } catch (e) {}
    if (saved !== 'dark' && saved !== 'light') {
      saved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    applyTheme(saved, false);
    DT.$$('.theme-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
      });
    });
  }

  /* ---------- 광고 ---------- */
  function loadScriptOnce(src, attrs, id) {
    if (id && document.getElementById(id)) return;
    var s = document.createElement('script');
    s.src = src;
    s.async = true;
    if (attrs) Object.keys(attrs).forEach(function (k) { s.setAttribute(k, attrs[k]); });
    if (id) s.id = id;
    document.head.appendChild(s);
  }

  function insertHtml(el, html) {
    el.innerHTML = html;
    // innerHTML 로 삽입한 <script> 는 실행되지 않으므로 다시 만들어 실행합니다.
    // 외부 스크립트(g.js 등)를 먼저 먼저 로드한 뒤 그 다음 스크립트를 실행해야
    // 이어지는 인라인 스크립트가 정의된 객체(PartnersCoupang 등)를 쓸 수 있습니다.
    var olds = DT.$$('script', el);
    var idx = 0;
    function runNext() {
      if (idx >= olds.length) return;
      var old = olds[idx++];
      var s = document.createElement('script');
      for (var i = 0; i < old.attributes.length; i++) {
        s.setAttribute(old.attributes[i].name, old.attributes[i].value);
      }
      if (!old.getAttribute('src')) s.text = old.textContent;
      old.parentNode.replaceChild(s, old);
      if (s.src) {
        // 로드(또는 실패) 뒤에 다음 스크립트를 실행합니다.
        s.addEventListener('load', runNext);
        s.addEventListener('error', runNext);
      } else {
        runNext();
      }
    }
    runNext();
  }

  function initAds() {
    var cfg = window.DAILYTOOLS_ADS;
    var slots = DT.$$('[data-ad-slot]');
    if (!slots.length) return;
    var preview = /(?:^|[?&])ads=preview(?:&|$)/.test(location.search);

    if (!cfg || !cfg.enabled) {
      if (preview) slots.forEach(function (el) { el.classList.add('is-preview'); });
      return;
    }

    var adsenseRequested = false;

    slots.forEach(function (el) {
      var name = el.getAttribute('data-ad-slot');
      var filled = false;

      // ④ 직접 삽입이 가장 우선
      if (cfg.custom && cfg.custom[name]) {
        insertHtml(el, cfg.custom[name]);
        filled = true;
      }

      // ③ 쿠팡 파트너스는 mid 슬롯 1곳
      if (!filled && name === 'mid' && cfg.coupang && cfg.coupang.enabled && cfg.coupang.html) {
        // 배너가 슬롯 밖(문서 끝)에 붙지 않도록 전용 컨테이너 안에 삽입합니다.
        var box = document.createElement('div');
        box.id = 'dt-coupang-mid';
        box.className = 'coupang-ad';
        el.appendChild(box);
        insertHtml(box, cfg.coupang.html);
        var cnote = document.createElement('p');
        cnote.className = 'ad-note';
        cnote.textContent = '이 사이트는 쿠팡 파트너스 활동의 일환으로, 구매 시 일정액의 수수료를 받을 수 있습니다.';
        el.appendChild(cnote);
        // 광고가 채워지지 않으면(차단·재고 없음) 빈 자국과 문구를 남기지 않습니다.
        setTimeout(function () {
          var ins = box.querySelector('ins');
          if (!ins || getComputedStyle(ins).display === 'none') el.style.display = 'none';
        }, 6000);
        filled = true;
      }

      // ① AdSense
      if (!filled && cfg.adsense && cfg.adsense.client && cfg.adsense.slots && cfg.adsense.slots[name]) {
        if (!adsenseRequested) {
          loadScriptOnce(
            'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(cfg.adsense.client),
            { crossorigin: 'anonymous' },
            'adsbygoogle-js'
          );
          adsenseRequested = true;
        }
        var ins = document.createElement('ins');
        ins.className = 'adsbygoogle';
        ins.style.display = 'block';
        ins.setAttribute('data-ad-client', cfg.adsense.client);
        ins.setAttribute('data-ad-slot', cfg.adsense.slots[name]);
        ins.setAttribute('data-ad-format', 'auto');
        ins.setAttribute('data-full-width-responsive', 'true');
        el.appendChild(ins);
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
        filled = true;
      }

      // ② 애드핏
      if (!filled && cfg.adfit && cfg.adfit.units && cfg.adfit.units[name]) {
        var unit = cfg.adfit.units[name];
        var w = cfg.adfit.width || 320;
        var h = cfg.adfit.height || 100;
        var adfitIns = document.createElement('ins');
        adfitIns.className = 'kakao_ad_area';
        adfitIns.style.display = 'none';
        adfitIns.setAttribute('data-ad-unit', unit);
        if (w && h) {
          adfitIns.setAttribute('data-ad-width', String(w));
          adfitIns.setAttribute('data-ad-height', String(h));
        }
        el.appendChild(adfitIns);
        loadScriptOnce('https://t1.daumcdn.net/kas/static/ba.min.js', null, 'adfit-js');
        filled = true;
      }

      if (filled) el.setAttribute('data-filled', '1');
      else if (preview) el.classList.add('is-preview');
    });
  }

  /* ---------- 기타 ---------- */
  function initMisc() {
    // 해가 바뀌어도 자동 반영
    DT.$$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });

    // 복사 버튼: <button data-copy-target="#id">
    DT.$$('[data-copy-target]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = DT.$(btn.getAttribute('data-copy-target'));
        if (target) DT.copy(('value' in target ? target.value : target.textContent).trim());
      });
    });

    // 현재 연도/월 표시
    DT.$$('[data-today]').forEach(function (el) {
      var d = new Date();
      el.textContent = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
    });
  }

  function initDisclosure() {
    var cfg = window.DAILYTOOLS_ADS;
    if (!cfg || !cfg.enabled || !cfg.coupang || !cfg.coupang.enabled) return;
    var footer = document.querySelector('.footer-bottom');
    if (!footer || footer.querySelector('.affiliate-note')) return;
    var note = document.createElement('span');
    note.className = 'affiliate-note';
    note.style.cssText = 'flex-basis:100%;color:var(--muted);font-size:.74rem;margin-top:4px';
    note.textContent = '이 사이트는 쿠팡 파트너스 활동의 일환으로, 구매 시 일정액의 수수료를 받을 수 있습니다.';
    footer.appendChild(note);
  }

  function init() {
    initTheme();
    DT.initMoneyInputs(document);
    initMisc();
    initAds();
    initDisclosure();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
