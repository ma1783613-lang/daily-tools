import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field

DATA_DIR = Path(os.getenv("DATA_DIR", "/app/data"))
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DATA_DIR / "dailytools.db"

ADMIN_KEY = os.getenv("ADMIN_KEY", "change-this-admin-key")
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "ALLOWED_ORIGINS",
        "https://ma1783613-lang.github.io,http://localhost:8000,http://127.0.0.1:8000",
    ).split(",")
    if o.strip()
]

app = FastAPI(
    title="BlueToolsNet NAS Backend",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Admin-Key"],
)


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    return conn


def init_db() -> None:
    with get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS event_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                day TEXT NOT NULL,
                event_type TEXT NOT NULL,
                page TEXT NOT NULL,
                detail TEXT,
                visitor_hash TEXT,
                ua TEXT
            )
            """
        )
        conn.execute("CREATE INDEX IF NOT EXISTS idx_logs_day ON event_logs(day);")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_logs_page ON event_logs(page);")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS inquiries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                author TEXT NOT NULL,
                category TEXT NOT NULL,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                pw_salt TEXT NOT NULL,
                pw_hash TEXT NOT NULL,
                reply TEXT,
                replied_at TEXT
            )
            """
        )


init_db()

# 개인정보처리방침 3절의 보유 기간 — 지난 기록은 주기적으로 자동 파기합니다.
RETENTION_DAYS_LOGS = int(os.getenv("RETENTION_DAYS_LOGS", "90"))
RETENTION_DAYS_INQUIRIES = int(os.getenv("RETENTION_DAYS_INQUIRIES", "365"))
_last_purge_day = ""


def purge_old_data() -> None:
    """보관 기간이 지난 자체 통계·비밀 문의를 삭제합니다. 실패해도 서비스는 계속 동작합니다."""
    now = datetime.now(timezone.utc).astimezone()
    log_cutoff = (now - timedelta(days=RETENTION_DAYS_LOGS)).strftime("%Y-%m-%d")
    inquiry_cutoff = (now - timedelta(days=RETENTION_DAYS_INQUIRIES)).isoformat(timespec="seconds")
    try:
        with get_conn() as conn:
            conn.execute("DELETE FROM event_logs WHERE day < ?", (log_cutoff,))
            conn.execute("DELETE FROM inquiries WHERE created_at < ?", (inquiry_cutoff,))
    except Exception:
        # 파기 실패가 요청 처리나 서비스 기동을 막지 않도록 삼킵니다.
        pass


purge_old_data()


def now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat(timespec="seconds")


def today_str() -> str:
    return datetime.now(timezone.utc).astimezone().strftime("%Y-%m-%d")


def hash_password(password: str, salt: Optional[str] = None) -> tuple[str, str]:
    s = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), s.encode("utf-8"), 100_000)
    return s, dk.hex()


def verify_password(password: str, salt: str, expected_hex: str) -> bool:
    _, computed = hash_password(password, salt)
    return hmac.compare_digest(computed, expected_hex)


def is_admin(x_admin_key: Optional[str]) -> bool:
    if not ADMIN_KEY or ADMIN_KEY == "change-this-admin-key":
        return False
    return bool(x_admin_key and hmac.compare_digest(x_admin_key, ADMIN_KEY))


def _client_ip(request: Request) -> str:
    return (
        request.headers.get("cf-connecting-ip")
        or request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        or (request.client.host if request.client else "unknown")
    )


_RATE_BUCKETS: dict[str, list[float]] = defaultdict(list)


def check_rate_limit(request: Request, bucket: str, limit: int, window_sec: int = 60) -> None:
    now = time.monotonic()
    if len(_RATE_BUCKETS) > 2000:
        stale = [k for k, v in _RATE_BUCKETS.items() if not v or now - v[-1] >= window_sec]
        for k in stale:
            del _RATE_BUCKETS[k]
    key = f"{bucket}:{_client_ip(request)}"
    hits = [t for t in _RATE_BUCKETS[key] if now - t < window_sec]
    if len(hits) >= limit:
        raise HTTPException(status_code=429, detail="요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.")
    hits.append(now)
    _RATE_BUCKETS[key] = hits


class TrackPayload(BaseModel):
    event_type: str = Field(default="pageview", max_length=40)
    page: str = Field(default="/", max_length=120)
    detail: Optional[dict] = None


class InquiryCreate(BaseModel):
    author: str = Field(..., min_length=1, max_length=30)
    category: str = Field(default="일반", max_length=20)
    title: str = Field(..., min_length=2, max_length=100)
    content: str = Field(..., min_length=4, max_length=3000)
    password: str = Field(..., min_length=4, max_length=50)


class UnlockPayload(BaseModel):
    password: str = Field(..., min_length=1, max_length=100)


class ReplyPayload(BaseModel):
    reply: str = Field(..., min_length=1, max_length=3000)


@app.get("/health")
def health():
    return {"ok": True, "time": now_iso()}


@app.post("/api/track")
async def track_event(request: Request):
    global _last_purge_day
    check_rate_limit(request, "track", limit=120)
    _today = today_str()
    if _today != _last_purge_day:
        _last_purge_day = _today
        purge_old_data()
    try:
        raw = await request.body()
        if len(raw) > 4096:
            raise HTTPException(status_code=413, detail="요청 본문이 너무 큽니다.")
        data = json.loads(raw.decode("utf-8")) if raw else {}
    except HTTPException:
        raise
    except Exception:
        data = {}

    event_type = str(data.get("event_type") or "pageview")[:40]
    page = str(data.get("page") or "/")[:120]
    detail_obj = data.get("detail")
    detail_str = json.dumps(detail_obj, ensure_ascii=False)[:500] if detail_obj else None

    client_ip = _client_ip(request)
    ua = (request.headers.get("user-agent") or "")[:200]
    day = today_str()
    visitor_hash = hashlib.sha256(f"{day}:{client_ip}:{ua}".encode("utf-8")).hexdigest()[:16]

    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO event_logs (created_at, day, event_type, page, detail, visitor_hash, ua)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (now_iso(), day, event_type, page, detail_str, visitor_hash, ua),
        )
    return {"ok": True}


@app.get("/api/stats")
def get_stats(request: Request, x_admin_key: Optional[str] = Header(default=None)):
    check_rate_limit(request, "admin", limit=30)
    if not is_admin(x_admin_key):
        raise HTTPException(status_code=403, detail="관리자 인증이 필요합니다.")

    day = today_str()
    with get_conn() as conn:
        today_pv = conn.execute(
            "SELECT COUNT(*) FROM event_logs WHERE day = ? AND event_type = 'pageview'", (day,)
        ).fetchone()[0]
        today_uv = conn.execute(
            "SELECT COUNT(DISTINCT visitor_hash) FROM event_logs WHERE day = ?", (day,)
        ).fetchone()[0]
        total_pv = conn.execute(
            "SELECT COUNT(*) FROM event_logs WHERE event_type = 'pageview'"
        ).fetchone()[0]
        total_uv = conn.execute(
            "SELECT COUNT(DISTINCT visitor_hash) FROM event_logs"
        ).fetchone()[0]
        top_pages = [
            dict(r)
            for r in conn.execute(
                """
                SELECT page, COUNT(*) AS hits
                FROM event_logs
                WHERE event_type = 'pageview'
                GROUP BY page
                ORDER BY hits DESC
                LIMIT 15
                """
            ).fetchall()
        ]
        top_events = [
            dict(r)
            for r in conn.execute(
                """
                SELECT event_type, COUNT(*) AS hits
                FROM event_logs
                WHERE event_type != 'pageview'
                GROUP BY event_type
                ORDER BY hits DESC
                LIMIT 15
                """
            ).fetchall()
        ]
        recent_logs = [
            dict(r)
            for r in conn.execute(
                """
                SELECT id, created_at, event_type, page, detail, visitor_hash, ua
                FROM event_logs
                ORDER BY id DESC
                LIMIT 50
                """
            ).fetchall()
        ]
        daily_trend = [
            dict(r)
            for r in conn.execute(
                """
                SELECT day,
                       SUM(CASE WHEN event_type = 'pageview' THEN 1 ELSE 0 END) AS pageviews,
                       COUNT(DISTINCT visitor_hash) AS visitors
                FROM event_logs
                GROUP BY day
                ORDER BY day DESC
                LIMIT 14
                """
            ).fetchall()
        ]

    return {
        "today": day,
        "today_pageviews": today_pv,
        "today_visitors": today_uv,
        "total_pageviews": total_pv,
        "total_visitors": total_uv,
        "daily_trend": list(reversed(daily_trend)),
        "top_pages": top_pages,
        "top_events": top_events,
        "recent_logs": recent_logs,
    }


@app.get("/api/inquiries")
def list_inquiries():
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT id, created_at, author, category,
                   CASE WHEN reply IS NOT NULL AND reply != '' THEN 1 ELSE 0 END AS answered
            FROM inquiries
            ORDER BY id DESC
            LIMIT 100
            """
        ).fetchall()
    items = []
    for r in rows:
        name = r["author"]
        masked = name[0] + ("*" * max(1, len(name) - 1)) if name else "*"
        items.append(
            {
                "id": r["id"],
                "created_at": r["created_at"],
                "author": masked,
                "category": r["category"],
                "title": "🔒 비밀 문의글입니다.",
                "answered": bool(r["answered"]),
            }
        )
    return {"items": items}


@app.post("/api/inquiries")
def create_inquiry(payload: InquiryCreate, request: Request):
    check_rate_limit(request, "inquiry", limit=10)
    salt, pw_hash = hash_password(payload.password)
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO inquiries (created_at, author, category, title, content, pw_salt, pw_hash)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                now_iso(),
                payload.author.strip(),
                payload.category.strip(),
                payload.title.strip(),
                payload.content.strip(),
                salt,
                pw_hash,
            ),
        )
        new_id = cur.lastrowid
    return {"ok": True, "id": new_id}


@app.post("/api/inquiries/{item_id}/unlock")
def unlock_inquiry(item_id: int, payload: UnlockPayload, request: Request):
    check_rate_limit(request, "unlock", limit=15)
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM inquiries WHERE id = ?", (item_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="게시글을 찾을 수 없습니다.")

    pw = payload.password
    admin_ok = is_admin(pw)
    if not (admin_ok or verify_password(pw, row["pw_salt"], row["pw_hash"])):
        raise HTTPException(status_code=403, detail="비밀번호가 일치하지 않습니다.")

    return {
        "id": row["id"],
        "created_at": row["created_at"],
        "author": row["author"],
        "category": row["category"],
        "title": row["title"],
        "content": row["content"],
        "reply": row["reply"] or "",
        "replied_at": row["replied_at"] or "",
        "is_admin": admin_ok,
    }


@app.post("/api/inquiries/{item_id}/reply")
def reply_inquiry(item_id: int, payload: ReplyPayload, request: Request, x_admin_key: Optional[str] = Header(default=None)):
    check_rate_limit(request, "admin", limit=30)
    if not is_admin(x_admin_key):
        raise HTTPException(status_code=403, detail="관리자 인증이 필요합니다.")
    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE inquiries SET reply = ?, replied_at = ? WHERE id = ?",
            (payload.reply.strip(), now_iso(), item_id),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="게시글을 찾을 수 없습니다.")
    return {"ok": True}


@app.get("/admin", response_class=HTMLResponse)
def admin_dashboard():
    return r"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>블루툴즈넷 통합 관리자</title>
<style>
:root{--bg:#0b1220;--card:#131c2e;--line:#25334d;--text:#e2e8f0;--muted:#94a3b8;--brand:#3b82f6;--ok:#10b981;--warn:#f59e0b}
*{box-sizing:border-box}
body{font-family:system-ui,-apple-system,sans-serif;max-width:1120px;margin:24px auto;padding:0 16px;background:var(--bg);color:var(--text)}
h1{font-size:1.35rem;margin:0} h2{font-size:1.02rem;margin:0 0 12px;display:flex;align-items:center;justify-content:space-between}
.top{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:16px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin-bottom:16px}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
input,textarea,button{font:inherit;padding:8px 12px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--text)}
button{background:var(--brand);border-color:var(--brand);color:#fff;cursor:pointer;font-weight:700}
button.sec{background:#1e293b;border-color:var(--line)}
.grid4{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:16px}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}
.stat{background:var(--card);border:1px solid var(--line);padding:14px 16px;border-radius:12px}
.stat span{font-size:.8rem;color:var(--muted)} .stat b{font-size:1.65rem;display:block;margin-top:4px}
.bar-wrap{height:8px;background:#1e293b;border-radius:999px;overflow:hidden;min-width:80px}
.bar-fill{height:100%;background:var(--brand);border-radius:999px}
table{width:100%;border-collapse:collapse;font-size:.84rem} th,td{border-bottom:1px solid var(--line);padding:8px 6px;text-align:left;vertical-align:top}
th{color:var(--muted);font-weight:600;font-size:.78rem}
.pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.72rem;font-weight:700;background:#1e293b;color:var(--muted)}
.pill.ok{background:rgba(16,185,129,.16);color:var(--ok)} .pill.warn{background:rgba(245,158,11,.16);color:var(--warn)}
.muted{color:var(--muted);font-size:.8rem}
.scroll{overflow-x:auto}
</style></head><body>
<div class="top">
  <h1>🧰 블루툴즈넷 통합 관리자 <span class="muted" id="lastSync"></span></h1>
  <div class="row">
    <input id="key" type="password" placeholder="ADMIN_KEY 입력" style="width:220px">
    <button onclick="loadAll()">불러오기</button>
    <button class="sec" onclick="toggleAuto()" id="autoBtn">자동새로고침: OFF</button>
  </div>
</div>
<div id="out"><div class="card muted">관리자 키를 입력하고 <b>불러오기</b>를 누르세요.</div></div>
<script>
const PAGE_NAMES={
  '/':'🏠 메인 홈','/index.html':'🏠 메인 홈','/about.html':'ℹ️ 사이트 소개',
  '/contact.html':'🔒 비밀 문의 게시판','/privacy.html':'📄 개인정보처리방침',
  '/terms.html':'📜 이용약관','/404.html':'🚧 찾을 수 없음',
  '/tools/salary.html':'💵 연봉 실수령액','/tools/loan.html':'🏦 대출 이자',
  '/tools/margin.html':'🏷️ 할인·부가세·마진','/tools/psu.html':'🔌 PC 파워 용량',
  '/tools/used-pc.html':'🔍 중고 부품 가성비','/tools/pdf-jpg.html':'🖼️ PDF → JPG',
  '/tools/date-calc.html':'📆 날짜·D-Day','/tools/unit-conv.html':'📐 단위 변환기',
  '/tools/timer.html':'⏱️ 뽀모도로·타이머','/tools/qr-share.html':'📲 QR·UTM 공유',
  '/tools/text-count.html':'🔤 글자수 세기','/tools/ladder.html':'🪜 사다리타기',
  '/tools/wage-calc.html':'⏰ 시급·주휴수당','/tools/tax-calc.html':'🧾 부가세·3.3%',
  '/tools/customs-calc.html':'✈️ 관부가세','/tools/severance-calc.html':'🧮 퇴직금·실업급여',
  '/tools/text-pw.html':'🔐 비밀번호·텍스트','/tools/pdf-merge.html':'📚 PDF 합치기·나누기',
  '/tools/image-conv.html':'🗜️ 이미지 압축·변환','/tools/image-blur.html':'🫥 사진 모자이크',
  '/tools/percent.html':'🔢 퍼센트·증감률','/tools/age-calc.html':'🎂 만 나이',
  '/tools/pet-calc.html':'🐶 반려동물 계산','/tools/lotto.html':'🎯 로또·연금복권',
  '/tools/menu-roulette.html':'🍱 메뉴 룰렛','/tools/mbti-test.html':'💬 MBTI 테스트'
};
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function labelPage(p){return PAGE_NAMES[p]||p;}
function parseUA(ua){
  if(!ua) return '-';
  const dev=/Mobile|Android|iPhone|iPad/i.test(ua)?'📱 모바일':'💻 PC';
  const br=/Edg\//i.test(ua)?'Edge':/Chrome\//i.test(ua)?'Chrome':/Safari\//i.test(ua)?'Safari':/Firefox\//i.test(ua)?'Firefox':'기타';
  return dev+' · '+br;
}
let autoTimer=null;
function toggleAuto(){
  const btn=document.getElementById('autoBtn');
  if(autoTimer){clearInterval(autoTimer);autoTimer=null;btn.textContent='자동새로고침: OFF';}
  else{loadAll();autoTimer=setInterval(loadAll,30000);btn.textContent='자동새로고침: ON (30s)';}
}
const savedKey=sessionStorage.getItem('dt_admin_key');
if(savedKey){document.getElementById('key').value=savedKey;loadAll();}

async function loadAll(){
  const k=document.getElementById('key').value.trim();
  if(!k) return;
  sessionStorage.setItem('dt_admin_key',k);
  const [stRes,iqRes]=await Promise.all([
    fetch('/api/stats',{headers:{'X-Admin-Key':k}}),
    fetch('/api/inquiries')
  ]);
  if(!stRes.ok){alert('관리자 키가 올바르지 않습니다.');return;}
  const st=await stRes.json(), iq=await iqRes.json();
  document.getElementById('lastSync').textContent='· 갱신 '+new Date().toLocaleTimeString('ko-KR');

  const maxPage=Math.max(1,...(st.top_pages||[]).map(p=>p.hits));
  const maxDay=Math.max(1,...(st.daily_trend||[]).map(d=>d.pageviews));

  let html=`<div class="grid4">
    <div class="stat"><span>오늘 페이지뷰</span><b>${st.today_pageviews.toLocaleString()}</b></div>
    <div class="stat"><span>오늘 방문자(UV)</span><b>${st.today_visitors.toLocaleString()}</b></div>
    <div class="stat"><span>누적 페이지뷰</span><b>${st.total_pageviews.toLocaleString()}</b></div>
    <div class="stat"><span>누적 방문자(UV)</span><b>${st.total_visitors.toLocaleString()}</b></div>
  </div>`;

  html+=`<div class="grid2">
    <div class="card"><h2>📊 메뉴 · 도구별 이용 순위</h2><table><tr><th>메뉴</th><th>비율</th><th>조회</th></tr>`+
    ((st.top_pages||[]).length?st.top_pages.map(p=>`<tr><td>${esc(labelPage(p.page))}<div class="muted">${esc(p.page)}</div></td><td><div class="bar-wrap"><div class="bar-fill" style="width:${Math.round(p.hits/maxPage*100)}%"></div></div></td><td><b>${p.hits}</b></td></tr>`).join(''):'<tr><td colspan="3" class="muted">아직 기록이 없습니다.</td></tr>')+
    `</table></div>
    <div class="card"><h2>📅 최근 일별 방문 추이</h2><table><tr><th>날짜</th><th>그래프</th><th>PV / UV</th></tr>`+
    ((st.daily_trend||[]).length?st.daily_trend.map(d=>`<tr><td>${esc(d.day)}</td><td><div class="bar-wrap"><div class="bar-fill" style="width:${Math.round(d.pageviews/maxDay*100)}%;background:var(--ok)"></div></div></td><td><b>${d.pageviews}</b> / ${d.visitors}</td></tr>`).join(''):'<tr><td colspan="3" class="muted">아직 기록이 없습니다.</td></tr>')+
    `</table>
    <h2 style="margin-top:16px">⚡ 기능 사용 이벤트</h2><table><tr><th>이벤트</th><th>횟수</th></tr>`+
    ((st.top_events||[]).length?st.top_events.map(e=>`<tr><td>${esc(e.event_type)}</td><td><b>${e.hits}</b></td></tr>`).join(''):'<tr><td colspan="2" class="muted">아직 이벤트가 없습니다.</td></tr>')+
    `</table></div></div>`;

  html+=`<div class="card"><h2>🔒 비밀 문의 관리</h2>`+
    ((iq.items||[]).length?iq.items.map(it=>`<div style="padding:10px 0;border-bottom:1px solid var(--line)">
      <div class="row" style="justify-content:space-between">
        <div>#${it.id} <span class="pill ${it.answered?'ok':'warn'}">${it.answered?'답변완료':'대기중'}</span> <b>[${esc(it.category)}]</b> ${esc(it.author)} <span class="muted">· ${esc(it.created_at)}</span></div>
        <button class="sec" onclick="openItem(${it.id})">열람 / 답변</button>
      </div>
      <div id="d-${it.id}"></div>
    </div>`).join(''):'<p class="muted">접수된 문의가 없습니다.</p>')+`</div>`;

  html+=`<div class="card"><h2>🕒 실시간 최근 접속 · 활동 로그 (최근 50건)</h2><div class="scroll"><table>
    <tr><th>시간</th><th>방문자</th><th>기기·브라우저</th><th>메뉴</th><th>유형</th><th>상세</th></tr>`+
    ((st.recent_logs||[]).length?st.recent_logs.map(l=>`<tr>
      <td class="muted">${esc((l.created_at||'').replace('T',' ').slice(0,19))}</td>
      <td><code>${esc(l.visitor_hash||'-')}</code></td>
      <td>${esc(parseUA(l.ua))}</td>
      <td>${esc(labelPage(l.page))}</td>
      <td><span class="pill">${esc(l.event_type)}</span></td>
      <td class="muted">${esc(l.detail||'')}</td>
    </tr>`).join(''):'<tr><td colspan="6" class="muted">로그가 없습니다.</td></tr>')+
    `</table></div></div>`;

  document.getElementById('out').innerHTML=html;
}
async function openItem(id){
  const k=document.getElementById('key').value.trim();
  const r=await fetch('/api/inquiries/'+id+'/unlock',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:k})});
  const d=await r.json();
  document.getElementById('d-'+id).innerHTML=`<div style="margin-top:8px;padding:10px;background:var(--bg);border-radius:8px;border:1px solid var(--line)">
    <p style="margin:0 0 6px"><b>${esc(d.title)}</b> (${esc(d.author)})</p>
    <pre style="white-space:pre-wrap;margin:0 0 8px;font-family:inherit">${esc(d.content)}</pre>
    <textarea id="rep-${id}" rows="2" style="width:100%;margin-bottom:6px" placeholder="답변 입력">${esc(d.reply||'')}</textarea>
    <button onclick="sendReply(${id})">답변 저장</button></div>`;
}
async function sendReply(id){
  const k=document.getElementById('key').value.trim(), reply=document.getElementById('rep-'+id).value;
  const r=await fetch('/api/inquiries/'+id+'/reply',{method:'POST',headers:{'Content-Type':'application/json','X-Admin-Key':k},body:JSON.stringify({reply})});
  if(r.ok){alert('답변이 저장되었습니다.');loadAll();}
}
</script></body></html>"""
