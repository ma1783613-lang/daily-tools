/* =============================================================================
   블루툴즈넷 공통 스크립트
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

  // 동적 <script> 는 async 가 기본이므로, load/error 를 직접 기다립니다.
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.async = false;
      s.src = src;
      s.onload = function () { resolve(src); };
      s.onerror = function () { reject(new Error('script load failed: ' + src)); };
      document.head.appendChild(s);
    });
  }

  function loadScriptWithRetry(src) {
    return loadScript(src).catch(function () {
      // 브라우저/프록시가 실패 응답을 캐시한 경우를 피하려고 한 번만 재시도합니다.
      var retry = src + (src.indexOf('?') > -1 ? '&' : '?') + 'dt_retry=1';
      return loadScript(retry);
    });
  }

  function runInlineScript(code) {
    var s = document.createElement('script');
    s.text = code;
    (document.body || document.documentElement).appendChild(s);
    if (s.parentNode) s.parentNode.removeChild(s);
  }

  // html 조각에서 <script> 를 떼어 내 순서대로 실행합니다.
  // 외부 스크립트(g.js 등)를 먼저 로드한 뒤 인라인 스크립트를 실행해야
  // 이어지는 코드가 정의된 객체(PartnersCoupang 등)를 쓸 수 있습니다.
  function insertHtml(el, html) {
    var holder = document.createElement('div');
    holder.innerHTML = html || '';
    var scripts = DT.$$('script', holder);
    scripts.forEach(function (s) { s.parentNode.removeChild(s); });
    while (holder.firstChild) el.appendChild(holder.firstChild);

    var chain = Promise.resolve();
    scripts.forEach(function (old) {
      var src = old.getAttribute('src');
      chain = chain.then(function () {
        if (src) return loadScriptWithRetry(src);
        runInlineScript(old.textContent);
      });
    });
    return chain;
  }

  // 쿠팡 파트너스 다이나믹 배너
  // - g.js 는 container 옵션을 실제로 지원합니다(container.nodeType 또는 querySelector 로 찾은
  //   요소의 자식으로 <ins> 를 붙이고, 못 찾으면 "container is error!" 를 던집니다).
  // - <ins> 는 처음에 display:none 이고, iframe 이 크기를 알려 오면 그때 보입니다.
  //   그래서 광고가 실제로 그려진 뒤에만 슬롯을 노출하고, 실패하면 빈 자리를 남기지 않습니다.
  function initCoupang(el, cfg) {
    var card = document.createElement('div');
    card.className = 'ad-banner-card';
    card.style.display = 'none';

    var head = document.createElement('div');
    head.className = 'ad-banner-head';
    head.innerHTML = '<span class="shop-strip-badge">AD</span><span class="shop-strip-label">파트너스 추천</span>';

    var box = document.createElement('div');
    box.id = 'dt-coupang-mid';
    box.className = 'coupang-ad';

    var note = document.createElement('p');
    note.className = 'ad-note';
    note.textContent = '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';

    card.appendChild(head);
    card.appendChild(box);
    card.appendChild(note);
    el.appendChild(card);

    var shown = false;
    var timer = null;
    var startedAt = 0;

    function clearTimer() {
      if (timer) { clearInterval(timer); timer = null; }
    }
    function showSlot() {
      if (shown) return;
      shown = true;
      clearTimer();
      el.style.display = '';
      card.style.display = '';
      el.setAttribute('data-filled', '1');
    }
    function hideSlot() {
      if (shown) return;
      clearTimer();
      el.style.display = 'none';
    }

    function insHeight(ins) {
      var iframe = ins.querySelector('iframe');
      if (!iframe) return 0;
      var attr = parseInt(iframe.getAttribute('height'), 10);
      if (attr > 0) return attr;
      return iframe.clientHeight || 0;
    }

    function check() {
      var ins = box.querySelector('ins');
      if (!ins) return false;
      if (getComputedStyle(ins).display === 'none') return false;
      if (insHeight(ins) <= 0) return false;
      showSlot();
      return true;
    }

    insertHtml(box, cfg.html || '').then(function () {
      startedAt = Date.now();
      if (check()) return;
      timer = setInterval(function () {
        if (check()) return;
        var elapsed = Date.now() - startedAt;
        // <ins> 조차 안 생겼다면 스크립트가 막힌 것이므로 곧바로 접습니다.
        if (!box.querySelector('ins') && elapsed > 2500) { hideSlot(); return; }
        // iframe 은 붙었는데 광고가 채워지지 않는 경우(재고 없음·차단)도 빈 자리를 남기지 않습니다.
        if (elapsed > 20000) hideSlot();
      }, 400);
    }, function () {
      // g.js 로드 실패: 광고 자리를 비워 둡니다.
      hideSlot();
    });
  }

  function getPageContext() {
    var p = (location.pathname || '').toLowerCase();
    if (/\/(salary|wage-calc|loan|margin|tax-calc|customs-calc|severance-calc|percent)\.html$/.test(p)) return 'finance';
    if (/\/(psu|used-pc|image-conv|pdf-jpg|pdf-merge)\.html$/.test(p)) return 'pc';
    if (/\/(text-count|ladder|timer|qr-share|date-calc|unit-conv|text-pw|image-blur|age-calc|pet-calc|lotto|menu-roulette|mbti-test)\.html$/.test(p)) return 'daily';
    return 'index';
  }

  function renderTossStrip(el, tossCfg) {
    if (!tossCfg || !tossCfg.enabled || !Array.isArray(tossCfg.items)) return false;
    var ctx = getPageContext();
    var matched = tossCfg.items.filter(function (item) {
      return Array.isArray(item.contexts) && item.contexts.indexOf(ctx) !== -1;
    }).slice(0, 2);
    if (!matched.length) matched = tossCfg.items.slice(0, 2);
    if (!matched.length) return false;

    var linksHtml = matched.map(function (item) {
      return (
        '<a class="shop-strip-chip" href="' + DT.escapeHtml(item.url) + '" target="_blank" rel="sponsored noopener">' +
          '<span class="shop-strip-title">' + DT.escapeHtml(item.title) + '</span>' +
          '<span class="shop-strip-desc">' + DT.escapeHtml(item.desc) + '</span>' +
          '<span class="shop-strip-go" aria-hidden="true">→</span>' +
        '</a>'
      );
    }).join('');

    el.innerHTML =
      '<div class="shop-strip">' +
        '<div class="shop-strip-head">' +
          '<span class="shop-strip-badge">AD</span>' +
          '<span class="shop-strip-label">오늘의 생활·쇼핑 특가</span>' +
        '</div>' +
        '<div class="shop-strip-chips">' + linksHtml + '</div>' +
        '<p class="shop-strip-note">' + DT.escapeHtml(tossCfg.note || '') + '</p>' +
      '</div>';
    return true;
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
      var deferred = false;

      // ⑤ 직접 삽입이 가장 우선
      if (cfg.custom && cfg.custom[name]) {
        insertHtml(el, cfg.custom[name]);
        filled = true;
      }

      // ④ 토스쇼핑 쉐어링크 (bottom 슬롯 · 페이지 맥락별 슬림 바)
      if (!filled && name === 'bottom' && cfg.toss && cfg.toss.enabled) {
        filled = renderTossStrip(el, cfg.toss);
      }

      // ③ 쿠팡 파트너스는 mid 슬롯 1곳
      if (!filled && name === 'mid' && cfg.coupang && cfg.coupang.enabled && cfg.coupang.html) {
        initCoupang(el, cfg.coupang);
        filled = true;
        deferred = true; // 실제 광고가 그려질 때 initCoupang 이 data-filled 를 붙입니다.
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

      if (filled && !deferred) el.setAttribute('data-filled', '1');
      else if (!filled && preview) el.classList.add('is-preview');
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
    if (!cfg || !cfg.enabled) return;
    var hasCoupang = Boolean(cfg.coupang && cfg.coupang.enabled);
    var hasToss = Boolean(cfg.toss && cfg.toss.enabled);
    if (!hasCoupang && !hasToss) return;
    var footer = document.querySelector('.footer-bottom');
    if (!footer || footer.querySelector('.affiliate-note')) return;
    var note = document.createElement('span');
    note.className = 'affiliate-note';
    note.style.cssText = 'flex-basis:100%;color:var(--muted);font-size:.74rem;margin-top:4px';
    var parts = [];
    if (hasCoupang) parts.push('쿠팡 파트너스');
    if (hasToss) parts.push('토스쇼핑 쉐어링크');
    note.textContent = '일부 영역은 ' + parts.join('·') + ' 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';
    footer.appendChild(note);
  }

  var TOOL_CATALOG = {
    'salary.html': { title: '연봉 실수령액', icon: '💵' },
    'wage-calc.html': { title: '시급·주휴수당', icon: '⏰' },
    'loan.html': { title: '대출 이자', icon: '🏦' },
    'margin.html': { title: '할인·마진', icon: '🏷️' },
    'psu.html': { title: 'PC 파워', icon: '🔌' },
    'used-pc.html': { title: '중고 부품', icon: '🔍' },
    'pdf-jpg.html': { title: 'PDF→JPG', icon: '🖼️' },
    'date-calc.html': { title: '날짜·D-Day', icon: '📆' },
    'unit-conv.html': { title: '단위 변환', icon: '📐' },
    'timer.html': { title: '타이머', icon: '⏱️' },
    'qr-share.html': { title: 'QR·UTM 공유', icon: '📲' },
    'text-count.html': { title: '글자수 세기', icon: '🔤' },
    'ladder.html': { title: '사다리타기', icon: '🪜' },
    'image-conv.html': { title: '이미지 압축·변환', icon: '🗜️' },
    'tax-calc.html': { title: '부가세·3.3%', icon: '🧾' },
    'customs-calc.html': { title: '관부가세', icon: '✈️' },
    'text-pw.html': { title: '비밀번호·텍스트', icon: '🔐' },
    'pdf-merge.html': { title: 'PDF 합치기', icon: '📚' },
    'severance-calc.html': { title: '퇴직금·실업급여', icon: '🧮' },
    'image-blur.html': { title: '사진 모자이크', icon: '🫥' },
    'percent.html': { title: '퍼센트·증감률', icon: '🔢' },
    'age-calc.html': { title: '만 나이', icon: '🎂' },
    'pet-calc.html': { title: '반려동물 계산', icon: '🐶' },
    'lotto.html': { title: '로또·연금복권', icon: '🎯' },
    'menu-roulette.html': { title: '메뉴 룰렛', icon: '🍱' },
    'mbti-test.html': { title: 'MBTI 테스트', icon: '💬' }
  };

  function trackRecentTool() {
    var m = (location.pathname || '').match(/\/tools\/([^/?#]+\.html)$/i);
    if (!m) return;
    var slug = m[1].toLowerCase();
    if (!TOOL_CATALOG[slug]) return;
    var list = DT.store.get('recent', []);
    if (!Array.isArray(list)) list = [];
    list = [slug].concat(list.filter(function (s) { return s !== slug; })).slice(0, 4);
    DT.store.set('recent', list);
  }

  function initHomeFinder() {
    var searchEl = DT.$('#toolSearch');
    var recentBar = DT.$('#recentToolsBar');
    var emptyEl = DT.$('#toolEmpty');
    if (!searchEl) return;

    if (recentBar) {
      var recents = DT.store.get('recent', []);
      if (Array.isArray(recents) && recents.length) {
        var valid = recents.filter(function (slug) { return Boolean(TOOL_CATALOG[slug]); });
        if (valid.length) {
          recentBar.innerHTML =
            '<span class="recent-label">최근 사용:</span>' +
            valid.map(function (slug) {
              var info = TOOL_CATALOG[slug];
              return '<a class="recent-chip" href="tools/' + DT.escapeHtml(slug) + '">' +
                '<span aria-hidden="true">' + info.icon + '</span>' +
                '<span>' + DT.escapeHtml(info.title) + '</span>' +
              '</a>';
            }).join('');
          recentBar.style.display = '';
        }
      }
    }

    var cards = DT.$$('#all-tools .cat-card');
    function filterTools() {
      var q = searchEl.value.trim().toLowerCase();
      var totalShown = 0;
      cards.forEach(function (card) {
        var items = DT.$$('.tool-list li', card);
        var cardShown = 0;
        items.forEach(function (li) {
          var a = li.querySelector('a');
          var hay = ((a ? a.textContent : '') + ' ' + (a ? (a.getAttribute('data-keywords') || '') : '')).toLowerCase();
          var hit = !q || hay.indexOf(q) !== -1;
          li.style.display = hit ? '' : 'none';
          if (hit) cardShown++;
        });
        card.style.display = cardShown ? '' : 'none';
        totalShown += cardShown;
      });
      if (emptyEl) emptyEl.classList.toggle('is-show', totalShown === 0);
    }

    searchEl.addEventListener('input', filterTools);
    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName) || '';
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        searchEl.focus();
        searchEl.select();
      } else if (e.key === 'Escape' && document.activeElement === searchEl && searchEl.value) {
        searchEl.value = '';
        filterTools();
      }
    });
  }

  /* ---------- Synology NAS 통합 백엔드 (방문·기능 로그 + 비밀 문의) ---------- */
  var NAS_CONFIG = {
    enabled: true,
    apiBase: 'https://api.bluekiss.net'
  };

  DT.getApiBase = function () {
    if (!NAS_CONFIG.enabled || !NAS_CONFIG.apiBase) return '';
    return NAS_CONFIG.apiBase.replace(/\/+$/, '');
  };

  DT.track = function (eventType, detail) {
    var base = DT.getApiBase();
    if (!base) return;
    try {
      var body = JSON.stringify({
        event_type: eventType || 'event',
        page: location.pathname || '/',
        detail: detail || null
      });
      var url = base + '/api/track';
      if (navigator.sendBeacon) {
        navigator.sendBeacon(url, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
      } else {
        fetch(url, { method: 'POST', body: body, keepalive: true }).catch(function () {});
      }
    } catch (e) {}
  };

  function initAnalytics() {
    if (!DT.getApiBase()) return;
    DT.track('pageview');

    document.addEventListener('click', function (e) {
      var chip = e.target && e.target.closest ? e.target.closest('.shop-strip-chip') : null;
      if (chip) {
        DT.track('affiliate_click', {
          label: (chip.querySelector('.shop-strip-title') || {}).textContent || 'toss'
        });
      }
    });
  }

  function init() {
    initTheme();
    DT.initMoneyInputs(document);
    initMisc();
    trackRecentTool();
    initHomeFinder();
    initAds();
    initDisclosure();
    initAnalytics();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
