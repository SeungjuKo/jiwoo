-- 설월여고 과외 숙제 & 체크리스트 웹앱 Supabase 통합 스키마 (Auth + RLS + Storage)
-- Supabase 대시보드 > SQL Editor에 전체 붙여넣고 Run 하세요.
-- 1) Authentication > Providers > Email에서 "Confirm email"을 끄면 이메일 인증 없이 아이디/비밀번호로 바로 가입·로그인됩니다.
-- 2) 선생님 계정 회원가입 후 맨 아래 주석의 UPDATE 문으로 role = 'teacher'를 부여하세요.

-- ============================================================================
-- 1. 사용자 프로필 & 권한
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  name text not null,
  nickname text not null,
  avatar_url text default '',
  role text not null default 'student' check (role in ('student', 'teacher')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.profiles add column if not exists avatar_url text default '';

create or replace function public.is_teacher()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'teacher'
  );
$$;

-- ============================================================================
-- 2. 숙제 · 진행 상태 · 체크리스트 · 제출 내역
-- ============================================================================
create table if not exists public.homeworks (
  id text primary key,
  subject text not null,
  date text not null,
  category text default '',
  title text not null,
  description text default '',
  done boolean default false,
  target_student_id text,
  created_at timestamptz default now()
);

alter table public.homeworks add column if not exists target_student_id text;

create table if not exists public.submissions (
  id text primary key,
  submitted_at timestamptz default now(),
  date text not null,
  student_id text,
  student_name text not null,
  student_nickname text not null,
  subject_id text not null,
  subject_name text not null,
  homework_done_count integer default 0,
  homework_total_count integer default 0,
  homeworks jsonb default '[]'::jsonb,
  checklist_summary jsonb default '[]'::jsonb,
  memo text default '',
  photos jsonb default '[]'::jsonb,
  teacher_reply text default '',
  teacher_replied_at timestamptz,
  read_at timestamptz
);

alter table public.submissions add column if not exists student_id text;
alter table public.submissions add column if not exists photos jsonb default '[]'::jsonb;
alter table public.submissions add column if not exists teacher_photos jsonb default '[]'::jsonb;
alter table public.submissions add column if not exists study_minutes integer default 0;
alter table public.submissions add column if not exists teacher_reply text default '';
alter table public.submissions add column if not exists teacher_replied_at timestamptz;
alter table public.submissions add column if not exists read_at timestamptz;

create table if not exists public.homework_progress (
  id text primary key,
  homework_id text not null references public.homeworks(id) on delete cascade,
  student_key text not null,
  student_name text not null,
  student_nickname text not null,
  done boolean default false,
  updated_at timestamptz default now()
);

create index if not exists idx_homework_progress_student
  on public.homework_progress (student_key);

create table if not exists public.student_states (
  id text primary key,
  student_name text not null,
  student_nickname text not null,
  checklists jsonb default '{}'::jsonb,
  memos jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

-- ============================================================================
-- 3. 별표(질문) · 세모(오답) 문제 트래커
-- ============================================================================
create table if not exists public.problem_logs (
  id text primary key,
  student_id text not null,
  student_name text not null,
  student_nickname text not null,
  subject_id text not null,
  book text default '',
  location text not null,
  mark text not null check (mark in ('star', 'triangle')),
  note text default '',
  photos jsonb default '[]'::jsonb,
  resolved boolean default false,
  created_at timestamptz default now(),
  resolved_at timestamptz
);

alter table public.problem_logs add column if not exists photos jsonb default '[]'::jsonb;

create index if not exists idx_problem_logs_student
  on public.problem_logs (student_id);

-- ============================================================================
-- 3-2. 수업 진도표 & 수업 일지 (교사 기록)
-- ============================================================================
create table if not exists public.lesson_logs (
  id text primary key,
  date text not null,
  student_id text,
  student_name text not null,
  student_nickname text not null,
  subject_id text not null,
  progress_text text not null,
  understanding text default '중',
  feedback text default '',
  next_goal text default '',
  created_at timestamptz default now()
);

create index if not exists idx_lesson_logs_student
  on public.lesson_logs (student_id);

-- ============================================================================
-- 3-3. 시험 D-Day · 내신/모의고사 성적 기록
-- ============================================================================
create table if not exists public.exam_records (
  id text primary key,
  student_id text not null,
  student_name text not null,
  student_nickname text not null,
  title text not null,
  exam_type text default '내신',
  date text not null,
  subject_id text default '',
  score numeric,
  grade integer,
  note text default '',
  created_at timestamptz default now()
);

create index if not exists idx_exam_records_student
  on public.exam_records (student_id);

-- ============================================================================
-- 3-4. 학부모 공유용 읽기 전용 주간 리포트 스냅샷
-- ============================================================================
create table if not exists public.shared_reports (
  id text primary key,
  student_id text not null,
  student_name text not null,
  student_nickname text not null,
  payload jsonb not null,
  created_at timestamptz default now()
);

-- ============================================================================
-- 3-5. Web Push 구독 저장소
-- ============================================================================
create table if not exists public.push_subscriptions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription jsonb not null,
  created_at timestamptz default now()
);

-- ============================================================================
-- 4. 과목별 커스텀 체크리스트 & 앱 설정(다음 수업 일정)
-- ============================================================================
create table if not exists public.custom_checklists (
  subject_id text primary key,
  groups jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists public.app_settings (
  id text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);

-- ============================================================================
-- 5. RLS (Row Level Security) 역할별 보안 정책
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.homeworks enable row level security;
alter table public.submissions enable row level security;
alter table public.homework_progress enable row level security;
alter table public.student_states enable row level security;
alter table public.problem_logs enable row level security;
alter table public.lesson_logs enable row level security;
alter table public.exam_records enable row level security;
alter table public.shared_reports enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.custom_checklists enable row level security;
alter table public.app_settings enable row level security;

-- 기존 전체 허용 정책 제거
drop policy if exists "Allow all homeworks" on public.homeworks;
drop policy if exists "Allow all submissions" on public.submissions;
drop policy if exists "Allow all homework_progress" on public.homework_progress;
drop policy if exists "Allow all student_states" on public.student_states;

-- profiles
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_teacher());

drop policy if exists "profiles_insert" on public.profiles;
create policy "profiles_insert" on public.profiles
  for insert to authenticated
  with check (id = auth.uid() and role = 'student');

drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_teacher())
  with check (
    (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()))
    or public.is_teacher()
  );

-- homeworks: 교사만 작성/수정/삭제, 학생은 전체 또는 본인 대상 숙제만 조회
drop policy if exists "homeworks_select" on public.homeworks;
create policy "homeworks_select" on public.homeworks
  for select to authenticated
  using (
    public.is_teacher()
    or target_student_id is null
    or target_student_id = ''
    or target_student_id = auth.uid()::text
  );

drop policy if exists "homeworks_teacher_write" on public.homeworks;
create policy "homeworks_teacher_write" on public.homeworks
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

-- submissions: 학생은 본인 제출 조회/작성, 교사는 전체 조회/수정(답변·읽음)/삭제
drop policy if exists "submissions_select" on public.submissions;
create policy "submissions_select" on public.submissions
  for select to authenticated
  using (public.is_teacher() or student_id = auth.uid()::text);

drop policy if exists "submissions_insert" on public.submissions;
create policy "submissions_insert" on public.submissions
  for insert to authenticated
  with check (public.is_teacher() or student_id = auth.uid()::text);

drop policy if exists "submissions_teacher_update" on public.submissions;
create policy "submissions_teacher_update" on public.submissions
  for update to authenticated
  using (public.is_teacher() or student_id = auth.uid()::text)
  with check (public.is_teacher() or student_id = auth.uid()::text);

drop policy if exists "submissions_teacher_delete" on public.submissions;
create policy "submissions_teacher_delete" on public.submissions
  for delete to authenticated
  using (public.is_teacher());

-- homework_progress: 학생 본인 읽기/쓰기, 교사 전체 조회
drop policy if exists "homework_progress_select" on public.homework_progress;
create policy "homework_progress_select" on public.homework_progress
  for select to authenticated
  using (public.is_teacher() or student_key = auth.uid()::text);

drop policy if exists "homework_progress_write" on public.homework_progress;
create policy "homework_progress_write" on public.homework_progress
  for all to authenticated
  using (public.is_teacher() or student_key = auth.uid()::text)
  with check (public.is_teacher() or student_key = auth.uid()::text);

-- student_states: 본인 읽기/쓰기, 교사 전체 조회
drop policy if exists "student_states_select" on public.student_states;
create policy "student_states_select" on public.student_states
  for select to authenticated
  using (public.is_teacher() or id = auth.uid()::text);

drop policy if exists "student_states_write" on public.student_states;
create policy "student_states_write" on public.student_states
  for all to authenticated
  using (public.is_teacher() or id = auth.uid()::text)
  with check (public.is_teacher() or id = auth.uid()::text);

-- problem_logs: 본인 읽기/쓰기, 교사 전체 읽기/수정/삭제
drop policy if exists "problem_logs_select" on public.problem_logs;
create policy "problem_logs_select" on public.problem_logs
  for select to authenticated
  using (public.is_teacher() or student_id = auth.uid()::text);

drop policy if exists "problem_logs_write" on public.problem_logs;
create policy "problem_logs_write" on public.problem_logs
  for all to authenticated
  using (public.is_teacher() or student_id = auth.uid()::text)
  with check (public.is_teacher() or student_id = auth.uid()::text);

-- lesson_logs: 교사만 작성/수정/삭제, 학생은 전체 또는 본인 수업 일지만 조회
drop policy if exists "lesson_logs_select" on public.lesson_logs;
create policy "lesson_logs_select" on public.lesson_logs
  for select to authenticated
  using (
    public.is_teacher()
    or student_id is null
    or student_id = ''
    or student_id = auth.uid()::text
  );

drop policy if exists "lesson_logs_teacher_write" on public.lesson_logs;
create policy "lesson_logs_teacher_write" on public.lesson_logs
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

-- exam_records: 본인 읽기/쓰기, 교사 전체 읽기/쓰기
drop policy if exists "exam_records_select" on public.exam_records;
create policy "exam_records_select" on public.exam_records
  for select to authenticated
  using (public.is_teacher() or student_id = auth.uid()::text);

drop policy if exists "exam_records_write" on public.exam_records;
create policy "exam_records_write" on public.exam_records
  for all to authenticated
  using (public.is_teacher() or student_id = auth.uid()::text)
  with check (public.is_teacher() or student_id = auth.uid()::text);

-- shared_reports: 직접 조회는 교사와 본인만 허용하고, 비로그인 링크 열람은 단건 조회 함수로 제공
drop policy if exists "shared_reports_public_select" on public.shared_reports;
drop policy if exists "shared_reports_authenticated_select" on public.shared_reports;
create policy "shared_reports_authenticated_select" on public.shared_reports
  for select to authenticated
  using (public.is_teacher() or student_id = (select auth.uid())::text);

drop policy if exists "shared_reports_write" on public.shared_reports;
create policy "shared_reports_write" on public.shared_reports
  for all to authenticated
  using (public.is_teacher() or student_id = auth.uid()::text)
  with check (public.is_teacher() or student_id = auth.uid()::text);

create or replace function public.get_shared_report(p_id text)
returns table (
  student_name text,
  student_nickname text,
  payload jsonb,
  created_at timestamptz
)
language sql
security definer
stable
set search_path = ''
as $$
  select
    r.student_name,
    r.student_nickname,
    r.payload,
    r.created_at
  from public.shared_reports as r
  where nullif(btrim(p_id), '') is not null
    and r.id = p_id
  limit 1;
$$;

revoke all on function public.get_shared_report(text) from public, anon, authenticated;
grant execute on function public.get_shared_report(text) to anon, authenticated, service_role;

-- push_subscriptions: 본인 구독만 관리
drop policy if exists "push_subscriptions_own" on public.push_subscriptions;
create policy "push_subscriptions_own" on public.push_subscriptions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- custom_checklists & app_settings: 로그인 사용자 모두 조회, 교사만 수정
drop policy if exists "custom_checklists_select" on public.custom_checklists;
create policy "custom_checklists_select" on public.custom_checklists
  for select to authenticated using (true);

drop policy if exists "custom_checklists_write" on public.custom_checklists;
create policy "custom_checklists_write" on public.custom_checklists
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

drop policy if exists "app_settings_select" on public.app_settings;
create policy "app_settings_select" on public.app_settings
  for select to authenticated using (true);

drop policy if exists "app_settings_write" on public.app_settings;
create policy "app_settings_write" on public.app_settings
  for all to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

-- ============================================================================
-- 6. Storage 버킷 (질문/풀이 사진 첨부)
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('question-photos', 'question-photos', true)
on conflict (id) do nothing;

drop policy if exists "question_photos_read" on storage.objects;
create policy "question_photos_read" on storage.objects
  for select to public
  using (bucket_id = 'question-photos');

drop policy if exists "question_photos_upload" on storage.objects;
create policy "question_photos_upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'question-photos');

drop policy if exists "question_photos_delete" on storage.objects;
create policy "question_photos_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'question-photos' and (owner = auth.uid() or public.is_teacher()));

-- ============================================================================
-- 7. 실시간 동기화(Realtime) 활성화
-- ============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'homeworks',
    'submissions',
    'homework_progress',
    'student_states',
    'problem_logs',
    'lesson_logs',
    'exam_records',
    'custom_checklists',
    'app_settings'
  ] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

-- ============================================================================
-- [중요] 선생님 계정 승격 방법
-- 앱에서 선생님 아이디로 회원가입한 뒤 아래 쿼리의 '선생님아이디'만 바꿔 1회 실행하세요.
-- update public.profiles set role = 'teacher' where username = '선생님아이디';
-- ============================================================================
