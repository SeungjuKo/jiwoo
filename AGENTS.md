# AGENTS.md — 과외 학생 관리(숙제 전송·체크리스트) 프로젝트 규칙

> **팀 공통 규칙은 상위 폴더 `웹앱 개발/AGENTS.md`** 에 있다(역할·브랜치·리뷰·비밀 금지·기록). 먼저 읽고 따른다.
> 이 파일은 이 앱만의 규칙이다. 충돌하면 이 파일이 우선. 조직도: http://localhost:8787

## 요약 (상위 파일을 못 읽을 때)
Claude=리드·DB·배포, Codex=기능·리뷰, Antigravity=UI·QA · 브랜치 `claude/`·`codex/`·`ag/` · 카드 하나=PR 하나 · 리뷰는 작성자와 다른 AI · main 직접 푸시 금지(리드 제외) · `.env*` 금지 · DB 스키마 변경은 리드만.

## 이 앱
학생·과외 교사용 숙제 전송·자가 점검 웹앱. Vite + React(JSX) + Supabase(Auth·RLS) + Vercel. 자세한 기능과 설정은 [README.md](README.md).

## 폴더 담당
| 경로 | 주 담당 |
|---|---|
| `src/components/`, `src/index.css` | Antigravity (기능 로직은 Codex) |
| `src/hooks/`, `src/lib/`, `src/constants.js` | Codex (Claude 리뷰) |
| `src/data/` | Claude |
| `supabase/schema.sql`, `supabase/functions/`, `.github/workflows/` | Claude(리드만) |

## 검사
`npm run lint` · `npm test` · `npm run build` 를 끝내기 전에 통과시킨다.

## DB
- 스키마는 `supabase/schema.sql` 한 파일. 바꿀 때는 다시 실행해도 안전하게(`if not exists`·`create or replace`) 쓰고, 운영 반영은 리드가 한다.
