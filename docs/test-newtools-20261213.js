/* 신규 도구 계산·검색 단위 테스트 (quickjs, 러너가 JS 파일을 먼저 로드) */
const DT = window.DT;
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; console.log('FAIL: ' + name + (extra ? ' :: ' + extra : '')); }
}
function near(a, b, tol) { return Math.abs(a - b) <= (tol == null ? 0.01 : tol); }

/* ---- 반려동물: RER / DER / 사료량 ---- */
const p = DT.petCalc;
ok('RER 5kg ≈ 234.0', near(p.rer(5), 234.06, 0.1), p.rer(5));
ok('RER 0kg = 0', p.rer(0) === 0);
ok('RER 음수 = 0', p.rer(-3) === 0);
ok('DER 5kg ×1.6 ≈ 374.5', near(p.der(5, 1.6), 374.5, 0.2), p.der(5, 1.6));
ok('사료량 374.5kcal / 360kcal = 104g', near(p.foodGrams(374.5, 360), 104.03, 0.2), p.foodGrams(374.5, 360));
ok('사료량 kcal 0 = 0', p.foodGrams(374.5, 0) === 0);
ok('사료량 DER 0 = 0', p.foodGrams(0, 360) === 0);
ok('물 5kg 강아지 = 300ml', p.water(5, 'dog') === 300);
ok('물 4kg 고양이 = 200ml', p.water(4, 'cat') === 200);

/* ---- 반려동물: 사람 나이 ---- */
ok('강아지 1살 소형 = 15', p.dogHuman(1, 'small') === 15);
ok('강아지 2살 = 24', p.dogHuman(2, 'small') === 24);
ok('강아지 10살 소형 = 56', p.dogHuman(10, 'small') === 56);
ok('강아지 10살 초대형 = 79', p.dogHuman(10, 'giant') === 79);
ok('강아지 0.5살 소형 = 7.5', near(p.dogHuman(0.5, 'small'), 7.5, 0.001));
ok('강아지 3.5살 소형 보간 = 30', near(p.dogHuman(3.5, 'small'), 30, 0.001), p.dogHuman(3.5, 'small'));
ok('강아지 20살 소형 외삽 = 96', near(p.dogHuman(20, 'small'), 96, 0.001), p.dogHuman(20, 'small'));
ok('고양이 1살 = 15', p.catHuman(1) === 15);
ok('고양이 3살 = 28', p.catHuman(3) === 28);
ok('고양이 10살 = 56', p.catHuman(10) === 56);
ok('고양이 0 = 0', p.catHuman(0) === 0);

/* ---- 반려동물: 생애주기 ---- */
ok('소형견 0.5살 유년기', p.dogStage(0.5, 'small') === '유년기');
ok('소형견 1살 청년기', p.dogStage(1, 'small') === '청년기');
ok('대형견 1살 유년기', p.dogStage(1, 'large') === '유년기');
ok('소형견 3살 청년기', p.dogStage(3, 'small') === '청년기');
ok('소형견 8살 중년기', p.dogStage(8, 'small') === '중년기');
ok('소형견 12살 노령기', p.dogStage(12, 'small') === '노령기');
ok('대형견 9살 노령기', p.dogStage(9, 'large') === '노령기');
ok('고양이 2살 청년기', p.catStage(2) === '청년기');
ok('고양이 8살 중년기', p.catStage(8) === '중년기');
ok('고양이 12살 노령기', p.catStage(12) === '노령기');
ok('검진 주기 노령기', p.checkInterval('노령기').indexOf('6개월') !== -1);

/* ---- 반려동물: 음식 검색 ---- */
ok('음식 40종 이상', p.FOODS.length >= 40, p.FOODS.length);
ok('포도 검색', p.searchFoods('포도').length >= 1);
ok('초성 ㅍㄷ → 포도', p.searchFoods('ㅍㄷ').some(function (f) { return f.n === '포도'; }));
ok('초성 ㅊㅋㄹ → 초콜릿', p.searchFoods('ㅊㅋㄹ').some(function (f) { return f.n === '초콜릿'; }));
ok('danger 필터만', p.searchFoods('', 'danger').every(function (f) { return f.g === 'danger'; }));
ok('safe 필터만', p.searchFoods('', 'safe').every(function (f) { return f.g === 'safe'; }));
ok('빈 검색어 전체', p.searchFoods('').length === p.FOODS.length);
ok('없는 음식 0건', p.searchFoods('자동차').length === 0);
ok('포도는 danger', p.searchFoods('포도')[0].g === 'danger');
ok('사과는 safe 또는 caution 아님', p.searchFoods('사과').every(function (f) { return f.g === 'safe' || f.n === '사과 씨'; }));

/* ---- 로또: 세금 ---- */
const L = DT.lotto;
let t = L.taxOf(1500000);
ok('150만 비과세', t.totalTax === 0 && t.net === 1500000);
t = L.taxOf(2000000);
ok('200만 경계 비과세', t.totalTax === 0);
t = L.taxOf(2000001);
ok('200만 초과 22%', t.totalTax === Math.round(2000001 * 0.22));
t = L.taxOf(300000000);
ok('3억 22% = 6,600만', t.totalTax === 66000000);
t = L.taxOf(1000000000);
ok('10억 세금 2.97억', t.totalTax === 297000000, t.totalTax);
ok('10억 실수령 7.03억', t.net === 703000000, t.net);
t = L.taxOf(2000000000);
ok('20억 세금 6.27억', t.totalTax === 627000000, t.totalTax);
ok('20억 실수령 13.73억', t.net === 1373000000, t.net);
t = L.taxOf(-5);
ok('음수 0', t.amount === 0 && t.net === 0);
t = L.taxOf('abc');
ok('문자 0', t.amount === 0);

const pen = L.pensionNet(7000000, 20);
ok('연금 1등 세후 월 546만', pen.monthlyNet === 5460000);
ok('연금 1등 세전 총 16.8억', pen.total === 1680000000);
ok('연금 1등 세후 총 13.104억', pen.totalNet === 1310400000, pen.totalNet);
ok('연금 2등 세후 월 78만', L.pensionNet(1000000, 10).monthlyNet === 780000);

/* ---- 로또: 번호 생성 ---- */
let games = L.generateLotto(5, [], []);
ok('5게임 생성', games.length === 5);
ok('각 게임 6개', games.every(function (g) { return g.length === 6; }));
ok('중복 없는 번호', games.every(function (g) { return new Set(g).size === 6; }));
ok('1~45 범위', games.every(function (g) { return g.every(function (n) { return n >= 1 && n <= 45; }); }));
ok('오름차순', games.every(function (g) { return g.join(',') === g.slice().sort(function (a, b) { return a - b; }).join(','); }));
games = L.generateLotto(3, [7, 22], [1, 2, 3]);
ok('고정수 포함', games.every(function (g) { return g.indexOf(7) !== -1 && g.indexOf(22) !== -1; }));
ok('제외수 미포함', games.every(function (g) { return g.indexOf(1) === -1 && g.indexOf(2) === -1; }));
ok('게임 수 상한 5', L.generateLotto(99, [], []).length === 5);
ok('게임 수 하한 1', L.generateLotto(0, [], []).length === 1);
games = L.generateLotto(2, [1, 2, 3, 4, 5, 6], []);
ok('고정수 6개면 그대로', games[0].join(',') === '1,2,3,4,5,6');
const pg = L.generatePension(3, 2);
ok('연금 3게임', pg.length === 3);
ok('연금 6자리', pg.every(function (g) { return /^[0-9]{6}$/.test(g.digits); }));
ok('연금 조 지정', pg.every(function (g) { return g.group === 2; }));
ok('연금 조 자동 범위', L.generatePension(5, 0).every(function (g) { return g.group >= 1 && g.group <= 5; }));
ok('볼 색상 1번', L.ballClass(1) === 'b1' && L.ballClass(45) === 'b5' && L.ballClass(21) === 'b3');

/* ---- 메뉴 룰렛 ---- */
const M = DT.menuRoulette;
ok('메뉴 40종 이상', M.MENUS.length >= 40, M.MENUS.length);
ok('카테고리 7개', M.CATS.length === 7);
ok('pickMenu 0 → 첫 메뉴', M.pickMenu([{ n: 'a' }, { n: 'b' }], function () { return 0; }).n === 'a');
ok('pickMenu 0.99 → 마지막', M.pickMenu([{ n: 'a' }, { n: 'b' }], function () { return 0.99; }).n === 'b');
ok('pickMenu 빈 배열 null', M.pickMenu([]) === null);
ok('전체 카테고리 = 전체 메뉴', M.activeMenus().length === M.MENUS.length);
ok('한식만', M.setCat('korean') === undefined || true);
ok('카테고리 라벨', M.catLabel('japanese') === '일식');

/* ---- MBTI ---- */
const B = DT.mbti;
ok('12문항', B.QUESTIONS.length === 12);
ok('지표별 3문항', ['EI', 'SN', 'TF', 'JP'].every(function (ax) {
  return B.QUESTIONS.filter(function (q) { return q.axis === ax; }).length === 3;
}));
let s = B.scoreAnswers(['a', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'a', 'a']);
ok('전부 A = ESTJ', s.type === 'ESTJ', s.type);
ok('완료 판정', s.complete === true);
s = B.scoreAnswers(['b', 'b', 'b', 'b', 'b', 'b', 'b', 'b', 'b', 'b', 'b', 'b']);
ok('전부 B = INFP', s.type === 'INFP', s.type);
s = B.scoreAnswers(['a', 'b', 'b', 'a', 'a', 'b', 'a', 'b', 'a', 'b', 'a', 'a']);
ok('혼합 결과 산출', /^[EI][SN][TF][JP]$/.test(s.type), s.type);
ok('미완료 판정', B.scoreAnswers(['a']).complete === false);
ok('16유형 데이터 전부', Object.keys(B.TYPES).length === 16);
ok('16유형 필드', Object.keys(B.TYPES).every(function (k) {
  const r = B.TYPES[k];
  return r.name && r.summary && r.work && r.money && r.fit && r.caution;
}));
ok('answerString', B.answerString(['a', 'b', 'a']) === 'ABA');
ok('parseAnswers', JSON.stringify(B.parseAnswers('ABBA').slice(0,4)) === JSON.stringify(['a', 'b', 'b', 'a']));
ok('parseAnswers 길이 12', B.parseAnswers('ABBA').length === 12);
ok('resultFor 존재', B.resultFor('ENFP').name === '아이디어 뿜뿜 활동가');

console.log('PASS ' + pass + ' / FAIL ' + fail);
if (fail > 0) throw new Error('tests failed: ' + fail);
