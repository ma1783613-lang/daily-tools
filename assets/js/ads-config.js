/* =============================================================================
   블루툴즈넷 광고·제휴 설정 (ads-config.js)
   -----------------------------------------------------------------------------
   광고를 켜려면 아래 enabled 를 true 로 바꾸고, 사용할 매체의 ID만 채우세요.
   ID를 채우지 않은 슬롯은 자동으로 비워 두므로 사이트가 깨지지 않습니다.

   ① Google AdSense
      - adsense.client            : "ca-pub-1234567890123456"
      - adsense.slots.top/mid/bottom : 광고 단위의 data-ad-slot 숫자
      - ads.txt 파일의 pub ID도 같은 값으로 바꿔 주세요.

   ② 카카오 애드핏 (AdFit)
      - adfit.units.top/mid/bottom : "DAN-xxxxxxxxxxxx"
      - 광고 단위의 가로/세로 크기는 adfit.width / adfit.height (기본 320x100)

   ③ 쿠팡 파트너스 (mid 슬롯 · 카드 프레임 자동 적용)
      - coupang.enabled : true
      - coupang.html    : 파트너스에서 발급받은 배너 HTML을 그대로 붙여 넣으세요.
      - 쿠팡 파트너스 배너는 'mid' 슬롯에만 카드 프레임으로 노출됩니다.
      - 배너가 실제로 그려진 뒤에만 슬롯이 보이고, 스크립트 차단·재고 없음이면
        빈 자리를 남기지 않습니다.

   ④ 토스쇼핑 쉐어링크 (bottom 슬롯 · 페이지 맥락별 1~2개 슬림 노출)
      - toss.enabled : true
      - toss.items   : contexts에 지정된 페이지(index, finance, pc, daily)에 맞춰
        가장 어울리는 1~2개 항목만 미니멀한 추천 바로 표시합니다.

   ⑤ 기타 직접 삽입 (custom)
      - custom.top/mid/bottom 에 HTML 문자열을 넣으면 해당 슬롯에 우선 삽입됩니다.
   ============================================================================= */
window.DAILYTOOLS_ADS = {
  enabled: true,

  // ① Google AdSense
  adsense: {
    client: "ca-pub-1358903717742751",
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

  // ④ 토스쇼핑 쉐어링크 (페이지 맥락별 1~2개 슬림 큐레이션)
  toss: {
    enabled: true,
    note: "이 콘텐츠는 토스쇼핑 쉐어링크 활동의 일환으로, 링크를 통한 구매가 발생하면 일정 수수료를 지급받습니다.",
    items: [
      {
        title: "토스쇼핑 선착순 특가",
        desc: "60일 내 최저가 특가",
        url: "https://toss.shopping/_m/l7xAHrxp",
        contexts: ["index", "finance", "pc"]
      },
      {
        title: "토스쇼핑",
        desc: "특가부터 새벽배송까지",
        url: "https://toss.shopping/_m/5qSJRQYh",
        contexts: ["index", "finance"]
      },
      {
        title: "토스쇼핑 오아시스",
        desc: "신선식품 새벽배송",
        url: "https://toss.shopping/_m/Psp3sBXw",
        contexts: ["daily"]
      },
      {
        title: "토스쇼핑 뷰티",
        desc: "매일 열리는 뷰티 특가",
        url: "https://toss.shopping/_m/TjjRXcj9",
        contexts: ["daily"]
      }
    ]
  },

  // ⑤ 기타 직접 삽입 (필요 시 사용)
  custom: {
    top: "",
    mid: "",
    bottom: ""
  }
};
