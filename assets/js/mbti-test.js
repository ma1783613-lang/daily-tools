/* =============================================================================
   MBTI·일상 성향 미니 테스트 (mbti-test.js)
   - 12문항(E/I·S/N·T/F·J/P 각 3문항) → 16유형 결과
   - 일하는 스타일·소비 성향·찰떡 유형·주의 유형 요약
   - 결과 링크 복원·PNG 카드 공유는 share-card.js 와 연동
   - 재미로 보는 참고용이며 심리 진단이 아닙니다.
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  var QUESTIONS = [
    { axis: 'EI', q: '약속이 없는 주말, 나는?', a: { t: '밖으로 나가 사람을 만난다', v: 'E' }, b: { t: '집에서 혼자 재충전한다', v: 'I' } },
    { axis: 'EI', q: '처음 가는 모임에서 나는?', a: { t: '먼저 말을 걸고 분위기를 띄운다', v: 'E' }, b: { t: '누가 말을 걸어올 때까지 지켜본다', v: 'I' } },
    { axis: 'EI', q: '고민이 생기면?', a: { t: '사람들에게 말하며 정리한다', v: 'E' }, b: { t: '혼자 곱씹다가 결론을 낸다', v: 'I' } },
    { axis: 'SN', q: '새로운 일을 배울 때?', a: { t: '구체적인 순서와 예시가 있어야 한다', v: 'S' }, b: { t: '큰 그림과 원리부터 이해하고 싶다', v: 'N' } },
    { axis: 'SN', q: '여행 계획을 세운다면?', a: { t: '시간대별 일정과 맛집을 정해 둔다', v: 'S' }, b: { t: '대략적인 방향만 정하고 즉흥적으로', v: 'N' } },
    { axis: 'SN', q: '대화할 때 나는?', a: { t: '실제로 있었던 일과 사실을 말한다', v: 'S' }, b: { t: '가능성과 아이디어로 확장한다', v: 'N' } },
    { axis: 'TF', q: '친구가 고민을 털어놓으면?', a: { t: '해결 방법을 같이 찾아준다', v: 'T' }, b: { t: '먼저 마음을 충분히 공감해 준다', v: 'F' } },
    { axis: 'TF', q: '결정을 내릴 때 기준은?', a: { t: '효율과 논리가 맞는가', v: 'T' }, b: { t: '사람들에게 어떤 영향을 주는가', v: 'F' } },
    { axis: 'TF', q: '피드백을 받을 때?', a: { t: '틀린 부분을 정확히 알려주면 좋다', v: 'T' }, b: { t: '말투와 분위기도 중요하다', v: 'F' } },
    { axis: 'JP', q: '할 일이 생기면?', a: { t: '미리 계획을 세우고 체크한다', v: 'J' }, b: { t: '마감이 다가와야 집중한다', v: 'P' } },
    { axis: 'JP', q: '내 방·책상 상태는?', a: { t: '정해진 자리에 정리되어 있다', v: 'J' }, b: { t: '일단 쌓아 두고 필요할 때 찾는다', v: 'P' } },
    { axis: 'JP', q: '갑자기 일정이 바뀌면?', a: { t: '계획이 흐트러져 불편하다', v: 'J' }, b: { t: '그때그때 맞추면 된다', v: 'P' } }
  ];

  var TYPES = {
    ISTJ: {
      name: '조용한 원칙주의자',
      summary: '맡은 일은 조용히 끝까지 해내는 신뢰형입니다. 약속과 규칙을 중요하게 여기고, 감정보다 사실로 말합니다.',
      work: '체크리스트와 절차가 있을 때 가장 안정적입니다. 회의에서 말수는 적지만 근거 자료로 신뢰를 얻습니다.',
      money: '충동구매가 적고 고정지출을 꼼꼼히 관리합니다. 다만 지나친 절약으로 필요한 지출을 미루기도 합니다.',
      fit: 'ESFJ · ISFJ',
      caution: 'ENFP · ENTP'
    },
    ISFJ: {
      name: '다정한 수호자',
      summary: '주변 사람의 필요를 먼저 알아채고 조용히 챙기는 유형입니다. 변화보다 익숙함에서 힘을 얻습니다.',
      work: '팀의 빈틈을 메우는 역할에 강합니다. 다만 부탁을 거절하지 못해 일이 몰릴 수 있습니다.',
      money: '가족·지인을 위한 지출이 많습니다. 자기 계좌부터 채우는 습관이 필요합니다.',
      fit: 'ESTJ · ESFJ',
      caution: 'ENTP · ESTP'
    },
    INFJ: {
      name: '통찰하는 조언자',
      summary: '사람과 상황의 이면을 읽고, 의미 있는 일에 오래 몰입합니다. 겉으로는 조용하지만 기준이 단단합니다.',
      work: '장기 목표와 사람의 동기를 함께 보는 일에 강합니다. 완벽을 기다리다 시작이 늦어지기 쉽습니다.',
      money: '가치가 있다고 느끼는 곳에는 과감히 씁니다. 소액 구독이 쌓이는지 점검해 보세요.',
      fit: 'ENFP · ENFJ',
      caution: 'ESTP · ESTJ'
    },
    INTJ: {
      name: '계획하는 전략가',
      summary: '목표를 정하면 효율적인 경로를 설계해 밀고 나갑니다. 혼자 깊이 생각하는 시간이 필요합니다.',
      work: '큰 그림과 구조를 잡는 데 강하고, 비효율적인 회의를 견디기 어려워합니다.',
      money: '장기 투자·계획 지출에 강합니다. 다만 취미 장비에 한 번에 크게 쓰기도 합니다.',
      fit: 'ENFP · ENTP',
      caution: 'ESFJ · ISFJ'
    },
    ISTP: {
      name: '과묵한 해결사',
      summary: '말보다 손이 먼저 나가는 실전형입니다. 문제가 생기면 감정보다 원인부터 봅니다.',
      work: '현장에서 즉시 문제를 해결하는 일에 강합니다. 반복적인 보고·회의는 지루해합니다.',
      money: '필요한 도구에는 과감히 지출하지만 관심 없는 분야에는 거의 쓰지 않습니다.',
      fit: 'ESTP · ISFP',
      caution: 'ENFJ · INFJ'
    },
    ISFP: {
      name: '온화한 예술가',
      summary: '자기 감각과 취향을 중시하고, 분위기를 부드럽게 만드는 유형입니다. 강요에는 잘 움직이지 않습니다.',
      work: '자율성이 주어질 때 몰입이 좋아집니다. 평가·경쟁이 심한 환경에서는 힘이 빠집니다.',
      money: '취향에 맞는 물건에는 아끼지 않습니다. 계획 지출을 함께 두면 안정적입니다.',
      fit: 'ESFP · ISTP',
      caution: 'ESTJ · ENTJ'
    },
    INFP: {
      name: '이상주의 몽상가',
      summary: '자기만의 가치와 상상력이 풍부하고, 진정성 없는 일에는 쉽게 흥미를 잃습니다.',
      work: '의미를 느끼는 일에 오래 집중합니다. 마감과 현실적인 조건 정리가 약점입니다.',
      money: '감정이 움직이면 지출이 커집니다. 결제 전 하루 묵혀 두는 규칙이 도움이 됩니다.',
      fit: 'ENFJ · INFJ',
      caution: 'ESTJ · ISTJ'
    },
    INTP: {
      name: '호기심 많은 분석가',
      summary: '왜 그런지 끝까지 파고드는 탐구형입니다. 관심사에는 무섭게 몰입하고 나머지는 미룹니다.',
      work: '분석·설계·디버깅처럼 깊이 파는 일에 강합니다. 실행과 마무리가 밀리기 쉽습니다.',
      money: '관심 분야 장비·책에 지출이 몰립니다. 자동이체로 고정 저축을 분리하면 좋습니다.',
      fit: 'ENTJ · ENTP',
      caution: 'ESFJ · ISFJ'
    },
    ESTP: {
      name: '행동하는 모험가',
      summary: '일단 해보고 배우는 추진력형입니다. 현장 감각이 빠르고 위기에서 강합니다.',
      work: '속도가 중요한 영업·현장 업무에 강합니다. 세부 문서 작업은 놓치기 쉽습니다.',
      money: '지금 재미를 위해 쓰는 편입니다. 한도가 있는 체크카드가 잘 맞습니다.',
      fit: 'ISTP · ESFP',
      caution: 'INFJ · INFP'
    },
    ESFP: {
      name: '무대를 즐기는 흥행사',
      summary: '분위기를 밝히고 사람들과 어울릴 때 에너지가 나는 유형입니다. 지금 이 순간을 즐깁니다.',
      work: '대인 서비스·발표·이벤트에 강합니다. 장기 계획을 세우는 일은 도움을 받는 편이 좋습니다.',
      money: '모임·여가 지출이 많습니다. 월 1회 「먼저 저축」 날을 정해 두세요.',
      fit: 'ISFP · ESFJ',
      caution: 'INTJ · ISTJ'
    },
    ENFP: {
      name: '아이디어 뿜뿜 활동가',
      summary: '새로운 가능성에 빠르게 반응하고 사람을 끌어들이는 힘이 있습니다. 벌인 일이 많아지기 쉽습니다.',
      work: '기획·홍보·협업의 시작 단계에 강합니다. 마무리 담당을 정해 두면 완성도가 올라갑니다.',
      money: '새로운 취미와 경험에 지출이 늘어납니다. 「이번 달 취미 예산」을 정해 두세요.',
      fit: 'INFJ · INTJ',
      caution: 'ISTJ · ESTJ'
    },
    ENTP: {
      name: '토론을 즐기는 발명가',
      summary: '아이디어를 빠르게 던지고 논리로 파고드는 유형입니다. 규칙보다 더 나은 방법을 찾습니다.',
      work: '새 사업·개선 과제에서 빛납니다. 반복 운영 업무는 지루해합니다.',
      money: '관심 분야에 여러 개를 동시에 결제합니다. 구독 목록을 분기마다 정리하세요.',
      fit: 'INTP · INTJ',
      caution: 'ISFJ · ISFP'
    },
    ESTJ: {
      name: '현실적인 관리자',
      summary: '목표를 정하면 사람과 자원을 정리해 결과를 냅니다. 애매한 상태를 참기 어려워합니다.',
      work: '조직·일정·역할을 정리하는 관리 업무에 강합니다. 감정적인 대화는 서툽니다.',
      money: '예산과 지출 통제에 강합니다. 가족 지출까지 통제하려다 마찰이 생길 수 있습니다.',
      fit: 'ISFJ · ISTJ',
      caution: 'INFP · ENFP'
    },
    ESFJ: {
      name: '분위기 메이커',
      summary: '사람 사이의 조화를 중요하게 여기고 먼저 챙깁니다. 인정과 피드백에서 힘을 얻습니다.',
      work: '고객 응대·팀 조율·행사 준비에 강합니다. 갈등 상황에서는 속상함을 오래 곱씹습니다.',
      money: '사람을 위한 지출이 많습니다. 선물 예산을 미리 정해 두면 안정적입니다.',
      fit: 'ISFJ · ESTJ',
      caution: 'INTP · INTJ'
    },
    ENFJ: {
      name: '사람을 키우는 리더',
      summary: '사람의 가능성을 보고 끌어올리는 힘이 있습니다. 모두를 만족시키려다 지치기 쉽습니다.',
      work: '교육·리더십·협상에서 강합니다. 혼자 하는 일이 길면 에너지가 떨어집니다.',
      money: '관계·자기계발 지출 비중이 높습니다. 「나를 위한 지출」과 「관계 지출」을 나눠 보세요.',
      fit: 'INFP · INFJ',
      caution: 'ISTP · ESTP'
    },
    ENTJ: {
      name: '목표를 밀어붙이는 지휘자',
      summary: '목표를 정하면 길을 만들고 사람을 움직입니다. 느린 진행과 모호한 결정을 답답해합니다.',
      work: '사업·전략·조직 운영에서 강합니다. 속도를 요구하다 팀을 지치게 할 수 있습니다.',
      money: '투자와 성장에 쓰는 편입니다. 손실 한도를 미리 정해 두면 안전합니다.',
      fit: 'INTP · INTJ',
      caution: 'ISFP · ISFJ'
    }
  };

  function scoreAnswers(answers) {
    var counts = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
    QUESTIONS.forEach(function (item, i) {
      var pick = answers && answers[i];
      if (pick === 'a') counts[item.a.v] += 1;
      else if (pick === 'b') counts[item.b.v] += 1;
    });
    var type = '';
    type += counts.E >= counts.I ? 'E' : 'I';
    type += counts.S >= counts.N ? 'S' : 'N';
    type += counts.T >= counts.F ? 'T' : 'F';
    type += counts.J >= counts.P ? 'J' : 'P';
    return {
      type: type,
      counts: counts,
      complete: Boolean(answers && answers.length >= QUESTIONS.length && answers.slice(0, QUESTIONS.length).every(function (v) { return v === 'a' || v === 'b'; }))
    };
  }

  function resultFor(type) {
    return TYPES[type] || TYPES.ISTJ;
  }

  function answerString(answers) {
    return (answers || []).map(function (v) { return v === 'a' ? 'A' : v === 'b' ? 'B' : '-'; }).join('');
  }

  function parseAnswers(str) {
    var s = String(str || '').toUpperCase();
    var arr = [];
    for (var i = 0; i < QUESTIONS.length; i++) {
      var ch = s.charAt(i);
      arr.push(ch === 'A' ? 'a' : ch === 'B' ? 'b' : '');
    }
    return arr;
  }

  /* ---------------------------- 화면 ---------------------------- */
  var state = { index: 0, answers: [], done: false };

  function byId(id) { return document.getElementById(id); }
  function setText(id, text) { var el = byId(id); if (el) el.textContent = text; }

  function renderQuestion() {
    var q = QUESTIONS[state.index];
    setText('mbtiStepText', (state.index + 1) + ' / ' + QUESTIONS.length);
    var bar = byId('mbtiProgressBar');
    if (bar) bar.style.width = Math.round(state.index / QUESTIONS.length * 100) + '%';
    setText('mbtiQuestion', q.q);
    var box = byId('mbtiChoices');
    if (box) {
      box.innerHTML =
        '<button type="button" class="mbti-choice" data-choice="a">' + DT.escapeHtml(q.a.t) + '</button>' +
        '<button type="button" class="mbti-choice" data-choice="b">' + DT.escapeHtml(q.b.t) + '</button>';
    }
    var back = byId('mbtiBackBtn');
    if (back) back.disabled = state.index === 0;
    var panel = byId('mbtiQuiz');
    if (panel) panel.hidden = false;
    var res = byId('mbtiResult');
    if (res) res.hidden = true;
  }

  function answer(choice) {
    if (choice !== 'a' && choice !== 'b') return;
    state.answers[state.index] = choice;
    if (state.index < QUESTIONS.length - 1) {
      state.index += 1;
      renderQuestion();
    } else {
      showResult();
    }
  }

  function goBack() {
    if (state.index === 0) return;
    state.index -= 1;
    renderQuestion();
  }

  function axisBar(axis, a, b, counts) {
    var total = counts[a] + counts[b] || 1;
    var pct = Math.round(counts[a] / total * 100);
    return '<div class="mbti-bar"><span>' + a + ' ' + counts[a] + '</span>' +
      '<span class="track"><i style="left:0;width:' + Math.max(4, pct) + '%"></i></span>' +
      '<span>' + counts[b] + ' ' + b + '</span></div>';
  }

  function showResult() {
    var s = scoreAnswers(state.answers);
    var r = resultFor(s.type);
    state.done = true;

    setText('mbtiTypeCode', s.type);
    setText('mbtiTypeName', r.name);
    setText('mbtiSummary', r.summary);
    setText('mbtiWork', r.work);
    setText('mbtiMoney', r.money);
    setText('mbtiFit', r.fit);
    setText('mbtiCaution', r.caution);

    var bars = byId('mbtiBars');
    if (bars) {
      bars.innerHTML =
        axisBar('EI', 'E', 'I', s.counts) +
        axisBar('SN', 'S', 'N', s.counts) +
        axisBar('TF', 'T', 'F', s.counts) +
        axisBar('JP', 'J', 'P', s.counts);
    }
    var dots = byId('mbtiAnswers');
    if (dots) {
      dots.innerHTML = state.answers.map(function (v, i) {
        return '<span class="mbti-answer-dot">' + (i + 1) + '번 ' + (v === 'a' ? 'A' : 'B') + '</span>';
      }).join('');
    }

    var hero = byId('mbtiHeroValue');
    if (hero) hero.textContent = s.type;
    var sub = byId('mbtiHeroSub');
    if (sub) sub.textContent = r.name;

    var quiz = byId('mbtiQuiz');
    if (quiz) quiz.hidden = true;
    var res = byId('mbtiResult');
    if (res) res.hidden = false;
    var bar = byId('mbtiProgressBar');
    if (bar) bar.style.width = '100%';
    setText('mbtiStepText', '완료');

    if (res && res.scrollIntoView) {
      try { res.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }
    if (DT.track) DT.track('mbti_finish', { type: s.type });
  }

  function restart() {
    state.index = 0;
    state.answers = [];
    state.done = false;
    var hero = byId('mbtiHeroValue');
    if (hero) hero.textContent = '—';
    var sub = byId('mbtiHeroSub');
    if (sub) sub.textContent = '12문항으로 알아보는 나의 일상 성향';
    renderQuestion();
  }

  function init() {
    if (!byId('mbtiChoices')) return;
    DT.$$('#mbtiChoices').forEach(function (box) {
      box.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-choice]') : null;
        if (btn) answer(btn.getAttribute('data-choice'));
      });
    });
    var back = byId('mbtiBackBtn');
    if (back) back.addEventListener('click', goBack);
    var re = byId('mbtiRestartBtn');
    if (re) re.addEventListener('click', restart);
    renderQuestion();
  }

  DT.mbti = {
    QUESTIONS: QUESTIONS,
    TYPES: TYPES,
    scoreAnswers: scoreAnswers,
    resultFor: resultFor,
    answerString: answerString,
    parseAnswers: parseAnswers,
    showResult: showResult,
    restart: restart,
    getAnswers: function () { return state.answers.slice(); },
    setAnswers: function (arr) {
      state.answers = parseAnswers(arr);
      if (state.answers.every(function (v) { return v === 'a' || v === 'b'; })) {
        state.index = QUESTIONS.length - 1;
        showResult();
      }
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
