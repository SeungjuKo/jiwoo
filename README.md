# 과외 숙제 전송 & 학습 체크리스트 웹앱

학생과 과외 선생님을 위한 **과목별 오늘의 숙제 전송 및 자가 점검 체크리스트** 웹앱입니다.  
별도의 백엔드 서버 없이 **Vite + React + Supabase**로 구성되어 있어 GitHub에 올린 뒤 Vercel로 바로 배포할 수 있습니다.

## 주요 기능
- **간편 아이디/비밀번호 로그인**: 이메일 인증 없이 아이디와 비밀번호로 가입·로그인합니다. (`Supabase Auth` + 역할별 `RLS` 보안 적용, 별명을 바꿔도 기록 유지)
- **교사 전용 관리 페이지**: `profiles.role = 'teacher'` 계정에서만 노출되며 제출 내역 확인·답변·읽음 표시, 학생별 숙제 배정·수정·삭제, 학생별 현황 및 주간 리포트, 과목별 체크리스트 편집, 다음 수업 D-Day 설정을 지원합니다.
- **5대 영역 과목 대시보드 & 다음 수업 D-Day**: 과목별 숙제 현황, 체크리스트 달성률, 최근 7일 연속 학습일·완료율 그래프, 다음 수업 D-Day 배너를 한눈에 확인합니다.
- **풀이·질문 사진 첨부 & 제출 기록 히스토리**: 질문 메모에 최대 2장의 풀이 사진을 자동 압축해 첨부할 수 있으며, 학생도 본인의 과거 제출 기록과 선생님 답변을 언제든 다시 볼 수 있습니다.
- **별표(★) · 세모(△) 문제 트래커 & 주간 학습 리포트**: 질문할 문제와 다시 풀 문제를 사진과 함께 교재·페이지별로 관리하고, 공부 타이머 기록 및 교사 수업 일지가 포함된 최근 7일 학습 리포트를 인쇄(PDF)하거나 요약 텍스트로 복사할 수 있습니다.
- **야간 학습 편의 & 성능 최적화**: 새벽 4시 학습 하루 기준(자정 초기화 방지), 다크 모드(시스템 자동 연동 + 수동 전환), 비밀번호 변경, 학생별 다음 수업 D-Day, 자주 쓰는 숙제 템플릿, 아이폰/아이패드 반응형 하단 탭바 및 `React.lazy` 코드 스플리팅을 지원합니다.
- **수학영역 3단계 숙제 & 체크리스트 + 랜덤 칭찬 애니메이션**: 기존 수학 3단계 체크리스트와 9가지 랜덤 칭찬 배너, 전송 완료 화면, 오프라인 폴백·재전송, PWA 설치를 모두 지원합니다.

---

## 개발 및 검증 스크립트
```bash
npm install
npm run dev      # 로컬 개발 서버
npm run lint     # ESLint 검사
npm test         # Vitest 단위 테스트
npm run build    # 프로덕션 빌드
```

---

## Supabase 연결 방법 (5분 설정)
1. [Supabase](https://supabase.com)에서 새 프로젝트를 생성합니다.
2. **Authentication → Providers → Email**에서 **Confirm email**을 **OFF**로 끄고 저장합니다. (이메일 인증 없이 아이디·비밀번호로 바로 가입/로그인하기 위함)
3. 좌측 메뉴 **SQL Editor**로 이동해 `supabase/schema.sql` 파일 내용을 그대로 붙여넣고 **Run**을 누릅니다.
4. 앱에서 선생님 아이디로 회원가입한 뒤, Supabase **SQL Editor**에서 아래 쿼리를 1회 실행해 교사 권한을 부여합니다.
   ```sql
   update public.profiles set role = 'teacher' where username = '선생님아이디';
   ```
5. 좌측 메뉴 **Project Settings → API**에서 아래 2개 값을 복사합니다.
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public` key → `VITE_SUPABASE_ANON_KEY`
4. 로컬 테스트 시 프로젝트 루트에 `.env.local` 파일을 만들고 위 값을 입력합니다. (`.env.example` 참고)
   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

## 로컬 실행 방법
```bash
npm install
npm run dev
```

## GitHub → Vercel 배포 방법
1. 이 폴더를 GitHub 새 저장소(Repository)에 Push합니다. (`.env.local`은 `.gitignore`에 포함되어 올라가지 않습니다.)
2. [Vercel](https://vercel.com)에서 **Add New Project**로 GitHub 저장소를 선택합니다.
3. **Environment Variables** 항목에 `VITE_SUPABASE_URL`과 `VITE_SUPABASE_ANON_KEY`를 추가합니다.
4. **Deploy**를 누르면 배포가 완료됩니다.

## Supabase 스키마 자동 반영 (GitHub Actions)
`supabase/schema.sql`이 변경되어 `main` 브랜치에 푸시되면 GitHub Actions(`.github/workflows/supabase-schema.yml`)가 자동으로 Supabase DB에 SQL을 실행합니다.

최초 1회 GitHub 저장소 **Settings → Secrets and variables → Actions → New repository secret**에 아래 2개를 등록해 주세요.
1. `SUPABASE_ACCESS_TOKEN`: [Supabase Account Tokens](https://supabase.com/dashboard/account/tokens)에서 발급한 Personal Access Token (`sbp_...`)
2. `SUPABASE_PROJECT_REF`: Supabase 대시보드 **Project Settings → General → Reference ID** (프로젝트 URL `https://<이 부분>.supabase.co`)
