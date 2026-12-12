/* =============================================================================
   반려동물 계산기 (pet-calc.js)
   - 사료량·칼로리: RER(70×W^0.75) · DER(상태별 계수) · 하루 사료량(g) · 1회 급여량
   - 사람 나이 환산: 강아지 체급별(AKC 체급별 환산표) / 고양이, 생애주기·검진 주기
   - 금지·가능 음식: 안전/주의/위험 등급 + 초성·키워드 즉시 검색
   - 모든 계산은 브라우저 안에서만 이루어집니다.
   ========================================================================== */
(function () {
  'use strict';

  var DT = window.DT;
  if (!DT) return;

  /* ---------------------------- 상태별 계수 ---------------------------- */
  // DER = RER × 계수. WSAVA Global Nutrition Toolkit·AAFCO 일반 지침의 통상 범위를 사용합니다.
  var STATUS = {
    dog: [
      { id: 'puppy1', label: '자견 · 생후 4개월 미만', f: 3.0 },
      { id: 'puppy2', label: '자견 · 4개월 ~ 성견', f: 2.0 },
      { id: 'adult_n', label: '성견 · 중성화 완료', f: 1.6 },
      { id: 'adult_i', label: '성견 · 중성화 안 함', f: 1.8 },
      { id: 'senior', label: '노령견 · 활동량 감소', f: 1.4 },
      { id: 'active', label: '활동량 높음 · 훈련견', f: 2.0 },
      { id: 'diet', label: '다이어트 · 체중 감량', f: 1.0 }
    ],
    cat: [
      { id: 'kitten1', label: '자묘 · 생후 4개월 미만', f: 2.5 },
      { id: 'kitten2', label: '자묘 · 4개월 ~ 성묘', f: 2.0 },
      { id: 'adult_n', label: '성묘 · 중성화 완료', f: 1.2 },
      { id: 'adult_i', label: '성묘 · 중성화 안 함', f: 1.4 },
      { id: 'senior', label: '노령묘 · 활동량 감소', f: 1.1 },
      { id: 'active', label: '활동량 높음', f: 1.6 },
      { id: 'diet', label: '다이어트 · 체중 감량', f: 0.8 }
    ]
  };

  var LIMIT = {
    dog: { max: 100, water: 60 },
    cat: { max: 20, water: 50 }
  };
  var KCAL_MIN = 30;
  var KCAL_MAX = 700;

  /* ---------------------------- 계산 ---------------------------- */
  function num(v) {
    var n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }

  // RER = 70 × 체중(kg)^0.75
  function rer(weightKg) {
    var w = num(weightKg);
    if (!(w > 0)) return 0;
    return 70 * Math.pow(w, 0.75);
  }

  function der(weightKg, factor) {
    var f = num(factor);
    if (!(f > 0)) f = 1;
    return rer(weightKg) * f;
  }

  // 하루 사료량(g) = DER ÷ (kcal/100g) × 100
  function foodGrams(derKcal, kcalPer100) {
    var k = num(kcalPer100);
    if (!(k > 0) || !(derKcal > 0)) return 0;
    return derKcal / k * 100;
  }

  function water(weightKg, species) {
    var w = num(weightKg);
    if (!(w > 0)) return 0;
    var per = (LIMIT[species] || LIMIT.dog).water;
    return w * per;
  }

  /* ---------------------------- 사람 나이 ---------------------------- */
  // AKC가 공개한 체급별 환산표(1세 15세, 2세 24세, 이후 체급별 증가).
  var DOG_TABLE = {
    small: [15, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80],
    medium: [15, 24, 28, 32, 36, 42, 47, 51, 56, 60, 65, 69, 74, 78, 83, 87],
    large: [15, 24, 28, 32, 36, 45, 50, 55, 61, 66, 72, 77, 82, 88, 93, 99],
    giant: [12, 22, 31, 38, 45, 49, 56, 64, 71, 79, 86, 93, 100, 107, 114, 121]
  };
  var SIZE = {
    small: { label: '소형견 · 10kg 이하', life: 15, grow: 1 },
    medium: { label: '중형견 · 10~25kg', life: 13, grow: 1 },
    large: { label: '대형견 · 25~45kg', life: 11, grow: 1.5 },
    giant: { label: '초대형견 · 45kg 초과', life: 9, grow: 2 }
  };

  function dogHuman(years, size) {
    var y = num(years);
    var key = DOG_TABLE[size] ? size : 'small';
    var t = DOG_TABLE[key];
    if (!(y > 0)) return 0;
    if (y < 1) return t[0] * y;
    if (y <= 16) {
      var lo = Math.floor(y);
      if (lo >= 16) return t[15] + (t[15] - t[14]) * (y - 16);
      var frac = y - lo;
      return t[lo - 1] + (t[lo] - t[lo - 1]) * frac;
    }
    return t[15] + (t[15] - t[14]) * (y - 16);
  }

  function catHuman(years) {
    var y = num(years);
    if (!(y > 0)) return 0;
    if (y < 1) return 15 * y;
    if (y <= 2) return 15 + 9 * (y - 1);
    return 24 + 4 * (y - 2);
  }

  function dogStage(years, size) {
    var y = num(years);
    var info = SIZE[size] || SIZE.small;
    if (!(y > 0)) return '';
    if (y < info.grow) return '유년기';
    if (y < info.life * 0.4) return '청년기';
    if (y < info.life * 0.75) return '중년기';
    return '노령기';
  }

  function catStage(years) {
    var y = num(years);
    if (!(y > 0)) return '';
    if (y < 1) return '유년기';
    if (y < 7) return '청년기';
    if (y < 11) return '중년기';
    return '노령기';
  }

  function checkInterval(stage) {
    if (stage === '유년기') return '1~3개월 (예방접종 일정에 맞춰)';
    if (stage === '청년기') return '1년에 1회';
    if (stage === '중년기') return '6~12개월에 1회';
    if (stage === '노령기') return '6개월에 1회 (필요 시 3개월)';
    return '—';
  }

  /* ---------------------------- 음식 데이터 ---------------------------- */
  // g: safe(✅) / caution(⚠️) / danger(🚫)
  var FOODS = [
    { n: '포도', k: '포도송이 grape', g: 'danger', p: '개·고양이', r: '급성 신장(콩팥) 손상을 일으킵니다. 소량으로도 발병 보고가 있어 안전한 양이 없습니다.', t: '한 알이라도 먹었다면 즉시 동물병원에 연락하세요.' },
    { n: '건포도', k: '레즌 raisin', g: 'danger', p: '개·고양이', r: '건조 과정에서 독성 성분이 농축돼 포도보다 더 위험합니다. 빵·시리얼에 든 건포도도 같습니다.', t: '과일 빵, 그래놀라도 확인하세요.' },
    { n: '양파', k: '양파즙 onion', g: 'danger', p: '개·고양이', r: '적혈구를 파괴해 용혈성 빈혈을 일으킵니다. 익히거나 말려도 독성은 사라지지 않습니다.', t: '국물·소스·양념에 든 양파즙도 위험합니다.' },
    { n: '마늘', k: '마늘가루 garlic', g: 'danger', p: '개·고양이', r: '파류 독소로 적혈구를 파괴합니다. 체중 대비 독성이 양파보다 강할 수 있습니다.', t: '마늘가루가 든 수제 간식도 피하세요.' },
    { n: '대파·쪽파·부추', k: '파 파류 부추 chive leek scallion', g: 'danger', p: '개·고양이', r: '파류(알리움)는 모두 용혈성 빈혈을 일으킬 수 있습니다. 고양이는 특히 민감합니다.', t: '국·찌개 건더기, 고기와 함께 조리된 파도 위험합니다.' },
    { n: '초콜릿', k: '초콜렛 chocolate 카카오', g: 'danger', p: '개·고양이', r: '테오브로민 중독으로 구토·부정맥·경련이 나타납니다. 다크·쿠킹 초콜릿일수록 농도가 높습니다.', t: '카카오 70% 이상 제품은 소량도 응급입니다.' },
    { n: '코코아 가루', k: '카카오파우더 cocoa', g: 'danger', p: '개·고양이', r: '테오브로민 농도가 높아 초콜릿 과자보다 위험할 수 있습니다.', t: '핫초코 가루, 베이킹 코코아도 포함됩니다.' },
    { n: '자일리톨', k: '자일리톨 xylitol 껌 캔디', g: 'danger', p: '개·고양이', r: '인슐린을 급격히 분비시켜 저혈당을, 고용량에서는 간부전을 일으킵니다.', t: '무설탕 껌·캔디·일부 땅콩버터·구강제품에 들어 있습니다.' },
    { n: '마카다미아', k: '마카다미아넛 macadamia', g: 'danger', p: '개', r: '개에서 뒷다리 마비·떨림·발열 같은 신경 증상이 나타납니다.', t: '견과류 믹스 간식도 확인하세요.' },
    { n: '아보카도', k: '아보카도 avocado', g: 'danger', p: '개·고양이', r: '과육·껍질·씨에 페르신이 있어 구토·설사·심장 부정맥을 일으킬 수 있습니다.', t: '고양이는 특히 민감하니 주지 마세요.' },
    { n: '커피·카페인', k: '커피 원두 espresso 카페인', g: 'danger', p: '개·고양이', r: '카페인은 심박수 증가·부정맥·경련을 일으킵니다. 원두·찌꺼기도 위험합니다.', t: '커피 찌꺼기를 쓰레기통에 그대로 두지 마세요.' },
    { n: '녹차·홍차', k: '차 티 tea', g: 'danger', p: '개·고양이', r: '카페인이 들어 있어 중독 증상이 나타날 수 있습니다.', t: '차 우린 물, 녹차 가루 과자도 피하세요.' },
    { n: '에너지드링크', k: '에너지음료 카페인 탄산', g: 'danger', p: '개·고양이', r: '카페인과 각성 성분이 농축돼 있어 소량도 위험합니다.', t: '빈 캔을 핥는 것도 피하게 하세요.' },
    { n: '술·맥주', k: '알코올 alcohol 맥주 소주 와인', g: 'danger', p: '개·고양이', r: '알코올은 저혈당·산증·중추신경 억제를 일으킵니다. 체중이 작을수록 치명적입니다.', t: '술에 적신 과자, 발효 음식도 위험합니다.' },
    { n: '닭뼈·조리한 뼈', k: '뼈 닭뼈 갈비뼈 bone', g: 'danger', p: '개·고양이', r: '조리한 뼈는 갈라져 날카로워져 식도·위·장을 뚫을 수 있습니다.', t: '돼지뼈·갈비뼈·생선뼈도 통째로 주지 마세요.' },
    { n: '효모 반죽', k: '빵반죽 생지 yeast dough', g: 'danger', p: '개·고양이', r: '반죽이 위 속에서 발효하며 알코올과 가스를 만들어 복부 팽만·알코올 중독을 일으킵니다.', t: '빵 만들기 반죽은 손이 닿지 않게 두세요.' },
    { n: '야생 버섯', k: '버섯 mushroom', g: 'danger', p: '개·고양이', r: '독버섯은 간·신장을 손상시키고 경련을 일으킬 수 있습니다.', t: '산책 중 바닥의 버섯을 먹지 않게 하세요.' },
    { n: '육두구', k: '넛맥 nutmeg 향신료', g: 'danger', p: '개·고양이', r: '다량 섭취하면 환각·경련 등 신경 증상이 나타납니다.', t: '향신료를 넣은 음식은 모두 피하세요.' },
    { n: '복숭아 씨', k: '복숭아 peach 씨', g: 'danger', p: '개·고양이', r: '씨에 시안화물(청산)을 만드는 배당체가 있어 중독 위험이 있습니다.', t: '과육도 씨를 완전히 제거한 뒤 소량만 주세요.' },
    { n: '자두·체리 씨', k: '자두 체리 plum cherry 씨', g: 'danger', p: '개·고양이', r: '씨와 잎에 시안화물 배당체가 있습니다. 씨를 삼키면 장폐색 위험도 있습니다.', t: '체리 줄기·잎도 치우세요.' },
    { n: '사과 씨', k: '사과 apple 씨', g: 'danger', p: '개·고양이', r: '씨에 시안화물 배당체가 있어 다량·분쇄 섭취 시 위험합니다.', t: '과육은 안전하지만 씨와 심은 제거하세요.' },
    { n: '감 씨', k: '감 persimmon 곶감 씨', g: 'danger', p: '개·고양이', r: '단단한 씨는 장을 막을 수 있고, 시안화물 배당체도 들어 있습니다.', t: '곶감도 씨를 제거하고 조금만 주세요.' },
    { n: '소금 과다', k: '소금 나트륨 salt 짠음식', g: 'danger', p: '개·고양이', r: '나트륨 중독으로 구토·경련·혼수가 나타날 수 있습니다.', t: '사람 국물·젓갈·김은 주지 마세요.' },
    { n: '양파가루 육가공품', k: '소시지 햄 베이컨 육가공 sausage', g: 'danger', p: '개·고양이', r: '양파·마늘 가루와 염분·아질산염이 들어 있어 위험합니다.', t: '사람용 소시지·햄은 반려동물 간식이 아닙니다.' },
    { n: '생감자 싹·껍질', k: '감자 껍질 솔라닌 potato', g: 'danger', p: '개·고양이', r: '싹과 초록색 껍질에 솔라닌이 있어 구토·설사·신경 증상을 일으킵니다.', t: '익힌 감자도 껍질과 싹을 완전히 제거하세요.' },
    { n: '캔디·껌', k: '사탕 껌 젤리 candy gum', g: 'danger', p: '개·고양이', r: '자일리톨이 든 제품은 저혈당·간부전을, 설탕 제품은 비만·치아 문제를 일으킵니다.', t: '가방·테이블 위 껌을 특히 조심하세요.' },

    { n: '우유', k: '우유 milk 유당', g: 'caution', p: '개·고양이', r: '유당을 분해하는 효소가 적어 설사·복통을 일으키는 경우가 많습니다.', t: '반려동물용 락토프리 제품을 쓰세요.' },
    { n: '치즈', k: '치즈 cheese', g: 'caution', p: '개·고양이', r: '지방·염분·유당이 높아 소량도 설사를 유발할 수 있습니다.', t: '아주 작은 조각을 가끔 주는 정도로.' },
    { n: '플레인 요거트', k: '요거트 요구르트 yogurt', g: 'caution', p: '개·고양이', r: '무가당 플레인은 소량 괜찮지만 유당·지방이 있어 과하면 설사를 합니다.', t: '설탕·과일 시럽이 든 제품은 피하세요.' },
    { n: '빵', k: '식빵 빵 bread 베이글', g: 'caution', p: '개·고양이', r: '염분·당·첨가물이 많고 영양가가 낮습니다. 반죽 상태는 위험합니다.', t: '건포도·초콜릿이 든 빵은 절대 금지입니다.' },
    { n: '과자·쿠키', k: '과자 쿠키 비스킷 cookie', g: 'caution', p: '개·고양이', r: '당·염분·버터가 많고 자일리톨이 든 제품도 있습니다.', t: '성분표에 자일리톨이 있는지 확인하세요.' },
    { n: '아이스크림', k: '아이스크림 빙수 icecream', g: 'caution', p: '개·고양이', r: '유당·당·지방이 많아 설사와 비만을 부릅니다.', t: '한 입 정도, 무당 요거트 얼린 것이 낫습니다.' },
    { n: '땅콩버터', k: '피넛버터 peanut butter', g: 'caution', p: '개·고양이', r: '자일리톨이 든 제품은 위험하고, 무첨가 제품도 고지방입니다.', t: '성분이 땅콩뿐인 제품만 아주 조금.' },
    { n: '견과류(땅콩·아몬드·호두)', k: '땅콩 아몬드 호두 견과 nut', g: 'caution', p: '개·고양이', r: '지방·염분이 높고 통째로 삼키면 질식·장폐색 위험이 있습니다. 마카다미아는 금지입니다.', t: '잘게 부숴 무염·무첨가만 소량.' },
    { n: '날생선', k: '생선회 회 sashimi', g: 'caution', p: '개·고양이', r: '기생충·세균 위험이 있고, 생선의 티아민 분해효소가 장기 급여 시 비타민B1 결핍을 일으킵니다.', t: '익혀서 뼈를 제거하고 주세요.' },
    { n: '사람용 참치캔', k: '참치 캔 tuna', g: 'caution', p: '개·고양이', r: '염분과 기름이 많고, 장기간 주면 수은·영양 불균형 문제가 있습니다.', t: '기름을 빼고 아주 소량만, 가끔.' },
    { n: '날달걀', k: '계란 달걀 생란 egg', g: 'caution', p: '개·고양이', r: '살모넬라 위험이 있고, 흰자의 아비딘이 비오틴 흡수를 막습니다.', t: '완숙으로 익혀 주세요.' },
    { n: '생선뼈 있는 생선', k: '생선뼈 생선 fish 뼈', g: 'caution', p: '개·고양이', r: '잔뼈가 목에 걸리거나 장을 찌를 수 있습니다.', t: '살만 발라 주세요.' },
    { n: '두부', k: '두부 tofu 콩', g: 'caution', p: '개·고양이', r: '개는 소량 괜찮지만, 고양이는 타우린이 없어 주식이 될 수 없습니다.', t: '간식 수준으로만, 양념 없는 두부.' },
    { n: '브로콜리', k: '브로콜리 broccoli', g: 'caution', p: '개·고양이', r: '소량은 괜찮지만 가스를 만들고, 대량 급여는 갑상선 기능에 영향을 줄 수 있습니다.', t: '잘게 쪄서 한두 조각만.' },
    { n: '시금치', k: '시금치 spinach', g: 'caution', p: '개·고양이', r: '옥살산이 많아 요로결석 병력이 있는 아이에게는 피해야 합니다.', t: '결석 병력이 있으면 주지 마세요.' },
    { n: '덜 익은 토마토·잎', k: '토마토 tomato 솔라닌', g: 'caution', p: '개·고양이', r: '덜 익은 열매와 잎·줄기에 솔라닌이 있습니다. 잘 익은 과육은 소량 괜찮습니다.', t: '방울토마토는 질식 위험이 있어 잘라 주세요.' },
    { n: '매운 음식', k: '고추 매운맛 청양고추', g: 'caution', p: '개·고양이', r: '캡사이신이 위장 점막을 자극해 구토·설사를 일으킵니다.', t: '매운 양념은 완전히 빼세요.' },
    { n: '기름진 고기', k: '삼겹살 기름진고기 췌장', g: 'caution', p: '개·고양이', r: '고지방 식이는 급성 췌장염을 일으킬 수 있습니다.', t: '삶은 살코기 위주로 주세요.' },
    { n: '오렌지·레몬', k: '오렌지 레몬 귤 citrus', g: 'caution', p: '개·고양이', r: '산도와 껍질의 정유 성분이 위장을 자극합니다.', t: '속살 한 조각 정도만.' },
    { n: '키위', k: '키위 kiwi', g: 'caution', p: '개·고양이', r: '산도가 높아 과하면 설사를 합니다.', t: '껍질을 벗겨 작게 잘라 소량.' },
    { n: '파인애플', k: '파인애플 pineapple', g: 'caution', p: '개·고양이', r: '산도와 브로멜린 효소가 입 주변·위장을 자극할 수 있습니다.', t: '소량만, 통조림은 시럽을 씻어서.' },
    { n: '멜론', k: '멜론 참외 cantaloupe', g: 'caution', p: '개·고양이', r: '당이 많아 과하면 설사·비만을 부릅니다.', t: '씨와 껍질을 제거하고 작게.' },
    { n: '꿀', k: '꿀 honey', g: 'caution', p: '개·고양이', r: '당분이 높고, 1세 미만 자견은 보툴리눔 포자 위험이 있습니다.', t: '한 살 미만에게는 주지 마세요.' },
    { n: '계피', k: '계피 시나몬 cinnamon', g: 'caution', p: '개·고양이', r: '쿠마린 성분이 간에 부담을 주고, 가루는 기침을 유발할 수 있습니다.', t: '계피가 든 빵·과자는 피하세요.' },
    { n: '사람용 육포', k: '육포 jerky 간식', g: 'caution', p: '개·고양이', r: '염분·양념·방부제가 많고, 일부 제품은 중독 사례가 보고됐습니다.', t: '반려동물용 무첨가 육포를 고르세요.' },
    { n: '햄·소시지', k: '햄 소시지 베이컨 sausage', g: 'caution', p: '개·고양이', r: '염분·아질산염·양파가루가 들어 있어 자주 주면 안 됩니다.', t: '끓는 물에 한 번 데쳐 염분을 빼도 좋습니다.' },
    { n: '익힌 감자', k: '감자 potato', g: 'caution', p: '개·고양이', r: '껍질·싹을 제거하고 익히면 소량 괜찮지만, 탄수화물 비중이 높습니다.', t: '무염으로 익혀 작게 잘라 주세요.' },
    { n: '옥수수', k: '옥수수 corn', g: 'caution', p: '개·고양이', r: '알갱이는 소화가 어렵고, 통째로 삼키면 장폐색 위험이 있습니다.', t: '알갱이만, 속대는 절대 주지 마세요.' },

    { n: '사과', k: '사과 apple', g: 'safe', p: '개·고양이', r: '식이섬유와 비타민이 있고 소량 급여에 적합합니다. 씨와 심은 제거해야 합니다.', t: '씨·심·꼭지를 제거하고 한두 조각.' },
    { n: '바나나', k: '바나나 banana', g: 'safe', p: '개·고양이', r: '칼륨과 섬유질이 있지만 당이 많아 소량만 적합합니다.', t: '1~2cm 정도, 간식으로.' },
    { n: '블루베리', k: '블루베리 blueberry 베리', g: 'safe', p: '개·고양이', r: '항산화 성분이 풍부하고 알갱이가 작아 간식으로 좋습니다.', t: '씻어서 3~5알 정도.' },
    { n: '수박', k: '수박 watermelon', g: 'safe', p: '개·고양이', r: '수분이 많아 더운 날 간식으로 좋습니다. 씨와 껍질은 제거하세요.', t: '씨·껍질 제거, 작게 잘라서.' },
    { n: '고구마', k: '고구마 sweet potato', g: 'safe', p: '개·고양이', r: '섬유질과 베타카로틴이 풍부합니다. 생것보다 익힌 것이 소화에 좋습니다.', t: '삶거나 쪄서 무염으로, 껍질은 벗겨서.' },
    { n: '당근', k: '당근 carrot', g: 'safe', p: '개·고양이', r: '저칼로리·고섬유질로 씹는 즐거움을 줍니다. 익히면 소화가 더 쉽습니다.', t: '막대 모양으로 잘라 질식에 주의하세요.' },
    { n: '오이', k: '오이 cucumber', g: 'safe', p: '개·고양이', r: '수분이 많고 칼로리가 낮아 더위에 좋은 간식입니다.', t: '씨를 제거하고 얇게 썰어 주세요.' },
    { n: '애호박', k: '애호박 호박 zucchini', g: 'safe', p: '개·고양이', r: '수분과 섬유질이 있고 소화가 잘 됩니다.', t: '익혀서 무염으로.' },
    { n: '단호박', k: '단호박 늙은호박 pumpkin', g: 'safe', p: '개·고양이', r: '섬유질이 많아 소화가 느슨할 때 도움이 됩니다.', t: '찌거나 구워 껍질·씨를 제거하고.' },
    { n: '닭가슴살', k: '닭가슴살 chicken 닭고기', g: 'safe', p: '개·고양이', r: '지방이 적은 양질의 단백질입니다. 양념·뼈 없이 익혀야 합니다.', t: '삶아서 무염으로, 뼈는 완전히 제거.' },
    { n: '연어(익힌 것)', k: '연어 salmon 생선', g: 'safe', p: '개·고양이', r: '오메가3 지방산이 풍부합니다. 반드시 익히고 뼈를 제거합니다.', t: '훈제·양념 연어는 염분이 높아 피하세요.' },
    { n: '달걀(완숙)', k: '계란 달걀 egg', g: 'safe', p: '개·고양이', r: '완숙으로 익히면 양질의 단백질 급원이 됩니다.', t: '껍질은 벗기고 하루 반 개 이내로.' },
    { n: '흰쌀밥', k: '밥 쌀米饭 rice', g: 'safe', p: '개·고양이', r: '속이 불편할 때 소량 섞어 주는 정도가 적합합니다. 주식 대체는 안 됩니다.', t: '무염으로, 사료의 10~20% 이내.' },
    { n: '상추', k: '상추 lettuce 잎채소', g: 'safe', p: '개·고양이', r: '수분과 섬유질이 있어 소량 급여에 적합합니다.', t: '씻어서 잘게 찢어 주세요.' },
    { n: '파프리카', k: '파프리카 피망 bell pepper', g: 'safe', p: '개·고양이', r: '비타민C가 풍부하고 매운맛이 없습니다.', t: '씨와 꼭지를 제거하고 잘게.' },
    { n: '배', k: '배 pear', g: 'safe', p: '개·고양이', r: '수분과 섬유질이 많습니다. 씨와 심은 제거해야 합니다.', t: '씨 제거 후 작게 잘라 소량.' },
    { n: '딸기', k: '딸기 strawberry', g: 'safe', p: '개·고양이', r: '비타민C와 항산화 성분이 있습니다. 당이 있어 소량만.', t: '꼭지를 떼고 2~3알 정도.' },
    { n: '셀러리', k: '셀러리 celery', g: 'safe', p: '개·고양이', r: '저칼로리·고섬유질로 씹기 좋습니다.', t: '줄기 섬유가 목에 걸리지 않게 잘게.' }
  ];

  /* ---------------------------- 검색 ---------------------------- */
  var CHOSUNG = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  function chosung(str) {
    var out = '';
    var s = String(str == null ? '' : str);
    for (var i = 0; i < s.length; i++) {
      var code = s.charCodeAt(i);
      if (code >= 0xac00 && code <= 0xd7a3) {
        out += CHOSUNG[Math.floor((code - 0xac00) / 588)];
      }
    }
    return out;
  }

  function isChosungQuery(q) {
    if (!q) return false;
    for (var i = 0; i < q.length; i++) {
      if (CHOSUNG.indexOf(q.charAt(i)) === -1) return false;
    }
    return true;
  }

  function matchFood(food, query) {
    var q = String(query == null ? '' : query).replace(/\s+/g, '').toLowerCase();
    if (!q) return true;
    var hay = (food.n + ' ' + food.k + ' ' + food.r).toLowerCase().replace(/\s+/g, '');
    if (hay.indexOf(q) !== -1) return true;
    if (isChosungQuery(q)) {
      return chosung(food.n + food.k).indexOf(q) !== -1;
    }
    return false;
  }

  function searchFoods(query, grade) {
    var g = grade || 'all';
    return FOODS.filter(function (f) {
      if (g !== 'all' && f.g !== g) return false;
      return matchFood(f, query);
    });
  }

  /* ---------------------------- 화면 ---------------------------- */
  var GRADE = {
    safe: { icon: '✅', label: '안전', cls: 'badge-good' },
    caution: { icon: '⚠️', label: '주의', cls: 'badge-warn' },
    danger: { icon: '🚫', label: '위험·금지', cls: 'badge-bad' }
  };

  function byId(id) { return document.getElementById(id); }
  function setText(id, text) {
    var el = byId(id);
    if (el) el.textContent = text;
  }
  function fmt(n, d) {
    if (!isFinite(n)) return '—';
    return n.toLocaleString('ko-KR', { maximumFractionDigits: d == null ? 0 : d });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  var state = {
    tab: 'food',
    foodSpecies: 'dog',
    ageSpecies: 'dog',
    ageMode: 'birth',
    grade: 'all'
  };

  /* --- 사료량 --- */
  function currentStatus() {
    var list = STATUS[state.foodSpecies];
    var sel = byId('petStatus');
    var id = sel ? sel.value : list[0].id;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0];
  }

  function renderStatusOptions() {
    var sel = byId('petStatus');
    if (!sel) return;
    var prev = sel.value;
    var list = STATUS[state.foodSpecies];
    sel.innerHTML = list.map(function (s) {
      return '<option value="' + s.id + '">' + DT.escapeHtml(s.label) + ' (×' + s.f + ')</option>';
    }).join('');
    var keep = list.some(function (s) { return s.id === prev; });
    sel.value = keep ? prev : 'adult_n';
  }

  function calcFood() {
    var species = state.foodSpecies;
    var limit = LIMIT[species];
    var wRaw = byId('petWeight') ? byId('petWeight').value : '';
    var kcalRaw = byId('petKcal') ? byId('petKcal').value : '360';
    var w = num(wRaw);
    var kcal = num(kcalRaw) || 360;
    var note = byId('petFoodNote');
    var st = currentStatus();
    var noteMsg = '';

    if (byId('petStatusHint')) {
      byId('petStatusHint').textContent = '계수 ×' + st.f + ' — ' + st.label;
    }

    if (wRaw !== '' && (!(w > 0) || w > limit.max)) {
      noteMsg = '체중은 0보다 크고 ' + limit.max + 'kg 이하로 입력해 주세요.';
    } else if (kcalRaw !== '' && (kcal < KCAL_MIN || kcal > KCAL_MAX)) {
      noteMsg = '사료 열량은 ' + KCAL_MIN + '~' + KCAL_MAX + ' kcal/100g 사이로 입력해 주세요.';
    }

    if (note) {
      note.hidden = !noteMsg;
      note.textContent = noteMsg;
    }

    if (!(w > 0) || noteMsg) {
      setText('petFoodHero', '—');
      setText('petFoodSub', wRaw === '' ? '체중을 입력하면 계산됩니다' : '입력값을 확인해 주세요');
      ['petRerOut', 'petDerOut', 'petMeal2Out', 'petMeal3Out', 'petWaterOut', 'petFactorOut'].forEach(function (id) { setText(id, '—'); });
      return;
    }

    var rerVal = rer(w);
    var derVal = der(w, st.f);
    var grams = foodGrams(derVal, kcal);
    var meal2 = grams / 2;
    var meal3 = grams / 3;
    var waterMl = water(w, species);

    var heroEl = byId('petFoodHero');
    if (heroEl) {
      heroEl.innerHTML = '사료 ' + fmt(grams, 0) + ' <span class="unit">g</span>';
    }
    var perKg = grams / w;
    setText('petFoodSub', st.label + ' · 하루 ' + fmt(derVal, 0) + 'kcal · 체중 1kg당 ' + fmt(perKg, 1) + 'g');
    setText('petRerOut', fmt(rerVal, 0) + ' kcal');
    setText('petDerOut', fmt(derVal, 0) + ' kcal');
    setText('petMeal2Out', fmt(meal2, 0) + ' g');
    setText('petMeal3Out', fmt(meal3, 0) + ' g');
    setText('petWaterOut', fmt(waterMl, 0) + ' ml (하루)');
    setText('petFactorOut', '×' + st.f);
  }

  /* --- 사람 나이 --- */
  function parseYmd(str) {
    if (!str) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str));
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var date = new Date(y, mo - 1, d);
    if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
    return date;
  }

  function toYmd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

  function ageFromBirth(birth) {
    var now = new Date();
    var months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
    if (now.getDate() < birth.getDate()) months -= 1;
    if (months < 0) months = 0;
    var years = months / 12;
    return { years: years, months: months, future: birth.getTime() > now.getTime() };
  }

  function nextBirthday(birth) {
    var now = new Date();
    var y = now.getFullYear();
    var isLeap = function (yy) { return (yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0; };
    var mo = birth.getMonth(), d = birth.getDate();
    var make = function (yy) {
      if (mo === 1 && d === 29 && !isLeap(yy)) return new Date(yy, 2, 1);
      return new Date(yy, mo, d);
    };
    var cand = make(y);
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (cand.getTime() < today.getTime()) cand = make(y + 1);
    var days = Math.round((cand.getTime() - today.getTime()) / 86400000);
    return { date: cand, days: days };
  }

  function calcAge() {
    var species = state.ageSpecies;
    var years = 0;
    var monthsText = '';
    var future = false;

    if (state.ageMode === 'birth') {
      var birth = parseYmd(byId('petBirth') ? byId('petBirth').value : '');
      if (!birth) {
        setText('petAgeHero', '—');
        setText('petAgeSub', '생년월일을 입력하면 계산됩니다');
        ['petRealAge', 'petStage', 'petDday', 'petCheck', 'petSizeOut'].forEach(function (id) { setText(id, '—'); });
        return;
      }
      var a = ageFromBirth(birth);
      years = a.years;
      future = a.future;
      monthsText = a.months + '개월';
    } else {
      var y = num(byId('petYears') ? byId('petYears').value : '');
      var m = num(byId('petMonths') ? byId('petMonths').value : '');
      if (y < 0 || m < 0 || m > 11) m = Math.min(11, Math.max(0, m));
      years = y + m / 12;
      monthsText = Math.round(years * 12) + '개월';
    }

    if (!(years > 0) || future) {
      setText('petAgeHero', '—');
      setText('petAgeSub', future ? '아직 태어나지 않은 날짜입니다' : '나이를 입력해 주세요');
      ['petRealAge', 'petStage', 'petDday', 'petCheck', 'petSizeOut'].forEach(function (id) { setText(id, '—'); });
      return;
    }

    var size = byId('petSize') ? byId('petSize').value : 'small';
    var human = species === 'dog' ? dogHuman(years, size) : catHuman(years);
    var stage = species === 'dog' ? dogStage(years, size) : catStage(years);
    var sizeLabel = species === 'dog' ? (SIZE[size] || SIZE.small).label : '고양이';

    var hero = byId('petAgeHero');
    if (hero) hero.innerHTML = '사람 나이 ' + fmt(human, 0) + ' <span class="unit">세</span>';
    setText('petAgeSub', (species === 'dog' ? '강아지' : '고양이') + ' ' + fmt(years, 1) + '살 · ' + sizeLabel);
    setText('petRealAge', fmt(years, 1) + '살 (' + monthsText + ')');
    setText('petStage', stage);
    setText('petCheck', checkInterval(stage));
    setText('petSizeOut', sizeLabel);

    if (state.ageMode === 'birth') {
      var nb = nextBirthday(parseYmd(byId('petBirth').value));
      setText('petDday', nb.days === 0 ? '오늘 🎉' : 'D-' + nb.days);
    } else {
      setText('petDday', '생년월일 입력 시');
    }
  }

  /* --- 금지 음식 --- */
  function renderFoods() {
    var list = byId('petFoodList');
    if (!list) return;
    var q = byId('petFoodQuery') ? byId('petFoodQuery').value : '';
    var found = searchFoods(q, state.grade);
    var countEl = byId('petFoodCount');
    if (countEl) {
      var filtering = Boolean(q) || state.grade !== 'all';
      countEl.textContent = filtering
        ? (q ? '"' + q + '" ' : '') + found.length + '종 / 전체 ' + FOODS.length + '종'
        : '전체 ' + FOODS.length + '종';
    }
    if (!found.length) {
      list.innerHTML = '<p class="note">검색 결과가 없습니다. 다른 이름이나 초성(예: ㅍㄷ)으로 찾아보세요.</p>';
      return;
    }
    var order = { danger: 0, caution: 1, safe: 2 };
    found = found.slice().sort(function (a, b) { return order[a.g] - order[b.g]; });
    list.innerHTML = found.map(function (f) {
      var g = GRADE[f.g];
      return '<article class="pet-food-item is-' + f.g + '">' +
        '<div class="pet-food-head">' +
          '<strong>' + DT.escapeHtml(f.n) + '</strong>' +
          '<span class="badge ' + g.cls + '">' + g.icon + ' ' + g.label + '</span>' +
        '</div>' +
        '<p class="pet-food-reason">' + DT.escapeHtml(f.r) + '</p>' +
        '<p class="pet-food-tip"><strong>TIP</strong>' + DT.escapeHtml(f.t) + '</p>' +
        '<p class="pet-food-pet">' + DT.escapeHtml(f.p) + '</p>' +
      '</article>';
    }).join('');
  }

  /* --- 탭 --- */
  function activateTab(name, silent) {
    if (['food', 'age', 'safe'].indexOf(name) === -1) name = 'food';
    state.tab = name;
    DT.$$('[data-pet-tab]').forEach(function (btn) {
      var on = btn.getAttribute('data-pet-tab') === name;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    DT.$$('[data-pet-panel]').forEach(function (panel) {
      panel.hidden = panel.getAttribute('data-pet-panel') !== name;
    });
    if (!silent) {
      if (name === 'food') calcFood();
      else if (name === 'age') calcAge();
      else renderFoods();
    }
  }

  function setSpecies(which, value) {
    if (which === 'food') {
      state.foodSpecies = value === 'cat' ? 'cat' : 'dog';
      DT.$$('[data-food-species]').forEach(function (btn) {
        var on = btn.getAttribute('data-food-species') === state.foodSpecies;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderStatusOptions();
      var hint = byId('petWaterHint');
      if (hint) hint.textContent = state.foodSpecies === 'dog' ? '강아지는 체중 1kg당 약 60ml를 기준으로 계산합니다.' : '고양이는 체중 1kg당 약 50ml를 기준으로 계산합니다.';
      calcFood();
    } else {
      state.ageSpecies = value === 'cat' ? 'cat' : 'dog';
      DT.$$('[data-age-species]').forEach(function (btn) {
        var on = btn.getAttribute('data-age-species') === state.ageSpecies;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var sizeField = byId('petSizeField');
      if (sizeField) sizeField.hidden = state.ageSpecies !== 'dog';
      calcAge();
    }
  }

  function setAgeMode(mode) {
    state.ageMode = mode === 'age' ? 'age' : 'birth';
    DT.$$('[data-age-mode]').forEach(function (btn) {
      var on = btn.getAttribute('data-age-mode') === state.ageMode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var bf = byId('petBirthField');
    var af = byId('petAgeFields');
    if (bf) bf.hidden = state.ageMode !== 'birth';
    if (af) af.hidden = state.ageMode !== 'age';
    calcAge();
  }

  function init() {
    if (!byId('petFoodHero')) return;

    DT.$$('[data-pet-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () { activateTab(btn.getAttribute('data-pet-tab')); });
    });
    DT.$$('[data-food-species]').forEach(function (btn) {
      btn.addEventListener('click', function () { setSpecies('food', btn.getAttribute('data-food-species')); });
    });
    DT.$$('[data-age-species]').forEach(function (btn) {
      btn.addEventListener('click', function () { setSpecies('age', btn.getAttribute('data-age-species')); });
    });
    DT.$$('[data-age-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () { setAgeMode(btn.getAttribute('data-age-mode')); });
    });
    DT.$$('#petGradeFilter [data-grade]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.grade = btn.getAttribute('data-grade');
        DT.$$('#petGradeFilter [data-grade]').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        renderFoods();
      });
    });

    ['petWeight', 'petKcal'].forEach(function (id) {
      var el = byId(id);
      if (el) el.addEventListener('input', calcFood);
    });
    var status = byId('petStatus');
    if (status) status.addEventListener('change', calcFood);
    ['petBirth', 'petYears', 'petMonths'].forEach(function (id) {
      var el = byId(id);
      if (el) el.addEventListener('input', calcAge);
      if (el) el.addEventListener('change', calcAge);
    });
    var size = byId('petSize');
    if (size) size.addEventListener('change', calcAge);
    var q = byId('petFoodQuery');
    if (q) q.addEventListener('input', renderFoods);

    renderStatusOptions();
    var sel = byId('petStatus');
    if (sel) sel.value = 'adult_n';
    activateTab(state.tab, true);
    renderFoods();
    calcFood();
  }

  // 공유 링크 복원용 상태 읽기/쓰기
  DT.petCalc = {
    STATE: STATUS,
    SIZE: SIZE,
    FOODS: FOODS,
    rer: rer,
    der: der,
    foodGrams: foodGrams,
    water: water,
    dogHuman: dogHuman,
    catHuman: catHuman,
    dogStage: dogStage,
    catStage: catStage,
    checkInterval: checkInterval,
    chosung: chosung,
    searchFoods: searchFoods,
    setSpecies: setSpecies,
    setAgeMode: setAgeMode,
    activateTab: activateTab,
    refresh: function () { calcFood(); calcAge(); renderFoods(); },
    getState: function () { return state; },
    setState: function (patch) {
      if (!patch) return;
      if (patch.foodSpecies) setSpecies('food', patch.foodSpecies);
      if (patch.ageSpecies) setSpecies('age', patch.ageSpecies);
      if (patch.ageMode) setAgeMode(patch.ageMode);
      if (patch.grade) state.grade = patch.grade;
      if (patch.tab) activateTab(patch.tab);
      calcFood();
      calcAge();
      renderFoods();
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
