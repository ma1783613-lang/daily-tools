/* =============================================================================
   PDF -> JPG 변환기 (pdfjpg.js)
   - 100% 브라우저 내 처리 (pdf.js UMD + Canvas + 내장 Store ZIP 빌더)
   - 낱장 JPG 저장, N페이지(2~3장 등) 세로 묶음 저장, 범위 선택, ZIP 일괄 저장 지원
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var PDFJS_SRI = 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e';
  var PDFJS_CDNS = [
    {
      lib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
      worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
      integrity: PDFJS_SRI
    },
    {
      lib: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
      worker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
      integrity: PDFJS_SRI
    }
  ];

  var pdfInput = DT.$('#pdfInput');
  // 모바일 메모리 보호용 상한
  var MAX_BYTES = 50 * 1024 * 1024;   // 50MB
  var MAX_PAGES = 300;                // 300페이지
  function limitMessage() {
    return '이 기기에서 안전하게 변환할 수 있는 한도를 넘었습니다(파일 50MB·300페이지). PDF를 나누거나 용량을 줄인 뒤 다시 시도해 주세요.';
  }
  var pdfDrop = DT.$('#pdfDrop');
  var pdfWorkspace = DT.$('#pdfWorkspace');
  var pdfFileMeta = DT.$('#pdfFileMeta');
  var pdfChangeBtn = DT.$('#pdfChangeBtn');
  var pageRangeInput = DT.$('#pageRange');
  var bundleSelect = DT.$('#bundleSize');
  var scaleSelect = DT.$('#renderScale');
  var qualitySelect = DT.$('#jpgQuality');
  var selectAllBtn = DT.$('#selectAllBtn');
  var clearSelectBtn = DT.$('#clearSelectBtn');
  var downloadEachBtn = DT.$('#downloadEachBtn');
  var downloadZipBtn = DT.$('#downloadZipBtn');
  var progressEl = DT.$('#pdfProgress');
  var thumbGrid = DT.$('#pdfThumbGrid');

  var state = {
    doc: null,
    fileName: 'document',
    totalPages: 0,
    selected: new Set(),
    busy: false
  };

  function setProgress(msg) {
    if (!msg) {
      progressEl.classList.remove('is-show');
      progressEl.textContent = '';
      return;
    }
    progressEl.textContent = msg;
    progressEl.classList.add('is-show');
  }

  function setBusy(busy) {
    state.busy = busy;
    downloadEachBtn.disabled = busy;
    downloadZipBtn.disabled = busy;
    pdfChangeBtn.disabled = busy;
  }

  function loadScript(src, integrity) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      if (integrity) {
        s.integrity = integrity;
        s.crossOrigin = 'anonymous';
      }
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  function ensurePdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    var idx = 0;
    function tryNext() {
      if (idx >= PDFJS_CDNS.length) {
        return Promise.reject(new Error('PDF 엔진을 불러오지 못했습니다. 네트워크 연결을 확인해 주세요.'));
      }
      var entry = PDFJS_CDNS[idx++];
      return loadScript(entry.lib, entry.integrity).then(function () {
        if (!window.pdfjsLib) return tryNext();
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = entry.worker;
        return window.pdfjsLib;
      }, tryNext);
    }
    return tryNext();
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + 'B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + 'KB';
    return (bytes / (1024 * 1024)).toFixed(2) + 'MB';
  }

  function padPage(num, total) {
    var width = Math.max(2, String(total).length);
    var s = String(num);
    while (s.length < width) s = '0' + s;
    return s;
  }

  function parsePageRange(raw, total) {
    var txt = String(raw || '').trim();
    if (!txt) return null;
    var set = new Set();
    txt.split(/[,\s]+/).forEach(function (part) {
      if (!part) return;
      var m = part.match(/^(\d+)-(\d+)$/);
      if (m) {
        var a = Math.max(1, parseInt(m[1], 10));
        var b = Math.min(total, parseInt(m[2], 10));
        if (a <= b) {
          for (var i = a; i <= b; i++) set.add(i);
        }
        return;
      }
      var n = parseInt(part, 10);
      if (n >= 1 && n <= total) set.add(n);
    });
    return set;
  }

  function syncThumbSelectionUI() {
    DT.$$('.pdf-thumb', thumbGrid).forEach(function (card) {
      var p = parseInt(card.dataset.page, 10);
      var checked = state.selected.has(p);
      card.classList.toggle('is-selected', checked);
      var cb = card.querySelector('input[type="checkbox"]');
      if (cb) cb.checked = checked;
    });
    var count = state.selected.size;
    downloadEachBtn.textContent = count ? '개별 JPG로 저장 (' + count + 'p)' : '개별 JPG로 저장';
    downloadZipBtn.textContent = count ? '선택 항목 ZIP 받기 (' + count + 'p)' : '선택 항목 ZIP 받기';
  }

  function renderSinglePageToCanvas(pageNum, scale) {
    return state.doc.getPage(pageNum).then(function (page) {
      var viewport = page.getViewport({ scale: scale });
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      var ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return page.render({ canvasContext: ctx, viewport: viewport }).promise.then(function () {
        return canvas;
      });
    });
  }

  function canvasToJpgBlob(canvas, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('이미지 변환에 실패했습니다.'));
      }, 'image/jpeg', quality);
    });
  }

  function mergeCanvasesVertically(canvases) {
    if (canvases.length === 1) return canvases[0];
    var gap = 14;
    var maxW = 0;
    var totalH = 0;
    canvases.forEach(function (c, idx) {
      if (c.width > maxW) maxW = c.width;
      totalH += c.height + (idx > 0 ? gap : 0);
    });

    // 브라우저 최대 캔버스 높이 안전 가드 (15000px 이하로 스케일 조정)
    var maxCanvasHeight = 15000;
    var ratio = totalH > maxCanvasHeight ? maxCanvasHeight / totalH : 1;

    var out = document.createElement('canvas');
    out.width = Math.max(1, Math.floor(maxW * ratio));
    out.height = Math.max(1, Math.floor(totalH * ratio));
    var ctx = out.getContext('2d', { alpha: false });
    ctx.fillStyle = '#eef2f7';
    ctx.fillRect(0, 0, out.width, out.height);

    var y = 0;
    canvases.forEach(function (c, idx) {
      if (idx > 0) y += Math.round(gap * ratio);
      var dw = Math.floor(c.width * ratio);
      var dh = Math.floor(c.height * ratio);
      var dx = Math.floor((out.width - dw) / 2);
      ctx.drawImage(c, dx, y, dw, dh);
      y += dh;
    });
    return out;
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

  // ---------- 순수 JS Store 방식 ZIP 빌더 ----------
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
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, 0, true);      // Store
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

  function getSelectedPagesSorted() {
    return Array.from(state.selected).sort(function (a, b) { return a - b; });
  }

  function groupPages(pages, bundleMode) {
    if (bundleMode === 'all') return pages.length ? [pages] : [];
    var size = Math.max(1, parseInt(bundleMode, 10) || 1);
    var groups = [];
    for (var i = 0; i < pages.length; i += size) {
      groups.push(pages.slice(i, i + size));
    }
    return groups;
  }

  function buildGroupFilename(group) {
    var first = padPage(group[0], state.totalPages);
    if (group.length === 1) return state.fileName + '_p' + first + '.jpg';
    var last = padPage(group[group.length - 1], state.totalPages);
    return state.fileName + '_p' + first + '-' + last + '.jpg';
  }

  function exportPages(asZip) {
    if (state.busy || !state.doc) return;
    var pages = getSelectedPagesSorted();
    if (!pages.length) {
      DT.toast('변환할 페이지를 1개 이상 선택해 주세요.');
      return;
    }

    var scale = parseFloat(scaleSelect.value) || 2;
    var quality = parseFloat(qualitySelect.value) || 0.92;
    var groups = groupPages(pages, bundleSelect.value);

    setBusy(true);
    var zipEntries = [];
    var chain = Promise.resolve();

    groups.forEach(function (group, gIdx) {
      chain = chain.then(function () {
        setProgress('변환 중... (' + (gIdx + 1) + ' / ' + groups.length + ' 묶음)');
        return Promise.all(group.map(function (p) {
          return renderSinglePageToCanvas(p, scale);
        })).then(function (canvases) {
          var merged = mergeCanvasesVertically(canvases);
          return canvasToJpgBlob(merged, quality);
        }).then(function (blob) {
          var name = buildGroupFilename(group);
          if (asZip) {
            return blob.arrayBuffer().then(function (buf) {
              zipEntries.push({ name: name, bytes: new Uint8Array(buf) });
            });
          } else {
            triggerDownload(blob, name);
          }
        });
      });
    });

    chain.then(function () {
      if (asZip) {
        var zipBlob = buildZipBlob(zipEntries);
        triggerDownload(zipBlob, state.fileName + '_jpg.zip');
        DT.toast('ZIP 파일 다운로드를 시작했어요 (' + zipEntries.length + '개 이미지)');
        if (DT.track) DT.track('pdf_export_zip', { pages: pages.length, bundle: bundleSelect.value });
      } else {
        DT.toast(groups.length + '개 JPG 다운로드를 시작했어요');
        if (DT.track) DT.track('pdf_export_each', { pages: pages.length, bundle: bundleSelect.value });
      }
      setProgress('');
      setBusy(false);
    }).catch(function (err) {
      setProgress('');
      setBusy(false);
      DT.toast(err && err.message ? err.message : '변환 중 오류가 발생했습니다.');
    });
  }

  function handleSingleDownload(pageNum) {
    if (state.busy || !state.doc) return;
    var scale = parseFloat(scaleSelect.value) || 2;
    var quality = parseFloat(qualitySelect.value) || 0.92;
    setBusy(true);
    setProgress(pageNum + '페이지 변환 중...');
    renderSinglePageToCanvas(pageNum, scale)
      .then(function (c) { return canvasToJpgBlob(c, quality); })
      .then(function (blob) {
        triggerDownload(blob, state.fileName + '_p' + padPage(pageNum, state.totalPages) + '.jpg');
        DT.toast(pageNum + '페이지 JPG를 저장했어요');
      })
      .catch(function () { DT.toast('페이지 변환에 실패했습니다.'); })
      .finally(function () {
        setProgress('');
        setBusy(false);
      });
  }

  function renderThumbnails() {
    thumbGrid.innerHTML = '';
    var total = state.totalPages;
    var chain = Promise.resolve();

    var _loop = function (p) {
      var card = document.createElement('div');
      card.className = 'pdf-thumb is-selected';
      card.dataset.page = String(p);

      var canvas = document.createElement('canvas');
      canvas.className = 'pdf-thumb-canvas';

      var foot = document.createElement('div');
      foot.className = 'pdf-thumb-foot';
      var label = document.createElement('label');
      label.style.cssText = 'display:flex;align-items:center;gap:6px;cursor:pointer';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = true;
      cb.setAttribute('aria-label', p + '페이지 선택');
      var span = document.createElement('span');
      span.textContent = p + 'p';
      label.appendChild(cb);
      label.appendChild(span);

      var dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'pdf-thumb-dl';
      dlBtn.textContent = 'JPG 저장';
      dlBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        handleSingleDownload(p);
      });

      foot.appendChild(label);
      foot.appendChild(dlBtn);
      card.appendChild(canvas);
      card.appendChild(foot);
      thumbGrid.appendChild(card);

      card.addEventListener('click', function (e) {
        if (e.target === dlBtn) return;
        if (e.target !== cb) cb.checked = !cb.checked;
        if (cb.checked) state.selected.add(p);
        else state.selected.delete(p);
        syncThumbSelectionUI();
      });

      chain = chain.then(function () {
        setProgress('미리보기 생성 중... (' + p + ' / ' + total + ' 페이지)');
        return state.doc.getPage(p).then(function (page) {
          var vp0 = page.getViewport({ scale: 1 });
          var thumbScale = Math.min(0.6, 260 / Math.max(1, vp0.width));
          var vp = page.getViewport({ scale: thumbScale });
          canvas.width = Math.max(1, Math.floor(vp.width));
          canvas.height = Math.max(1, Math.floor(vp.height));
          var ctx = canvas.getContext('2d', { alpha: false });
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          return page.render({ canvasContext: ctx, viewport: vp }).promise;
        });
      });
    };

    for (var p = 1; p <= total; p++) _loop(p);

    chain.then(function () {
      setProgress('');
      syncThumbSelectionUI();
    });
  }

  function handleFile(file) {
    if (!file) return;
    if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
      DT.toast('PDF 파일만 선택할 수 있습니다.');
      return;
    }
    if (file.size > MAX_BYTES) {
      DT.toast('파일이 ' + formatBytes(file.size) + '입니다. ' + limitMessage());
      return;
    }

    state.fileName = file.name.replace(/\.pdf$/i, '') || 'document';
    pdfDrop.style.display = 'none';
    pdfWorkspace.style.display = '';
    setProgress('PDF 문서를 여는 중...');

    Promise.all([ensurePdfJs(), file.arrayBuffer()])
      .then(function (res) {
        var pdfjsLib = res[0];
        var buf = res[1];
        return pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
      })
      .then(function (doc) {
        if (doc.numPages > MAX_PAGES) {
          throw new Error('이 PDF는 ' + doc.numPages + '페이지입니다. ' + limitMessage());
        }
        state.doc = doc;
        state.totalPages = doc.numPages;
        state.selected = new Set();
        for (var i = 1; i <= doc.numPages; i++) state.selected.add(i);
        pageRangeInput.value = '';
        pdfFileMeta.innerHTML =
          DT.escapeHtml(file.name) +
          ' <span>' + doc.numPages + '페이지 · ' + formatBytes(file.size) + '</span>';
        renderThumbnails();
      })
      .catch(function (err) {
        setProgress('');
        pdfDrop.style.display = '';
        pdfWorkspace.style.display = 'none';
        DT.toast(err && err.message ? err.message : 'PDF를 읽지 못했습니다. 암호가 걸린 파일인지 확인해 주세요.');
      });
  }

  /* ---------- 이벤트 연결 ---------- */
  pdfDrop.addEventListener('click', function () { pdfInput.click(); });
  pdfDrop.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pdfInput.click(); }
  });
  pdfChangeBtn.addEventListener('click', function () { pdfInput.click(); });

  pdfInput.addEventListener('change', function () {
    if (pdfInput.files && pdfInput.files[0]) handleFile(pdfInput.files[0]);
    pdfInput.value = '';
  });

  ['dragenter', 'dragover'].forEach(function (evt) {
    pdfDrop.addEventListener(evt, function (e) {
      e.preventDefault();
      pdfDrop.classList.add('is-drag');
    });
  });
  ['dragleave', 'drop'].forEach(function (evt) {
    pdfDrop.addEventListener(evt, function (e) {
      e.preventDefault();
      pdfDrop.classList.remove('is-drag');
    });
  });
  pdfDrop.addEventListener('drop', function (e) {
    var files = e.dataTransfer && e.dataTransfer.files;
    if (files && files[0]) handleFile(files[0]);
  });

  pageRangeInput.addEventListener('input', function () {
    if (!state.totalPages) return;
    var parsed = parsePageRange(pageRangeInput.value, state.totalPages);
    if (parsed === null) {
      for (var i = 1; i <= state.totalPages; i++) state.selected.add(i);
    } else {
      state.selected = parsed;
    }
    syncThumbSelectionUI();
  });

  selectAllBtn.addEventListener('click', function () {
    pageRangeInput.value = '';
    for (var i = 1; i <= state.totalPages; i++) state.selected.add(i);
    syncThumbSelectionUI();
  });

  clearSelectBtn.addEventListener('click', function () {
    pageRangeInput.value = '';
    state.selected.clear();
    syncThumbSelectionUI();
  });

  downloadEachBtn.addEventListener('click', function () { exportPages(false); });
  downloadZipBtn.addEventListener('click', function () { exportPages(true); });
})();
