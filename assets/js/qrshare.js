/* =============================================================================
   QR 코드 & UTM 공유 링크 패키지 생성기 (qrshare.js)
   - URL + 채널별 UTM 파라미터 자동 부착 + 채널 맞춤 공유 문구 + QR 코드 PNG 저장
   - Wi-Fi QR 및 일반 텍스트 QR 지원 (qrcode-generator SRI 무결성 검증)
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var QR_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
  var QR_SRI = 'sha384-mZT2gIty7ZDdOGkxfP6joZcYdMW1Jvj9dRlfpTmaJAKKXTqzygtB22k7FLe+KZC1';

  var CHANNELS = {
    blog: { label: '네이버 블로그', source: 'naver_blog', medium: 'social', prefix: '📌 자세한 내용은 아래 링크에서 확인해 보세요!' },
    cafe: { label: '네이버 카페', source: 'naver_cafe', medium: 'community', prefix: '💡 필요하신 분들 참고하시라고 공유드립니다.' },
    youtube: { label: '유튜브 설명란', source: 'youtube', medium: 'video', prefix: '👇 영상에서 소개한 링크 바로가기' },
    instagram: { label: '인스타그램', source: 'instagram', medium: 'social', prefix: '✨ 프로필 링크 또는 아래 주소에서 바로 확인하세요!' },
    daangn: { label: '당근마켓', source: 'daangn', medium: 'local', prefix: '🥕 안내 페이지 링크입니다.' },
    etc: { label: '일반 공유', source: 'share', medium: 'link', prefix: '🔗 공유 링크입니다.' }
  };

  var modeTabs = DT.$$('.seg-tab[data-qr-mode]');
  var urlPane = DT.$('#paneUrl');
  var wifiPane = DT.$('#paneWifi');
  var textPane = DT.$('#paneText');

  var targetUrlEl = DT.$('#targetUrl');
  var linkTitleEl = DT.$('#linkTitle');
  var channelEl = DT.$('#shareChannel');
  var utmToggleEl = DT.$('#useUtm');
  var utmCampEl = DT.$('#utmCampaign');

  var wifiSsidEl = DT.$('#wifiSsid');
  var wifiPassEl = DT.$('#wifiPass');
  var wifiAuthEl = DT.$('#wifiAuth');

  var plainTextEl = DT.$('#plainText');

  var finalUrlEl = DT.$('#finalUrlOut');
  var shareCopyEl = DT.$('#shareMsgOut');
  var qrCanvas = DT.$('#qrCanvas');
  var copyUrlBtn = DT.$('#copyFinalUrlBtn');
  var copyMsgBtn = DT.$('#copyShareMsgBtn');
  var dlQrBtn = DT.$('#downloadQrBtn');

  var currentMode = 'url';
  var qrReadyPromise = null;

  function ensureQrLib() {
    if (window.qrcode) return Promise.resolve(window.qrcode);
    if (qrReadyPromise) return qrReadyPromise;
    qrReadyPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = QR_CDN;
      s.integrity = QR_SRI;
      s.crossOrigin = 'anonymous';
      s.async = true;
      s.onload = function () {
        if (window.qrcode) resolve(window.qrcode);
        else reject(new Error('QR 엔진 초기화 실패'));
      };
      s.onerror = function () { reject(new Error('QR 엔진을 불러오지 못했습니다.')); };
      document.head.appendChild(s);
    });
    return qrReadyPromise;
  }

  function escapeWifiField(v) {
    return String(v || '').replace(/([\\;,:"])/g, '\\$1');
  }

  function buildFinalUrl() {
    var raw = (targetUrlEl.value || '').trim();
    if (!raw) return 'https://ma1783613-lang.github.io/daily-tools/';
    if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    if (!utmToggleEl.checked) return raw;
    try {
      var u = new URL(raw);
      var ch = CHANNELS[channelEl.value] || CHANNELS.etc;
      u.searchParams.set('utm_source', ch.source);
      u.searchParams.set('utm_medium', ch.medium);
      var camp = (utmCampEl.value || '').trim();
      if (camp) u.searchParams.set('utm_campaign', camp);
      return u.toString();
    } catch (e) {
      return raw;
    }
  }

  function buildPayload() {
    if (currentMode === 'wifi') {
      var ssid = escapeWifiField((wifiSsidEl.value || '').trim() || 'MyWiFi');
      var auth = wifiAuthEl.value || 'WPA';
      var pass = auth === 'nopass' ? '' : escapeWifiField(wifiPassEl.value || '');
      return 'WIFI:T:' + auth + ';S:' + ssid + ';P:' + pass + ';;';
    }
    if (currentMode === 'text') {
      return (plainTextEl.value || '').trim() || '데일리툴즈 QR 코드';
    }
    return buildFinalUrl();
  }

  function drawQr(text) {
    ensureQrLib().then(function (qrcode) {
      var qr = qrcode(0, 'M');
      qr.addData(unescape(encodeURIComponent(text)), 'Byte');
      qr.make();

      var count = qr.getModuleCount();
      var pad = 4;
      var scale = Math.max(4, Math.floor(240 / (count + pad * 2)));
      var size = (count + pad * 2) * scale;

      qrCanvas.width = size;
      qrCanvas.height = size;
      var ctx = qrCanvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#0f172a';
      for (var r = 0; r < count; r++) {
        for (var c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            ctx.fillRect((c + pad) * scale, (r + pad) * scale, scale, scale);
          }
        }
      }
    }).catch(function () {});
  }

  function updateAll() {
    var payload = buildPayload();
    if (currentMode === 'url') {
      var ch = CHANNELS[channelEl.value] || CHANNELS.etc;
      var title = (linkTitleEl.value || '').trim();
      finalUrlEl.value = payload;
      shareCopyEl.value = (title ? '[' + title + ']\n' : '') + ch.prefix + '\n' + payload;
    } else if (currentMode === 'wifi') {
      finalUrlEl.value = payload;
      shareCopyEl.value = '와이파이 이름(SSID): ' + ((wifiSsidEl.value || '').trim() || 'MyWiFi') + '\nQR 코드를 카메라로 스캔하면 바로 연결됩니다.';
    } else {
      finalUrlEl.value = payload;
      shareCopyEl.value = payload;
    }
    drawQr(payload);
  }

  modeTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      currentMode = tab.getAttribute('data-qr-mode') || 'url';
      modeTabs.forEach(function (t) { t.classList.toggle('is-active', t === tab); });
      urlPane.style.display = currentMode === 'url' ? '' : 'none';
      wifiPane.style.display = currentMode === 'wifi' ? '' : 'none';
      textPane.style.display = currentMode === 'text' ? '' : 'none';
      updateAll();
    });
  });

  [targetUrlEl, linkTitleEl, channelEl, utmToggleEl, utmCampEl, wifiSsidEl, wifiPassEl, wifiAuthEl, plainTextEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', updateAll);
    el.addEventListener('change', updateAll);
  });

  copyUrlBtn.addEventListener('click', function () {
    DT.copy(finalUrlEl.value);
    if (DT.track) DT.track('qr_copy_url', { mode: currentMode });
  });
  copyMsgBtn.addEventListener('click', function () {
    DT.copy(shareCopyEl.value);
    if (DT.track) DT.track('qr_copy_msg', { mode: currentMode });
  });
  dlQrBtn.addEventListener('click', function () {
    qrCanvas.toBlob(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'dailytools-qr-' + currentMode + '.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
      DT.toast('QR 코드 PNG를 저장했어요');
      if (DT.track) DT.track('qr_download', { mode: currentMode });
    }, 'image/png');
  });

  updateAll();
})();
