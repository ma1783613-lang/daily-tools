# Synology NAS 통합 백엔드 설치 가이드 (방문·기능 로그 + 비밀 문의 게시판)

`nas-server/`는 **방문자·기능 사용 로그 누적 통계**와 **비밀번호 잠금 비밀 문의 게시판**을 하나의 경량 FastAPI + SQLite 컨테이너로 통합 제공합니다.

---

## 1. NAS에 `nas-server` 올리고 실행하기

1. 이 저장소의 `nas-server/` 폴더를 NAS 경로(예: `/volume1/docker/dailytools-api/`)에 복사합니다.
2. `docker-compose.yml`의 `ADMIN_KEY`를 본인만 아는 강력한 비밀번호로 변경합니다.
3. NAS SSH에서 실행:

```bash
cd /volume1/docker/dailytools-api
docker compose up -d --build
```

- 컨테이너 포트: `13265` (`http://NAS_IP:13265/health` 로 정상 응답 확인)
- DB 파일 위치: `./data/dailytools.db`

---

## 2. Synology 역방향 프록시 + HTTPS 연결 (필수)

GitHub Pages(`HTTPS`)에서 NAS API를 호출하려면 HTTPS 주소가 필요합니다.

1. **DSM → 제어판 → 로그인 포털 → 고급 → 역방향 프록시 → 생성**:
   - **소스**: 프로토콜 `HTTPS`, 호스트 이름 `dt-api.내도메인.synology.me`, 포트 `443`
   - **대상**: 프로토콜 `HTTP`, 호스트 이름 `localhost`, 포트 `13265`
2. **제어판 → 보안 → 인증서**에서 해당 호스트에 SSL 인증서 연결
3. 브라우저에서 `https://dt-api.내도메인.synology.me/health` 접속해 `{"ok": true}` 확인

---

## 3. `daily-tools` 사이트에 연결하기

`assets/js/common.js` 상단의 `NAS_CONFIG`를 수정 후 커밋·푸시합니다:

```js
var NAS_CONFIG = {
  enabled: true,
  apiBase: 'https://dt-api.내도메인.synology.me'
};
```

---

## 4. 관리자 통계·답변 대시보드 보기

브라우저에서 **`https://dt-api.내도메인.synology.me/admin`** 에 접속해 `ADMIN_KEY`를 입력하면:
- 오늘/누적 페이지뷰 & 방문자 수
- 인기 페이지 순위 & 기능 사용 이벤트(`pdf_export_zip`, `qr_download`, `affiliate_click` 등)
- 비밀 문의 목록 열람 및 답변 작성이 한 화면에서 가능합니다.
