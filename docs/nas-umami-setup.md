# Synology NAS에 Umami 웹 분석기 설치 가이드

`daily-tools`(GitHub Pages)의 방문자 수, 페이지뷰, 기능 사용 로그, 누적 통계를 내 Synology NAS에 직접 저장하기 위한 설정 가이드입니다.

---

## 1. NAS에 `docker-compose.yml` 생성

NAS의 `/volume1/docker/umami/` 폴더를 만들고 아래 내용으로 `docker-compose.yml`을 저장합니다.
*(아래 `APP_SECRET`과 `POSTGRES_PASSWORD`는 임의의 긴 문자열로 꼭 바꿔주세요.)*

```yaml
services:
  umami:
    image: ghcr.io/umami-software/umami:postgresql-latest
    container_name: dailytools-umami
    ports:
      - "13265:3000"
    environment:
      DATABASE_URL: postgresql://umami:CHANGE_THIS_DB_PASSWORD@umami-db:5432/umami
      DATABASE_TYPE: postgresql
      APP_SECRET: CHANGE_THIS_TO_RANDOM_LONG_STRING
    depends_on:
      umami-db:
        condition: service_healthy
    restart: unless-stopped

  umami-db:
    image: postgres:16-alpine
    container_name: dailytools-umami-db
    environment:
      POSTGRES_DB: umami
      POSTGRES_USER: umami
      POSTGRES_PASSWORD: CHANGE_THIS_DB_PASSWORD
    volumes:
      - ./umami-db-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
      interval: 5s
      timeout: 5s
      retries: 5
    restart: unless-stopped
```

실행 명령:

```bash
cd /volume1/docker/umami
docker compose up -d
```

---

## 2. Synology 역방향 프록시 + HTTPS 설정 (필수)

GitHub Pages는 **HTTPS**이므로 NAS Umami 주소도 반드시 HTTPS여야 브라우저가 차단하지 않습니다.

1. **DSM → 제어판 → 로그인 포털 → 고급 → 역방향 프록시 → 생성**:
   - **소스**: 프로토콜 `HTTPS`, 호스트 이름 `analytics.내도메인.synology.me`, 포트 `443`
   - **대상**: 프로토콜 `HTTP`, 호스트 이름 `localhost`, 포트 `13265`
2. **제어판 → 보안 → 인증서**:
   - Let's Encrypt 무료 인증서 발급 또는 기존 `*.synology.me` 와일드카드 인증서 연결
3. 브라우저에서 `https://analytics.내도메인.synology.me` 접속 확인
   - 기본 로그인: `admin` / `umami` *(로그인 후 즉시 비밀번호 변경 필수!)*

---

## 3. `daily-tools` 사이트에 연결하기

1. Umami 대시보드 → **Settings → Websites → Add website**:
   - Name: `데일리툴즈`
   - Domain: `ma1783613-lang.github.io`
2. 생성된 **Website ID**와 스크립트 주소를 `assets/js/common.js`의 `UMAMI_CONFIG`에 입력:

```js
var UMAMI_CONFIG = {
  enabled: true,
  scriptUrl: 'https://analytics.내도메인.synology.me/script.js',
  websiteId: '여기에-발급받은-website-id-입력'
};
```

3. 변경사항을 커밋·푸시하면 즉시 NAS에 방문자 수·페이지별 조회수·기능 사용 이벤트(`pdf_export_zip`, `pdf_export_each`, `affiliate_click` 등)가 누적 기록됩니다.
