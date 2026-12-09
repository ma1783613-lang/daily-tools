/* =============================================================================
   이미지 압축·리사이즈·포맷 변환기 (imageconv.js)
   - 여러 장 드래그&드롭 → JPG / PNG / WebP 변환
   - 품질(10~100%), 최대 가로/세로 폭 리사이징, 원본 대비 용량·절감률 비교
   - 개별 저장 / 묶음 저장 / ZIP 일괄 저장 (100% 브라우저 내 처리)
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var MAX_FILES = 30;

  var fileInput = DT.$('#imgInput');
  var dropZone = DT.$('#imgDrop');
  var workspace = DT.$('#imgWorkspace');
  var countMeta = DT.$('#imgCount');
  var formatSelect = DT.$('#imgFormat');
  var qualityRange = DT.$('#imgQuality');
  var qualityVal = DT.$('#imgQualityVal');
  var qualityField = DT.$('#imgQualityField');
  var maxSelect = DT.$('#imgMax');
  var customWrap = DT.$('#imgCustomWrap');
  var maxWInput = DT.$('#imgMaxW');
  var maxHInput = DT.$('#imgMaxH');
  var progressEl = DT.$('#imgProgress');
  var gridEl = DT.$('#imgGrid');
  var summaryEl = DT.$('#imgSummary');
  var clearBtn = DT.$('#imgClearBtn');
  var saveAllBtn = DT.$('#imgSaveAllBtn');
  var zipBtn = DT.$('#imgZipBtn');

  if (!fileInput || !dropZone) return;

  var state = { items: [], busy: false, token: 0, seq: 0 };

  /* ---------- 도우미 ---------- */
  function formatBytes(bytes) {
    bytes = Number(bytes) || 0;
    if (bytes < 1024) return bytes + 'B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + 'KB';
    return (bytes / (1024 * 1024)).toFixed(2) + 'MB';
  }

  function setProgress(msg) {
    if (!progressEl) return;
    if (!msg) {
      progressEl.classList.remove('is-show');
      progressEl.textContent = '';
      return;
    }
    progressEl.textContent = msg;
    progressEl.classList.add('is-show');
  }

  function extFor(type) {
    if (type === 'image/jpeg') return 'jpg';
    if (type === 'image/webp') return 'webp';
    return 'png';
  }

  function baseName(name) {
    return String(name || 'image').replace(/\.[^./\\]+$/, '') || 'image';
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

  /* ---------- 이미지 읽기 (createImageBitmap → <img> 대체) ---------- */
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
          reject(new Error('이미지를 읽지 못했습니다.'));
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

  /* ---------- 목표 크기 계산 ---------- */
  function targetDims(w, h) {
    var mode = maxSelect ? maxSelect.value : 'orig';
    var maxW = 0;
    var maxH = 0;
    if (mode === 'custom') {
      maxW = DT.num(maxWInput && maxWInput.value);
      maxH = DT.num(maxHInput && maxHInput.value);
    } else if (mode !== 'orig') {
      maxW = maxH = parseInt(mode, 10) || 0;
    }
    if (!maxW && !maxH) return { w: w, h: h };
    var scale = 1;
    if (maxW > 0) scale = Math.min(scale, maxW / w);
    if (maxH > 0) scale = Math.min(scale, maxH / h);
    if (!(scale < 1)) return { w: w, h: h }; // 원본보다 키우지는 않습니다.
    return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
  }

  /* ---------- 변환 ---------- */
  function convertItem(item) {
    var type = (formatSelect && formatSelect.value) || 'image/jpeg';
    var quality = type === 'image/png'
      ? undefined
      : DT.clamp(parseInt((qualityRange && qualityRange.value) || '80', 10) || 80, 10, 100) / 100;

    return loadImageSource(item.file).then(function (src) {
      return new Promise(function (resolve, reject) {
        var dims = targetDims(src.width, src.height);
        var canvas = document.createElement('canvas');
        canvas.width = dims.w;
        canvas.height = dims.h;
        var ctx = canvas.getContext('2d');
        if (!ctx) {
          src.release();
          reject(new Error('이 브라우저에서 이미지를 처리할 수 없습니다.'));
          return;
        }
        if (type === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, dims.w, dims.h);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        try {
          ctx.drawImage(src.drawable, 0, 0, dims.w, dims.h);
        } catch (e) {
          src.release();
          reject(new Error('이미지 형식을 변환할 수 없습니다.'));
          return;
        }
        src.release();

        canvas.toBlob(function (blob) {
          if (!blob) {
            reject(new Error('변환에 실패했습니다.'));
            return;
          }
          resolve({
            blob: blob,
            type: blob.type || type,
            width: dims.w,
            height: dims.h,
            sourceWidth: src.width,
            sourceHeight: src.height
          });
        }, type, quality);
      });
    });
  }

  /* ---------- 카드 렌더링 (카드 DOM은 한 번만 만들고 값만 갱신) ---------- */
  var cards = {}; // item.id -> { card, img, name, left, right, sizes, dim, saveBtn }

  function cutText(item) {
    if (!item.outSize) return { text: '—', plus: false };
    var self = item.origSize > 0 ? item.origSize : 1;
    var diff = item.origSize - item.outSize;
    var rate = diff / self * 100;
    var plus = rate < 0;
    return { text: (plus ? '+' : '-') + DT.fmt(Math.abs(rate), 1) + '%', plus: plus };
  }

  function createCard(item) {
    var card = document.createElement('div');
    card.className = 'img-card';

    var thumb = document.createElement('img');
    thumb.alt = item.name + ' 미리보기';
    thumb.loading = 'lazy';
    card.appendChild(thumb);

    var name = document.createElement('span');
    name.className = 'img-name';
    name.textContent = item.name;
    name.title = item.name;
    card.appendChild(name);

    var sizes = document.createElement('div');
    sizes.className = 'img-sizes';
    var left = document.createElement('span');
    var right = document.createElement('span');
    sizes.appendChild(left);
    sizes.appendChild(right);
    card.appendChild(sizes);

    var dim = document.createElement('p');
    dim.className = 'hint';
    dim.style.margin = '0';
    card.appendChild(dim);

    var foot = document.createElement('div');
    foot.className = 'pdf-thumb-foot';

    var saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'pdf-thumb-dl';
    saveBtn.textContent = '저장';
    saveBtn.disabled = true;
    saveBtn.addEventListener('click', function () {
      if (!item.blob) return;
      triggerDownload(item.blob, baseName(item.name) + '.' + extFor(item.outType || item.blob.type));
    });

    var delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'pdf-thumb-dl';
    delBtn.textContent = '삭제';
    delBtn.setAttribute('aria-label', item.name + ' 목록에서 빼기');
    delBtn.addEventListener('click', function () { removeItem(item); });

    foot.appendChild(saveBtn);
    foot.appendChild(delBtn);
    card.appendChild(foot);

    return { card: card, img: thumb, name: name, left: left, right: right, sizes: sizes, dim: dim, saveBtn: saveBtn };
  }

  function refreshCard(item) {
    var r = cards[item.id];
    if (!r) return;

    if (item.url && r.img.getAttribute('src') !== item.url) r.img.src = item.url;

    r.left.textContent = '';
    r.right.textContent = '';
    r.right.className = '';
    r.sizes.style.color = '';

    if (item.error) {
      r.left.textContent = '변환 실패';
      r.right.textContent = '';
      r.sizes.style.color = 'var(--bad)';
      r.dim.textContent = item.error;
    } else if (!item.outSize) {
      r.left.textContent = formatBytes(item.origSize);
      r.right.textContent = '변환 중…';
      r.dim.textContent = '';
    } else {
      r.left.textContent = formatBytes(item.origSize) + ' → ' + formatBytes(item.outSize);
      var cut = cutText(item);
      r.right.textContent = cut.text;
      r.right.className = 'img-cut' + (cut.plus ? ' is-plus' : '');
      r.dim.textContent = item.outW
        ? (item.sourceWidth + '×' + item.sourceHeight + ' → ' + item.outW + '×' + item.outH)
        : '';
    }
    r.saveBtn.disabled = !item.blob;
  }

  function renderGrid() {
    if (!gridEl) return;

    // 사라진 항목의 카드 정리
    Object.keys(cards).forEach(function (id) {
      var still = state.items.some(function (i) { return String(i.id) === String(id); });
      if (!still) {
        cards[id].card.remove();
        delete cards[id];
      }
    });

    state.items.forEach(function (item, idx) {
      if (!cards[item.id]) cards[item.id] = createCard(item);
      var card = cards[item.id].card;
      if (gridEl.children[idx] !== card) {
        gridEl.insertBefore(card, gridEl.children[idx] || null);
      }
      refreshCard(item);
    });
  }

  function renderSummary() {
    if (!summaryEl) return;
    var done = state.items.filter(function (i) { return i.outSize; });
    if (!done.length) {
      summaryEl.textContent = state.items.length ? '변환 준비 중…' : '';
      return;
    }
    var origTotal = done.reduce(function (s, i) { return s + i.origSize; }, 0);
    var outTotal = done.reduce(function (s, i) { return s + i.outSize; }, 0);
    var saved = origTotal > 0 ? (origTotal - outTotal) / origTotal * 100 : 0;
    var text = done.length + '장 · ' + formatBytes(origTotal) + ' → ' + formatBytes(outTotal) +
      ' (' + (saved >= 0 ? '절감 ' : '증가 ') + DT.fmt(Math.abs(saved), 1) + '%)';
    summaryEl.textContent = text;
  }

  function updateFileBar() {
    if (countMeta) {
      countMeta.textContent = state.items.length ? state.items.length + '장 선택됨' : '';
    }
    if (workspace) workspace.style.display = state.items.length ? '' : 'none';
  }

  function updateButtons() {
    var hasItems = state.items.length > 0;
    var hasBlob = state.items.some(function (i) { return Boolean(i.blob); });
    if (saveAllBtn) saveAllBtn.disabled = !hasBlob;
    if (zipBtn) zipBtn.disabled = !hasBlob;
    if (clearBtn) clearBtn.disabled = !hasItems;
    if (fileInput) fileInput.disabled = state.busy;
  }

  function releaseItem(item) {
    if (item.url) { URL.revokeObjectURL(item.url); item.url = ''; }
  }

  function removeItem(item) {
    releaseItem(item);
    state.items = state.items.filter(function (i) { return i !== item; });
    renderGrid();
    renderSummary();
    updateFileBar();
    updateButtons();
    if (!state.items.length) resetAll();
  }

  function resetAll() {
    state.token++;
    state.items.forEach(releaseItem);
    state.items = [];
    state.busy = false;
    if (gridEl) gridEl.innerHTML = '';
    cards = {};
    setProgress('');
    renderSummary();
    updateFileBar();
    updateButtons();
  }

  /* ---------- 변환 실행 ---------- */
  function runConvert() {
    if (!state.items.length) return;
    var token = ++state.token;
    state.busy = true;
    updateButtons();

    var i = 0;
    function next() {
      if (token !== state.token) return;
      if (i >= state.items.length) {
        state.busy = false;
        updateButtons();
        setProgress('');
        renderSummary();
        var webpFallback = state.items.some(function (it) {
          return it.wantedType === 'image/webp' && it.outType && it.outType !== 'image/webp';
        });
        if (webpFallback) DT.toast('이 브라우저는 WebP 저장을 지원하지 않아 PNG로 저장했어요.');
        return;
      }
      var item = state.items[i++];
      setProgress('변환 중… (' + i + ' / ' + state.items.length + ') ' + item.name);
      convertItem(item).then(function (res) {
        if (token !== state.token) return;
        if (item.url) URL.revokeObjectURL(item.url);
        item.error = '';
        item.blob = res.blob;
        item.outType = res.type;
        item.outSize = res.blob.size;
        item.outW = res.width;
        item.outH = res.height;
        item.sourceWidth = res.sourceWidth;
        item.sourceHeight = res.sourceHeight;
        item.url = URL.createObjectURL(res.blob);
        refreshCard(item);
        renderSummary();
        updateButtons();
        next();
      }, function (err) {
        if (token !== state.token) return;
        item.error = err && err.message ? err.message : '변환 실패';
        item.blob = null;
        item.outSize = 0;
        refreshCard(item);
        renderSummary();
        next();
      });
    }
    next();
  }

  /* ---------- 파일 추가 ---------- */
  function addFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;

    var images = files.filter(function (f) {
      return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name);
    });
    if (!images.length) {
      DT.toast('이미지 파일(JPG·PNG·WebP)만 넣을 수 있어요.');
      return;
    }
    if (images.length < files.length) {
      DT.toast(files.length - images.length + '개 파일은 이미지가 아니어서 건너뛰었어요.');
    }
    if (state.items.length >= MAX_FILES) {
      DT.toast('한 번에 최대 ' + MAX_FILES + '장까지 처리할 수 있어요.');
      return;
    }
    images = images.slice(0, MAX_FILES - state.items.length);

    images.forEach(function (file) {
      var item = {
        id: ++state.seq,
        file: file,
        name: file.name,
        origSize: file.size,
        blob: null,
        outSize: 0,
        outW: 0,
        outH: 0,
        sourceWidth: 0,
        sourceHeight: 0,
        url: '',
        error: '',
        wantedType: (formatSelect && formatSelect.value) || 'image/jpeg'
      };
      state.items.push(item);
    });

    updateFileBar();
    renderGrid();
    updateButtons();
    runConvert();
  }

  /* ---------- ZIP (Store 방식, 외부 라이브러리 없음) ---------- */
  var crcTable = (function () {
    var table = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function buildZipBlob(entries) {
    var encoder = new TextEncoder();
    var localParts = [];
    var centralParts = [];
    var offset = 0;

    entries.forEach(function (entry) {
      var nameBytes = encoder.encode(entry.name);
      var data = entry.bytes;
      var crc = crc32(data);

      var lh = new ArrayBuffer(30);
      var lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);

      localParts.push(new Uint8Array(lh), nameBytes, data);

      var ch = new ArrayBuffer(46);
      var cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);

      centralParts.push(new Uint8Array(ch), nameBytes);
      offset += 30 + nameBytes.length + data.length;
    });

    var centralSize = centralParts.reduce(function (s, p) { return s + p.length; }, 0);
    var eocd = new ArrayBuffer(22);
    var ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob(localParts.concat(centralParts, [new Uint8Array(eocd)]), { type: 'application/zip' });
  }

  function exportZip() {
    var done = state.items.filter(function (i) { return i.blob; });
    if (!done.length) {
      DT.toast('저장할 이미지가 아직 없어요.');
      return;
    }
    var used = {};
    var chain = Promise.resolve();
    var entries = [];

    done.forEach(function (item) {
      chain = chain.then(function () {
        var name = baseName(item.name) + '.' + extFor(item.outType || item.blob.type);
        if (used[name]) {
          used[name] += 1;
          name = baseName(item.name) + '-' + used[name] + '.' + extFor(item.outType || item.blob.type);
        } else {
          used[name] = 1;
        }
        return item.blob.arrayBuffer().then(function (buf) {
          entries.push({ name: name, bytes: new Uint8Array(buf) });
        });
      });
    });

    setProgress('ZIP 파일을 만드는 중…');
    chain.then(function () {
      triggerDownload(buildZipBlob(entries), 'daily-tools-images.zip');
      setProgress('');
      DT.toast('ZIP 다운로드를 시작했어요 (' + entries.length + '장)');
      if (DT.track) DT.track('image_export_zip', { count: entries.length });
    }).catch(function () {
      setProgress('');
      DT.toast('ZIP 파일을 만들지 못했어요.');
    });
  }

  function exportEach() {
    var done = state.items.filter(function (i) { return i.blob; });
    if (!done.length) return;
    done.forEach(function (item) {
      triggerDownload(item.blob, baseName(item.name) + '.' + extFor(item.outType || item.blob.type));
    });
    DT.toast(done.length + '장 다운로드를 시작했어요');
    if (DT.track) DT.track('image_export_each', { count: done.length });
  }

  /* ---------- 옵션 UI ---------- */
  function syncQualityUI() {
    var type = (formatSelect && formatSelect.value) || 'image/jpeg';
    if (qualityVal && qualityRange) qualityVal.textContent = qualityRange.value + '%';
    if (qualityField) qualityField.style.opacity = type === 'image/png' ? '.45' : '';
    if (qualityRange) qualityRange.disabled = type === 'image/png';
  }

  function syncCustomUI() {
    if (!customWrap || !maxSelect) return;
    customWrap.hidden = maxSelect.value !== 'custom';
  }

  function onSettingsChange() {
    if (!state.items.length) return;
    state.items.forEach(function (item) {
      item.wantedType = (formatSelect && formatSelect.value) || 'image/jpeg';
    });
    runConvert();
  }

  /* ---------- 이벤트 ---------- */
  dropZone.addEventListener('click', function () { fileInput.click(); });
  dropZone.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); }
  });

  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files.length) addFiles(fileInput.files);
    fileInput.value = '';
  });

  ['dragenter', 'dragover'].forEach(function (evt) {
    dropZone.addEventListener(evt, function (e) {
      e.preventDefault();
      dropZone.classList.add('is-drag');
    });
  });
  ['dragleave', 'drop'].forEach(function (evt) {
    dropZone.addEventListener(evt, function (e) {
      e.preventDefault();
      dropZone.classList.remove('is-drag');
    });
  });
  dropZone.addEventListener('drop', function (e) {
    var files = e.dataTransfer && e.dataTransfer.files;
    if (files && files.length) addFiles(files);
  });

  // 페이지 어디에 놓아도 파일을 받습니다.
  function hasFiles(e) {
    var types = e.dataTransfer && e.dataTransfer.types;
    if (!types) return false;
    return Array.prototype.indexOf.call(types, 'Files') !== -1;
  }
  ['dragover', 'drop'].forEach(function (evt) {
    document.addEventListener(evt, function (e) {
      if (dropZone.contains(e.target)) return;
      if (!hasFiles(e)) return;
      e.preventDefault();
    });
  });
  document.addEventListener('drop', function (e) {
    if (dropZone.contains(e.target)) return;
    if (!hasFiles(e)) return;
    var files = e.dataTransfer && e.dataTransfer.files;
    if (files && files.length) addFiles(files);
  });

  if (formatSelect) formatSelect.addEventListener('change', function () { syncQualityUI(); onSettingsChange(); });
  if (qualityRange) {
    qualityRange.addEventListener('input', function () { syncQualityUI(); });
    qualityRange.addEventListener('change', onSettingsChange);
  }
  if (maxSelect) maxSelect.addEventListener('change', function () { syncCustomUI(); onSettingsChange(); });
  [maxWInput, maxHInput].forEach(function (el) {
    if (!el) return;
    el.addEventListener('change', onSettingsChange);
    el.addEventListener('input', function () {
      clearTimeout(el._dtTimer);
      el._dtTimer = setTimeout(onSettingsChange, 500);
    });
  });

  clearBtn.addEventListener('click', resetAll);
  saveAllBtn.addEventListener('click', exportEach);
  zipBtn.addEventListener('click', exportZip);

  window.addEventListener('beforeunload', function () {
    state.items.forEach(releaseItem);
  });

  syncQualityUI();
  syncCustomUI();
  updateFileBar();
  updateButtons();
})();
