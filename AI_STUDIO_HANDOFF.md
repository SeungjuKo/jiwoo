# Google AI Studio 이어 만들기용 인수인계 프롬프트

아래 내용을 복사해 Google AI Studio에 붙여넣고, 맨 아래 `[추가 요청]` 부분만 채워서 이어서 개발하세요.
(함께 첨부할 파일: `prd.md`, `src/App.jsx`, `src/data/checklists.js`, `src/index.css`, `src/lib/supabase.js`)

---

```text
너는 지금부터 아래 Vite + React + Supabase 기반 웹앱을 이어서 개발하는 프론트엔드 개발자야.

[프로젝트 개요]
- 앱 이름: 설월여고 과외 숙제 전송 & 학습 체크리스트 웹앱
- 기술 스택: Vite + React (서버 코드 없음), @supabase/supabase-js, Vercel 배포용
- 주요 파일 구조:
  - src/App.jsx: 온보딩, 학생용 대시보드/상세/체크리스트/제출완료 화면, 교사용 제출확인/숙제전송/완료 화면
  - src/data/checklists.js: 5개 영역(국어·수학·영어·사회탐구·과학탐구) 및 수학 3단계 체크리스트 데이터
  - src/lib/supabase.js: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 기반 Supabase 클라이언트 (미설정 시 localStorage 폴백)
  - src/index.css: 태블릿·노트북(1024px 이상) 최적화 카드형 레이아웃 및 애니메이션 스타일
  - supabase/schema.sql: homeworks, submissions 테이블 스키마

[절대 유지해야 할 규칙]
1. 초기 진입 화면 학교명은 '설월여자고등학교'로 고정한다.
2. 이름 '고승주', 별명 '지우지킴이'로 로그인했을 때만 교사 전용 페이지(제출 내역 확인·숙제 전송)가 보이고, 다른 계정에서는 교사 페이지가 보이지 않아야 한다.
3. 체크 시 뜨는 랜덤 칭찬 애니메이션 9개 문구와 src/data/checklists.js의 수학 체크리스트 항목을 임의로 삭제하거나 축약하지 않는다.
4. Supabase 연동 코드(src/lib/supabase.js)와 localStorage 폴백 로직, 제출/전송 완료 화면 전환 기능을 유지한다.
5. 수정 후에는 변경사항을 반영해 prd.md와 README.md도 함께 업데이트해 준다.

[추가 요청]
여기에 새로 추가하거나 수정하고 싶은 기능을 적어줘!
```
