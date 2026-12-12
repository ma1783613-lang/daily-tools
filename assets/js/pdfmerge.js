/* =============================================================================
   PDF 합치기 · 페이지 나누기 (pdfmerge.js)
   - 100% 브라우저 내 처리 (pdf-lib UMD + Blob 다운로드)
   - ① 여러 PDF 순서 합치기 → merged.pdf
   - ② PDF 한 개에서 페이지 추출 / 특정 페이지 삭제 → 새 PDF
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  /* pdf-lib 1.17.1 — cdnjs·jsdelivr 모두 같은 minified 파일을 제공합니다. */
  var PDFLIB_SRI = 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI';
  var PDFLIB_CDNS = [
    { lib: 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js', integrity: PDFLIB_SRI },
    { lib: 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js', integrity: PDFLIB_SRI }
  ];

  /* ---------- DOM ---------- */
  var mergeInput = DT.$('#mergeInput');
  var mergeDrop = DT.$('#mergeDrop');
  var mergeWorkspace = DT.$('#mergeWorkspace');
  var mergeFileMeta = DT.$('#mergeFileMeta');
  var mergeAddBtn = DT.$('#mergeAddBtn');
  var mergeClearBtn = DT.$('#mergeClearBtn');
  var mergeList = DT.$('#mergeList');
  var mergeSummary = DT.$('#mergeSummary');
  var mergeRunBtn = DT.$('#mergeRunBtn');
  var mergeProgress = DT.$('#mergeProgress');
  var mergeResultNote = DT.$('#mergeResultNote');

  var splitInput = DT.$('#splitInput');
  var splitDrop = DT.$('#splitDrop');
  var splitWorkspace = DT.$('#splitWorkspace');
  var splitFileMeta = DT.$('#splitFileMeta');
  var splitChangeBtn = DT.$('#splitChangeBtn');
  var splitRange = DT.$('#splitRange');
  var splitChips = DT.$('#splitChips');
  var splitAllBtn = DT.$('#splitAllBtn');
  var splitNoneBtn = DT.$('#splitNoneBtn');
  var splitSummary = DT.$('#splitSummary');
  var splitRunBtn = DT.$('#splitRunBtn');
  var splitProgress = DT.$('#splitProgress');
  var splitResultNote = DT.$('#splitResultNote');

  if (!mergeInput || !splitInput) return;

  var state = { merge: [], busy: false };
  var splitState = { bytes: null, name: '', total: 0, selected: new Set(), busy: false, size: 0 };

  // 모바일 브라우저 메모리 보호용 상한 — 넘으면 pdf-lib 로딩 전에 걸러 냅니다.
  var MAX_BYTES = 50 * 1024 * 1024;   // 파일 1개 50MB
  var MAX_PAGES = 300;                // 합치기 결과 기준 300페이지

  function limitMessage() {
    return '이 기기에서 안전하게 처리할 수 있는 한도를 넘었습니다(파일 50MB·300페이지). 페이지를 나누거나 용량을 줄인 뒤 다시 시도해 주세요.';
  }

  /* ---------- 도우미 ---------- */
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
      s.onerror = function () { reject(new Error('script load failed: ' + src)); };
      document.head.appendChild(s);
    });
  }

  var pdfLibPromise = null;
  function ensurePdfLib() {
    if (window.PDFLib && window.PDFLib.PDFDocument) return Promise.resolve(window.PDFLib);
    if (pdfLibPromise) return pdfLibPromise;
    var idx = 0;
    function tryNext() {
      if (idx >= PDFLIB_CDNS.length) {
        return Promise.reject(new Error('PDF 엔진을 불러오지 못했습니다. 네트워크 연결을 확인한 뒤 다시 시도해 주세요.'));
      }
      var entry = PDFLIB_CDNS[idx++];
      return loadScript(entry.lib, entry.integrity).then(function () {
        if (!window.PDFLib || !window.PDFLib.PDFDocument) return tryNext();
        return window.PDFLib;
      }, tryNext);
    }
    pdfLibPromise = tryNext().catch(function (err) {
      pdfLibPromise = null;
      throw err;
    });
    return pdfLibPromise;
  }

  function friendlyError(err) {
    var msg = String((err && err.message) || '');
    if (/encrypt/i.test(msg)) return '암호가 걸린 PDF는 열 수 없습니다. 암호를 해제한 파일을 사용해 주세요.';
    if (/is not a function|Cannot read|undefined/i.test(msg)) return 'PDF를 처리하지 못했습니다. 파일이 손상되었는지 확인해 주세요.';
    return msg || 'PDF를 처리하지 못했습니다.';
  }

  function formatBytes(bytes) {
    bytes = Number(bytes) || 0;
    if (bytes < 1024) return bytes + 'B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + 'KB';
    return (bytes / (1024 * 1024)).toFixed(1) + 'MB';
  }

  function baseName(name) {
    return String(name || 'document').replace(/\.[^./\\]+$/, '') || 'document';
  }

  function setProgress(el, msg) {
    if (!el) return;
    if (!msg) {
      el.classList.remove('is-show');
      el.textContent = '';
      return;
    }
    el.textContent = msg;
    el.classList.add('is-show');
  }

  function showNote(el, text) {
    if (!el) return;
    if (!text) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = text;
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

  function nextTick() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  /* ---------- 페이지 범위 파싱 ---------- */
  function parseRange(raw, total) {
    var txt = String(raw || '').trim();
    if (!txt) return null;
    var set = new Set();
    txt.split(/[,\s]+/).forEach(function (part) {
      if (!part) return;
      var m = part.match(/^(\d+)\s*[-~]\s*(\d+)$/);
      if (m) {
        var a = Math.max(1, parseInt(m[1], 10));
        var b = Math.min(total, parseInt(m[2], 10));
        if (a <= b) for (var i = a; i <= b; i++) set.add(i);
        return;
      }
      var n = parseInt(part, 10);
      if (n >= 1 && n <= total) set.add(n);
    });
    return set;
  }

  function formatRange(set) {
    var arr = Array.from(set).sort(function (a, b) { return a - b; });
    var out = [];
    var i = 0;
    while (i < arr.length) {
      var start = arr[i];
      var end = start;
      while (i + 1 < arr.length && arr[i + 1] === end + 1) { i++; end = arr[i]; }
      out.push(start === end ? String(start) : start + '-' + end);
      i++;
    }
    return out.join(', ');
  }

  /* ---------- 파일 읽기 ---------- */
  function readPdf(file) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error('파일이 없습니다.')); return; }
      if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
        reject(new Error('PDF 파일만 사용할 수 있습니다.'));
        return;
      }
      if (file.size > MAX_BYTES) {
        reject(new Error('파일이 ' + formatBytes(file.size) + '입니다. ' + limitMessage()));
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var bytes = new Uint8Array(reader.result);

        // 확장자만 PDF인 파일·손상된 헤더는 pdf-lib에 넣기 전에 걸러 냅니다.
        var head = '';
        for (var i = 0; i < Math.min(bytes.length, 1024); i++) head += String.fromCharCode(bytes[i]);
        if (head.indexOf('%PDF') === -1) {
          reject(new Error('PDF 파일이 아니거나 손상되었습니다. 다른 파일로 시도해 주세요.'));
          return;
        }

        var timeout = new Promise(function (_, timedOut) {
          setTimeout(function () {
            timedOut(new Error('PDF를 읽는 데 시간이 너무 오래 걸립니다. 파일이 손상되었는지 확인해 주세요.'));
          }, 20000);
        });

        ensurePdfLib().then(function (PDFLib) {
          return Promise.race([
            PDFLib.PDFDocument.load(bytes, { ignoreEncryption: false }),
            timeout
          ]);
        }).then(function (doc) {
          if (doc.getPageCount() > MAX_PAGES) {
            reject(new Error('이 PDF는 ' + doc.getPageCount() + '페이지입니다. ' + limitMessage()));
            return;
          }
          resolve({
            id: 'f' + Date.now() + Math.random().toString(36).slice(2, 7),
            name: file.name,
            size: file.size,
            bytes: bytes,
            pageCount: doc.getPageCount()
          });
        }).catch(function (err) {
          var msg;
          try { msg = friendlyError(err); } catch (e) { msg = 'PDF를 읽지 못했습니다.'; }
          reject(new Error(msg));
        });
      };
      reader.onerror = function () { reject(new Error('파일을 읽지 못했습니다.')); };
      reader.readAsArrayBuffer(file);
    });
  }

  /* ---------- ① 합치기 ---------- */
  function renderMergeList() {
    var totalPages = state.merge.reduce(function (sum, item) { return sum + item.pageCount; }, 0);
    var totalSize = state.merge.reduce(function (sum, item) { return sum + item.size; }, 0);

    mergeWorkspace.style.display = state.merge.length ? '' : 'none';
    mergeFileMeta.innerHTML = '파일 ' + state.merge.length + '개 <span>' + totalPages + '페이지 · ' + formatBytes(totalSize) + '</span>';

    mergeList.textContent = '';
    state.merge.forEach(function (item, i) {
      var li = document.createElement('li');
      li.className = 'merge-item';

      var idx = document.createElement('span');
      idx.className = 'idx';
      idx.textContent = String(i + 1);

      var info = document.createElement('div');
      info.className = 'info';
      var nameEl = document.createElement('span');
      nameEl.className = 'name';
      nameEl.textContent = item.name;
      nameEl.title = item.name;
      var metaEl = document.createElement('span');
      metaEl.className = 'meta';
      metaEl.textContent = item.pageCount + '페이지 · ' + formatBytes(item.size);
      info.appendChild(nameEl);
      info.appendChild(metaEl);

      var tools = document.createElement('div');
      tools.className = 'tools';

      function mkBtn(label, title, cls) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'mini-btn' + (cls ? ' ' + cls : '');
        b.textContent = label;
        b.title = title;
        b.setAttribute('aria-label', title);
        return b;
      }

      var up = mkBtn('↑', item.name + ' 위로 이동');
      var down = mkBtn('↓', item.name + ' 아래로 이동');
      var del = mkBtn('✕', item.name + ' 목록에서 빼기', 'is-del');
      up.disabled = i === 0 || state.busy;
      down.disabled = i === state.merge.length - 1 || state.busy;
      del.disabled = state.busy;

      up.addEventListener('click', function () { moveItem(i, -1); });
      down.addEventListener('click', function () { moveItem(i, 1); });
      del.addEventListener('click', function () { removeItem(i); });

      tools.appendChild(up);
      tools.appendChild(down);
      tools.appendChild(del);

      li.appendChild(idx);
      li.appendChild(info);
      li.appendChild(tools);
      mergeList.appendChild(li);
    });

    if (!state.merge.length) {
      mergeSummary.textContent = 'PDF를 2개 이상 올리면 바로 합칠 수 있습니다.';
    } else if (state.merge.length === 1) {
      mergeSummary.textContent = '지금은 1개라서 페이지를 다시 저장하는 것과 같습니다. 파일을 더 추가해 보세요.';
    } else {
      mergeSummary.textContent = state.merge.length + '개 파일 · ' + totalPages + '페이지를 위 순서대로 합칩니다.';
    }
    mergeRunBtn.disabled = !state.merge.length || state.busy;
  }

  function moveItem(index, delta) {
    var to = index + delta;
    if (to < 0 || to >= state.merge.length) return;
    var moved = state.merge.splice(index, 1)[0];
    state.merge.splice(to, 0, moved);
    showNote(mergeResultNote, '');
    renderMergeList();
  }

  function removeItem(index) {
    state.merge.splice(index, 1);
    showNote(mergeResultNote, '');
    renderMergeList();
  }

  async function addMergeFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    var added = 0;
    var skipped = 0;
    setProgress(mergeProgress, 'PDF를 확인하는 중…');
    showNote(mergeResultNote, '');
    try {
      for (var i = 0; i < files.length; i++) {
        var file = files[i];
        if (files.length > 1) {
          setProgress(mergeProgress, (i + 1) + '/' + files.length + ' · ' + file.name + ' 확인 중…');
        }
        try {
          var item = await readPdf(file);
          var nextTotal = state.merge.reduce(function (sum, x) { return sum + x.pageCount; }, 0) + item.pageCount;
          if (nextTotal > MAX_PAGES) {
            skipped++;
            DT.toast(file.name + ' — 합치면 ' + nextTotal + '페이지가 되어 한도(300페이지)를 넘습니다.');
            continue;
          }
          state.merge.push(item);
          added++;
          renderMergeList();
        } catch (err) {
          skipped++;
          DT.toast(file.name + ' — ' + ((err && err.message) || 'PDF를 읽지 못했습니다.'));
        }
      }
    } finally {
      setProgress(mergeProgress, '');
      renderMergeList();
      if (added > 0 && !skipped) DT.toast(added + '개 PDF를 목록에 추가했습니다.');
    }
  }

  async function runMerge() {
    if (state.busy || !state.merge.length) return;
    state.busy = true;
    renderMergeList();
    mergeRunBtn.disabled = true;
    showNote(mergeResultNote, '');
    setProgress(mergeProgress, 'PDF 엔진을 준비하는 중…');

    try {
      var PDFLib = await ensurePdfLib();
      var out = await PDFLib.PDFDocument.create();
      var pages = 0;
      for (var i = 0; i < state.merge.length; i++) {
        var item = state.merge[i];
        setProgress(mergeProgress, (i + 1) + '/' + state.merge.length + ' · ' + item.name + ' 붙이는 중…');
        await nextTick();
        var src = await PDFLib.PDFDocument.load(item.bytes, { ignoreEncryption: false });
        var copied = await out.copyPages(src, src.getPageIndices());
        copied.forEach(function (page) { out.addPage(page); });
        pages += copied.length;
      }
      setProgress(mergeProgress, 'merged.pdf 만드는 중…');
      await nextTick();
      var bytes = await out.save();
      var blob = new Blob([bytes], { type: 'application/pdf' });
      triggerDownload(blob, 'merged.pdf');
      showNote(mergeResultNote, 'merged.pdf · ' + pages + '페이지 · ' + formatBytes(blob.size) + ' 로 저장했습니다.');
      DT.toast('merged.pdf를 저장했습니다.');
      if (DT.track) DT.track('tool_run', { tool: 'pdf-merge', mode: 'merge', files: state.merge.length, pages: pages });
    } catch (err) {
      DT.toast(friendlyError(err));
    } finally {
      state.busy = false;
      setProgress(mergeProgress, '');
      renderMergeList();
    }
  }

  /* ---------- ② 페이지 추출·삭제 ---------- */
  function currentSplitMode() {
    var el = document.querySelector('input[name="splitMode"]:checked');
    return el ? el.value : 'keep';
  }

  function renderChips() {
    splitChips.textContent = '';
    for (var p = 1; p <= splitState.total; p++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'page-chip' + (splitState.selected.has(p) ? ' is-on' : '');
      b.textContent = String(p);
      b.dataset.page = String(p);
      b.setAttribute('aria-pressed', splitState.selected.has(p) ? 'true' : 'false');
      b.addEventListener('click', (function (page) {
        return function () {
          if (splitState.selected.has(page)) splitState.selected.delete(page);
          else splitState.selected.add(page);
          splitRange.value = formatRange(splitState.selected);
          syncChips();
          updateSplitSummary();
          showNote(splitResultNote, '');
        };
      })(p));
      splitChips.appendChild(b);
    }
  }

  function syncChips() {
    DT.$$('.page-chip', splitChips).forEach(function (b) {
      var page = parseInt(b.dataset.page, 10);
      var on = splitState.selected.has(page);
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function updateSplitSummary() {
    var mode = currentSplitMode();
    var keepCount = splitState.selected.size;
    var resultCount = mode === 'keep' ? keepCount : splitState.total - keepCount;

    splitSummary.textContent = '선택 ' + keepCount + '페이지 → 결과 ' + resultCount + '페이지';
    splitRunBtn.disabled = splitState.busy || resultCount <= 0;

    if (mode === 'keep' && keepCount === 0) {
      splitSummary.textContent = '남길 페이지를 선택하세요 (전체 ' + splitState.total + '페이지)';
    }
    if (mode === 'drop' && keepCount === 0) {
      splitSummary.textContent = '지울 페이지를 선택하세요 (전체 ' + splitState.total + '페이지)';
    }
  }

  async function loadSplitFile(file) {
    if (!file) return;
    setProgress(splitProgress, 'PDF를 확인하는 중…');
    showNote(splitResultNote, '');
    try {
      var item = await readPdf(file);
      splitState.bytes = item.bytes;
      splitState.name = item.name;
      splitState.total = item.pageCount;
      splitState.size = item.size;
      splitState.selected = new Set();
      splitWorkspace.style.display = '';
      splitFileMeta.innerHTML = '';
      splitFileMeta.textContent = item.name + ' ';
      var span = document.createElement('span');
      span.textContent = item.pageCount + '페이지 · ' + formatBytes(item.size);
      splitFileMeta.appendChild(span);
      splitRange.value = '';
      renderChips();
      updateSplitSummary();
      DT.toast(item.pageCount + '페이지 PDF를 열었습니다.');
    } catch (err) {
      setProgress(splitProgress, '');
      splitWorkspace.style.display = 'none';
      DT.toast(friendlyError(err));
    }
    setProgress(splitProgress, '');
  }

  async function runSplit() {
    if (splitState.busy || !splitState.bytes) return;
    var mode = currentSplitMode();
    var keep = mode === 'keep';
    var indices = [];
    for (var p = 1; p <= splitState.total; p++) {
      var on = splitState.selected.has(p);
      if ((keep && on) || (!keep && !on)) indices.push(p - 1);
    }
    if (!indices.length) {
      DT.toast(keep ? '추출할 페이지를 한 개 이상 선택해 주세요.' : '삭제할 페이지를 한 개 이상 선택해 주세요.');
      return;
    }

    splitState.busy = true;
    splitRunBtn.disabled = true;
    showNote(splitResultNote, '');
    setProgress(splitProgress, '새 PDF를 만드는 중…');
    try {
      var PDFLib = await ensurePdfLib();
      await nextTick();
      var src = await PDFLib.PDFDocument.load(splitState.bytes, { ignoreEncryption: false });
      var out = await PDFLib.PDFDocument.create();
      var copied = await out.copyPages(src, indices);
      copied.forEach(function (page) { out.addPage(page); });
      var bytes = await out.save();
      var blob = new Blob([bytes], { type: 'application/pdf' });
      var fileName = baseName(splitState.name) + (keep ? '-추출.pdf' : '-삭제.pdf');
      triggerDownload(blob, fileName);
      showNote(splitResultNote, fileName + ' · ' + indices.length + '페이지 · ' + formatBytes(blob.size) + ' 로 저장했습니다.');
      DT.toast(fileName + '를 저장했습니다.');
      if (DT.track) DT.track('tool_run', { tool: 'pdf-merge', mode: keep ? 'extract' : 'drop', pages: indices.length });
    } catch (err) {
      DT.toast(friendlyError(err));
    } finally {
      splitState.busy = false;
      updateSplitSummary();
      setProgress(splitProgress, '');
    }
  }

  /* ---------- 이벤트 ---------- */
  // 탭 전환
  var tabButtons = DT.$$('[data-pdf-tab]');
  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-pdf-tab');
      tabButtons.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      DT.$$('[data-pdf-panel]').forEach(function (panel) {
        panel.hidden = panel.getAttribute('data-pdf-panel') !== key;
      });
    });
  });

  // 드롭 영역 공통 처리
  function wireDropZone(zone, input, onFiles) {
    zone.addEventListener('click', function () { input.click(); });
    zone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        input.click();
      }
    });
    input.addEventListener('change', function () {
      var files = Array.prototype.slice.call(input.files || []);
      input.value = '';
      onFiles(files);
    });
    ['dragenter', 'dragover'].forEach(function (evt) {
      zone.addEventListener(evt, function (e) {
        e.preventDefault();
        zone.classList.add('is-drag');
      });
    });
    ['dragleave', 'drop'].forEach(function (evt) {
      zone.addEventListener(evt, function (e) {
        e.preventDefault();
        zone.classList.remove('is-drag');
      });
    });
    zone.addEventListener('drop', function (e) {
      e.preventDefault();
      var files = e.dataTransfer && e.dataTransfer.files ? Array.prototype.slice.call(e.dataTransfer.files) : [];
      onFiles(files);
    });
  }

  wireDropZone(mergeDrop, mergeInput, addMergeFiles);
  wireDropZone(splitDrop, splitInput, function (files) {
    if (!files.length) return;
    if (files.length > 1) DT.toast('페이지 나누기는 한 파일씩 처리합니다. 첫 번째 파일을 엽니다.');
    loadSplitFile(files[0]);
  });

  // 페이지 밖으로 파일을 떨어뜨렸을 때 브라우저가 PDF를 열어 버리는 것을 방지
  ['dragover', 'drop'].forEach(function (evt) {
    document.addEventListener(evt, function (e) {
      if (mergeDrop.contains(e.target) || splitDrop.contains(e.target)) return;
      e.preventDefault();
    });
  });

  mergeAddBtn.addEventListener('click', function () { mergeInput.click(); });
  mergeClearBtn.addEventListener('click', function () {
    state.merge = [];
    showNote(mergeResultNote, '');
    renderMergeList();
  });
  mergeRunBtn.addEventListener('click', runMerge);

  splitChangeBtn.addEventListener('click', function () { splitInput.click(); });
  splitAllBtn.addEventListener('click', function () {
    splitState.selected = new Set();
    for (var p = 1; p <= splitState.total; p++) splitState.selected.add(p);
    splitRange.value = formatRange(splitState.selected);
    syncChips();
    updateSplitSummary();
  });
  splitNoneBtn.addEventListener('click', function () {
    splitState.selected = new Set();
    splitRange.value = '';
    syncChips();
    updateSplitSummary();
  });
  splitRange.addEventListener('input', function () {
    var parsed = parseRange(splitRange.value, splitState.total);
    splitState.selected = parsed || new Set();
    syncChips();
    updateSplitSummary();
    showNote(splitResultNote, '');
  });
  DT.$$('input[name="splitMode"]').forEach(function (el) {
    el.addEventListener('change', function () {
      updateSplitSummary();
      showNote(splitResultNote, '');
    });
  });
  splitRunBtn.addEventListener('click', runSplit);

  window.addEventListener('beforeunload', function () {
    if (state.busy || splitState.busy) {
      // 처리 중 이탈 경고는 브라우저 정책상 문구가 고정됩니다.
      return '';
    }
  });

  renderMergeList();
  updateSplitSummary();
})();
