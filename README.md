# 설월여고 과외 숙제 전송 & 학습 체크리스트 웹앱

설월여자고등학교 학생과 과외 선생님을 위한 **과목별 오늘의 숙제 전송 및 자가 점검 체크리스트** 웹앱입니다.  
별도의 백엔드 서버 없이 **Vite + React + Supabase**로 구성되어 있어 GitHub에 올린 뒤 Vercel로 바로 배포할 수 있습니다.

## 주요 기능
- **고정 온보딩**: 학교는 `설월여자고등학교`로 고정되며, 이름과 별명을 입력해 시작합니다.
- **교사 전용 접근 제어**: 이름 `고승주`, 별명 `지우지킴이`로 로그인했을 때만 교사용 페이지(제출 내역 확인·숙제 전송)가 표시되며, 일반 학생 계정에서는 교사용 페이지가 보이지 않습니다.
- **5대 영역 과목 대시보드**: 국어영역, 수학영역, 영어영역, 사회탐구영역, 과학탐구영역별 숙제 현황과 체크리스트 달성률을 한눈에 확인합니다.
- **수학영역 3단계 숙제 & 체크리스트**:
  - `수학 개념복습` / `첫 문제풀이 (꼼꼼한 문제풀이 및 채점관리(동그라미, 세모, 별표 표시))` / `수업시간에 같이 푼 문제 복습`
  - 체크리스트 항목을 별도 데이터 파일(`src/data/checklists.js`)로 분리해 관리합니다.
- **랜덤 칭찬 애니메이션**: 항목을 체크할 때마다 지정된 9가지 응원 문구 중 하나가 랜덤하게 반짝이는 배너 애니메이션으로 나타납니다.
- **Supabase 실시간 동기화**: 학생이 체크리스트를 제출하면 교사 기기에서 즉시 확인할 수 있으며, 교사가 전송한 숙제도 학생 기기에 실시간으로 반영됩니다. (환경변수 미설정 시 브라우저 `localStorage` 모드로 자동 폴백)

---

## Supabase 연결 방법 (5분 설정)
1. [Supabase](https://supabase.com)에서 새 프로젝트를 생성합니다.
2. 좌측 메뉴 **SQL Editor**로 이동해 `supabase/schema.sql` 파일 내용을 그대로 붙여넣고 **Run**을 누릅니다.
3. 좌측 메뉴 **Project Settings → API**에서 아래 2개 값을 복사합니다.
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
