/* =============================================================================
   뽀모도로 · 간편 타이머
   - 집중 25분 / 휴식 5분 / 긴 휴식 15분, 4회마다 긴 휴식
   - 1·3·5·10분 간편 타이머, 직접 입력
   - 종료 시 브라우저 알림음(WebAudio) + 탭 제목 카운트다운
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var C = 2 * Math.PI * 54;

  var state = {
    mode: 'focus',          // focus | break | long | custom
    duration: 25 * 60,
    remaining: 25 * 60,
    running: false,
    endAt: 0,
    timer: null,
    focusDone: 0,           // 완료한 집중 세션 수 (0~3)
    wakeLock: null,
    audioCtx: null
  };

  var originalTitle = document.title;

  function phaseLabel(mode) {
    if (mode === 'focus') return '집중';
    if (mode === 'break') return '짧은 휴식';
    if (mode === 'long') return '긴 휴식';
    return '타이머';
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    function two(n) { return n < 10 ? '0' + n : String(n); }
    return h > 0 ? h + ':' + two(m) + ':' + two(s) : two(m) + ':' + two(s);
  }

  function updateRing() {
    var bar = DT.$('#timerRingBar');
    if (bar) {
      var ratio = state.duration > 0 ? state.remaining / state.duration : 0;
      bar.style.strokeDasharray = C + ' ' + C;
      bar.style.strokeDashoffset = String(C * (1 - ratio));
    }
  }

  function render() {
    var timeEl = DT.$('#timerTime');
    if (timeEl) timeEl.textContent = fmtTime(state.remaining);
    var phaseEl = DT.$('#timerPhase');
    if (phaseEl) phaseEl.textContent = phaseLabel(state.mode);
    var cycleEl = DT.$('#timerCycle');
    if (cycleEl) {
      if (state.mode === 'custom') cycleEl.textContent = '직접 설정';
      else cycleEl.textContent = '뽀모도로 ' + (state.focusDone + (state.mode === 'focus' ? 1 : 0)) + ' / 4';
    }
    var startBtn = DT.$('#timerStart');
    if (startBtn) startBtn.textContent = state.running ? '일시정지' : (state.remaining < state.duration ? '계속' : '시작');
    var pauseState = DT.$('#timerStatus');
    if (pauseState) {
      pauseState.textContent = state.running ? '진행 중' : (state.remaining < state.duration ? '일시정지' : '대기');
      pauseState.className = 'badge ' + (state.running ? 'badge-good' : 'badge-neutral');
    }
    updateRing();
    document.title = state.running
      ? fmtTime(state.remaining) + ' · ' + phaseLabel(state.mode) + ' — 데일리툴즈'
      : originalTitle;
  }

  function stopTimer() {
    if (state.timer) { clearInterval(state.timer); state.timer = null; }
    state.running = false;
    if (state.wakeLock) {
      try { state.wakeLock.release(); } catch (e) {}
      state.wakeLock = null;
    }
  }

  function ensureAudio() {
    try {
      if (!state.audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        state.audioCtx = new AC();
      }
      if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
      return state.audioCtx;
    } catch (e) { return null; }
  }

  function beep() {
    var soundOn = !(DT.$('#timerSound') && !DT.$('#timerSound').checked);
    if (!soundOn) return;
    try {
      var ctx = ensureAudio();
      if (!ctx) return;
      var now = ctx.currentTime;
      [0, 0.32, 0.64].forEach(function (offset) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0, now + offset);
        gain.gain.linearRampToValueAtTime(0.18, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.26);
      });
    } catch (e) {}
  }

  function setDuration(seconds, mode, autoStart) {
    stopTimer();
    state.mode = mode;
    state.duration = Math.max(1, Math.round(seconds));
    state.remaining = state.duration;
    render();
    if (autoStart) start();
  }

  function nextPhase() {
    if (state.mode === 'custom') {
      return { mode: 'break', seconds: 5 * 60 };
    }
    if (state.mode === 'focus') {
      state.focusDone = (state.focusDone + 1) % 4;
      var isLong = state.focusDone === 0;
      return { mode: isLong ? 'long' : 'break', seconds: isLong ? 15 * 60 : 5 * 60 };
    }
    if (state.mode === 'break' || state.mode === 'long') {
      return { mode: 'focus', seconds: 25 * 60 };
    }
    return null;
  }

  function finish() {
    stopTimer();
    state.remaining = 0;
    render();
    beep();
    DT.toast(phaseLabel(state.mode) + ' 시간이 끝났어요!');

    var auto = !!(DT.$('#timerAutoNext') && DT.$('#timerAutoNext').checked);
    var next = nextPhase();
    if (next) {
      if (auto) {
        setTimeout(function () {
          setDuration(next.seconds, next.mode, true);
        }, 900);
      } else {
        setDuration(next.seconds, next.mode, false);
      }
    }
  }

  function tick() {
    if (!state.running) return;
    var left = Math.max(0, Math.ceil((state.endAt - Date.now()) / 1000));
    if (left !== state.remaining) {
      state.remaining = left;
      render();
    }
    if (left <= 0) finish();
  }

  function start() {
    if (state.running) return;
    if (state.remaining <= 0) state.remaining = state.duration;
    ensureAudio();
    state.endAt = Date.now() + state.remaining * 1000;
    state.running = true;
    state.timer = setInterval(tick, 250);
    render();
    if (navigator.wakeLock && navigator.wakeLock.request) {
      navigator.wakeLock.request('screen').then(function (lock) {
        state.wakeLock = lock;
      }).catch(function () {});
    }
  }

  function pause() {
    if (!state.running) return;
    state.remaining = Math.max(0, Math.ceil((state.endAt - Date.now()) / 1000));
    stopTimer();
    render();
  }

  function toggle() {
    if (state.running) pause();
    else start();
  }

  function reset() {
    stopTimer();
    state.remaining = state.duration;
    render();
  }

  function init() {
    if (!DT.$('#timerTime')) return;
    var startBtn = DT.$('#timerStart');
    if (startBtn) startBtn.addEventListener('click', toggle);
    var resetBtn = DT.$('#timerReset');
    if (resetBtn) resetBtn.addEventListener('click', reset);
    var skipBtn = DT.$('#timerSkip');
    if (skipBtn) skipBtn.addEventListener('click', function () {
      var next = nextPhase();
      if (next) setDuration(next.seconds, next.mode, false);
    });

    DT.$$('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        DT.$$('[data-preset]').forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        var mode = btn.getAttribute('data-preset');
        var min = DT.num(btn.getAttribute('data-min')) || 25;
        if (mode === 'custom' && !btn.hasAttribute('data-min')) {
          var m = DT.num((DT.$('#timerMinutes') || {}).value);
          var s = DT.num((DT.$('#timerSeconds') || {}).value);
          setDuration(m * 60 + s, 'custom', false);
          var mi = DT.$('#timerMinutes'); if (mi) mi.value = String(m);
          var se = DT.$('#timerSeconds'); if (se) se.value = String(s);
        } else {
          setDuration(min * 60, mode, false);
        }
      });
    });

    var applyBtn = DT.$('#timerApply');
    if (applyBtn) applyBtn.addEventListener('click', function () {
      var m = DT.num((DT.$('#timerMinutes') || {}).value);
      var s = DT.num((DT.$('#timerSeconds') || {}).value);
      var total = m * 60 + s;
      if (total <= 0) { DT.toast('1초 이상 입력해 주세요'); return; }
      DT.$$('[data-preset]').forEach(function (b) { b.classList.remove('is-active'); });
      setDuration(total, 'custom', false);
    });

    // 탭 제목 복원
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.running) tick();
      if (!state.running) document.title = originalTitle;
    });

    var soundToggle = DT.$('#timerSound');
    if (soundToggle) soundToggle.addEventListener('change', function () {
      if (soundToggle.checked) ensureAudio();
    });

    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
