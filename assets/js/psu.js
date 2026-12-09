/* =============================================================================
   PC 소비전력 · 파워서플라이 용량 계산기
   계산 방식
   - CPU: 제조사가 공개한 최대 터보/PPT(패키지 전력) 값
   - GPU: TGP(그래픽 카드 전체 소비전력) 값
   - 그 외: 메인보드 35W + RAM 3W/개 + NVMe 7W/개 + SATA SSD 5W/개 + HDD 9W/개
            + 팬 2.5W/개 + 쿨러(공랭 5W / 수랭 15W) + RGB 10W
   - 권장 파워 = (예상 최대 소비전력 × 1.4)를 50W 단위로 올림, 최소 450W
     (순간 피크·노화·효율을 고려한 실용적 여유율)
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var BASE = {
    board: 35,
    ramPerStick: 3,
    nvme: 7,
    sataSsd: 5,
    hdd: 9,
    fan: 2.5,
    airCooler: 5,
    aioCooler: 15,
    rgb: 10
  };

  function optPower(select) {
    if (!select) return 0;
    var opt = select.options[select.selectedIndex];
    if (!opt) return 0;
    return DT.num(opt.getAttribute('data-w'));
  }
  function optLabel(select) {
    if (!select) return '';
    var opt = select.options[select.selectedIndex];
    return opt ? opt.textContent.trim() : '';
  }

  var PSU_SIZES = [450, 500, 550, 600, 650, 700, 750, 800, 850, 1000, 1200, 1500];

  function recommendPsu(total) {
    var need = Math.max(450, total * 1.4);
    for (var i = 0; i < PSU_SIZES.length; i++) {
      if (PSU_SIZES[i] >= need) return PSU_SIZES[i];
    }
    return PSU_SIZES[PSU_SIZES.length - 1];
  }

  function calc(opts) {
    opts = opts || {};
    var cpu = Math.max(0, DT.num(opts.cpu));
    var gpu = Math.max(0, DT.num(opts.gpu));
    var ram = Math.max(0, DT.num(opts.ram));
    var nvme = Math.max(0, DT.num(opts.nvme));
    var sata = Math.max(0, DT.num(opts.sata));
    var hdd = Math.max(0, DT.num(opts.hdd));
    var fans = Math.max(0, DT.num(opts.fans));
    var cooler = Math.max(0, DT.num(opts.cooler));
    var rgb = opts.rgb ? BASE.rgb : 0;

    var parts = [
      { key: 'cpu', label: opts.cpuLabel || 'CPU', w: cpu },
      { key: 'gpu', label: opts.gpuLabel || '그래픽카드', w: gpu },
      { key: 'board', label: '메인보드', w: BASE.board },
      { key: 'ram', label: 'RAM ' + ram + '개', w: ram * BASE.ramPerStick },
      { key: 'nvme', label: 'NVMe SSD ' + nvme + '개', w: nvme * BASE.nvme },
      { key: 'sata', label: 'SATA SSD ' + sata + '개', w: sata * BASE.sataSsd },
      { key: 'hdd', label: 'HDD ' + hdd + '개', w: hdd * BASE.hdd },
      { key: 'fans', label: '케이스 팬 ' + fans + '개', w: fans * BASE.fan },
      { key: 'cooler', label: 'CPU 쿨러', w: cooler },
      { key: 'rgb', label: 'RGB 조명', w: rgb }
    ].filter(function (p) { return p.w > 0; });

    var total = parts.reduce(function (s, p) { return s + p.w; }, 0);
    var recommended = recommendPsu(total);
    var headroom = total > 0 ? (recommended - total) / total * 100 : 0;
    var idle = Math.round(35 + total * 0.18);

    return {
      total: total,
      recommended: recommended,
      headroom: headroom,
      idle: idle,
      parts: parts,
      gpu: gpu,
      cpu: cpu
    };
  }

  DT.psu = { calc: calc, BASE: BASE, recommendPsu: recommendPsu, PSU_SIZES: PSU_SIZES };

  function render() {
    var cpuSel = DT.$('#psuCpu');
    if (!cpuSel) return;
    var gpuSel = DT.$('#psuGpu');
    var r = calc({
      cpu: optPower(cpuSel),
      cpuLabel: optLabel(cpuSel),
      gpu: optPower(gpuSel),
      gpuLabel: optLabel(gpuSel),
      ram: DT.num((DT.$('#psuRam') || {}).value),
      nvme: DT.num((DT.$('#psuNvme') || {}).value),
      sata: DT.num((DT.$('#psuSata') || {}).value),
      hdd: DT.num((DT.$('#psuHdd') || {}).value),
      fans: DT.num((DT.$('#psuFans') || {}).value),
      cooler: DT.num((DT.$('#psuCooler') || {}).value),
      rgb: !!(DT.$('#psuRgb') && DT.$('#psuRgb').checked)
    });

    var recEl = DT.$('#psuRecommended');
    if (recEl) recEl.textContent = DT.fmt(r.recommended) + 'W';
    var totalEl = DT.$('#psuTotal');
    if (totalEl) totalEl.textContent = DT.fmt(r.total, r.total % 1 ? 1 : 0) + 'W';
    var headEl = DT.$('#psuHeadroom');
    if (headEl) headEl.textContent = DT.fmt(r.headroom, 0) + '%';
    var idleEl = DT.$('#psuIdle');
    if (idleEl) idleEl.textContent = '약 ' + DT.fmt(r.idle) + 'W';

    var subEl = DT.$('#psuSub');
    if (subEl) subEl.textContent = optLabel(cpuSel) + ' + ' + optLabel(gpuSel) + ' 기준 · 여유율 ' + DT.fmt(r.headroom, 0) + '%';

    var badge = DT.$('#psuBadge');
    if (badge) {
      var label, cls;
      if (r.total < 280) { label = '저전력'; cls = 'badge-good'; }
      else if (r.total < 420) { label = '표준'; cls = 'badge-good'; }
      else if (r.total < 600) { label = '고성능'; cls = 'badge-warn'; }
      else { label = '하이엔드'; cls = 'badge-bad'; }
      badge.textContent = label;
      badge.className = 'badge ' + cls;
    }

    var tbody = DT.$('#psuBreakdown');
    if (tbody) {
      tbody.innerHTML = r.parts.map(function (p) {
        return '<tr><td>' + DT.escapeHtml(p.label) + '</td><td>' + DT.fmt(p.w, p.w % 1 ? 1 : 0) + 'W</td></tr>';
      }).join('') + '<tr><td><strong>합계</strong></td><td><strong>' + DT.fmt(r.total, r.total % 1 ? 1 : 0) + 'W</strong></td></tr>';
    }

    var guide = DT.$('#psuGuide');
    if (guide) {
      var text;
      if (r.recommended <= 500) text = '500W 80PLUS 브론즈 이상이면 충분합니다.';
      else if (r.recommended <= 650) text = '650W 80PLUS 브론즈~골드 제품을 권장합니다.';
      else if (r.recommended <= 850) text = '850W 80PLUS 골드 이상, 12V 출력(단일 레일)이 충분한 제품을 고르세요.';
      else text = '1000W 이상 80PLUS 골드/플래티넘, ATX 3.x(12V-2x6 케이블) 제품을 권장합니다.';
      guide.textContent = text;
    }
  }

  function init() {
    if (!DT.$('#psuCpu')) return;
    DT.$$('#psuForm input, #psuForm select').forEach(function (el) {
      el.addEventListener('change', render);
      el.addEventListener('input', render);
    });
    var form = DT.$('#psuForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
