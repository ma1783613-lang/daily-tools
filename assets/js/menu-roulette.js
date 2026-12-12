/* =============================================================================
   오늘 뭐 먹지? 점심·저녁 메뉴 룰렛 (menu-roulette.js)
   - 카테고리 필터(전체·한식·중식·일식·양식·분식·가벼운 식사)
   - 대표 메뉴 40종 이상 내장 + 직접 추가·제외
   - Canvas 회전 룰렛 + 당첨 메뉴의 1인분 칼로리·가격대 참고 표시
   - 모든 동작은 브라우저 안에서만 이루어집니다.
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var CATS = [
    { id: 'all', label: '전체' },
    { id: 'korean', label: '한식' },
    { id: 'chinese', label: '중식' },
    { id: 'japanese', label: '일식' },
    { id: 'western', label: '양식' },
    { id: 'snack', label: '분식' },
    { id: 'light', label: '가볍게' }
  ];

  // kcal = 1인분 대략치, price = 1인분 가격대 (2026년 서울 기준 어림값)
  var MENUS = [
    { n: '김치찌개', c: 'korean', kcal: 480, price: '8,000~10,000원' },
    { n: '된장찌개', c: 'korean', kcal: 420, price: '8,000~9,000원' },
    { n: '순두부찌개', c: 'korean', kcal: 450, price: '8,000~10,000원' },
    { n: '부대찌개', c: 'korean', kcal: 720, price: '10,000~13,000원' },
    { n: '비빔밥', c: 'korean', kcal: 600, price: '9,000~12,000원' },
    { n: '제육볶음', c: 'korean', kcal: 750, price: '10,000~13,000원' },
    { n: '불고기정식', c: 'korean', kcal: 680, price: '12,000~16,000원' },
    { n: '냉면', c: 'korean', kcal: 550, price: '9,000~12,000원' },
    { n: '칼국수', c: 'korean', kcal: 600, price: '8,000~10,000원' },
    { n: '삼계탕', c: 'korean', kcal: 800, price: '15,000~18,000원' },
    { n: '갈비탕', c: 'korean', kcal: 700, price: '13,000~16,000원' },
    { n: '김밥', c: 'korean', kcal: 480, price: '4,000~5,500원' },

    { n: '짜장면', c: 'chinese', kcal: 800, price: '7,000~9,000원' },
    { n: '짬뽕', c: 'chinese', kcal: 850, price: '9,000~11,000원' },
    { n: '볶음밥', c: 'chinese', kcal: 700, price: '8,000~10,000원' },
    { n: '마파두부밥', c: 'chinese', kcal: 650, price: '9,000~11,000원' },
    { n: '탕수육', c: 'chinese', kcal: 1000, price: '15,000~22,000원' },
    { n: '깐풍기', c: 'chinese', kcal: 900, price: '16,000~22,000원' },
    { n: '양꼬치', c: 'chinese', kcal: 700, price: '12,000~16,000원' },

    { n: '초밥 세트', c: 'japanese', kcal: 520, price: '12,000~18,000원' },
    { n: '라멘', c: 'japanese', kcal: 800, price: '10,000~13,000원' },
    { n: '우동', c: 'japanese', kcal: 500, price: '8,000~10,000원' },
    { n: '돈가스', c: 'japanese', kcal: 900, price: '11,000~14,000원' },
    { n: '카레라이스', c: 'japanese', kcal: 720, price: '8,000~11,000원' },
    { n: '규동', c: 'japanese', kcal: 700, price: '8,000~10,000원' },
    { n: '회덮밥', c: 'japanese', kcal: 620, price: '13,000~17,000원' },
    { n: '냉모밀', c: 'japanese', kcal: 480, price: '9,000~12,000원' },

    { n: '파스타', c: 'western', kcal: 700, price: '12,000~16,000원' },
    { n: '피자', c: 'western', kcal: 1200, price: '13,000~20,000원' },
    { n: '햄버거 세트', c: 'western', kcal: 850, price: '8,000~12,000원' },
    { n: '스테이크', c: 'western', kcal: 900, price: '20,000~35,000원' },
    { n: '샌드위치', c: 'western', kcal: 420, price: '6,000~9,000원' },
    { n: '리조또', c: 'western', kcal: 650, price: '12,000~15,000원' },

    { n: '떡볶이', c: 'snack', kcal: 600, price: '5,000~7,000원' },
    { n: '순대', c: 'snack', kcal: 520, price: '5,000~7,000원' },
    { n: '모둠튀김', c: 'snack', kcal: 450, price: '5,000~7,000원' },
    { n: '어묵', c: 'snack', kcal: 300, price: '3,000~5,000원' },
    { n: '라면', c: 'snack', kcal: 520, price: '4,000~5,500원' },
    { n: '쫄면', c: 'snack', kcal: 560, price: '7,000~9,000원' },
    { n: '길거리토스트', c: 'snack', kcal: 430, price: '4,000~5,000원' },

    { n: '샐러드볼', c: 'light', kcal: 300, price: '8,000~12,000원' },
    { n: '닭가슴살 도시락', c: 'light', kcal: 420, price: '7,000~10,000원' },
    { n: '포케', c: 'light', kcal: 520, price: '11,000~15,000원' },
    { n: '두부샐러드', c: 'light', kcal: 260, price: '7,000~9,000원' },
    { n: '그릭요거트 볼', c: 'light', kcal: 230, price: '5,000~7,000원' },
    { n: '채소죽', c: 'light', kcal: 320, price: '7,000~9,000원' },
    { n: '삶은계란·방울토마토', c: 'light', kcal: 180, price: '3,000~5,000원' }
  ];

  /* ---------------------------- 난수 ---------------------------- */
  function randInt(n) {
    if (!(n > 0)) return 0;
    var c = window.crypto || window.msCrypto;
    if (c && c.getRandomValues) {
      var buf = new Uint32Array(1);
      var limit = Math.floor(4294967296 / n) * n;
      for (var i = 0; i < 64; i++) {
        c.getRandomValues(buf);
        if (buf[0] < limit) return buf[0] % n;
      }
    }
    return Math.floor(Math.random() * n);
  }

  function shuffle(list) {
    var a = (list || []).slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = randInt(i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------------------------- 상태 ---------------------------- */
  var state = {
    cat: 'all',
    excluded: {},
    extras: [],
    winner: null,
    wheel: null,
    spinning: false,
    rotation: 0,
    lastMenu: null
  };

  function allMenus() {
    return state.extras.concat(MENUS);
  }

  function activeMenus() {
    return allMenus().filter(function (m) {
      if (state.excluded[m.n]) return false;
      if (state.cat !== 'all' && m.c !== state.cat) return false;
      return true;
    });
  }

  // 후보가 많으면 룰렛에 14개만 올립니다. 후보를 균등하게 뽑고 그 안에서 다시
  // 균등하게 뽑으므로 메뉴마다 최종 당첨 확률은 같습니다.
  var MAX_WHEEL = 14;

  function candidateList() {
    if (state.wheel && state.wheel.length) return state.wheel;
    return activeMenus();
  }

  function pickMenu(list, rng) {
    var arr = list || [];
    if (!arr.length) return null;
    var r = rng ? Math.floor(rng() * arr.length) : randInt(arr.length);
    if (r < 0) r = 0;
    if (r >= arr.length) r = arr.length - 1;
    return arr[r];
  }

  function catLabel(id) {
    for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i].label;
    return '전체';
  }

  /* ---------------------------- 룰렛 그리기 ---------------------------- */
  var COLORS = ['#6366f1', '#0ea5e9', '#14b8a6', '#f59e0b', '#ef4444', '#8b5cf6', '#22c55e', '#ec4899', '#f97316', '#06b6d4'];

  function canvas() { return document.getElementById('rouletteCanvas'); }

  function drawWheel(rotation) {
    var cv = canvas();
    if (!cv) return;
    var ctx = cv.getContext('2d');
    var size = cv.clientWidth || 380;
    var dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(size * dpr)) {
      cv.width = Math.round(size * dpr);
      cv.height = Math.round(size * dpr);
    }
    var w = cv.width, h = cv.height, cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 12 * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);

    var list = candidateList();
    if (!list.length) {
      ctx.restore();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 ' + (14 * dpr) + 'px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('메뉴를 1개 이상 켜 주세요', cx, cy);
      return;
    }

    var seg = Math.PI * 2 / list.length;
    for (var i = 0; i < list.length; i++) {
      var a0 = i * seg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, a0, a0 + seg);
      ctx.closePath();
      ctx.fillStyle = COLORS[i % COLORS.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 1 * dpr;
      ctx.stroke();

      if (seg >= 0.14) {
        ctx.save();
        var mid = a0 + seg / 2;
        ctx.rotate(mid);
        ctx.fillStyle = '#fff';
        var fs = Math.max(9, Math.min(15, seg * 95)) * dpr;
        ctx.font = '700 ' + fs + 'px "Apple SD Gothic Neo","Malgun Gothic",sans-serif';
        var label = list[i].n;
        if (label.length > 9) label = label.slice(0, 8) + '…';
        // 원의 왼쪽 절반에서는 글자가 거꾸로 보이므로 180° 돌려 읽기 방향을 맞춥니다.
        if (Math.cos(rotation + mid) < 0) {
          ctx.rotate(Math.PI);
          ctx.textAlign = 'left';
          ctx.fillText(label, -(r - 10 * dpr), fs * 0.35);
        } else {
          ctx.textAlign = 'right';
          ctx.fillText(label, r - 10 * dpr, fs * 0.35);
        }
        ctx.restore();
      }
    }

    // 가운데 원
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,.15)';
    ctx.lineWidth = 2 * dpr;
    ctx.stroke();
    ctx.restore();

    // 상단 포인터 (림을 살짝 덮는 삼각형)
    var px = cx, py = 2 * dpr, pw = 15 * dpr, ph = 30 * dpr;
    ctx.beginPath();
    ctx.moveTo(px, py + ph);
    ctx.lineTo(px - pw, py);
    ctx.lineTo(px + pw, py);
    ctx.closePath();
    ctx.fillStyle = '#111827';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 * dpr;
    ctx.stroke();
    ctx.fill();
  }

  /* ---------------------------- 회전 ---------------------------- */
  var animId = null;

  function spin() {
    if (state.spinning) return;
    var pool = activeMenus();
    if (pool.length < 2) {
      DT.toast('메뉴를 2개 이상 켜 주세요');
      return;
    }
    var list = pool.length > MAX_WHEEL ? shuffle(pool).slice(0, MAX_WHEEL) : pool;
    state.wheel = list;
    updateWheelNote(pool.length, list.length);
    var idx = randInt(list.length);
    var winner = list[idx];
    state.winner = winner;
    state.spinning = true;
    var btn = document.getElementById('spinBtn');
    if (btn) { btn.disabled = true; btn.textContent = '돌아가는 중…'; }

    var seg = Math.PI * 2 / list.length;
    var turns = 5 + randInt(3);
    // 포인터는 12시(-π/2). 당첨 조각의 중심이 포인터에 오도록 회전값을 정합니다.
    var target = -Math.PI / 2 - (idx * seg + seg / 2) + Math.PI * 2 * turns;
    while (target < state.rotation + Math.PI * 2 * 4) target += Math.PI * 2;
    var start = state.rotation;
    var delta = target - start;
    var dur = 3800;
    var t0 = null;

    function frame(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      state.rotation = start + delta * eased;
      drawWheel(state.rotation);
      if (p < 1) {
        animId = requestAnimationFrame(frame);
      } else {
        state.rotation = target % (Math.PI * 2);
        state.spinning = false;
        if (btn) { btn.disabled = false; btn.textContent = '🎰 돌리기'; }
        showWinner(winner);
      }
    }
    if (animId) cancelAnimationFrame(animId);
    animId = requestAnimationFrame(frame);
  }

  function showWinner(menu) {
    state.lastMenu = menu;
    var box = document.getElementById('rouletteResult');
    if (box) {
      box.innerHTML = DT.escapeHtml(menu.n) +
        '<span class="meta">1인분 약 ' + DT.fmt(menu.kcal) + 'kcal · ' + DT.escapeHtml(menu.price) + ' · ' + DT.escapeHtml(catLabel(menu.c)) + '</span>';
    }
    var hero = document.getElementById('rouletteHeroValue');
    if (hero) hero.textContent = menu.n;
    var sub = document.getElementById('rouletteHeroSub');
    if (sub) sub.textContent = '약 ' + DT.fmt(menu.kcal) + 'kcal · ' + menu.price;
    if (DT.track) DT.track('menu_roulette', { menu: menu.n, cat: menu.c });
  }

  /* ---------------------------- 목록 ---------------------------- */
  function renderMenuList() {
    var box = document.getElementById('menuList');
    if (!box) return;
    var list = allMenus();
    box.innerHTML = list.map(function (m) {
      var off = !!state.excluded[m.n];
      return '<div class="menu-row' + (off ? ' is-off' : '') + '">' +
        '<span>' + DT.escapeHtml(m.n) + ' <span class="menu-meta">' + DT.fmt(m.kcal) + 'kcal · ' + DT.escapeHtml(m.price) + '</span></span>' +
        '<button type="button" data-menu-toggle="' + DT.escapeHtml(m.n) + '" aria-label="' + DT.escapeHtml(m.n) + (off ? ' 켜기' : ' 빼기') + '">' + (off ? '＋' : '✕') + '</button>' +
      '</div>';
    }).join('');
    var cnt = document.getElementById('menuCount');
    if (cnt) {
      var act = activeMenus().length;
      cnt.textContent = state.cat === 'all' ? act + '개' : act + '개 / 전체 ' + list.length + '개';
    }
    updateWheelNote();
  }

  function updateWheelNote(poolLen, wheelLen) {
    var el = document.getElementById('menuWheelNote');
    if (!el) return;
    var pool = poolLen == null ? activeMenus().length : poolLen;
    var drawn = wheelLen != null || Boolean(state.wheel);
    var wheel = wheelLen != null ? wheelLen : (state.wheel ? state.wheel.length : Math.min(pool, MAX_WHEEL));
    if (pool > MAX_WHEEL) {
      el.textContent = (drawn ? '후보 ' + pool + '개 중 ' + wheel + '개를 무작위로 룰렛에 올렸습니다.' : '돌리면 후보 ' + pool + '개 중 ' + wheel + '개를 무작위로 룰렛에 올립니다.') +
        ' 메뉴마다 당첨 확률은 같습니다.';
    } else {
      el.textContent = '룰렛에 올라간 ' + wheel + '개 메뉴가 같은 확률로 뽑힙니다.';
    }
  }

  function toggleMenu(name) {
    if (state.excluded[name]) delete state.excluded[name];
    else state.excluded[name] = true;
    state.wheel = null;
    saveExtras();
    renderMenuList();
    updateWheelNote();
    drawWheel(state.rotation);
  }

  function addMenu() {
    var input = document.getElementById('menuAddInput');
    if (!input) return;
    var name = String(input.value || '').trim().slice(0, 20);
    if (!name) { DT.toast('메뉴 이름을 입력해 주세요'); return; }
    var exists = allMenus().some(function (m) { return m.n === name; });
    if (exists) { DT.toast('이미 목록에 있어요'); return; }
    state.extras.unshift({ n: name, c: state.cat === 'all' ? 'korean' : state.cat, kcal: 0, price: '가격 미정', custom: true });
    input.value = '';
    state.wheel = null;
    saveExtras();
    renderMenuList();
    updateWheelNote();
    drawWheel(state.rotation);
    DT.toast('메뉴를 추가했어요');
  }

  function saveExtras() {
    try {
      localStorage.setItem('dt:menu-extras', JSON.stringify(state.extras.filter(function (m) { return m.custom; })));
      localStorage.setItem('dt:menu-excluded', JSON.stringify(Object.keys(state.excluded)));
    } catch (e) {}
  }

  function loadExtras() {
    try {
      var ex = JSON.parse(localStorage.getItem('dt:menu-extras') || '[]');
      if (Array.isArray(ex)) {
        state.extras = ex.filter(function (m) { return m && typeof m.n === 'string' && m.n && m.n.length <= 20; })
          .map(function (m) { return { n: m.n, c: m.c || 'korean', kcal: Number(m.kcal) || 0, price: m.price || '가격 미정', custom: true }; });
      }
      var off = JSON.parse(localStorage.getItem('dt:menu-excluded') || '[]');
      if (Array.isArray(off)) off.forEach(function (n) { if (typeof n === 'string') state.excluded[n] = true; });
    } catch (e) {}
  }

  function setCat(cat) {
    var ok = CATS.some(function (c) { return c.id === cat; });
    state.cat = ok ? cat : 'all';
    DT.$$('[data-menu-cat]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-menu-cat') === state.cat);
    });
    state.wheel = null;
    renderMenuList();
    updateWheelNote();
    drawWheel(state.rotation);
  }

  function resetResult() {
    var box = document.getElementById('rouletteResult');
    if (box) box.innerHTML = '돌리기를 눌러 오늘의 메뉴를 정하세요<span class="meta">카테고리를 고르면 후보가 줄어듭니다</span>';
    var hero = document.getElementById('rouletteHeroValue');
    if (hero) hero.textContent = '—';
    var sub = document.getElementById('rouletteHeroSub');
    if (sub) sub.textContent = '룰렛을 돌려 주세요';
  }

  /* ---------------------------- 초기화 ---------------------------- */
  function init() {
    if (!canvas()) return;
    loadExtras();

    DT.$$('[data-menu-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () { setCat(btn.getAttribute('data-menu-cat')); });
    });
    var spinBtn = document.getElementById('spinBtn');
    if (spinBtn) spinBtn.addEventListener('click', spin);
    var resetBtn = document.getElementById('menuResetBtn');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      state.excluded = {};
      state.extras = state.extras.filter(function (m) { return m.custom; });
      state.wheel = null;
      saveExtras();
      renderMenuList();
      updateWheelNote();
      drawWheel(state.rotation);
      DT.toast('제외를 모두 해제했어요');
    });
    var addBtn = document.getElementById('menuAddBtn');
    if (addBtn) addBtn.addEventListener('click', addMenu);
    var input = document.getElementById('menuAddInput');
    if (input) input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addMenu(); }
    });
    var list = document.getElementById('menuList');
    if (list) list.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-menu-toggle]') : null;
      if (btn) toggleMenu(btn.getAttribute('data-menu-toggle'));
    });

    var cv = canvas();
    if (window.ResizeObserver) {
      new ResizeObserver(function () { drawWheel(state.rotation); }).observe(cv);
    } else {
      window.addEventListener('resize', function () { drawWheel(state.rotation); });
    }

    setCat(state.cat);
    updateWheelNote();
    resetResult();
    requestAnimationFrame(function () { drawWheel(state.rotation); });
  }

  DT.menuRoulette = {
    MENUS: MENUS,
    CATS: CATS,
    pickMenu: pickMenu,
    activeMenus: activeMenus,
    catLabel: catLabel,
    setCat: setCat,
    spin: spin,
    showWinner: showWinner,
    getState: function () { return state; },
    setState: function (patch) {
      if (!patch) return;
      if (patch.cat) setCat(patch.cat);
      state.wheel = null;
      if (patch.win) {
        var list = activeMenus();
        var found = null, idx = -1;
        list.forEach(function (m, i) { if (m.n === patch.win) { found = m; idx = i; } });
        if (found) {
          showWinner(found);
          // 공유 링크를 열었을 때도 당첨 조각이 포인터 아래에 오도록 회전값을 맞춥니다.
          var seg = Math.PI * 2 / list.length;
          if (idx >= 0) state.rotation = -Math.PI / 2 - (idx * seg + seg / 2);
        }
      }
      drawWheel(state.rotation);
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
