## 요약
<!-- 무엇을, 왜 바꾸는지 한두 문장으로 적어 주세요. -->

## OWASP 보안 게이트
WodyBody는 OWASP Secure Agent Playbook의 아래 4개 플레이를 **부분 채택**합니다.
해당 없으면 체크하고, 해당하면 근거(`file:line`)를 적어 주세요.

### web-security-review (OWASP Top 10 2021)
- [ ] 인증·인가: 새/변경 엔드포인트에 로그인·소유권 검사가 있다 (A01)
- [ ] 비밀값: 키·PIN·토큰·비밀번호를 코드/로그/클라이언트 번들에 넣지 않았다 (A02, A07)
- [ ] 주입/XSS: SQL 문자열 결합, `dangerouslySetInnerHTML`, 미검증 HTML 삽입이 없다 (A03)
- [ ] 설정: 디버그 라우트·상세 오류·과도한 CORS가 운영에 열리지 않는다 (A05)

### api-security-review (OWASP API Top 10 2023)
- [ ] BOLA/IDOR: 객체 ID만으로 다른 사용자 데이터에 접근할 수 없다 (API1)
- [ ] 인증: 로그인·재설정·OTP에 무제한 시도가 가능한 변경이 없다 (API2)
- [ ] 대량 할당/과다 노출: 역할·해시·내부 필드가 요청/응답에 열리지 않는다 (API3)
- [ ] 자원 소비: 로그인·메일·AI·업로드 등 비용 경로에 한도가 있다 (API4)
- [ ] 기능 인가: 관리/디버그/방장 API가 일반 호출에 열려 있지 않다 (API5)

### sca-audit (A06)
- [ ] `frontend/`, `burnfat/`, `mobile/`, `backend/` 의존성 변경 시 lockfile을 함께 갱신했다
- [ ] 새 Critical/High 권고가 있으면 도달성(프로덕션 vs 개발 전용)과 수정 버전을 PR에 적었다

### secrets-scan (CWE-798)
- [ ] `.env`, 키 파일, 서비스 롤 키, 실제 비밀번호를 커밋하지 않았다
- [ ] 예시 파일에는 placeholder만 있다 (`your-`, `example`, `test-anon-key` 등)
- [ ] CI `Security checks` / `secrets-scan` 이 통과했다

## 테스트
- [ ] 관련 단위 테스트 / 타입체크 / 빌드를 실행했다
- [ ] API 계약, 저장 DB 값, 운영 설정을 바꾸는 보안 수정은 별도 승인 항목으로 분리했다

## 배포
- [ ] 이 PR은 메인 머지·프로덕션 배포를 포함하지 않는다 (필요 시 소유자 승인)
