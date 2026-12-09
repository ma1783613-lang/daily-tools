/* =============================================================================
   생활 단위 변환기 (unitconv.js)
   - 넓이(평·㎡·ft²), 길이, 무게(g·kg·oz·lb·근), 온도(℃·℉·K), 데이터 용량(GB·GiB)
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var CATEGORIES = {
    area: {
      label: '넓이 (평수)',
      presets: [
        { label: '18평', val: 18, unit: 'py' },
        { label: '24평', val: 24, unit: 'py' },
        { label: '32평', val: 32, unit: 'py' },
        { label: '59㎡', val: 59, unit: 'sqm' },
        { label: '84㎡', val: 84, unit: 'sqm' }
      ],
      units: [
        { id: 'py', name: '평', toBase: function (v) { return v * 3.305785; }, fromBase: function (b) { return b / 3.305785; } },
        { id: 'sqm', name: '제곱미터 (㎡)', toBase: function (v) { return v; }, fromBase: function (b) { return b; } },
        { id: 'sqft', name: '제곱피트 (ft²)', toBase: function (v) { return v * 0.092903; }, fromBase: function (b) { return b / 0.092903; } },
        { id: 'acre', name: '에이커 (acre)', toBase: function (v) { return v * 4046.856; }, fromBase: function (b) { return b / 4046.856; } }
      ]
    },
    length: {
      label: '길이',
      presets: [
        { label: '1인치', val: 1, unit: 'in' },
        { label: '27인치', val: 27, unit: 'in' },
        { label: '100cm', val: 100, unit: 'cm' },
        { label: '1마일', val: 1, unit: 'mi' }
      ],
      units: [
        { id: 'mm', name: '밀리미터 (mm)', toBase: function (v) { return v / 1000; }, fromBase: function (b) { return b * 1000; } },
        { id: 'cm', name: '센티미터 (cm)', toBase: function (v) { return v / 100; }, fromBase: function (b) { return b * 100; } },
        { id: 'm', name: '미터 (m)', toBase: function (v) { return v; }, fromBase: function (b) { return b; } },
        { id: 'km', name: '킬로미터 (km)', toBase: function (v) { return v * 1000; }, fromBase: function (b) { return b / 1000; } },
        { id: 'in', name: '인치 (inch)', toBase: function (v) { return v * 0.0254; }, fromBase: function (b) { return b / 0.0254; } },
        { id: 'ft', name: '피트 (ft)', toBase: function (v) { return v * 0.3048; }, fromBase: function (b) { return b / 0.3048; } },
        { id: 'mi', name: '마일 (mile)', toBase: function (v) { return v * 1609.344; }, fromBase: function (b) { return b / 1609.344; } }
      ]
    },
    weight: {
      label: '무게',
      presets: [
        { label: '1근 (600g)', val: 1, unit: 'geun' },
        { label: '1파운드', val: 1, unit: 'lb' },
        { label: '10온스', val: 10, unit: 'oz' },
        { label: '1kg', val: 1, unit: 'kg' }
      ],
      units: [
        { id: 'g', name: '그램 (g)', toBase: function (v) { return v; }, fromBase: function (b) { return b; } },
        { id: 'kg', name: '킬로그램 (kg)', toBase: function (v) { return v * 1000; }, fromBase: function (b) { return b / 1000; } },
        { id: 'oz', name: '온스 (oz)', toBase: function (v) { return v * 28.34952; }, fromBase: function (b) { return b / 28.34952; } },
        { id: 'lb', name: '파운드 (lb)', toBase: function (v) { return v * 453.59237; }, fromBase: function (b) { return b / 453.59237; } },
        { id: 'geun', name: '근 (600g)', toBase: function (v) { return v * 600; }, fromBase: function (b) { return b / 600; } }
      ]
    },
    temp: {
      label: '온도',
      presets: [
        { label: '0℃', val: 0, unit: 'c' },
        { label: '25℃', val: 25, unit: 'c' },
        { label: '100℃', val: 100, unit: 'c' },
        { label: '350℉ (오븐)', val: 350, unit: 'f' }
      ],
      units: [
        { id: 'c', name: '섭씨 (℃)', toBase: function (v) { return v; }, fromBase: function (b) { return b; } },
        { id: 'f', name: '화씨 (℉)', toBase: function (v) { return (v - 32) * 5 / 9; }, fromBase: function (b) { return b * 9 / 5 + 32; } },
        { id: 'k', name: '켈빈 (K)', toBase: function (v) { return v - 273.15; }, fromBase: function (b) { return b + 273.15; } }
      ]
    },
    data: {
      label: '저장용량',
      presets: [
        { label: '256GB', val: 256, unit: 'gb' },
        { label: '512GB', val: 512, unit: 'gb' },
        { label: '1TB', val: 1, unit: 'tb' },
        { label: '2TB', val: 2, unit: 'tb' }
      ],
      units: [
        { id: 'mb', name: 'MB (10진)', toBase: function (v) { return v / 1000; }, fromBase: function (b) { return b * 1000; } },
        { id: 'gb', name: 'GB (제조사 표기)', toBase: function (v) { return v; }, fromBase: function (b) { return b; } },
        { id: 'gib', name: 'GiB (윈도우 실용량)', toBase: function (v) { return v * 1.073741824; }, fromBase: function (b) { return b / 1.073741824; } },
        { id: 'tb', name: 'TB (10진)', toBase: function (v) { return v * 1000; }, fromBase: function (b) { return b / 1000; } },
        { id: 'tib', name: 'TiB (2진)', toBase: function (v) { return v * 1099.511627776; }, fromBase: function (b) { return b / 1099.511627776; } }
      ]
    }
  };

  var catTabs = DT.$$('.seg-tab[data-unit-cat]');
  var valInput = DT.$('#unitVal');
  var unitSelect = DT.$('#unitFrom');
  var presetWrap = DT.$('#unitPresets');
  var gridEl = DT.$('#unitGrid');

  var curCat = 'area';

  function formatNum(n) {
    if (!isFinite(n)) return '0';
    var abs = Math.abs(n);
    var digits = abs === 0 ? 0 : abs >= 1000 ? 2 : abs >= 1 ? 3 : 5;
    return Number(n.toFixed(digits)).toLocaleString('ko-KR', { maximumFractionDigits: digits });
  }

  function renderCategory() {
    var cfg = CATEGORIES[curCat];
    unitSelect.innerHTML = cfg.units.map(function (u) {
      return '<option value="' + u.id + '">' + DT.escapeHtml(u.name) + '</option>';
    }).join('');
    presetWrap.innerHTML = cfg.presets.map(function (p, i) {
      return '<button type="button" class="btn btn-secondary btn-sm" data-preset-idx="' + i + '">' + DT.escapeHtml(p.label) + '</button>';
    }).join('');
    DT.$$('[data-preset-idx]', presetWrap).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = cfg.presets[Number(btn.getAttribute('data-preset-idx'))];
        if (!p) return;
        valInput.value = String(p.val);
        unitSelect.value = p.unit;
        renderResults();
      });
    });
    if (curCat === 'area') valInput.value = '32';
    else if (curCat === 'temp') valInput.value = '25';
    else if (curCat === 'data') valInput.value = '1';
    else valInput.value = '1';
    renderResults();
  }

  function renderResults() {
    var cfg = CATEGORIES[curCat];
    var fromId = unitSelect.value;
    var fromUnit = cfg.units.find(function (u) { return u.id === fromId; }) || cfg.units[0];
    var raw = DT.num(valInput.value);
    var base = fromUnit.toBase(raw);

    gridEl.innerHTML = cfg.units.map(function (u) {
      var out = formatNum(u.fromBase(base));
      var cls = 'unit-item' + (u.id === fromUnit.id ? ' is-source' : '');
      return '<button type="button" class="' + cls + '" data-copy-val="' + DT.escapeHtml(out) + '">' +
        '<span class="unit-item-name">' + DT.escapeHtml(u.name) + '</span>' +
        '<span class="unit-item-val">' + DT.escapeHtml(out) + '</span>' +
      '</button>';
    }).join('');

    DT.$$('.unit-item', gridEl).forEach(function (btn) {
      btn.addEventListener('click', function () {
        DT.copy(btn.getAttribute('data-copy-val'));
      });
    });
  }

  catTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      curCat = tab.getAttribute('data-unit-cat') || 'area';
      catTabs.forEach(function (t) { t.classList.toggle('is-active', t === tab); });
      renderCategory();
    });
  });

  valInput.addEventListener('input', renderResults);
  unitSelect.addEventListener('change', renderResults);

  renderCategory();
})();
