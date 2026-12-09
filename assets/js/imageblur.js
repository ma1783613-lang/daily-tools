/* =============================================================================
   사진 모자이크 · 개인정보 가리기 (imageblur.js)
   - 드래그로 영역을 지정해 모자이크 / 블러 / 검은 박스 적용
   - 실행 취소 · 원본으로 되돌리기, PNG/JPG 저장 (캔버스 재렌더 → EXIF 제거)
   - 마우스·터치(pointer 이벤트) 좌표 스케일링 지원, 100% 브라우저 내 처리
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var MAX_SIDE = 2400;      // 긴 변 최대 픽셀 (메모리 보호)
  var MAX_HISTORY = 12;

  var input = DT.$('#blurInput');
  var drop = DT.$('#blurDrop');
  var workspace = DT.$('#blurWorkspace');
  var fileMeta = DT.$('#blurFileMeta');
  var changeBtn = DT.$('#blurChangeBtn');
  var stage = DT.$('#blurStage');
  var wrap = DT.$('#blurWrap');
  var canvas = DT.$('#blurCanvas');
  var overlay = DT.$('#blurOverlay');
  var blockRange = DT.$('#blurBlock');
  var blockVal = DT.$('#blurBlockVal');
  var radiusRange = DT.$('#blurRadius');
  var radiusVal = DT.$('#blurRadiusVal');
  var sizeField = DT.$('#blurSizeField');
  var radiusField = DT.$('#blurRadiusField');
  var undoBtn = DT.$('#blurUndoBtn');
  var resetBtn = DT.$('#blurResetBtn');
  var hint = DT.$('#blurHint');
  var info = DT.$('#blurInfo');
  var savePng = DT.$('#blurSavePng');
  var saveJpg = DT.$('#blurSaveJpg');

  if (!input || !canvas) return;

  var ctx = canvas.getContext('2d');
  var octx = overlay.getContext('2d');
  var state = { drawable: null, file: null, width: 0, height: 0, history: [], drag: null, release: null };

  /* ---------- 도우미 ---------- */
  function baseName(name) {
    return String(name || 'photo').replace(/\.[^./\\]+$/, '') || 'photo';
  }

  function triggerDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function currentMode() {
    var el = document.querySelector('input[name="blurMode"]:checked');
    return el ? el.value : 'mosaic';
  }

  function updateButtons() {
    undoBtn.disabled = state.history.length === 0;
    resetBtn.disabled = !state.file;
  }

  function updateHint() {
    var mode = currentMode();
    if (mode === 'mosaic') {
      hint.textContent = '가릴 부분을 드래그하면 ' + blockRange.value + 'px 모자이크가 적용됩니다.';
    } else if (mode === 'blur') {
      hint.textContent = '가릴 부분을 드래그하면 블러가 적용됩니다.';
    } else {
      hint.textContent = '가릴 부분을 드래그하면 검은 박스로 완전히 덮습니다.';
    }
  }

  /* ---------- 이미지 읽기 ---------- */
  function loadImageSource(file) {
    return new Promise(function (resolve, reject) {
      function viaImage() {
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          resolve({
            drawable: img,
            width: img.naturalWidth || img.width,
            height: img.naturalHeight || img.height,
            release: function () { URL.revokeObjectURL(url); }
          });
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          reject(new Error('이미지를 읽지 못했습니다. JPG·PNG 파일로 다시 시도해 주세요.'));
        };
        img.src = url;
      }

      if (!window.createImageBitmap) { viaImage(); return; }

      function attempt(opts) {
        try {
          return opts ? createImageBitmap(file, opts) : createImageBitmap(file);
        } catch (e) {
          return Promise.reject(e);
        }
      }

      // 회전 정보(EXIF) 반영 옵션을 지원하지 않는 브라우저는 기본 호출로 한 번 더 시도합니다.
      attempt({ imageOrientation: 'from-image' })
        .catch(function () { return attempt(null); })
        .then(function (bmp) {
          resolve({
            drawable: bmp,
            width: bmp.width,
            height: bmp.height,
            release: function () { if (bmp.close) bmp.close(); }
          });
        }, function () { viaImage(); });
    });
  }

  function drawBase() {
    if (!state.drawable) return;
    var scale = Math.min(1, MAX_SIDE / Math.max(state.width, state.height));
    var w = Math.max(1, Math.round(state.width * scale));
    var h = Math.max(1, Math.round(state.height * scale));

    canvas.width = w;
    canvas.height = h;
    overlay.width = w;
    overlay.height = h;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(state.drawable, 0, 0, w, h);
    octx.clearRect(0, 0, w, h);

    state.history = [];
    updateButtons();

    var reduced = scale < 1;
    fileMeta.textContent = (state.file ? state.file.name : '사진') + ' ';
    var span = document.createElement('span');
    span.textContent = w + ' × ' + h + (reduced ? ' (원본 ' + state.width + ' × ' + state.height + ')' : '');
    fileMeta.appendChild(span);

    info.textContent = reduced
      ? '긴 변이 ' + MAX_SIDE + 'px을 넘어 비율을 유지한 채 줄여서 작업합니다. 저장 시 EXIF 메타데이터는 제거됩니다.'
      : '저장 시 촬영 일시·기기·GPS 같은 EXIF 메타데이터는 제거됩니다.';
  }

  function openImage(file) {
    if (!file) return;
    if (state.release) { state.release(); state.release = null; }
    loadImageSource(file).then(function (src) {
      state.drawable = src.drawable;
      state.width = src.width;
      state.height = src.height;
      state.release = src.release;
      state.file = file;
      workspace.style.display = '';
      drawBase();
      updateHint();
      DT.toast('사진을 열었습니다. 가릴 부분을 드래그하세요.');
    }, function (err) {
      DT.toast(err.message || '이미지를 열지 못했습니다.');
    });
  }

  /* ---------- 좌표 변환 ---------- */
  function pointToCanvas(e) {
    var rect = canvas.getBoundingClientRect();
    var sx = rect.width ? canvas.width / rect.width : 1;
    var sy = rect.height ? canvas.height / rect.height : 1;
    var x = DT.clamp((e.clientX - rect.left) * sx, 0, canvas.width);
    var y = DT.clamp((e.clientY - rect.top) * sy, 0, canvas.height);
    return { x: x, y: y };
  }

  function dragRect() {
    var d = state.drag;
    if (!d) return null;
    var x = Math.min(d.x0, d.x1);
    var y = Math.min(d.y0, d.y1);
    var w = Math.abs(d.x1 - d.x0);
    var h = Math.abs(d.y1 - d.y0);
    return { x: x, y: y, w: w, h: h };
  }

  function drawOverlay() {
    octx.clearRect(0, 0, overlay.width, overlay.height);
    var r = dragRect();
    if (!r || r.w < 1 || r.h < 1) return;
    var rect = canvas.getBoundingClientRect();
    var line = 2 * (rect.width ? canvas.width / rect.width : 1);

    octx.fillStyle = 'rgba(79, 70, 229, 0.22)';
    octx.fillRect(r.x, r.y, r.w, r.h);
    octx.lineWidth = Math.max(1, line);
    octx.strokeStyle = 'rgba(79, 70, 229, 0.95)';
    octx.setLineDash([6 * line, 4 * line]);
    octx.strokeRect(r.x, r.y, r.w, r.h);
    octx.setLineDash([]);
  }

  /* ---------- 효과 ---------- */
  function snapshot() {
    try {
      state.history.push(canvas.toDataURL('image/png'));
      if (state.history.length > MAX_HISTORY) state.history.shift();
    } catch (e) {
      // 큰 이미지에서 캡처가 실패하면 실행 취소를 건너뜁니다.
    }
  }

  function pixelate(x, y, w, h, block) {
    var sw = Math.max(1, Math.round(w / block));
    var sh = Math.max(1, Math.round(h / block));
    var tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    var tctx = tmp.getContext('2d');
    tctx.imageSmoothingEnabled = true;
    tctx.drawImage(canvas, x, y, w, h, 0, 0, sw, sh);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0, sw, sh, x, y, w, h);
    ctx.restore();
  }

  function blurRegion(x, y, w, h, radius) {
    var pad = Math.round(radius * 2);
    var tmp = document.createElement('canvas');
    tmp.width = Math.max(1, Math.round(w + pad * 2));
    tmp.height = Math.max(1, Math.round(h + pad * 2));
    var tctx = tmp.getContext('2d');
    tctx.filter = 'blur(' + radius + 'px)';
    tctx.drawImage(canvas, x - pad, y - pad, w + pad * 2, h + pad * 2, 0, 0, tmp.width, tmp.height);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.drawImage(tmp, x - pad, y - pad);
    ctx.restore();
  }

  function applyEffect(r) {
    var mode = currentMode();
    snapshot();
    if (mode === 'mosaic') {
      var block = Math.max(4, parseInt(blockRange.value, 10) || 18);
      pixelate(r.x, r.y, r.w, r.h, block);
    } else if (mode === 'blur') {
      var radius = Math.max(2, parseInt(radiusRange.value, 10) || 14);
      blurRegion(r.x, r.y, r.w, r.h, radius);
    } else {
      ctx.fillStyle = '#000000';
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    updateButtons();
  }

  /* ---------- 포인터 이벤트 ---------- */
  canvas.addEventListener('pointerdown', function (e) {
    if (!state.file) return;
    var p = pointToCanvas(e);
    state.drag = { x0: p.x, y0: p.y, x1: p.x, y1: p.y, id: e.pointerId };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    drawOverlay();
    if (e.cancelable) e.preventDefault();
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!state.drag || state.drag.id !== e.pointerId) return;
    var p = pointToCanvas(e);
    state.drag.x1 = p.x;
    state.drag.y1 = p.y;
    drawOverlay();
    if (e.cancelable) e.preventDefault();
  });

  function endDrag(e) {
    if (!state.drag) return;
    if (e && state.drag.id !== e.pointerId) return;
    var r = dragRect();
    try {
      if (canvas.hasPointerCapture && canvas.hasPointerCapture(state.drag.id)) {
        canvas.releasePointerCapture(state.drag.id);
      }
    } catch (err) {}
    state.drag = null;
    octx.clearRect(0, 0, overlay.width, overlay.height);
    if (r && r.w >= 4 && r.h >= 4) {
      applyEffect(r);
      DT.toast('가렸습니다. 더 가릴 곳을 드래그하거나 저장하세요.');
    }
  }

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', function (e) {
    if (state.drag && !e.buttons) endDrag(e);
  });

  /* ---------- 실행 취소 · 초기화 ---------- */
  undoBtn.addEventListener('click', function () {
    if (!state.history.length) return;
    var data = state.history.pop();
    var img = new Image();
    img.onload = function () {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      updateButtons();
      DT.toast('직전 작업을 되돌렸습니다.');
    };
    img.src = data;
  });

  resetBtn.addEventListener('click', function () {
    if (!state.file) return;
    drawBase();
    DT.toast('원본 사진으로 되돌렸습니다.');
  });

  /* ---------- 저장 ---------- */
  function saveAs(type) {
    if (!state.file) return;
    var fileName = baseName(state.file.name) + (type === 'image/jpeg' ? '-mosaic.jpg' : '-mosaic.png');
    var source = canvas;

    if (type === 'image/jpeg') {
      // 투명 PNG를 JPG로 저장할 때 검게 나오지 않도록 흰 배경을 깔아 줍니다.
      source = document.createElement('canvas');
      source.width = canvas.width;
      source.height = canvas.height;
      var sctx = source.getContext('2d');
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(0, 0, source.width, source.height);
      sctx.drawImage(canvas, 0, 0);
    }

    source.toBlob(function (blob) {
      if (!blob) { DT.toast('저장에 실패했습니다. 다른 형식으로 시도해 주세요.'); return; }
      triggerDownload(blob, fileName);
      DT.toast(fileName + '로 저장했습니다.');
      if (DT.track) DT.track('tool_run', { tool: 'image-blur', type: type === 'image/jpeg' ? 'jpg' : 'png' });
    }, type, 0.92);
  }

  savePng.addEventListener('click', function () { saveAs('image/png'); });
  saveJpg.addEventListener('click', function () { saveAs('image/jpeg'); });

  /* ---------- 파일 선택 ---------- */
  drop.addEventListener('click', function () { input.click(); });
  drop.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      input.click();
    }
  });
  input.addEventListener('change', function () {
    var file = input.files && input.files[0];
    input.value = '';
    if (file) openImage(file);
  });
  changeBtn.addEventListener('click', function () { input.click(); });

  ['dragenter', 'dragover'].forEach(function (evt) {
    drop.addEventListener(evt, function (e) {
      e.preventDefault();
      drop.classList.add('is-drag');
    });
  });
  ['dragleave', 'drop'].forEach(function (evt) {
    drop.addEventListener(evt, function (e) {
      e.preventDefault();
      drop.classList.remove('is-drag');
    });
  });
  drop.addEventListener('drop', function (e) {
    e.preventDefault();
    var files = e.dataTransfer && e.dataTransfer.files ? Array.prototype.slice.call(e.dataTransfer.files) : [];
    var imageFile = files.filter(function (f) { return /^image\//.test(f.type); })[0];
    if (!imageFile) { DT.toast('이미지 파일을 넣어 주세요.'); return; }
    if (files.length > 1) DT.toast('사진 한 장씩 작업합니다. 첫 번째 사진을 엽니다.');
    openImage(imageFile);
  });

  ['dragover', 'drop'].forEach(function (evt) {
    document.addEventListener(evt, function (e) {
      if (drop.contains(e.target)) return;
      e.preventDefault();
    });
  });

  /* ---------- 옵션 ---------- */
  blockRange.addEventListener('input', function () {
    blockVal.textContent = blockRange.value + 'px';
    updateHint();
  });
  radiusRange.addEventListener('input', function () {
    radiusVal.textContent = radiusRange.value + 'px';
    updateHint();
  });
  DT.$$('input[name="blurMode"]').forEach(function (el) {
    el.addEventListener('change', function () {
      var mode = currentMode();
      sizeField.hidden = mode !== 'mosaic';
      radiusField.hidden = mode !== 'blur';
      updateHint();
    });
  });

  // 창 크기가 바뀌면 오버레이 캔버스의 CSS 크기도 함께 맞춰집니다(동일 속성).
  window.addEventListener('resize', function () {
    if (overlay.width !== canvas.width || overlay.height !== canvas.height) {
      overlay.width = canvas.width;
      overlay.height = canvas.height;
    }
  });

  updateHint();
  updateButtons();
})();
