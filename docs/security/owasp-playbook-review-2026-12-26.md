# OWASP Secure Agent Playbook 재검토 — WodyBody (2026-12-26)

- **대상:** `simadeit/wodybody` `main` (`8be29d780bd597c0bdd7b7996a1f5dab76c2a8ee`)
- **지시:** 전사 공지 OWASP Secure Agent Playbook 도입·재검토 (WodyBody 항목)
- **플레이북:** https://github.com/OWASP/secure-agent-playbook
- **범위:** `backend/` Flask API, `frontend/` React/Vite, `burnfat/` React/Vite + Supabase, `mobile/` Capacitor, `.github/workflows/`
- **비스코프:** 프로덕션 Railway/Vercel/Supabase 실설정 변경, 메인 머지, 배포

> 요청문의 `backend/` FastAPI 표기와 달리, 현재 `main`의 백엔드는 **Flask 2.3.3** 이다 (`backend/requirements.txt:1`, `backend/app.py:1-4`).

---

## 1. 플레이 원문 확인

| 요청 이름 | 실제 경로 | 도달 |
|-----------|-----------|------|
| `web-security-review` | 스킬: `plugins/code-security-skills/skills/web-security-review/SKILL.md` · 플레이 본문: `plugins/code-security-skills/plays/owasp-top10-web-review.md` | 도달. `plays/web-security-review.md` 는 **404** |
| `api-security-review` | `plugins/code-security-skills/plays/api-security-review.md` | 도달 |
| `sca-audit` | `plugins/code-security-skills/plays/sca-audit.md` | 도달 |
| `secrets-scan` | `plugins/code-security-skills/plays/secrets-scan.md` | 도달 |

웹 플레이는 파일명이 `owasp-top10-web-review.md` 이고, 스킬 이름만 `web-security-review` 이다. 감사는 도달한 원문 절차를 따랐다.

---

## 2. 채택 판단

| 플레이 | 판단 | 이유 |
|--------|------|------|
| `web-security-review` | **부분 채택** | Top 10 체크리스트는 PR 게이트로 쓴다. ZAP/Burp 상시 펜테스트, 전 프레임워크 표, 클라우드 계정 점검은 현재 인력·배포 모델에 비해 과하다. |
| `api-security-review` | **부분 채택** | Flask REST + BurnFat 디바이스 시크릿 + Live WOD 방장 토큰에 API1–API5·API8을 적용한다. GraphQL/Kong/AWS API Gateway 절은 해당 없음. |
| `sca-audit` | **부분 채택** | lockfile·`pip-audit`·`npm audit --omit=dev` 로 목록화한다. 현재 Critical/High가 이미 있어 CI를 즉시 실패시키면 모든 PR이 막힌다. Dependabot(#60)과 보고 전용 CI로 추적하고, 버전 업은 소유자 승인 후 진행한다. |
| `secrets-scan` | **전면 채택** | 공개 저장소이고 고신뢰 패턴 검사가 결정적으로 실패할 수 있다. CI 시크릿 스캔 + PR 체크리스트를 넣는다. gitleaks/trufflehog 상시 도입은 후속. |

Claude Code 플러그인 설치, 18개 스킬 전면 도입, AI 보안 플레이(`llm-risk-assess` 등)는 이번 지시 범위 밖이다. BurnFat/PT의 xAI 호출은 별도 LLM 검토 과제로 남긴다.

---

## 3. PR #60 현재 상태 (가정하지 않고 확인)

`b6df524` 로 머지된 상태를 `main`에서 다시 확인했다.

| 항목 | 현재 `main` | 근거 |
|------|-------------|------|
| Dependabot | 있음 | `.github/dependabot.yml:1-27` — npm `/frontend` `/burnfat` `/mobile`, pip `/backend`, github-actions `/` |
| 워크플로 최소 권한 | 6개 모두 `permissions: contents: read` | `backend.yml:11-12`, `frontend.yml:11-12`, `burnfat.yml:11-12`, `deploy.yml:9-10`, `railway-deploy.yml:15-16`, `vercel-deploy.yml:29-30` |
| Action 태그 | `@v4` / setup-python `@v5` | 커밋 SHA 고정은 #60에서 후속으로 남김 |
| 보안 CI | **없음** (이번 PR에서 추가) | `.github/workflows/` 에 secrets/SCA 워크플로 없음 |
| PR 템플릿 | **없음** (이번 PR에서 추가) | `.github/PULL_REQUEST_TEMPLATE.md` 부재 |

---

## 4. 애플리케이션 매핑

| 면 | 내용 |
|----|------|
| 웹 | `frontend/` Vite+React 18, `burnfat/` Vite+React 18. 운영: Vercel |
| API | Flask + Flask-SocketIO, Railway gunicorn eventlet (`backend/start.sh:7-8`) |
| 인증 | Bearer itsdangerous 토큰 + 로그인 세션 폴백 (`backend/utils/auth.py:15-37`, `backend/utils/token.py:13-27`) |
| BurnFat | 로그인 없음. 방 코드 + `X-Device-Secret`. 쓰기는 RPC (`burnfat/supabase/migrations/20260514000002_lockdown_writes.sql`, `20261006000002_lockdown_room_reads.sql`) |
| 데이터 | PostgreSQL(사용자/WOD), Supabase(BurnFat, 체성분·사진 가능) |
| 신뢰 경계 | 인터넷 공개. 프론트는 `credentials: 'omit'` (`frontend/src/utils/api.ts:53`) |

---

## 5. 확인된 갭

심각도는 이 저장소의 배포 맥락 기준이다. 수정은 API 계약·저장값·운영 설정을 바꾸므로 **이번 Draft PR에 코드 수정을 넣지 않았다.**

### 5.1 High

#### H1. 로그인·OTP에 시도 제한이 없다
- **OWASP:** A07:2021, API2:2023, API4:2023 · **CWE-307**, CWE-640
- **근거:**
  - `backend/routes/auth.py:97-139` — `/api/login` 에 rate limit / lockout 없음
  - `backend/routes/password_reset.py:73-101` — 6자리 코드 검증, 시도 횟수 필드 없음
  - `backend/models/password_reset.py:38-46` — 불일치 시 단순 실패, 잠금 없음
  - `backend/routes/email_verification.py:73-99` — 동일
  - 저장소 Python에서 `attempts` / lockout 검색 결과 0건
- **영향:** 로그인 무차별 대입, 10분 유효 6자리 재설정 코드 대입 시 계정 탈취 가능
- **완화 방향(승인 필요):** IP+계정 단위 제한, OTP 실패 횟수, 429 응답. 기존 클라이언트 계약에 429가 추가된다.

#### H2. 운영 도달 가능한 의존성 권고
- **OWASP:** A06:2021 · **CWE-1104**, CWE-937
- **스캐너:** `pip-audit 2.10.1` (`backend/requirements.txt --no-deps`), `npm audit --omit=dev` (2026-12-26)
- **백엔드 (고정 버전):**
  - `eventlet==0.36.1` (`backend/requirements.txt:20`) — CVE-2025-58068 HTTP request smuggling. 운영 워커가 eventlet (`backend/start.sh:7`)
  - `python-socketio==5.8.0` (`backend/requirements.txt:9`) — CVE-2025-61765 pickle RCE(수정 5.14.0). 앱 코드에 `pickle` 사용은 없음. 라이브러리 경로 도달성은 업그레이드 전 재확인
  - `werkzeug==2.3.7` (`backend/requirements.txt:8`) — CVE-2023-46136 multipart DoS 등. Flask 2.3.3과 묶여 있음
  - `flask-cors==4.0.0` (`backend/requirements.txt:5`) — CVE-2024-1681, CVE-2024-6221
  - `PyJWT==2.8.0` (`backend/requirements.txt:26`) — APNs 서명에 사용 (`backend/utils/push_dispatch.py:58-83`). 사용자 세션 토큰은 itsdangerous (`backend/utils/token.py:8-10`)
- **프론트 프로덕션 (`npm audit --omit=dev`):**
  - `frontend`: high 4 (critical 0) — `react-router@6.30.6` (`frontend/package-lock.json:3989-3990`), `socket.io-parser@4.2.4` (`:4213-4214`), `engine.io-client` nested `ws@8.17.1` (`:3011-3012`), `es-toolkit@1.52.0` (`:3106-3107`)
  - `burnfat`: high 3 — `react-router@6.30.3` (`burnfat/package-lock.json:4234-4235`), `es-toolkit@1.44.0` (`:3092-3093`), `ws@8.19.0` (`:6176-6177`)
  - `mobile`: critical 2 — `@capacitor/android@7.6.2`, `@capacitor/ios@7.6.2` (`mobile/package-lock.json:26-27`, `:86-87`) GHSA-rvm3-566m-v7fv
- **개발 전용(프로덕션 번들 제외, 그래도 기록):** `vite`/`vitest`/`tinypool` critical. `frontend` lock `vite@6.4.3` (`frontend/package-lock.json:4593-4595`), `vitest@2.1.9` (`:5304-5306`). `burnfat` `vite@6.4.1` (`burnfat/package-lock.json:4889-4890`)
- **pip-audit 합계:** 19개 핀 중 10개 패키지, 고유 권고 다수(중복 행 포함 64). 전체 목록은 CI `sca-audit` 로그.
- **이번 PR에서 올리지 않은 이유:** Flask/Werkzeug/SocketIO/Capacitor 업은 런타임·스토어 빌드 검증이 필요하고 소유자 승인 대상이다.

### 5.2 Medium

#### M1. 디버그용 비밀번호 재설정 상태 API가 인증 없이 열려 있다
- **OWASP:** A01, A05, API5, API9 · **CWE-200**, CWE-203
- **근거:** `backend/routes/password_reset.py:194-228` — `/api/password-reset/check-status` 가 이메일만으로 `user_id` 와 최근 재설정 메타데이터를 반환. 주석에 “디버깅용”. 프론트 호출 0건.
- **영향:** 가입 여부 확인, 재설정 진행 상태 노출

#### M2. 회원가입 비밀번호 최소 6자
- **OWASP:** A07, API2 · **CWE-521**
- **근거:** `backend/utils/validators.py:18-19`. 재설정은 8자 (`backend/routes/password_reset.py:136-137`)로 불일치.

#### M3. `/api/health` 가 예외 문자열을 반환한다
- **OWASP:** A05 · **CWE-209**
- **근거:** `backend/app.py:199-204`

#### M4. 보안 헤더가 앱/호스팅 설정에 없다
- **OWASP:** A05 · **CWE-693**, CWE-1021
- **근거:** `frontend/index.html`, `burnfat/index.html`, `frontend/vercel.json`, `burnfat/vercel.json` 에 CSP / `X-Frame-Options` / HSTS 없음. Flask `after_request` (`backend/app.py:164-167`) 는 접근 로그만 기록.

#### M5. 웹 access token 이 localStorage 에 있다
- **OWASP:** A07 · **CWE-922**
- **근거:** `frontend/src/lib/tokenStore.ts:28-42`. 네이티브는 Capacitor Preferences. XSS가 생기면 토큰 탈취 가능. React 기본 이스케이프는 유지 중.

#### M6. BurnFat AI 디바이스 시크릿 — 바인딩 해시가 없으면 통과
- **OWASP:** API1 · **CWE-639**
- **근거:** `backend/routes/burnfat_ai.py:203-210` — 해당 `participant_id` 에 submissions/weekly_logs/coach_sessions 해시가 하나도 없으면 `True`.
- **영향:** UUID를 아는 호출자가 첫 바인딩 전 구간에 조언 API를 호출할 수 있다. UUID 추측은 어렵고, 이후에는 해시 대조.

#### M7. 인증·설정 상태를 공개 헬스 엔드포인트가 노출한다
- **OWASP:** A05, API8 · **CWE-200**
- **근거:**
  - `backend/routes/burnfat_ai.py:643-659` — supabase/xAI 설정 여부, 모델명
  - `backend/routes/burnfat_coach.py:605-622` — `service_key_role` 포함
  - `backend/routes/recommendations.py:610-617`

#### M8. CI/사전 통제 부족 (이번 PR에서 일부 보완)
- **OWASP:** A08, secrets-scan 예방 통제 · **CWE-798**
- **근거:** `.gitignore:32-34,43-45` 는 `.env` 를 제외. pre-commit 없음. #60 이전에는 보안 CI 없음.

#### M9. Android `allowBackup=true`
- **OWASP:** MASVS는 이번 4플레이 밖이나 모바일 셸에 해당 · **CWE-530**
- **근거:** `mobile/android/app/src/main/AndroidManifest.xml:5`

### 5.3 Low

- 비밀번호 재설정 검증이 미가입 이메일에 404 (`backend/routes/password_reset.py:85-87`) — 요청 단계는 동일 응답 (`:25-30`)
- 회원가입 이메일 요청이 기존 이메일에 409 (`backend/routes/email_verification.py:28-30`)
- 세션 쿠키 `SameSite=None` (`backend/app.py:121-123`). 공식 웹 클라이언트는 쿠키를 보내지 않음 (`frontend/src/utils/api.ts:53`)
- `MotionGuide` 의 `dangerouslySetInnerHTML` (`frontend/src/components/today/MotionGuide.tsx:35`) — 입력은 정적 카탈로그 `frontend/src/data/svg-motions.json` (`frontend/src/lib/catalog.ts:1-3,40-42`)

---

## 6. 이미 완화된 항목

| 항목 | 근거 |
|------|------|
| `?user_id=` / Safari 무서명 헤더 / UA 가장 차단 | `backend/utils/auth.py:1-7`, `backend/tests/test_auth_guards.py:7-43` |
| 디버그 로그인 라우트는 `FLASK_ENV=development` 에서만 등록 | `backend/app.py:341-343`, `backend/routes/debug.py:1`, 테스트 `test_auth_guards.py:14-16`. 운영 `railway.toml:16` 은 `FLASK_ENV=production` |
| `/api/burnfat/ai/debug` 는 development 에서만 동작 | `backend/routes/burnfat_ai.py:662-666` |
| 운영 `SECRET_KEY` 필수 | `backend/app.py:95-97` |
| CORS 허용 목록, 운영에서 localhost 제외 | `backend/cors_origins.py:22-38,74-106`, `backend/app.py:133-148` |
| 비밀번호 Werkzeug 해시 | `backend/models/user.py:19-25` |
| 재설정 코드 `secrets.randbelow` | `backend/models/password_reset.py:30-32` |
| 기록/목표/알림/푸시 토큰 소유권 검사 | `backend/routes/workout_records.py:157-163,206-212`, `goals.py:126-132`, `notifications.py:47-50`, `push.py:80-82` |
| Live WOD 방장 토큰 상수시간 비교, 쿼리스트링 거부 | `backend/live_wod/auth.py:21-27,50-52` |
| Socket.IO 연결 시 토큰 검증, 본인 방만 join | `backend/app.py:360-387` |
| BurnFat 이미지 서명은 방 코드+경로 검사 | `backend/routes/burnfat_images.py:1-21` |
| 마켓플레이스 참여자 API 기본 410 | `backend/routes/programs.py:25-36,490-495` |
| SQL은 ORM/바인드. 앱 라우트에서 사용자 입력 SQL 결합 없음 | `backend/routes/*.py` |
| 현재 트리·468 커밋 히스토리에서 고신뢰 시크릿 패턴 0건 | 예제 키/플레이스홀더만 존재 (`backend/env.example:5-6,49`, `burnfat/.env.test:6`). 로컬 개발 문서의 `localhost` DB URL(`crossfit_password`)은 운영 비밀이 아니며 CI 스캐너가 localhost 호스트를 제외한다 (`LOCAL_POSTGRES_GUIDE.md:48`) |
| 워크플로 토큰을 로그에 남기지 않음 | `vercel-deploy.yml` 은 `${{ secrets.VERCEL_TOKEN }}` 참조만 사용 |

---

## 7. 운영·인프라 (코드 밖, 소유자 확인)

이번 감사는 저장소만 봤다. 아래는 프로덕션에서 별도 확인이 필요하다.

- Supabase에 `20261006000002_lockdown_room_reads.sql` / `20261006000003_inbody_storage_narrowing.sql` 적용 여부
- Railway/Vercel 응답의 실제 보안 헤더·TLS
- Dependabot alerts / security updates 저장소 설정 (#60에서 범위 밖으로 명시)
- 브랜치 보호
- Sprint 0 핸드오프의 테스트 계정 비밀번호 교체 여부 (`docs/SPRINT0_WODYBODY_HANDOFF.md:26`)
- APNs `.p8` / FCM JSON 이 저장소가 아닌 환경변수에만 있는지

---

## 8. 이번 후속 조치

Draft PR에서 수행:

1. 본 보고서
2. `.github/PULL_REQUEST_TEMPLATE.md` — 4플레이 게이트
3. `.github/workflows/security.yml` — `permissions: contents: read`, `actions/checkout@v4`, `setup-python@v5`, `setup-node@v4`
   - `secrets-scan`: 단위 테스트 후 추적 파일 스캔, 실제 유출 시 실패
   - `sca-audit`: 결과 보고만. 기존 권고와 advisory DB 변동으로 PR을 깨지 않음

하지 않은 것 (승인 필요):

- H1 속도 제한·OTP 잠금
- M1 `check-status` 제거 또는 운영 비활성
- M2 비밀번호 정책 상향
- H2 의존성 업그레이드
- 보안 헤더를 Vercel/Flask에 추가
- 프로덕션 설정·DB·배포

---

## 9. 검증 메모

- 플레이 원문 4종 도달 (웹 플레이 파일명만 다름)
- `main` SHA `8be29d7` 기준
- 시크릿: 현재 트리 + `git log --all -p` 고신뢰 패턴
- SCA: pip-audit, npm audit
- 앱 동작 변경 없음. 기존 테스트는 회귀 확인용
