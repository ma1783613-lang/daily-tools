/* =============================================================================
   블루툴즈넷 결과 공유 (share-card.js)
   - 🔗 결과 링크: 현재 입력값을 URL 쿼리스트링(s=1&...)으로 직렬화해 복사/공유
   - 🖼️ 결과 이미지: 브라우저 Canvas로 결과 카드 PNG를 그려 바로 다운로드
   - 공유 링크를 열면 각 도구의 입력값이 자동 복원되고 결과가 다시 계산됩니다.
   - 외부 전송은 없습니다. (링크 복사 = 사용자가 직접 붙여넣는 방식)
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var BRAND = '블루툴즈넷';
  var HOST = 'bluekiss.net';
  var FONT = '"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", "Segoe UI", Roboto, sans-serif';

  /* ------------------------------------------------------------------ */
  /* 작은 도우미                                                         */
  /* ------------------------------------------------------------------ */
  function byId(id) { return document.getElementById(id); }

  function textOf(id) {
    var e = byId(id);
    return e ? String(e.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function fire(el, type) {
    if (!el) return;
    try { el.dispatchEvent(new Event(type, { bubbles: true })); } catch (e) {}
  }

  function num(v) {
    var n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }

  function qnum(q, key, fallback) {
    if (!q.has(key)) return fallback;
    var v = num(q.get(key));
    return isFinite(v) ? v : fallback;
  }

  function setValue(id, value) {
    var el = byId(id);
    if (!el) return false;
    el.value = value;
    return true;
  }

  function setMoney(id, value) {
    var el = byId(id);
    if (!el) return false;
    el.value = DT.fmt(Math.round(num(value)));
    return true;
  }

  function selectValue(id, value) {
    var el = byId(id);
    if (!el) return false;
    el.value = String(value);
    if (el.value !== String(value)) return false;
    fire(el, 'change');
    return true;
  }

  function checkRadio(name, value) {
    var el = document.querySelector('input[name="' + name + '"][value="' + value + '"]');
    if (!el) return false;
    var form = el.form;
    DT.$$('input[name="' + name + '"]', form || document).forEach(function (r) { r.checked = false; });
    el.checked = true;
    fire(el, 'change');
    return true;
  }

  function copyText(text, okMsg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); DT.toast(okMsg || '복사했어요'); }
      catch (e) { DT.toast('복사하지 못했어요. 주소창의 링크를 직접 복사해 주세요.'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { DT.toast(okMsg || '복사했어요'); }, fallback);
    } else { fallback(); }
  }

  function hasNativeShare() { return typeof navigator.share === 'function'; }

  function trackShare(kind, id) {
    if (DT.track) DT.track('share_' + kind, { tool: id });
  }

  /* ------------------------------------------------------------------ */
  /* URL 만들기 / 복원                                                   */
  /* ------------------------------------------------------------------ */
  function shareBase() {
    return location.origin + location.pathname;
  }

  function buildUrl(params) {
    var usp = new URLSearchParams();
    usp.set('s', '1');
    Object.keys(params || {}).forEach(function (k) {
      var v = params[k];
      if (v === null || v === undefined || v === '') return;
      usp.set(k, String(v));
    });
    return shareBase() + '?' + usp.toString();
  }

  /* ------------------------------------------------------------------ */
  /* Canvas 결과 카드                                                    */
  /* ------------------------------------------------------------------ */
  function roundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function setFont(ctx, size, weight) {
    ctx.font = (weight || 400) + ' ' + size + 'px ' + FONT;
  }

  function fitFont(ctx, text, maxWidth, startSize, weight) {
    var size = startSize;
    setFont(ctx, size, weight);
    while (size > 16 && ctx.measureText(text).width > maxWidth) {
      size -= 2;
      setFont(ctx, size, weight);
    }
    return size;
  }

  function wrapText(ctx, text, maxWidth) {
    var out = [];
    var line = '';
    var chars = Array.from(String(text || ''));
    for (var i = 0; i < chars.length; i++) {
      var next = line + chars[i];
      if (ctx.measureText(next).width > maxWidth && line) {
        out.push(line);
        line = chars[i];
      } else {
        line = next;
      }
    }
    if (line) out.push(line);
    return out;
  }

  function todayLabel() {
    var d = new Date();
    return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.';
  }

  function drawCard(data) {
    var W = 1080;
    var H = 1350;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;

    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var C = dark ? {
      bg1: '#0b1220', bg2: '#101c33', bg3: '#0c1526',
      text: '#e9eef7', soft: '#c3ccdb', muted: '#93a1b7',
      line: 'rgba(147,161,183,.26)', panel: 'rgba(139,147,255,.14)',
      brand: '#a5abff', accent: '#2dd4bf'
    } : {
      bg1: '#eef2ff', bg2: '#ffffff', bg3: '#f6f9ff',
      text: '#16202e', soft: '#3d4a5c', muted: '#5c697d',
      line: 'rgba(92,105,125,.18)', panel: '#eef0ff',
      brand: '#4338ca', accent: '#0f766e'
    };

    // 배경
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, C.bg1);
    bg.addColorStop(0.55, C.bg2);
    bg.addColorStop(1, C.bg3);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 상단 브랜드 라인
    var accent = ctx.createLinearGradient(0, 0, W, 0);
    accent.addColorStop(0, dark ? '#8b93ff' : '#4f46e5');
    accent.addColorStop(1, dark ? '#2dd4bf' : '#0d9488');
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, W, 8);

    // 로고
    var logo = ctx.createLinearGradient(84, 84, 160, 160);
    logo.addColorStop(0, dark ? '#8b93ff' : '#4f46e5');
    logo.addColorStop(1, dark ? '#2dd4bf' : '#0d9488');
    ctx.fillStyle = logo;
    roundRect(ctx, 84, 84, 76, 76, 22);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    setFont(ctx, 40, 800);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('B', 122, 125);

    // 브랜드 텍스트
    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    setFont(ctx, 36, 800);
    ctx.fillText(BRAND, 182, 106);
    ctx.fillStyle = C.muted;
    setFont(ctx, 24, 500);
    ctx.fillText(HOST, 182, 142);

    // 날짜
    ctx.textAlign = 'right';
    ctx.fillStyle = C.muted;
    setFont(ctx, 24, 500);
    ctx.fillText(todayLabel(), W - 84, 118);

    // 구분선
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(84, 218);
    ctx.lineTo(W - 84, 218);
    ctx.stroke();

    // 도구 이름
    ctx.textAlign = 'left';
    ctx.fillStyle = C.text;
    var titleSize = fitFont(ctx, data.title || '', W - 168, 50, 800);
    setFont(ctx, titleSize, 800);
    ctx.fillText(data.title || '', 84, 300);

    // 헤드라인 카드
    roundRect(ctx, 84, 342, W - 168, 288, 34);
    ctx.fillStyle = C.panel;
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = C.muted;
    setFont(ctx, 30, 600);
    ctx.fillText(data.headlineLabel || '결과', 136, 412);

    ctx.fillStyle = C.brand;
    var hv = String(data.headlineValue || '—');
    var hSize = fitFont(ctx, hv, W - 272, 96, 900);
    setFont(ctx, hSize, 900);
    ctx.fillText(hv, 136, 510);

    if (data.headlineSub) {
      ctx.fillStyle = C.soft;
      var subSize = fitFont(ctx, data.headlineSub, W - 272, 27, 500);
      setFont(ctx, subSize, 500);
      ctx.fillText(data.headlineSub, 136, 586);
    }

    // 항목 (최대 5줄) — 안내 문구와 푸터 자리를 먼저 확보하고 줄 높이를 맞춥니다.
    var rows = (data.rows || []).slice(0, 5);
    ctx.textAlign = 'left';
    setFont(ctx, 25, 500);
    var noteLines = data.note ? wrapText(ctx, data.note, W - 168).slice(0, 2) : [];
    var noteHeight = noteLines.length * 36;
    var rowY = 702;
    var rowsBottomLimit = H - 150 - noteHeight - 34;
    var rowH = Math.min(108, Math.floor((rowsBottomLimit - rowY) / Math.max(1, rows.length)));
    rows.forEach(function (row, i) {
      var y = rowY + i * rowH;
      ctx.textAlign = 'left';
      ctx.fillStyle = C.muted;
      var kSize = fitFont(ctx, String(row[0]), 400, 32, 600);
      setFont(ctx, kSize, 600);
      ctx.fillText(String(row[0]), 84, y);

      ctx.textAlign = 'right';
      ctx.fillStyle = C.text;
      var vText = String(row[1]);
      var vSize = fitFont(ctx, vText, 470, 36, 800);
      setFont(ctx, vSize, 800);
      ctx.fillText(vText, W - 84, y);

      if (i < rows.length - 1) {
        ctx.strokeStyle = C.line;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(84, y + rowH / 2 + 4);
        ctx.lineTo(W - 84, y + rowH / 2 + 4);
        ctx.stroke();
      }
    });

    // 안내 문구
    if (noteLines.length) {
      ctx.textAlign = 'left';
      ctx.fillStyle = C.muted;
      setFont(ctx, 25, 500);
      var noteY = rowY + rows.length * rowH + 22;
      noteLines.forEach(function (line, i) {
        ctx.fillText(line, 84, noteY + i * 36);
      });
    }

    // 푸터
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(84, H - 132);
    ctx.lineTo(W - 84, H - 132);
    ctx.stroke();

    ctx.fillStyle = C.brand;
    setFont(ctx, 28, 800);
    ctx.textAlign = 'left';
    ctx.fillText(HOST, 84, H - 80);

    ctx.fillStyle = C.muted;
    setFont(ctx, 24, 500);
    ctx.textAlign = 'right';
    ctx.fillText('결과는 참고용입니다', W - 84, H - 80);

    return canvas;
  }

  function stamp() {
    var d = new Date();
    var mm = String(d.getMonth() + 1);
    var dd = String(d.getDate());
    if (mm.length < 2) mm = '0' + mm;
    if (dd.length < 2) dd = '0' + dd;
    return '' + d.getFullYear() + mm + dd;
  }

  function canvasToBlob(canvas, cb) {
    if (canvas.toBlob) {
      canvas.toBlob(cb, 'image/png');
      return;
    }
    try {
      var data = canvas.toDataURL('image/png');
      var bin = atob(data.split(',')[1]);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      cb(new Blob([arr], { type: 'image/png' }));
    } catch (e) { cb(null); }
  }

  function saveCanvas(canvas, filename) {
    canvasToBlob(canvas, function (blob) {
      if (!blob) { DT.toast('이미지를 만들지 못했어요'); return; }
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        URL.revokeObjectURL(url);
        if (a.parentNode) a.parentNode.removeChild(a);
      }, 1500);
      DT.toast('결과 카드 PNG를 저장했어요');
    });
  }

  /* ------------------------------------------------------------------ */
  /* 도구별 설정                                                        */
  /* ------------------------------------------------------------------ */
  var TOOLS = {};

  /* ---- 연봉 실수령액 ---- */
  TOOLS.salary = {
    title: '연봉 실수령액 계산기',
    params: function () {
      return {
        annual: DT.num((byId('annual') || {}).value),
        dep: DT.num((byId('dependents') || {}).value) || 1,
        child: DT.num((byId('children') || {}).value) || 0,
        nontax: DT.num((byId('nontaxable') || {}).value) || 0
      };
    },
    collect: function () {
      if (!DT.salary) return null;
      var p = this.params();
      if (!(p.annual > 0)) return null;
      var r = DT.salary.calc({
        annualGross: p.annual * 10000,
        dependents: p.dep,
        children: p.child,
        monthlyNontaxable: p.nontax * 10000
      });
      return {
        title: '연봉 실수령액 계산기',
        headlineLabel: '월 실수령액',
        headlineValue: DT.won(r.netMonthly),
        headlineSub: '연봉 ' + DT.fmt(p.annual) + '만원 · 연 실수령 ' + DT.won(r.netAnnual),
        rows: [
          ['월 급여 (세전)', DT.won(r.monthlyGross)],
          ['4대보험 (근로자)', DT.won(r.insuranceTotal)],
          ['소득세 + 지방세', DT.won(r.monthlyIncomeTax + r.monthlyLocalTax)],
          ['총 공제율', DT.fmt(r.effectiveRate, 1) + '%'],
          ['부양가족', p.dep + '명 (본인 포함)']
        ],
        note: '2026년 4대보험 요율 기준 간이 계산 · 참고용',
        file: 'salary'
      };
    },
    restore: function (q) {
      if (!q.has('annual')) return false;
      setMoney('annual', qnum(q, 'annual', 0));
      setValue('dependents', String(DT.clamp(Math.round(qnum(q, 'dep', 1)), 1, 6)));
      setValue('children', String(DT.clamp(Math.round(qnum(q, 'child', 0)), 0, 3)));
      setMoney('nontaxable', qnum(q, 'nontax', 0));
      fire(byId('annual'), 'input');
      return true;
    }
  };

  /* ---- 시급·주휴수당 ---- */
  TOOLS['wage-calc'] = {
    title: '시급·주휴수당 계산기',
    params: function () {
      var p = {};
      p.mode = (DT.$('input[name="wageMode"]:checked') || {}).value || 'hourly';
      p.hourly = DT.num((byId('hourly') || {}).value);
      p.monthly = DT.num((byId('monthlyPay') || {}).value);
      p.days = DT.num((byId('workDays') || {}).value);
      p.hours = DT.num((byId('hoursPerDay') || {}).value);
      p.wh = DT.num((byId('weeklyHours') || {}).value);
      p.holiday = (byId('holidayToggle') && byId('holidayToggle').checked) ? 1 : 0;
      p.deduct = (DT.$('input[name="deductMode"]:checked') || {}).value || 'none';
      return p;
    },
    collect: function () {
      if (!DT.wage) return null;
      var p = this.params();
      var r = DT.wage.calc(p);
      if (!r || !(r.monthlyGross > 0)) return null;
      var rows = [
        ['시급', DT.won(r.hourly)],
        ['주 소정근로시간', DT.fmt(r.weeklyHours, r.weeklyHours % 1 ? 1 : 0) + '시간'],
        ['주휴수당 (월 환산)', r.holidayMonthly > 0 ? DT.won(r.holidayMonthly) : '없음'],
        ['월 급여 (세전)', DT.won(r.monthlyGross)],
        ['공제 (' + r.deductLabel + ')', r.deduct > 0 ? '-' + DT.won(r.deduct) : '없음']
      ];
      return {
        title: '시급·주휴수당 계산기',
        headlineLabel: '월 예상 실수령액',
        headlineValue: DT.won(r.net),
        headlineSub: '월 ' + DT.fmt(r.monthlyHours) + '시간 · ' + (r.aboveMin ? '2026년 최저시급 이상' : '최저시급 미달'),
        rows: rows,
        note: '2026년 최저시급 10,320원 기준 · 주휴 포함 · 참고용',
        file: 'wage'
      };
    },
    restore: function (q) {
      if (!q.has('hourly') && !q.has('monthly')) return false;
      checkRadio('wageMode', q.get('mode') === 'monthly' ? 'monthly' : 'hourly');
      setMoney('hourly', qnum(q, 'hourly', 0));
      setMoney('monthlyPay', qnum(q, 'monthly', 0));
      setValue('workDays', String(DT.clamp(Math.round(qnum(q, 'days', 5)), 1, 7)));
      setValue('hoursPerDay', String(DT.clamp(qnum(q, 'hours', 8), 0.5, 24)));
      setValue('weeklyHours', String(DT.clamp(qnum(q, 'wh', 40), 0, 100)));
      var hol = byId('holidayToggle');
      if (hol) { hol.checked = q.get('holiday') !== '0'; fire(hol, 'change'); }
      var mode = q.get('deduct') || 'none';
      if (['none', 'insured', 'freelance'].indexOf(mode) === -1) mode = 'none';
      checkRadio('deductMode', mode);
      fire(byId('weeklyHours'), 'input');
      return true;
    }
  };

  /* ---- 대출 이자 ---- */
  TOOLS.loan = {
    title: '대출 이자 계산기',
    params: function () {
      var type = (DT.$('input[name="repayType"]:checked') || {}).value || 'equal-payment';
      return {
        p: DT.num((byId('principal') || {}).value),
        r: DT.num((byId('rate') || {}).value),
        m: DT.num((byId('months') || {}).value),
        g: DT.num((byId('grace') || {}).value),
        t: type
      };
    },
    collect: function () {
      if (!DT.loan) return null;
      var p = this.params();
      if (!(p.p > 0)) return null;
      var r = DT.loan.calc({ principal: p.p, annualRate: p.r, months: p.m, graceMonths: p.g, type: p.t });
      var typeName = p.t === 'equal-principal' ? '원금균등' : (p.t === 'bullet' ? '만기일시' : '원리금균등');
      return {
        title: '대출 이자 계산기',
        headlineLabel: textOf('loanMainLabel') || '매월 납입액',
        headlineValue: textOf('loanMainPayment'),
        headlineSub: '대출 ' + DT.won(r.principal) + ' · 연 ' + DT.fmt(r.annualRate, 1) + '% · ' + r.months + '개월',
        rows: [
          ['상환 방식', typeName],
          ['월 납입액', DT.won(r.monthlyPayment)],
          ['총 이자', DT.won(r.totalInterest)],
          ['총 상환액', DT.won(r.totalPayment)],
          ['이자 비중', DT.fmt(r.interestShare, 1) + '%']
        ],
        note: '월 단리 기준 참고 계산 · 인지세·중도상환수수료 미반영',
        file: 'loan'
      };
    },
    restore: function (q) {
      if (!q.has('p')) return false;
      setMoney('principal', qnum(q, 'p', 0));
      setValue('rate', String(qnum(q, 'r', 0)));
      setValue('months', String(DT.clamp(Math.round(qnum(q, 'm', 60)), 1, 600)));
      setValue('grace', String(DT.clamp(Math.round(qnum(q, 'g', 0)), 0, 599)));
      var t = q.get('t');
      if (['equal-payment', 'equal-principal', 'bullet'].indexOf(t) === -1) t = 'equal-payment';
      checkRadio('repayType', t);
      fire(byId('principal'), 'input');
      return true;
    }
  };

  /* ---- 퇴직금 · 실업급여 ---- */
  TOOLS['severance-calc'] = {
    title: '퇴직금·실업급여 계산기',
    isUnemployment: function () {
      var btn = DT.$('[data-sev-tab="unemployment"]');
      return !!(btn && btn.classList.contains('is-active'));
    },
    params: function () {
      var tab = this.isUnemployment() ? 'un' : 'sev';
      return {
        tab: tab,
        hire: (byId('hireDate') || {}).value || '',
        leave: (byId('leaveDate') || {}).value || '',
        days: DT.num((byId('workDays') || {}).value),
        wage: DT.num((byId('wageSum') || {}).value),
        bonus: DT.num((byId('annualBonus') || {}).value),
        aleave: DT.num((byId('annualLeave') || {}).value),
        avg: DT.num((byId('avgMonthly') || {}).value),
        period: (byId('insuredPeriod') || {}).value || '',
        age: (DT.$('input[name="ageGroup"]:checked') || {}).value || 'under50'
      };
    },
    collect: function () {
      var p = this.params();
      if (p.tab === 'un') {
        var unTotal = textOf('unHero');
        if (!unTotal || unTotal === '—') return null;
        return {
          title: '실업급여 모의계산',
          headlineLabel: '예상 총 수령액 (세전)',
          headlineValue: unTotal,
          headlineSub: (p.age === 'over50' ? '만 50세 이상' : '만 50세 미만') + ' · 가입기간 ' + textOf('unDays'),
          rows: [
            ['1일 구직급여액', textOf('unDaily')],
            ['소정급여일수', textOf('unDays')],
            ['기초일액', textOf('unBase')],
            ['수령 기간', textOf('unMonths')]
          ],
          note: '2026년 기준 상한 68,100원·하한 66,048원 적용 · 실제 지급은 고용센터 심사',
          file: 'unemployment'
        };
      }
      var sev = textOf('sevHero');
      if (!sev || sev === '—') return null;
      return {
        title: '퇴직금 모의계산',
        headlineLabel: '예상 퇴직금 (세전)',
        headlineValue: sev,
        headlineSub: p.hire && p.leave ? (p.hire + ' ~ ' + p.leave) : '재직 ' + textOf('sevDays'),
        rows: [
          ['재직일수', textOf('sevDays')],
          ['1일 평균임금', textOf('sevAvgDaily')],
          ['3개월 임금 총액', textOf('sevWageTotal')],
          ['월 평균임금 (참고)', textOf('sevAvgMonth')],
          ['1년 미만 여부', textOf('sevYearBadge')]
        ],
        note: '퇴직 전 3개월 평균임금 기준 · 퇴직소득세 미반영 · 참고용',
        file: 'severance'
      };
    },
    restore: function (q) {
      if (!q.has('tab')) return false;
      checkRadio('ageGroup', q.get('age') === 'over50' ? 'over50' : 'under50');
      setValue('hireDate', q.get('hire') || '');
      setValue('leaveDate', q.get('leave') || '');
      setValue('workDays', DT.fmt(Math.round(qnum(q, 'days', 0))));
      setMoney('wageSum', qnum(q, 'wage', 0));
      setMoney('annualBonus', qnum(q, 'bonus', 0));
      setMoney('annualLeave', qnum(q, 'aleave', 0));
      setMoney('avgMonthly', qnum(q, 'avg', 0));
      if (q.has('period')) selectValue('insuredPeriod', q.get('period'));
      if (q.get('tab') === 'un') {
        var unTab = DT.$('[data-sev-tab="unemployment"]');
        if (unTab) unTab.click();
        fire(byId('avgMonthly'), 'input');
      } else {
        var sevTab = DT.$('[data-sev-tab="severance"]');
        if (sevTab) sevTab.click();
        fire(byId('wageSum'), 'input');
      }
      return true;
    }
  };

  /* ---- 부가세 · 3.3% ---- */
  TOOLS['tax-calc'] = {
    title: '부가세·프리랜서 3.3% 계산기',
    isFree: function () {
      var btn = DT.$('[data-tax-tab="free"]');
      return !!(btn && btn.classList.contains('is-active'));
    },
    params: function () {
      var free = this.isFree();
      var dirEl = DT.$(free ? 'input[name="freeDirection"]:checked' : 'input[name="vatDirection"]:checked');
      return {
        tab: free ? 'free' : 'vat',
        dir: dirEl ? dirEl.value : '',
        amt: DT.num((byId(free ? 'freeAmount' : 'vatAmount') || {}).value)
      };
    },
    collect: function () {
      var p = this.params();
      var hero = textOf(p.tab === 'free' ? 'freeHero' : 'vatHero');
      if (!hero || hero === '—') return null;
      if (p.tab === 'free') {
        return {
          title: '프리랜서 3.3% 계산',
          headlineLabel: textOf('freeHeroLabel') || '실수령액',
          headlineValue: hero,
          headlineSub: textOf('freeSub'),
          rows: [
            ['세전 금액', textOf('freeGrossOut')],
            ['소득세 3%', textOf('freeIncomeOut')],
            ['지방소득세 0.3%', textOf('freeLocalOut')],
            ['원천징수 합계', textOf('freeWithheldOut')],
            ['실효 공제율', textOf('freeRateOut')]
          ],
          note: '원 단위 절사 기준 · 실제 지급액과 1~2원 차이가 날 수 있습니다',
          file: 'freelance'
        };
      }
      return {
        title: '부가세 계산',
        headlineLabel: textOf('vatHeroLabel') || '부가세 포함 합계',
        headlineValue: hero,
        headlineSub: textOf('vatSub'),
        rows: [
          ['공급가액', textOf('vatSupplyOut')],
          ['부가세 (10%)', textOf('vatTaxOut')],
          ['합계금액', textOf('vatTotalOut')],
          ['합계 중 부가세 비중', textOf('vatRateOut')]
        ],
        note: '부가세 10% 기준 · 원 단위 절사',
        file: 'vat'
      };
    },
    restore: function (q) {
      if (!q.has('tab')) return false;
      var tab = q.get('tab') === 'free' ? 'free' : 'vat';
      var btn = DT.$('[data-tax-tab="' + tab + '"]');
      if (btn) btn.click();
      DT.$$('input[name="' + (tab === 'free' ? 'freeDirection' : 'vatDirection') + '"]').forEach(function (r) { r.checked = false; });
      var dir = q.get('dir');
      if (dir) {
        var radio = DT.$('input[name="' + (tab === 'free' ? 'freeDirection' : 'vatDirection') + '"][value="' + dir + '"]');
        if (radio) radio.checked = true;
      }
      setMoney(tab === 'free' ? 'freeAmount' : 'vatAmount', qnum(q, 'amt', 0));
      fire(byId(tab === 'free' ? 'freeAmount' : 'vatAmount'), 'input');
      return true;
    }
  };

  /* ---- 관부가세 ---- */
  TOOLS['customs-calc'] = {
    title: '해외직구 관부가세 계산기',
    params: function () {
      return {
        cur: (byId('ccCurrency') || {}).value || 'usd',
        rate: DT.num((byId('ccRate') || {}).value),
        goods: DT.num((byId('ccGoods') || {}).value),
        ship: DT.num((byId('ccShip') || {}).value),
        country: (byId('ccCountry') || {}).value || 'other',
        cat: (byId('ccCategory') || {}).value || 'general',
        duty: DT.num((byId('ccCustomDuty') || {}).value),
        usd: DT.num((byId('ccUsdRate') || {}).value)
      };
    },
    collect: function () {
      var p = this.params();
      var hero = textOf('ccHero');
      if (!hero || hero === '—') return null;
      return {
        title: '해외직구 관부가세 계산기',
        headlineLabel: textOf('ccHeroLabel') || '예상 세액',
        headlineValue: hero,
        headlineSub: textOf('ccSub'),
        rows: [
          ['물품가 (USD 환산)', textOf('ccUsdValue')],
          ['과세가격 (원화)', textOf('ccCif')],
          ['관세', textOf('ccDuty')],
          ['부가세 (10%)', textOf('ccVat')],
          ['원화 총 결제액', textOf('ccGrandTotal')]
        ],
        note: '환율·관세율은 입력값 기준 · 실제 고지 금액과 다를 수 있습니다',
        file: 'customs'
      };
    },
    restore: function (q) {
      if (!q.has('goods')) return false;
      if (q.has('cur')) selectValue('ccCurrency', q.get('cur'));
      setValue('ccGoods', String(qnum(q, 'goods', 0)));
      setValue('ccShip', String(qnum(q, 'ship', 0)));
      if (q.has('rate')) setValue('ccRate', String(qnum(q, 'rate', 0)));
      if (q.has('usd')) setValue('ccUsdRate', String(qnum(q, 'usd', 0)));
      if (q.has('country')) selectValue('ccCountry', q.get('country'));
      if (q.has('cat')) selectValue('ccCategory', q.get('cat'));
      if (q.has('duty')) setValue('ccCustomDuty', String(qnum(q, 'duty', 0)));
      fire(byId('ccGoods'), 'input');
      return true;
    }
  };

  /* ---- 날짜 · D-Day ---- */
  TOOLS['date-calc'] = {
    title: '날짜·D-Day 계산기',
    params: function () {
      return {
        sd: (byId('startDate') || {}).value || '',
        ed: (byId('endDate') || {}).value || '',
        inc: (byId('includeStart') && byId('includeStart').checked) ? 1 : 0,
        bd: (byId('baseDate') || {}).value || '',
        off: DT.num((byId('offsetDays') || {}).value),
        dir: (byId('offsetDir') || {}).value || 'after',
        dday: (byId('ddayTarget') || {}).value || ''
      };
    },
    collect: function () {
      var p = this.params();
      if (!p.sd || !p.ed) return null;
      return {
        title: '날짜·D-Day 계산기',
        headlineLabel: '두 날짜 사이',
        headlineValue: textOf('diffDays'),
        headlineSub: textOf('diffSub'),
        rows: [
          ['평일 (월~금)', textOf('diffWeekdays')],
          ['주 환산', textOf('diffWeeks')],
          ['기준일 ' + DT.fmt(p.off) + '일 ' + (p.dir === 'before' ? '전' : '후'), textOf('offsetResult')],
          ['D-Day', textOf('ddayBadge')]
        ],
        note: '주말·공휴일은 평일 계산에서 제외되지 않습니다(토·일만 제외)',
        file: 'date'
      };
    },
    restore: function (q) {
      if (!q.has('sd')) return false;
      setValue('startDate', q.get('sd'));
      setValue('endDate', q.get('ed'));
      var inc = byId('includeStart');
      if (inc) inc.checked = q.get('inc') !== '0';
      setValue('baseDate', q.get('bd') || '');
      setValue('offsetDays', String(Math.round(qnum(q, 'off', 0))));
      if (q.has('dir')) selectValue('offsetDir', q.get('dir'));
      setValue('ddayTarget', q.get('dday') || '');
      fire(byId('startDate'), 'input');
      fire(byId('offsetDays'), 'input');
      fire(byId('ddayTarget'), 'input');
      return true;
    }
  };

  /* ---- 퍼센트 · 증감률 ---- */
  TOOLS.percent = {
    title: '퍼센트·증감률 계산기',
    tabs: ['of', 'ratio', 'change', 'prop', 'disc'],
    tab: function () {
      var btn = DT.$('[data-pc-tab].is-active');
      var name = btn ? btn.getAttribute('data-pc-tab') : 'of';
      return this.tabs.indexOf(name) === -1 ? 'of' : name;
    },
    params: function () {
      var t = this.tab();
      var p = { t: t };
      function add(key, id) {
        var el = byId(id);
        if (!el) return;
        var v = String(el.value == null ? '' : el.value).replace(/,/g, '').trim();
        if (v !== '') p[key] = v;
      }
      if (t === 'of') { add('base', 'pcBase'); add('rate', 'pcRate'); }
      else if (t === 'ratio') { add('part', 'prPart'); add('whole', 'prWhole'); }
      else if (t === 'change') { add('from', 'chFrom'); add('to', 'chTo'); }
      else if (t === 'prop') { add('a', 'bpA'); add('b', 'bpB'); add('c', 'bpC'); }
      else {
        p.mode = (DT.$('input[name="discMode"]:checked') || {}).value || 'rate';
        add('price', 'dcPrice');
        if (p.mode === 'rate') add('drate', 'dcRate');
        else add('sale', 'dcSale');
      }
      return p;
    },
    collect: function () {
      var t = this.tab();
      var map = {
        of: {
          title: '퍼센트 계산', label: 'pcHeroLabel', value: 'pcHeroValue', sub: 'pcHeroSub',
          rows: [['기준 값', 'pcBaseOut'], ['더한 값', 'pcUpOut'], ['뺀 값', 'pcDownOut'], ['계산식', 'pcLineOut']]
        },
        ratio: {
          title: '몇 %인지 계산', label: 'prHeroLabel', value: 'prHeroValue', sub: 'prHeroSub',
          rows: [['비교 값', 'prPartOut'], ['기준 값', 'prWholeOut'], ['차이', 'prDiffOut'], ['계산식', 'prLineOut']]
        },
        change: {
          title: '증감률 계산', label: 'chHeroLabel', value: 'chHeroValue', sub: 'chHeroSub',
          rows: [['변화량', 'chDiffOut'], ['배율', 'chMultOut'], ['계산식', 'chLineOut']]
        },
        prop: {
          title: '비율식 계산', label: 'bpHeroLabel', value: 'bpHeroValue', sub: 'bpHeroSub',
          rows: [['내항의 곱', 'bpInnerOut'], ['외항의 곱', 'bpOuterOut'], ['계산식', 'bpLineOut']]
        },
        disc: {
          title: '할인 계산', label: 'dcHeroLabel', value: 'dcHeroValue', sub: 'dcHeroSub',
          rows: [['할인액', 'dcSavedOut'], ['할인율', 'dcRateOut'], ['판매가', 'dcSaleOut'], ['계산식', 'dcLineOut']]
        }
      }[t];
      if (!map) return null;
      var value = textOf(map.value);
      if (!value || value === '—') return null;
      var rows = [];
      map.rows.forEach(function (pair) {
        var v = textOf(pair[1]);
        if (v && v !== '—') rows.push([pair[0], v]);
      });
      return {
        title: map.title,
        headlineLabel: textOf(map.label) || '결과',
        headlineValue: value,
        headlineSub: textOf(map.sub),
        rows: rows,
        note: '입력값은 링크에만 담깁니다 · 서버에는 저장되지 않습니다',
        file: 'percent'
      };
    },
    restore: function (q) {
      if (!q.has('t')) return false;
      var t = q.get('t');
      if (this.tabs.indexOf(t) === -1) t = 'of';
      function put(id, key) {
        if (!q.has(key)) return;
        var el = byId(id);
        if (el) el.value = String(q.get(key));
      }
      put('pcBase', 'base'); put('pcRate', 'rate');
      put('prPart', 'part'); put('prWhole', 'whole');
      put('chFrom', 'from'); put('chTo', 'to');
      put('bpA', 'a'); put('bpB', 'b'); put('bpC', 'c');
      put('dcPrice', 'price'); put('dcRate', 'drate'); put('dcSale', 'sale');
      var mode = q.get('mode');
      if (mode === 'rate' || mode === 'price') {
        var radio = DT.$('input[name="discMode"][value="' + mode + '"]');
        if (radio) { radio.checked = true; fire(radio, 'change'); }
      }
      if (DT.percentUI) DT.percentUI.activate(t, true);
      return true;
    }
  };

  /* ---- 만 나이 ---- */
  TOOLS['age-calc'] = {
    title: '만 나이 계산기',
    params: function () {
      var p = {};
      var birth = (byId('ageBirth') || {}).value;
      var base = (byId('ageBase') || {}).value;
      if (birth) p.b = birth;
      if (base) p.bd = base;
      return p;
    },
    collect: function () {
      var hero = textOf('ageHeroValue');
      if (!hero || hero === '—') return null;
      var rows = [
        ['연 나이', textOf('ageCalendarOut')],
        ['세는 나이', textOf('ageCountingOut')],
        ['다음 생일', textOf('ageDdayOut')],
        ['생일 날짜', textOf('ageNextOut')],
        ['1세 미만 개월수', textOf('ageMonthsOut')]
      ].filter(function (r) { return r[1] && r[1] !== '—'; });
      return {
        title: '만 나이 계산기',
        headlineLabel: textOf('ageHeroLabel') || '만 나이',
        headlineValue: hero,
        headlineSub: textOf('ageHeroSub'),
        rows: rows,
        note: '민법 제158조·행정기본법 제7조의2 기준 · 참고용',
        file: 'age'
      };
    },
    restore: function (q) {
      if (!q.has('b')) return false;
      setValue('ageBirth', q.get('b'));
      if (q.has('bd')) setValue('ageBase', q.get('bd'));
      fire(byId('ageBirth'), 'change');
      fire(byId('ageBase'), 'change');
      return true;
    }
  };

  /* ---- 사다리타기 ---- */
  TOOLS.ladder = {
    title: '사다리타기·랜덤 뽑기',
    params: function () {
      var s = (DT.ladder && DT.ladder.snapshot) ? DT.ladder.snapshot() : null;
      if (!s || !s.people || s.people.length < 2) return {};
      return {
        ppl: s.people.join('\n'),
        items: s.items.join('\n'),
        seed: s.seed
      };
    },
    collect: function () {
      var s = (DT.ladder && DT.ladder.snapshot) ? DT.ladder.snapshot() : null;
      if (!s || !s.people || s.people.length < 2 || !s.mapping || s.mapping.length !== s.people.length) return null;
      var rows = [];
      for (var i = 0; i < s.people.length && rows.length < 5; i++) {
        rows.push([s.people[i], s.items[s.mapping[i]]]);
      }
      if (s.people.length > 5) rows.splice(4, 1, ['외 ' + (s.people.length - 4) + '명', '…']);
      return {
        title: '사다리타기 결과',
        headlineLabel: '참가자 ' + s.people.length + '명 · 항목 ' + s.items.length + '개',
        headlineValue: rows.length ? (rows[0][0] + ' → ' + rows[0][1]) : '—',
        headlineSub: '같은 링크를 열면 같은 사다리 결과가 나옵니다',
        rows: rows,
        note: '무작위 사다리(crypto 난수) 결과 · 결과는 참고용',
        file: 'ladder'
      };
    },
    restore: function (q) {
      if (!q.has('ppl') || !DT.ladder) return false;
      var people = String(q.get('ppl') || '').split(/\r?\n/).filter(Boolean);
      var items = String(q.get('items') || '').split(/\r?\n/).filter(Boolean);
      if (people.length < 2) return false;
      setValue('ladderPeople', people.join('\n'));
      setValue('ladderItems', items.join('\n'));
      setValue('ladderCount', String(DT.clamp(people.length, 2, 20)));
      updateCountsOnly();
      DT.ladder.buildWithSeed(qnum(q, 'seed', 0) >>> 0);
      if (DT.ladder.revealAll) DT.ladder.revealAll(true);
      return true;
    }
  };

  /* ---- 반려동물 (사료량·나이·금지 음식) ---- */
  TOOLS['pet-calc'] = {
    title: '반려동물 계산기',
    params: function () {
      var st = (DT.petCalc && DT.petCalc.getState) ? DT.petCalc.getState() : { tab: 'food' };
      var p = {};
      if (st.tab === 'safe') return p;
      p.t = st.tab;
      if (st.tab === 'food') {
        p.sp = st.foodSpecies;
        var w = byId('petWeight'), k = byId('petKcal'), sel = byId('petStatus');
        if (w && w.value) p.w = w.value;
        if (k && k.value) p.k = k.value;
        if (sel && sel.value) p.st = sel.value;
      } else {
        p.asp = st.ageSpecies;
        var size = byId('petSize');
        if (size && size.value) p.sz = size.value;
        if (st.ageMode === 'birth') {
          var b = byId('petBirth');
          if (b && b.value) p.b = b.value;
        } else {
          var y = byId('petYears'), m = byId('petMonths');
          if (y && y.value) p.y = y.value;
          if (m && m.value) p.m = m.value;
        }
      }
      return p;
    },
    collect: function () {
      var st = (DT.petCalc && DT.petCalc.getState) ? DT.petCalc.getState() : { tab: 'food' };
      if (st.tab === 'food') {
        var hero = textOf('petFoodHero');
        if (!hero || hero === '—') return null;
        return {
          title: '반려동물 사료량 계산',
          headlineLabel: '하루 사료 급여량',
          headlineValue: hero,
          headlineSub: textOf('petFoodSub'),
          rows: [
            ['RER', textOf('petRerOut')],
            ['DER', textOf('petDerOut')],
            ['1회 급여(2회)', textOf('petMeal2Out')],
            ['1회 급여(3회)', textOf('petMeal3Out')],
            ['하루 물 권장량', textOf('petWaterOut')]
          ],
          note: 'RER = 70 × 체중^0.75, DER = RER × 상태 계수 · 참고용',
          file: 'petfood'
        };
      }
      if (st.tab === 'age') {
        var age = textOf('petAgeHero');
        if (!age || age === '—') return null;
        return {
          title: '반려동물 나이 환산',
          headlineLabel: '사람 나이',
          headlineValue: age.replace(/^사람 나이\s*/, ''),
          headlineSub: textOf('petAgeSub'),
          rows: [
            ['실제 나이', textOf('petRealAge')],
            ['생애주기', textOf('petStage')],
            ['건강검진 주기', textOf('petCheck')],
            ['다음 생일', textOf('petDday')]
          ],
          note: 'AKC 체급별 환산표 기준 · 참고용',
          file: 'petage'
        };
      }
      return null;
    },
    restore: function (q) {
      if (!q.has('t') || !DT.petCalc) return false;
      var t = q.get('t');
      if (t === 'food') {
        if (q.has('sp')) DT.petCalc.setSpecies('food', q.get('sp'));
        setValue('petWeight', q.get('w') || '');
        setValue('petKcal', q.get('k') || '360');
        if (q.has('st')) selectValue('petStatus', q.get('st'));
        fire(byId('petWeight'), 'input');
        fire(byId('petKcal'), 'input');
        DT.petCalc.activateTab('food');
      } else if (t === 'age') {
        if (q.has('asp')) DT.petCalc.setSpecies('age', q.get('asp'));
        if (q.has('sz')) selectValue('petSize', q.get('sz'));
        if (q.has('b')) {
          DT.petCalc.setAgeMode('birth');
          setValue('petBirth', q.get('b'));
          fire(byId('petBirth'), 'change');
        } else if (q.has('y') || q.has('m')) {
          DT.petCalc.setAgeMode('age');
          setValue('petYears', q.get('y') || '0');
          setValue('petMonths', q.get('m') || '0');
          fire(byId('petYears'), 'input');
        }
        DT.petCalc.activateTab('age');
      }
      DT.petCalc.refresh();
      return true;
    }
  };

  /* ---- 로또·연금복권 ---- */
  TOOLS.lotto = {
    title: '로또·연금복권',
    params: function () {
      var st = (DT.lotto && DT.lotto.getState) ? DT.lotto.getState() : { tab: 'lotto' };
      var p = { t: st.tab };
      if (st.tab === 'lotto' && st.lastLotto && st.lastLotto.length) {
        p.g = st.lastLotto.map(function (g) { return g.join(','); }).join('|');
      } else if (st.tab === 'pension' && st.lastPension && st.lastPension.length) {
        p.pg = st.lastPension.map(function (g) { return g.group + ':' + g.digits; }).join('|');
      } else if (st.tab === 'prize') {
        p.pt = st.prizeType;
        p.amt = st.prizeAmount;
      }
      return p;
    },
    collect: function () {
      var st = (DT.lotto && DT.lotto.getState) ? DT.lotto.getState() : { tab: 'lotto' };
      if (st.tab === 'lotto') {
        if (!st.lastLotto || !st.lastLotto.length) return null;
        return {
          title: '로또 6/45 번호',
          headlineLabel: 'A게임',
          headlineValue: st.lastLotto[0].join(' '),
          headlineSub: st.lastLotto.length + '게임 · 암호학적 난수',
          rows: st.lastLotto.slice(0, 5).map(function (g, i) {
            return [String.fromCharCode(65 + i), g.join(' ')];
          }),
          note: '무작위 생성 · 당첨을 보장하지 않습니다',
          file: 'lotto'
        };
      }
      if (st.tab === 'pension') {
        if (!st.lastPension || !st.lastPension.length) return null;
        return {
          title: '연금복권 720+ 번호',
          headlineLabel: 'A게임',
          headlineValue: st.lastPension[0].group + '조 ' + st.lastPension[0].digits,
          headlineSub: st.lastPension.length + '게임 · 암호학적 난수',
          rows: st.lastPension.slice(0, 5).map(function (g, i) {
            return [String.fromCharCode(65 + i), g.group + '조 ' + g.digits];
          }),
          note: '무작위 생성 · 당첨을 보장하지 않습니다',
          file: 'pension'
        };
      }
      var net = textOf('prizeHeroValue');
      if (!net || net === '—') return null;
      return {
        title: '당첨금 세후 실수령액',
        headlineLabel: textOf('prizeHeroLabel') || '실수령액',
        headlineValue: net,
        headlineSub: textOf('prizeHeroSub'),
        rows: st.prizeType === 'lotto' ? [
          ['당첨금', textOf('prizeAmountOut')],
          ['총 세금', textOf('prizeTaxOut')],
          ['실효세율', textOf('prizeRateOut')],
          ['실수령액', textOf('prizeNetOut')]
        ] : [
          ['세후 월 수령액', textOf('prizeMonthNetOut')],
          ['세전 총액', textOf('prizeTotalGrossOut')],
          ['세후 총액', textOf('prizeTotalNetOut')],
          ['총 세금', textOf('prizeTotalTaxOut')]
        ],
        note: '200만원 이하 비과세 · 3억까지 22% · 초과분 33%',
        file: 'prize'
      };
    },
    restore: function (q) {
      if (!q.has('t') || !DT.lotto) return false;
      var t = q.get('t');
      if (t === 'lotto' && q.has('g')) {
        var games = String(q.get('g')).split('|').map(function (s) {
          return s.split(',').map(function (n) { return Math.round(num(n)); }).filter(function (n) { return n >= 1 && n <= 45; });
        }).filter(function (g) { return g.length === 6; });
        if (!games.length) return false;
        DT.lotto.setState({ tab: 'lotto', games: games });
        return true;
      }
      if (t === 'pension' && q.has('pg')) {
        var pg = String(q.get('pg')).split('|').map(function (s) {
          var parts = s.split(':');
          var group = Math.round(num(parts[0]));
          var digits = String(parts[1] || '').replace(/[^0-9]/g, '').slice(0, 6);
          return { group: group >= 1 && group <= 5 ? group : 1, digits: digits };
        }).filter(function (g) { return g.digits.length === 6; });
        if (!pg.length) return false;
        DT.lotto.setState({ tab: 'pension', pension: pg });
        return true;
      }
      if (t === 'prize') {
        var type = q.get('pt');
        if (['lotto', 'pension1', 'pension2'].indexOf(type) === -1) type = 'lotto';
        DT.lotto.setState({ tab: 'prize', prizeType: type, prizeAmount: qnum(q, 'amt', 2000000000) });
        return true;
      }
      return false;
    }
  };

  /* ---- 메뉴 룰렛 ---- */
  TOOLS['menu-roulette'] = {
    title: '메뉴 룰렛',
    params: function () {
      var st = (DT.menuRoulette && DT.menuRoulette.getState) ? DT.menuRoulette.getState() : null;
      if (!st || !st.lastMenu) return {};
      return { cat: st.cat, win: st.lastMenu.n };
    },
    collect: function () {
      var st = (DT.menuRoulette && DT.menuRoulette.getState) ? DT.menuRoulette.getState() : null;
      if (!st || !st.lastMenu) return null;
      var m = st.lastMenu;
      return {
        title: '오늘의 메뉴',
        headlineLabel: DT.menuRoulette.catLabel(m.c),
        headlineValue: m.n,
        headlineSub: '1인분 약 ' + DT.fmt(m.kcal) + 'kcal · ' + m.price,
        rows: [
          ['칼로리', '약 ' + DT.fmt(m.kcal) + 'kcal'],
          ['가격대', m.price],
          ['카테고리', DT.menuRoulette.catLabel(m.c)]
        ],
        note: '칼로리·가격은 참고용 어림값입니다',
        file: 'menu'
      };
    },
    restore: function (q) {
      if (!DT.menuRoulette || !q.has('win')) return false;
      DT.menuRoulette.setState({ cat: q.get('cat') || 'all', win: q.get('win') });
      return true;
    }
  };

  /* ---- MBTI 미니 테스트 ---- */
  TOOLS['mbti-test'] = {
    title: 'MBTI 일상 성향',
    params: function () {
      if (!DT.mbti) return {};
      var answers = DT.mbti.getAnswers();
      var s = DT.mbti.scoreAnswers(answers);
      if (!s.complete) return {};
      return { a: DT.mbti.answerString(answers) };
    },
    collect: function () {
      if (!DT.mbti) return null;
      var answers = DT.mbti.getAnswers();
      var s = DT.mbti.scoreAnswers(answers);
      if (!s.complete) return null;
      var r = DT.mbti.resultFor(s.type);
      return {
        title: 'MBTI 일상 성향',
        headlineLabel: '나의 유형',
        headlineValue: s.type,
        headlineSub: r.name,
        rows: [
          ['찰떡 유형', r.fit],
          ['주의 유형', r.caution],
          ['문항', '12문항 완료']
        ],
        note: r.summary,
        file: 'mbti'
      };
    },
    restore: function (q) {
      if (!DT.mbti || !q.has('a')) return false;
      var parsed = DT.mbti.parseAnswers(q.get('a'));
      if (!parsed.every(function (v) { return v === 'a' || v === 'b'; })) return false;
      DT.mbti.setAnswers(q.get('a'));
      return true;
    }
  };

  function updateCountsOnly() {
    var pc = byId('peopleCount');
    var ic = byId('itemCount');
    function count(v) { return String(v || '').split(/\r?\n/).filter(function (s) { return s.trim(); }).length; }
    if (pc) pc.textContent = count((byId('ladderPeople') || {}).value) + '명';
    if (ic) ic.textContent = count((byId('ladderItems') || {}).value) + '개';
  }

  /* ------------------------------------------------------------------ */
  /* 버튼 동작                                                          */
  /* ------------------------------------------------------------------ */
  function dataFor(cfg) {
    var data = cfg.collect();
    if (!data) {
      DT.toast('먼저 값을 입력해 주세요');
      return null;
    }
    return data;
  }

  function onLink(box, id, cfg) {
    var params = cfg.params ? cfg.params() : {};
    if (!Object.keys(params).length) { DT.toast('먼저 값을 입력해 주세요'); return; }
    var url = buildUrl(params);
    copyText(url, '결과 링크를 복사했어요 — 붙여넣으면 같은 값으로 열립니다');
    trackShare('link', id);
  }

  function onImage(box, id, cfg) {
    var data = dataFor(cfg);
    if (!data) return;
    var canvas = drawCard(data);
    if (!canvas) { DT.toast('이미지를 만들지 못했어요'); return; }
    saveCanvas(canvas, 'bluekiss-' + (data.file || id) + '-' + stamp() + '.png');
    trackShare('image', id);
  }

  function onNative(box, id, cfg) {
    var data = dataFor(cfg);
    if (!data) return;
    var url = buildUrl(cfg.params ? cfg.params() : {});
    var text = data.title + ' · ' + data.headlineLabel + ' ' + data.headlineValue;
    var canvas = drawCard(data);

    function shareUrlOnly() {
      navigator.share({ title: data.title + ' | ' + BRAND, text: text, url: url })
        .then(function () { trackShare('native', id); })
        .catch(function () {});
    }

    if (canvas && navigator.canShare) {
      canvasToBlob(canvas, function (blob) {
        if (!blob) { shareUrlOnly(); return; }
        var file = new File([blob], 'bluekiss-' + (data.file || id) + '-' + stamp() + '.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          navigator.share({ title: data.title + ' | ' + BRAND, text: text, files: [file] })
            .then(function () { trackShare('native', id); })
            .catch(function () {});
        } else {
          shareUrlOnly();
        }
      });
    } else {
      shareUrlOnly();
    }
  }

  function mount(box) {
    var id = box.getAttribute('data-share-tool');
    var cfg = TOOLS[id];
    if (!cfg) return;
    box.classList.add('share-panel');

    var html =
      '<div class="share-head">' +
        '<span class="share-title">🔗 결과 공유</span>' +
        '<span class="share-sub">링크를 열면 입력값이 그대로 복원됩니다</span>' +
      '</div>' +
      '<div class="share-actions">' +
        '<button type="button" class="btn btn-secondary btn-sm" data-share-act="link">🔗 결과 링크 복사</button>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-share-act="image">🖼️ 결과 이미지(PNG) 저장</button>' +
        (hasNativeShare() ? '<button type="button" class="btn btn-secondary btn-sm" data-share-act="native">📤 공유하기</button>' : '') +
      '</div>' +
      '<p class="share-note">공유 링크에는 입력한 값이 담깁니다(서버에는 저장되지 않습니다). 이미지도 브라우저 안에서만 만들어집니다.</p>';
    box.innerHTML = html;

    var linkBtn = DT.$('[data-share-act="link"]', box);
    var imgBtn = DT.$('[data-share-act="image"]', box);
    var nativeBtn = DT.$('[data-share-act="native"]', box);
    if (linkBtn) linkBtn.addEventListener('click', function () { onLink(box, id, cfg); });
    if (imgBtn) imgBtn.addEventListener('click', function () { onImage(box, id, cfg); });
    if (nativeBtn) nativeBtn.addEventListener('click', function () { onNative(box, id, cfg); });
  }

  function restoreFromUrl() {
    var q = new URLSearchParams(location.search);
    if (q.get('s') !== '1') return;
    var applied = false;
    DT.$$('[data-share-tool]').forEach(function (box) {
      var cfg = TOOLS[box.getAttribute('data-share-tool')];
      if (!cfg || typeof cfg.restore !== 'function') return;
      try {
        if (cfg.restore(q)) applied = true;
      } catch (e) {}
    });
    if (applied) {
      DT.toast('공유된 계산을 불러왔어요');
      if (DT.track) DT.track('share_restore', { page: location.pathname });
    }
  }

  function init() {
    var boxes = DT.$$('[data-share-tool]');
    if (!boxes.length) return;
    boxes.forEach(mount);
    restoreFromUrl();
  }

  DT.share = {
    buildUrl: buildUrl,
    drawCard: drawCard,
    saveCanvas: saveCanvas,
    tools: TOOLS,
    /* 검증용: 카드를 페이지에 그려 확인할 수 있게 합니다. */
    preview: function (id) {
      var cfg = TOOLS[id];
      if (!cfg) return null;
      var data = cfg.collect();
      if (!data) return null;
      var canvas = drawCard(data);
      if (!canvas) return null;
      canvas.className = 'share-preview-canvas';
      document.body.appendChild(canvas);
      return canvas;
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 0); });
  else setTimeout(init, 0);
})();
