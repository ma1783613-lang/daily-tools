# 🧰 데일리툴즈 (DailyTools)

설치 없이 브라우저에서 바로 쓰는 무료 계산·도구 허브. **GitHub Pages에 그대로 올릴 수 있는 순수 정적 사이트**입니다. (외부 CDN·프레임워크·빌드 과정 없음)

- 금융: 연봉 실수령액 / 대출 이자 / 할인·부가세·마진 / 부가세·3.3% 원천징수 / 해외직구 관부가세
- PC·변환: 파워 용량 / 중고 부품 가성비 / PDF→JPG / 이미지 압축·포맷 변환
- 일상: 날짜·D-Day / 단위 변환 / 타이머 / 글자수 세기 / 사다리타기 / 비밀번호·텍스트 정리 / QR·UTM 공유

---

## 1. 폴더 구조

```
daily-tools/
├─ index.html                 허브(홈)
├─ about.html                 사이트 소개·문의
├─ privacy.html               개인정보처리방침 (AdSense 심사용)
├─ 404.html                   오류 페이지
├─ favicon.svg
├─ site.webmanifest           홈 화면 추가용
├─ robots.txt
├─ sitemap.xml
├─ ads.txt                    AdSense 승인 후 pub ID 입력
├─ setup.sh                   배포 전 ma1783613-lang·저장소 이름 일괄 변경
├─ .nojekyll                  GitHub Pages Jekyll 처리 비활성화
├─ assets/
│  ├─ css/style.css           전체 디자인(다크모드 포함)
│  ├─ img/og-cover.png        SNS 공유 이미지(1200×630)
│  ├─ img/apple-touch-icon.png
│  └─ js/
│     ├─ ads-config.js        ★ 광고 설정 파일
│     ├─ common.js            공통(테마·콤마 입력·광고 로더)
│     ├─ salary.js
│     ├─ loan.js
│     ├─ margin.js
│     ├─ psu.js
│     ├─ usedpc.js
│     ├─ pdfjpg.js        imageconv.js
│     ├─ taxcalc.js       customscalc.js     ← 세금·관부가세
│     ├─ textpw.js        ← 비밀번호·텍스트 정리
│     ├─ textcount.js
│     ├─ ladder.js
│     └─ timer.js
└─ tools/
   ├─ salary.html   loan.html   margin.html   tax-calc.html   customs-calc.html
   ├─ psu.html      used-pc.html   pdf-jpg.html   image-conv.html
   └─ text-count.html  ladder.html  timer.html  qr-share.html  date-calc.html  unit-conv.html  text-pw.html
```

모든 경로는 **상대 경로**라 `/daily-tools/` 같은 하위 폴더 배포에서도 동작합니다. (`404.html`만 `<base href="/daily-tools/">`를 사용하므로 저장소 이름을 바꾸면 이 한 줄도 바꿔 주세요.)

---

## 2. 로컬에서 미리 보기

```bash
cd sites/daily-tools
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000
```

`index.html`을 파일로 직접 열어도 대부분 동작하지만, `fetch`·매니페스트 등은 서버에서 여는 편이 정확합니다.

---

## 3. GitHub Pages 배포

1. GitHub에서 새 저장소를 만듭니다. 예: `daily-tools` (Public)
2. 이 폴더의 **내용물 전체**를 저장소 루트에 올립니다. (`daily-tools` 폴더 자체가 아니라 그 안의 파일들)
3. 저장소 → **Settings → Pages**
   - Source: `Deploy from a branch`
   - Branch: `main` / 폴더: `/ (root)` → Save
4. 1~2분 뒤 `https://<사용자명>.github.io/daily-tools/` 로 열립니다.

### 배포 전에 반드시: `ma1783613-lang` 바꾸기

canonical·OG 이미지·sitemap·robots·about의 GitHub 링크에 `ma1783613-lang`가 들어 있습니다. 아래 스크립트로 실제 GitHub 사용자명과 저장소 이름을 한 번에 반영하세요.

```bash
cd sites/daily-tools
./setup.sh <GitHub 사용자명> [저장소 이름]
# 예: ./setup.sh parkingi3 daily-tools
```

저장소 이름을 `daily-tools`가 아닌 다른 이름으로 쓴다면 두 번째 인자에 넣으면 `404.html`의 `<base>`와 모든 canonical·sitemap 주소가 함께 바뀝니다.

---

## 4. 광고 켜기 (수익화)

`assets/js/ads-config.js` 한 파일만 수정하면 됩니다.

```js
window.DAILYTOOLS_ADS = {
  enabled: true,                       // ← true 로
  adsense: {
    client: "ca-pub-1234567890123456", // 애드센스 게시자 ID
    slots: { top: "1234567890", mid: "1234567890", bottom: "1234567890" }
  },
  adfit: { units: { top: "", mid: "", bottom: "" } },
  coupang: { enabled: false, html: "" },
  custom: { top: "", mid: "", bottom: "" }
};
```

- **Google AdSense**: 사이트 심사 승인 후 `client`와 광고 단위 `slot` 숫자를 넣습니다. `ads.txt`의 `pub-…`도 같은 값으로 바꾸세요. 스크립트는 자동으로 1회만 삽입됩니다.
- **카카오 애드핏**: 광고 단위 ID(`DAN-…`)만 넣으면 `<ins>`와 스크립트가 자동 생성됩니다.
- **쿠팡 파트너스**: 파트너스에서 발급받은 배너 HTML을 `coupang.html`에 그대로 붙여 넣고 `enabled`를 켭니다. 본문 중간(mid) 1곳에만 노출되며, 푸터에 대가성 문구가 자동으로 표시됩니다.
- **기타**: `custom.top/mid/bottom`에 HTML을 넣으면 해당 슬롯에 그대로 삽입됩니다.

광고가 꺼져 있으면 슬롯은 화면에서 완전히 사라집니다. 레이아웃 확인은 `?ads=preview`를 붙이면 점선 박스로 보입니다.

> ⚠️ 애드센스는 **승인 후**에만 광고가 나옵니다. 승인 전에는 `enabled: false`로 두세요.

### 정적 자산 캐시 버스터

모든 HTML은 `style.css`, `ads-config.js`, `common.js`를 `?v=YYYYMMDDx` 형태로 불러옵니다.
이 세 파일(또는 이를 통해 반영되는 내용)을 고치면 **모든 HTML의 `?v=` 값을 같은 날짜/문자로 올려 주세요.**

```bash
# 예: 20261209c → 20261210a 로 올리기
grep -rl 'v=20261209c' *.html tools/*.html | xargs sed -i 's/v=20261209c/v=20261210a/g'
```

값을 올리지 않으면 모바일 브라우저가 이전 JS/CSS를 캐시에서 계속 불러옵니다(실제로 광고가 이전 버전으로 보인 원인이었습니다).

---

## 5. 계산 기준 (2026년)

| 도구 | 기준 |
|---|---|
| 연봉 실수령액 | 국민연금 4.75%(총 9.5%, 기준소득월액 41만~659만), 건강보험 3.595%(총 7.19%), 장기요양 건보료의 13.14%, 고용보험 0.9%. 소득세는 근로소득공제·인적공제(150만/명)·연금/특별소득공제·표준세액공제(13만) 후 기본세율, 자녀·근로소득세액공제 적용 → 연간 세액 ÷ 12 (간이세액 근사) |
| 대출 이자 | 월 이율 = 연이율 ÷ 12, 원리금균등/원금균등/만기일시, 거치기간 지원 |
| 부가세 | 10% (일반 과세 기준) |
| 부가세·3.3% | 부가세 10% 양방향(포함가 ÷ 1.1). 프리랜서는 소득세 3% + 지방소득세 0.3%(소득세의 10%), 원 단위 절사. 실수령액 역산은 3.3% 공제 후 목표액 이상이 되는 최소 세전 금액 |
| 관부가세 | 면세 한도: 일반 $150 / 미국 목록통관 $200(물품가 기준, 배송비 제외). 과세 시 과세가격 = (물품가 + 국제 배송비) × 환율, 관세 = 과세가격 × 품목 기본세율(의류·신발 13%, 전자·건기식·화장품·잡화 8%), 부가세 = (과세가격 + 관세) × 10%, 10원 단위 절사. 기본 환율은 예시값 |
| 이미지 변환 | Canvas API + `toBlob`. JPG는 흰 배경 합성, PNG는 무손실, WebP 미지원 브라우저는 PNG로 대체. 리사이즈는 비율 유지·확대 없음. ZIP은 내장 Store 방식(crc32) 빌더 |
| PC 파워 | CPU 최대 터보/PPT + GPU TGP + 메인보드 35W + RAM 3W/개 + NVMe 7W/개 + SATA 5W/개 + HDD 9W/개 + 팬 2.5W/개 + 쿨러 + RGB 10W, ×1.4 여유 후 표준 용량(450~1500W) |
| 중고 적정가 | 사용 개월별 감가 계수(0개월 92% ~ 60개월 33%) + 잔여 A/S 최대 8%p, ±7% 범위 |
| 바이트 | EUC-KR(한글 2B/영문 1B), UTF-8(한글 3B/영문 1B, 이모지 4B) |

요율이 바뀌면 `assets/js/salary.js` 상단 `RATES`, `assets/js/psu.js`의 CPU/GPU 옵션(`data-w`)과 `psu.html`의 선택지를 함께 업데이트하세요.

---

## 6. SEO·수익화 체크리스트

- [x] 페이지별 `<title>`, `<meta name="description">`, canonical, OG/Twitter 카드
- [x] 구조화 데이터: WebApplication, FAQPage, BreadcrumbList, WebSite
- [x] 시맨틱 HTML(h1 1개, header/nav/main/footer, 표 caption)
- [x] `sitemap.xml`, `robots.txt`, 모바일 반응형, 다크모드
- [x] 개인정보처리방침·사이트 소개·문의 경로 (AdSense 필수)
- [ ] **배포 후** Google Search Console에 사이트 등록 + sitemap 제출
- [ ] AdSense 승인 후 `ads-config.js` + `ads.txt` 입력
- [ ] 쿠팡 파트너스 사용 시 대가성 문구 추가
- [ ] `ma1783613-lang` 실제 값으로 교체

> 수익은 방문자 수에 비례합니다. 검색 유입을 늘리려면 각 도구 페이지의 설명을 실제 사용 사례·예시로 계속 보강하는 것이 좋습니다.

---

## 7. 검증 결과

로컬 서버(`python3 -m http.server`)에서 Chromium으로 각 도구를 조작해 확인했습니다. 상세 결과는 작업 보고서 참고.

| 도구 | 확인 내용 |
|---|---|
| 연봉 | 4,000만원·부양 1·비과세 20만 → 월 2,910,265원, 국민연금 148,810·건강 112,643·장기요양 14,801·고용 28,199원. 부양가족·자녀·비과세 변경 반영 |
| 대출 | 3,000만원·4.5%·60개월 → 원리금균등 월 559,291원/총이자 3,557,435원, 원금균등 첫 달 612,500원/총이자 3,431,250원, 만기일시 총이자 6,750,000원. 거치 12개월·금리 0%도 확인 |
| 할인/부가세/마진 | 10,000원 20% → 8,000원, 포함가 1,100,000원 → 공급가 1,000,000원, 마진 40%/마크업 66.7%, 목표 마진 30% → 9,429원 |
| 파워 | i5-12400+RTX 3060 → 347.5W/500W, i9-14900K+RTX 5080 → 673.5W/1,000W, 내장 그래픽 → 450W |
| 중고 | 35만/20만/30개월/A/S 6개월 → 적정가 204,167원·적정가 판정, 15만원 → 아주 좋은 딜, 후보 저장·삭제 |
| 글자수 | 한글·영문·공백·줄바꿈·이모지, EUC-KR/UTF-8, 500자 제한 잔여 483자 |
| 사다리 | 4명 경로 4개·순차 공개, 항목 수 불일치 오류, 2명 재생성, 랜덤 뽑기 2개 |
| 타이머 | 1분 프리셋 카운트다운, 일시정지·초기화, 건너뛰기, 2초 타이머 종료 후 휴식 전환 |

추가 검증
- **자동 테스트 77개 전부 통과** (jsdom으로 폼 입력·버튼 클릭·결과 DOM 확인)
- **WCAG 2.1 A/AA 자동 검사(axe-core) 11개 페이지 위반 0건** (라이트·다크)
- **모바일 360px 가로 넘침 없음**, 계산 탭 가로 스크롤 처리
- **광고 로더 테스트**: AdSense 클라이언트·슬롯 3개 주입 시 `<ins>` 3개와 스크립트 1회 삽입 확인
- **콘솔 오류 0건**, 모든 내부 링크·이미지 경로 존재, JSON-LD 파싱 정상

---

## 8. 라이선스·출처

- 코드·디자인: 이 프로젝트에서 새로 작성 (외부 라이브러리 없음)
- 4대보험 요율: 국민연금공단·국민건강보험공단·고용노동부 2026년 공개 자료
- 소득세: 소득세법 기본세율·근로소득공식 기준의 근사 계산
- 폰트: 사용자 기기 시스템 폰트만 사용 (웹폰트 미포함)
- 아이콘: 이모지 (기기 기본 폰트)
