/* =============================================================================
   대출 이자 계산기
   - 원리금균등 / 원금균등 / 만기일시 상환
   - 거치기간(이자만 납부) 지원
   - 월 이자율 = 연이율 / 12 (한국 은행권 관행, 단리 월할)
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  function calc(opts) {
    opts = opts || {};
    var P = Math.max(0, DT.num(opts.principal));
    var annualRate = Math.max(0, DT.num(opts.annualRate));
    var months = Math.max(1, Math.round(DT.num(opts.months) || 1));
    var grace = DT.clamp(Math.round(DT.num(opts.graceMonths) || 0), 0, months - 1);
    var type = opts.type || 'equal-payment';
    var i = annualRate / 100 / 12;
    var n = months - grace;

    var schedule = [];
    var balance = P;

    if (type === 'equal-payment') {
      var pmt = 0;
      if (P > 0) {
        if (i === 0) pmt = P / n;
        else pmt = P * i / (1 - Math.pow(1 + i, -n));
      }
      for (var m = 1; m <= months; m++) {
        var interest = balance * i;
        var principalPay = 0;
        if (m > grace) {
          if (m === months) {
            principalPay = balance; // 마지막 회차 원금 정리
          } else {
            principalPay = pmt - interest;
            if (principalPay > balance) principalPay = balance;
          }
        }
        var payment = principalPay + interest;
        balance = Math.max(0, balance - principalPay);
        schedule.push({ month: m, payment: payment, principal: principalPay, interest: interest, balance: balance });
      }
    } else if (type === 'equal-principal') {
      var principalPart = P / n;
      for (var m2 = 1; m2 <= months; m2++) {
        var interest2 = balance * i;
        var principalPay2 = 0;
        if (m2 > grace) {
          principalPay2 = m2 === months ? balance : principalPart;
        }
        var payment2 = principalPay2 + interest2;
        balance = Math.max(0, balance - principalPay2);
        schedule.push({ month: m2, payment: payment2, principal: principalPay2, interest: interest2, balance: balance });
      }
    } else { // 만기일시
      for (var m3 = 1; m3 <= months; m3++) {
        var interest3 = balance * i;
        var principalPay3 = m3 === months ? balance : 0;
        var payment3 = principalPay3 + interest3;
        balance = Math.max(0, balance - principalPay3);
        schedule.push({ month: m3, payment: payment3, principal: principalPay3, interest: interest3, balance: balance });
      }
    }

    var totalInterest = schedule.reduce(function (s, x) { return s + x.interest; }, 0);
    var totalPayment = schedule.reduce(function (s, x) { return s + x.payment; }, 0);
    var maxPayment = schedule.reduce(function (s, x) { return Math.max(s, x.payment); }, 0);
    var firstPay = schedule.length ? schedule[grace] ? schedule[grace].payment : schedule[0].payment : 0;
    var lastPay = schedule.length ? schedule[schedule.length - 1].payment : 0;

    // 연차별 요약
    var yearly = [];
    for (var idx = 0; idx < schedule.length; idx += 12) {
      var chunk = schedule.slice(idx, idx + 12);
      yearly.push({
        year: Math.floor(idx / 12) + 1,
        payment: chunk.reduce(function (s, x) { return s + x.payment; }, 0),
        principal: chunk.reduce(function (s, x) { return s + x.principal; }, 0),
        interest: chunk.reduce(function (s, x) { return s + x.interest; }, 0),
        balance: chunk[chunk.length - 1].balance
      });
    }

    return {
      principal: P,
      annualRate: annualRate,
      months: months,
      graceMonths: grace,
      type: type,
      monthlyPayment: firstPay,
      maxPayment: maxPayment,
      lastPayment: lastPay,
      totalInterest: totalInterest,
      totalPayment: totalPayment,
      interestShare: totalPayment > 0 ? (totalInterest / totalPayment) * 100 : 0,
      schedule: schedule,
      yearly: yearly
    };
  }

  DT.loan = { calc: calc };

  function render() {
    var principalEl = DT.$('#principal');
    if (!principalEl) return;

    var typeEl = DT.$('input[name="repayType"]:checked');
    var type = typeEl ? typeEl.value : 'equal-payment';
    var r = calc({
      principal: DT.num(principalEl.value),
      annualRate: DT.num((DT.$('#rate') || {}).value),
      months: DT.num((DT.$('#months') || {}).value),
      graceMonths: DT.num((DT.$('#grace') || {}).value),
      type: type
    });

    var errorEl = DT.$('#loanError');
    var grace = DT.num((DT.$('#grace') || {}).value);
    var months = DT.num((DT.$('#months') || {}).value);
    if (errorEl) {
      if (grace >= months && months > 0) {
        errorEl.textContent = '거치기간은 전체 기간보다 짧아야 합니다.';
        errorEl.hidden = false;
      } else {
        errorEl.hidden = true;
      }
    }

    var empty = r.principal <= 0;

    var labelEl = DT.$('#loanMainLabel');
    if (labelEl) {
      labelEl.textContent = type === 'equal-payment' ? '매월 납입액'
        : type === 'equal-principal' ? '첫 달 납입액 (매월 감소)'
        : '매월 이자 (만기 원금 상환)';
    }

    var mainEl = DT.$('#loanMainPayment');
    if (mainEl) mainEl.textContent = empty ? '—' : DT.won(type === 'equal-principal' ? r.monthlyPayment : (type === 'bullet' ? r.schedule[0].payment : r.monthlyPayment));

    var subEl = DT.$('#loanMainSub');
    if (subEl) {
      if (empty) subEl.textContent = '대출 금액을 입력해 주세요';
      else if (type === 'equal-principal') subEl.textContent = '마지막 달 ' + DT.won(r.lastPayment) + '까지 매월 원금을 나눠 갚습니다';
      else if (type === 'bullet') subEl.textContent = '만기(' + r.months + '개월)에 원금 ' + DT.won(r.principal) + '을 한 번에 갚습니다';
      else subEl.textContent = '총 ' + r.months + '개월 · 마지막 달 ' + DT.won(r.lastPayment);
    }

    DT.$$('[data-loan-out]').forEach(function (el) {
      var key = el.getAttribute('data-loan-out');
      var v = r[key];
      if (key === 'interestShare') el.textContent = DT.fmt(v, 1) + '%';
      else if (typeof v === 'number') el.textContent = DT.won(v);
    });

    var tbody = DT.$('#loanYearBody');
    if (tbody) {
      if (empty) {
        tbody.innerHTML = '<tr><td colspan="5" class="center muted">금액을 입력하면 연차별 상환 계획이 표시됩니다.</td></tr>';
      } else {
        tbody.innerHTML = r.yearly.map(function (y) {
          return '<tr><td>' + y.year + '년차</td><td>' + DT.won(y.payment) + '</td><td>' + DT.won(y.principal) + '</td><td>' + DT.won(y.interest) + '</td><td>' + DT.won(y.balance) + '</td></tr>';
        }).join('');
      }
    }

    var firstBody = DT.$('#loanFirstBody');
    if (firstBody) {
      if (empty) {
        firstBody.innerHTML = '<tr><td colspan="5" class="center muted">—</td></tr>';
      } else {
        firstBody.innerHTML = r.schedule.slice(0, 12).map(function (x) {
          return '<tr><td>' + x.month + '회</td><td>' + DT.won(x.payment) + '</td><td>' + DT.won(x.principal) + '</td><td>' + DT.won(x.interest) + '</td><td>' + DT.won(x.balance) + '</td></tr>';
        }).join('');
      }
    }
  }

  function init() {
    if (!DT.$('#principal')) return;
    DT.initMoneyInputs(document);
    DT.$$('#loanForm input, #loanForm select').forEach(function (el) {
      el.addEventListener('input', render);
      el.addEventListener('change', render);
    });
    DT.$$('input[name="repayType"]').forEach(function (el) {
      el.addEventListener('change', render);
    });
    var form = DT.$('#loanForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
