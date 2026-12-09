/* =============================================================================
   데일리툴즈 광고 설정 (ads-config.js)
   -----------------------------------------------------------------------------
   광고를 켜려면 아래 enabled 를 true 로 바꾸고, 사용할 매체의 ID만 채우세요.
   ID를 채우지 않은 슬롯은 자동으로 비워 두므로 사이트가 깨지지 않습니다.

   ① Google AdSense
      - adsense.client            : "ca-pub-1234567890123456"
      - adsense.slots.top/mid/bottom : 광고 단위의 data-ad-slot 숫자
      - AdSense 승인 후 사이트에 넣는 <script> 는 자동으로 1회만 삽입됩니다.
      - ads.txt 파일의 pub ID도 같은 값으로 바꿔 주세요.

   ② 카카오 애드핏 (AdFit)
      - adfit.units.top/mid/bottom : "DAN-xxxxxxxxxxxx"
      - 광고 단위의 가로/세로 크기는 adfit.width / adfit.height (기본 320x100, 반응형은 0)
      - 애드핏은 광고 단위별 <ins> + 스크립트를 자동 생성합니다.

   ③ 쿠팡 파트너스 (현재 운영 중)
      - coupang.enabled : true
      - coupang.html    : 파트너스에서 발급받은 배너 HTML을 그대로 붙여 넣으세요.
        (예: <a href="https://link.coupang.com/a/xxxx" target="_blank" rel="sponsored noopener">
              <img src="https://ads-partners.coupang.com/..." alt="쿠팡 파트너스 배너"></a>)
      - 쿠팡 파트너스 배너는 'mid' 슬롯에만 노출됩니다. (정책상 본문 중간 1개 권장)
      - 다이나믹 배너는 g.js → 생성자 스크립트 순서가 중요합니다.
        common.js 가 g.js 로드를 먼저 기다린 뒤 생성자 스크립트를 실행하고,
        #dt-coupang-mid 컨테이너를 미리 만들어 배너가 mid 슬롯 안에 들어가게 합니다.
        (g.js 는 container 옵션을 지원하며, 대신 요소를 못 찾으면 에러를 냅니다.)
        나머지 값은 발급 그대로입니다.
      - 배너가 실제로 그려진 뒤에만 슬롯이 보이고, 스크립트 차단·재고 없음이면
        빈 자리를 남기지 않습니다.
      - 대가성 문구는 배너 아래와 페이지 하단(푸터)에 자동 표시됩니다.

   ④ 그 밖의 광고/제휴 (custom)
      - custom.top/mid/bottom 에 HTML 문자열을 넣으면 해당 슬롯에 그대로 삽입됩니다.
        예: "<a href='...'>제휴 링크</a>"
      - 스크립트가 필요한 매체는 html 안에 <script> 를 넣어도 됩니다.

   ⑤ 토스쇼핑 쉐어링크 (현재 운영 중)
      - 토스쇼핑 쉐어링크 4개를 custom.bottom 추천 카드로 삽입했습니다.
        (쿠팡 배너가 mid 를 쓰므로 겹치지 않게 bottom 에 배치)
      - 링크 주소와 대가성 문구는 발급받은 그대로 두세요. (임의 수정 금지)
      - 카드 제목·설명은 각 링크가 연결하는 토스쇼핑 페이지의 제목/소개를 그대로 쓴 것입니다.
      - 대가성 문구는 카드 안, 링크 바로 아래에 함께 노출됩니다.
      - 링크 교체 시 custom.bottom 의 <a href> 값만 바꾸면 됩니다.

   ⚠️ 광고 정책 주의
      - 광고와 콘텐츠를 헷갈리게 배치하지 마세요. 광고는 콘텐츠와 분리된 슬롯에만
        표시되며, AdSense는 자체 '광고' 라벨을 표시합니다.
      - 보상형/오해성 문구, 자동 새로고침, 클릭 유도 문구는 금지입니다.
      - 애드센스는 사이트 심사 승인 후에만 실제 광고가 나옵니다.
============================================================================= */
window.DAILYTOOLS_ADS = {
  // 광고를 실제로 노출하려면 true
  enabled: true,

  // ① Google AdSense
  adsense: {
    client: "", // "ca-pub-0000000000000000"
    slots: {
      top: "",
      mid: "",
      bottom: ""
    }
  },

  // ② 카카오 애드핏
  adfit: {
    units: {
      top: "",
      mid: "",
      bottom: ""
    },
    width: 320,
    height: 100
  },

  // ③ 쿠팡 파트너스 (다이나믹 배너 · mid 슬롯)
  coupang: {
    enabled: true,
    html:
      '<script src="https://ads-partners.coupang.com/g.js"><\/script>' +
      '<script>' +
        'new PartnersCoupang.G({"id":1064365,"template":"carousel","trackingCode":"AF4204979","width":"320","height":"100","tsource":"","container":"#dt-coupang-mid"});' +
      '<\/script>'
  },

  // ④ 기타 직접 삽입 (⑤ 토스쇼핑 쉐어링크 포함)
  custom: {
    top: "",
    // mid 는 쿠팡 파트너스 배너가 사용합니다.
    mid: "",
    bottom:
      '<div class="shop-pick">' +
        '<div class="shop-pick-head">' +
          '<span class="shop-pick-badge">광고</span>' +
          '<span class="shop-pick-src">토스쇼핑 쉐어링크</span>' +
        '</div>' +
        '<p class="shop-pick-lead">가격은 낮게 기준은 높게, 믿음직한 토스쇼핑</p>' +
        '<ul class="shop-pick-list">' +
          '<li><a class="shop-pick-item" href="https://toss.shopping/_m/Psp3sBXw" target="_blank" rel="sponsored noopener">' +
            '<span class="shop-pick-item-name">토스쇼핑 오아시스</span>' +
            '<span class="shop-pick-item-desc">매일 새벽 도착, 신선식품 새벽배송</span>' +
            '<span class="shop-pick-item-go">구경하기 →</span>' +
          '</a></li>' +
          '<li><a class="shop-pick-item" href="https://toss.shopping/_m/l7xAHrxp" target="_blank" rel="sponsored noopener">' +
            '<span class="shop-pick-item-name">토스쇼핑 선착순 특가</span>' +
            '<span class="shop-pick-item-desc">60일 내 최저가인 선착순 특가</span>' +
            '<span class="shop-pick-item-go">구경하기 →</span>' +
          '</a></li>' +
          '<li><a class="shop-pick-item" href="https://toss.shopping/_m/5qSJRQYh" target="_blank" rel="sponsored noopener">' +
            '<span class="shop-pick-item-name">토스쇼핑</span>' +
            '<span class="shop-pick-item-desc">특가부터 새벽배송까지</span>' +
            '<span class="shop-pick-item-go">구경하기 →</span>' +
          '</a></li>' +
          '<li><a class="shop-pick-item" href="https://toss.shopping/_m/TjjRXcj9" target="_blank" rel="sponsored noopener">' +
            '<span class="shop-pick-item-name">토스쇼핑 뷰티</span>' +
            '<span class="shop-pick-item-desc">매일 새로운 뷰티 특가가 열려요</span>' +
            '<span class="shop-pick-item-go">구경하기 →</span>' +
          '</a></li>' +
        '</ul>' +
        '<p class="shop-pick-note">✱ 이 포스팅은 토스쇼핑 쉐어링크 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>' +
      '</div>'
  }
};
