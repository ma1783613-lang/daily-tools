/* =============================================================================
   사다리타기 · 랜덤 뽑기
   - 참여자/항목을 줄바꿈으로 입력하면 사다리를 무작위로 만들고 결과를 보여줍니다.
   - 결과는 한 명씩 애니메이션으로 공개됩니다.
   - 랜덤 뽑기는 중복 허용/비허용을 선택할 수 있습니다.
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var COLORS = ['#4f46e5', '#0d9488', '#d97706', '#db2777', '#2563eb', '#65a30d', '#9333ea', '#dc2626'];
  var TOP = 54;
  var ROW_GAP = 30;
  var COL_GAP = 88;
  var PAD = 52;

  function rndInt(n) {
    if (n <= 0) return 0;
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1);
      window.crypto.getRandomValues(a);
      return a[0] % n;
    }
    return Math.floor(Math.random() * n);
  }

  function parseLines(value) {
    return String(value || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function truncate(s, n) {
    var chars = Array.from(s);
    return chars.length > n ? chars.slice(0, n).join('') + '…' : s;
  }

  function randomUnit() {
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1);
      window.crypto.getRandomValues(a);
      return a[0] / 4294967296;
    }
    return Math.random();
  }

  /* 시드 기반 난수 — 공유 링크에서 같은 사다리를 다시 그리기 위해 사용합니다. */
  function randSeed() {
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(1);
      window.crypto.getRandomValues(a);
      return a[0] >>> 0;
    }
    return Math.floor(Math.random() * 4294967296) >>> 0;
  }

  function makePrng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeRungs(n, rows) {
    var rungs = [];
    var next = state.rng || randomUnit;
    for (var r = 0; r < rows; r++) {
      var prev = false;
      for (var c = 0; c < n - 1; c++) {
        if (!prev && next() < 0.34) { rungs.push({ row: r, col: c }); prev = true; }
        else { prev = false; }
      }
    }
    return rungs;
  }

  function trace(start, rungs, rows) {
    var col = start;
    var yPrev = TOP;
    var segs = [];
    for (var r = 0; r < rows; r++) {
      var rung = null;
      for (var k = 0; k < rungs.length; k++) {
        var x = rungs[k];
        if (x.row === r && (x.col === col || x.col === col - 1)) { rung = x; break; }
      }
      if (rung) {
        var y = TOP + (r + 0.5) * ROW_GAP;
        segs.push([col, yPrev, col, y]);
        var next = rung.col === col ? col + 1 : col - 1;
        segs.push([col, y, next, y]);
        col = next;
        yPrev = y;
      }
    }
    segs.push([col, yPrev, col, TOP + rows * ROW_GAP]);
    return { end: col, segs: segs };
  }

  var state = { people: [], items: [], rows: 0, rungs: [], mapping: [], paths: [], revealed: 0, timer: null, seed: null, rng: null };

  function build(seedArg) {
    var people = parseLines((DT.$('#ladderPeople') || {}).value);
    var items = parseLines((DT.$('#ladderItems') || {}).value);
    var msg = DT.$('#ladderMessage');

    // 개수 표시
    var pc = DT.$('#peopleCount'); if (pc) pc.textContent = people.length + '명';
    var ic = DT.$('#itemCount'); if (ic) ic.textContent = items.length + '개';

    if (people.length < 2) { if (msg) { msg.textContent = '참여자를 2명 이상 입력해 주세요.'; msg.hidden = false; } return; }
    if (people.length > 20) { if (msg) { msg.textContent = '참여자는 최대 20명까지 가능합니다.'; msg.hidden = false; } return; }
    if (items.length !== people.length) {
      if (msg) { msg.textContent = '항목 수(' + items.length + ')를 참여자 수(' + people.length + ')와 같게 맞춰 주세요.'; msg.hidden = false; }
      return;
    }
    var countEl = DT.$('#ladderCount');
    if (countEl && Number(countEl.value) !== people.length) countEl.value = String(people.length);
    if (msg) msg.hidden = true;

    clearTimeout(state.timer);
    state.people = people;
    state.items = items;
    state.rows = Math.max(9, people.length * 3);
    state.seed = (seedArg == null) ? randSeed() : (Number(seedArg) >>> 0);
    state.rng = makePrng(state.seed);
    state.rungs = makeRungs(people.length, state.rows);
    state.mapping = people.map(function (_, i) { return trace(i, state.rungs, state.rows).end; });
    state.paths = people.map(function (_, i) { return trace(i, state.rungs, state.rows).segs; });
    state.revealed = 0;

    draw();
    renderResultRows(false);
    var revealBtn = DT.$('#ladderReveal');
    if (revealBtn) { revealBtn.disabled = false; revealBtn.textContent = '결과 보기'; }
    var resetBtn = DT.$('#ladderReset');
    if (resetBtn) resetBtn.disabled = false;
  }

  function draw() {
    var stage = DT.$('#ladderStage');
    if (!stage) return;
    var n = state.people.length;
    var rows = state.rows;
    var colGap = n <= 8 ? COL_GAP : Math.max(58, Math.floor(640 / n));
    var width = PAD * 2 + (n - 1) * colGap;
    var bottom = TOP + rows * ROW_GAP;
    var height = bottom + 52;

    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', '사다리타기 결과 그림');
    svg.style.maxWidth = Math.max(320, width) + 'px';

    function x(col) { return PAD + col * colGap; }
    function el(tag, attrs) {
      var e = document.createElementNS(NS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      return e;
    }

    // 세로 기둥
    for (var c = 0; c < n; c++) {
      svg.appendChild(el('line', {
        x1: x(c), y1: TOP, x2: x(c), y2: bottom,
        stroke: 'var(--line-strong)', 'stroke-width': 2, 'stroke-linecap': 'round'
      }));
    }
    // 가로 발판
    state.rungs.forEach(function (r) {
      svg.appendChild(el('line', {
        x1: x(r.col), y1: TOP + (r.row + 0.5) * ROW_GAP,
        x2: x(r.col + 1), y2: TOP + (r.row + 0.5) * ROW_GAP,
        stroke: 'var(--line-strong)', 'stroke-width': 2, 'stroke-linecap': 'round'
      }));
    });

    // 참여자 이름
    state.people.forEach(function (name, i) {
      var t = el('text', {
        x: x(i), y: 24, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700,
        fill: 'var(--text)', 'font-family': 'inherit'
      });
      t.textContent = truncate(name, 5);
      svg.appendChild(t);
    });
    // 결과 항목
    state.items.forEach(function (name, i) {
      var t = el('text', {
        x: x(i), y: bottom + 30, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700,
        fill: 'var(--text)', 'font-family': 'inherit'
      });
      t.textContent = truncate(name, 8);
      svg.appendChild(t);
    });

    // 경로
    state.pathEles = [];
    state.paths.forEach(function (segs, i) {
      var d = segs.map(function (s, idx) {
        return (idx === 0 ? 'M' : 'L') + x(s[0]) + ' ' + s[1] + ' L' + x(s[2]) + ' ' + s[3];
      }).join(' ');
      var p = el('path', {
        d: d, fill: 'none', stroke: COLORS[i % COLORS.length], 'stroke-width': 4,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: '0.10',
        'vector-effect': 'non-scaling-stroke'
      });
      p.style.transition = 'opacity .3s ease';
      svg.appendChild(p);
      state.pathEles.push(p);
    });

    stage.innerHTML = '';
    stage.appendChild(svg);
  }

  function renderResultRows(revealed) {
    var box = DT.$('#ladderResult');
    if (!box) return;
    if (!state.people.length) { box.innerHTML = ''; return; }
    box.innerHTML = state.people.map(function (name, i) {
      var outcome = state.items[state.mapping[i]];
      return '<div class="ladder-result-row' + (revealed ? ' is-revealed' : '') + '" data-row="' + i + '">' +
        '<span class="p">' + DT.escapeHtml(name) + '</span><span class="arrow">→</span><span class="o">' + DT.escapeHtml(outcome) + '</span></div>';
    }).join('');
  }

  function revealAll(instant) {
    if (!state.people.length) { DT.toast('먼저 사다리를 만들어 주세요'); return; }
    clearTimeout(state.timer);
    if (instant) {
      state.pathEles.forEach(function (p) { p.setAttribute('opacity', '0.95'); });
      DT.$$('#ladderResult .ladder-result-row').forEach(function (row) { row.classList.add('is-revealed'); });
      var b = DT.$('#ladderReveal');
      if (b) b.textContent = '다시 보기';
      return;
    }
    state.pathEles.forEach(function (p) { p.setAttribute('opacity', '0.10'); });
    DT.$$('#ladderResult .ladder-result-row').forEach(function (row) { row.classList.remove('is-revealed'); });

    var i = 0;
    function step() {
      if (i >= state.pathEles.length) {
        var btn = DT.$('#ladderReveal');
        if (btn) btn.textContent = '다시 보기';
        return;
      }
      state.pathEles[i].setAttribute('opacity', '0.95');
      var row = DT.$('#ladderResult .ladder-result-row[data-row="' + i + '"]');
      if (row) row.classList.add('is-revealed');
      i++;
      state.timer = setTimeout(step, 320);
    }
    step();
  }

  function reset() {
    clearTimeout(state.timer);
    state.pathEles.forEach(function (p) { p.setAttribute('opacity', '0.10'); });
    DT.$$('#ladderResult .ladder-result-row').forEach(function (row) { row.classList.remove('is-revealed'); });
    var btn = DT.$('#ladderReveal');
    if (btn) btn.textContent = '결과 보기';
  }

  /* ---------------- 랜덤 뽑기 ---------------- */
  function pick() {
    var items = parseLines((DT.$('#pickItems') || {}).value);
    var count = Math.max(1, Math.round(DT.num((DT.$('#pickCount') || {}).value) || 1));
    var noRepeat = !!(DT.$('#pickNoRepeat') && DT.$('#pickNoRepeat').checked);
    var out = DT.$('#pickResult');
    if (!out) return;
    if (!items.length) { DT.toast('뽑을 항목을 입력해 주세요'); return; }
    if (noRepeat && count > items.length) {
      DT.toast('중복 없이 뽑으려면 개수를 ' + items.length + '개 이하로 줄여 주세요');
      return;
    }

    function drawOnce() {
      var pool = items.slice();
      var result = [];
      for (var i = 0; i < count; i++) {
        if (!pool.length) break;
        if (noRepeat) {
          var idx = rndInt(pool.length);
          result.push(pool[idx]);
          pool.splice(idx, 1);
        } else {
          result.push(pool[rndInt(pool.length)]);
        }
      }
      return result;
    }

    var ticks = 0;
    var timer = setInterval(function () {
      ticks++;
      var r = drawOnce();
      out.innerHTML = r.map(function (v) { return '<span class="chip">' + DT.escapeHtml(v) + '</span>'; }).join('');
      if (ticks > 9) {
        clearInterval(timer);
        var finalR = drawOnce();
        out.innerHTML = finalR.map(function (v) { return '<span class="chip is-win">' + DT.escapeHtml(v) + '</span>'; }).join('');
      }
    }, 65);
  }

  function updateCounts() {
    var pc = DT.$('#peopleCount');
    if (pc) pc.textContent = parseLines((DT.$('#ladderPeople') || {}).value).length + '명';
    var ic = DT.$('#itemCount');
    if (ic) ic.textContent = parseLines((DT.$('#ladderItems') || {}).value).length + '개';
  }

  function init() {
    if (!DT.$('#ladderPeople')) return;
    var buildBtn = DT.$('#ladderBuild');
    function syncCountToLists(targetN) {
    var n = DT.clamp(Math.round(DT.num(targetN) || 2), 2, 20);
    var pEl = DT.$('#ladderPeople');
    var iEl = DT.$('#ladderItems');
    if (!pEl || !iEl) return;
    var people = parseLines(pEl.value);
    var items = parseLines(iEl.value);
    while (people.length < n) people.push('참여자 ' + (people.length + 1));
    if (people.length > n) people = people.slice(0, n);
    while (items.length < n) items.push('통과');
    if (items.length > n) items = items.slice(0, n);
    pEl.value = people.join('\n');
    iEl.value = items.join('\n');
    build();
  }

  var countInput = DT.$('#ladderCount');
  var applyCountBtn = DT.$('#ladderApplyCount');
  if (countInput) {
    countInput.addEventListener('change', function () { syncCountToLists(countInput.value); });
  }
  if (applyCountBtn && countInput) {
    applyCountBtn.addEventListener('click', function () { syncCountToLists(countInput.value); });
  }
  if (buildBtn) buildBtn.addEventListener('click', function () { build(); });
    var revealBtn = DT.$('#ladderReveal');
    if (revealBtn) revealBtn.addEventListener('click', function () { revealAll(false); });
    var resetBtn = DT.$('#ladderReset');
    if (resetBtn) resetBtn.addEventListener('click', reset);
    DT.$$('#ladderPeople, #ladderItems').forEach(function (el) {
      el.addEventListener('input', function () { updateCounts(); reset(); });
    });
    var pickBtn = DT.$('#pickBtn');
    if (pickBtn) pickBtn.addEventListener('click', pick);

    // 예시 채우기
    var sampleBtn = DT.$('#ladderSample');
    if (sampleBtn) sampleBtn.addEventListener('click', function () {
      DT.$('#ladderPeople').value = '나\n친구 A\n친구 B\n친구 C';
      DT.$('#ladderItems').value = '아메리카노\n라떼\n주스\n물';
      updateCounts();
      build();
    });

    updateCounts();
    build();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* 공유 모듈(share-card.js)이 쓰는 최소 API */
  DT.ladder = {
    buildWithSeed: function (seed) {
      var ppl = DT.$('#ladderPeople');
      var itm = DT.$('#ladderItems');
      if (!ppl || !itm) return;
      build(seed);
    },
    revealAll: function (instant) { revealAll(instant !== false); },
    snapshot: function () {
      return {
        people: state.people.slice(),
        items: state.items.slice(),
        mapping: state.mapping.slice(),
        seed: state.seed
      };
    }
  };
})();
