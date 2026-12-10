/* =============================================================================
   비밀 문의 게시판 (contact.js)
   - NAS FastAPI 백엔드(/api/inquiries) 연동
   ============================================================================= */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var apiBase = (DT.getApiBase && DT.getApiBase()) || '';
  var noticeEl = DT.$('#contactNotice');
  var formEl = DT.$('#inquiryForm');
  var submitBtn = DT.$('#inqSubmitBtn');
  var listEl = DT.$('#inqList');
  var detailBox = DT.$('#inqDetailBox');
  var detailTitle = DT.$('#detailTitle');
  var detailMeta = DT.$('#detailMeta');
  var detailContent = DT.$('#detailContent');
  var detailReplyWrap = DT.$('#detailReplyWrap');
  var detailReply = DT.$('#detailReply');
  var adminReplyBox = DT.$('#adminReplyBox');
  var adminReplyInput = DT.$('#adminReplyInput');
  var adminReplySaveBtn = DT.$('#adminReplySaveBtn');
  var closeDetailBtn = DT.$('#closeDetailBtn');
  var activeAdminKey = '';
  var activeItemId = null;

  if (!apiBase) {
    noticeEl.style.display = '';
    listEl.innerHTML = '<p class="muted" style="font-size:.88rem">NAS 백엔드 연결 후 비밀 문의 목록이 표시됩니다.</p>';
    formEl.addEventListener('submit', function (e) {
      e.preventDefault();
      DT.toast('NAS 백엔드 주소를 먼저 연결해 주세요.');
    });
    return;
  }

  function loadList() {
    listEl.innerHTML = '<p class="muted" style="font-size:.86rem">목록을 불러오는 중...</p>';
    fetch(apiBase + '/api/inquiries')
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var items = (data && data.items) || [];
        if (!items.length) {
          listEl.innerHTML = '<p class="muted" style="font-size:.88rem">등록된 문의가 아직 없습니다.</p>';
          return;
        }
        listEl.innerHTML = items.map(function (it) {
          var badge = it.answered
            ? '<span class="pill" style="background:var(--brand-soft);color:var(--brand)">답변완료</span>'
            : '<span class="pill">대기중</span>';
          return (
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface-2)">' +
              '<div style="min-width:0">' +
                '<div style="font-size:.88rem;font-weight:700">' + DT.escapeHtml(it.title) + '</div>' +
                '<div style="font-size:.76rem;color:var(--muted)">#' + it.id + ' · ' + DT.escapeHtml(it.category) + ' · ' + DT.escapeHtml(it.author) + ' · ' + DT.escapeHtml(it.created_at.slice(0, 10)) + '</div>' +
              '</div>' +
              '<div style="display:flex;align-items:center;gap:6px;flex:none">' +
                badge +
                '<button type="button" class="btn btn-secondary btn-sm" data-unlock-id="' + it.id + '">열람</button>' +
              '</div>' +
            '</div>'
          );
        }).join('');

        DT.$$('[data-unlock-id]', listEl).forEach(function (btn) {
          btn.addEventListener('click', function () {
            unlockItem(btn.getAttribute('data-unlock-id'));
          });
        });
      })
      .catch(function () {
        listEl.innerHTML = '<p class="muted" style="font-size:.88rem">문의 서버에 연결할 수 없습니다.</p>';
      });
  }

  function unlockItem(id) {
    var pw = window.prompt('작성 시 입력한 비밀번호를 입력하세요:');
    if (!pw) return;
    fetch(apiBase + '/api/inquiries/' + encodeURIComponent(id) + '/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pw })
    })
      .then(function (r) {
        if (!r.ok) throw new Error('비밀번호가 일치하지 않습니다.');
        return r.json();
      })
      .then(function (d) {
        detailTitle.textContent = d.title;
        detailMeta.textContent = '#' + d.id + ' · ' + d.category + ' · ' + d.author + ' · ' + d.created_at;
        detailContent.textContent = d.content;
        if (d.reply) {
          detailReply.textContent = d.reply + (d.replied_at ? '\n(' + d.replied_at + ')' : '');
          detailReplyWrap.style.display = '';
        } else {
          detailReplyWrap.style.display = 'none';
        }
        activeItemId = d.id;
        if (d.is_admin && adminReplyBox) {
          activeAdminKey = pw;
          adminReplyInput.value = d.reply || '';
          adminReplyBox.style.display = '';
        } else if (adminReplyBox) {
          activeAdminKey = '';
          adminReplyBox.style.display = 'none';
        }
        detailBox.style.display = '';
      })
      .catch(function (err) {
        DT.toast(err.message || '열람에 실패했습니다.');
      });
  }

  formEl.addEventListener('submit', function (e) {
    e.preventDefault();
    submitBtn.disabled = true;
    var payload = {
      author: DT.$('#inqAuthor').value.trim(),
      category: DT.$('#inqCategory').value,
      title: DT.$('#inqTitle').value.trim(),
      content: DT.$('#inqContent').value.trim(),
      password: DT.$('#inqPassword').value
    };
    fetch(apiBase + '/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(function (r) {
        if (!r.ok) throw new Error('등록에 실패했습니다. 입력값을 확인해 주세요.');
        return r.json();
      })
      .then(function () {
        formEl.reset();
        DT.toast('비밀 문의가 안전하게 등록되었습니다.');
        loadList();
      })
      .catch(function (err) {
        DT.toast(err.message || '오류가 발생했습니다.');
      })
      .finally(function () {
        submitBtn.disabled = false;
      });
  });

  if (adminReplySaveBtn) {
    adminReplySaveBtn.addEventListener('click', function () {
      if (!activeItemId || !activeAdminKey) return;
      var text = (adminReplyInput.value || '').trim();
      if (!text) { DT.toast('답변 내용을 입력하세요.'); return; }
      adminReplySaveBtn.disabled = true;
      fetch(apiBase + '/api/inquiries/' + encodeURIComponent(activeItemId) + '/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': activeAdminKey },
        body: JSON.stringify({ reply: text })
      })
        .then(function (r) {
          if (!r.ok) throw new Error('답변 저장 실패');
          return r.json();
        })
        .then(function () {
          detailReply.textContent = text;
          detailReplyWrap.style.display = '';
          DT.toast('운영자 답변이 저장되었습니다.');
          loadList();
        })
        .catch(function (err) {
          DT.toast(err.message || '오류가 발생했습니다.');
        })
        .finally(function () {
          adminReplySaveBtn.disabled = false;
        });
    });
  }

  closeDetailBtn.addEventListener('click', function () {
    detailBox.style.display = 'none';
  });

  loadList();
})();
