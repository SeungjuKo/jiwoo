-- 설월여고 과외 숙제 & 체크리스트 웹앱 Supabase 테이블 스키마
-- Supabase 대시보드 > SQL Editor에 그대로 붙여넣고 Run 하세요.
-- 기존 테이블이 있는 경우에도 안전하게 새 컬럼/테이블이 추가됩니다.

create table if not exists public.homeworks (
  id text primary key,
  subject text not null,
  date text not null,
  category text default '',
  title text not null,
  description text default '',
  done boolean default false,
  created_at timestamptz default now()
);

create table if not exists public.submissions (
  id text primary key,
  submitted_at timestamptz default now(),
  date text not null,
  student_name text not null,
  student_nickname text not null,
  subject_id text not null,
  subject_name text not null,
  homework_done_count integer default 0,
  homework_total_count integer default 0,
  homeworks jsonb default '[]'::jsonb,
  checklist_summary jsonb default '[]'::jsonb,
  memo text default '',
  teacher_reply text default '',
  teacher_replied_at timestamptz,
  read_at timestamptz
);

alter table public.submissions add column if not exists teacher_reply text default '';
alter table public.submissions add column if not exists teacher_replied_at timestamptz;
alter table public.submissions add column if not exists read_at timestamptz;

-- 학생별 숙제 완료 상태 (여러 학생이 같은 숙제를 독립적으로 체크)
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

-- 학생별 일일 체크리스트 및 질문 메모 서버 동기화
create table if not exists public.student_states (
  id text primary key,
  student_name text not null,
  student_nickname text not null,
  checklists jsonb default '{}'::jsonb,
  memos jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

-- RLS 활성화 및 과외 앱용 읽기/쓰기 정책
alter table public.homeworks enable row level security;
alter table public.submissions enable row level security;
alter table public.homework_progress enable row level security;
alter table public.student_states enable row level security;

drop policy if exists "Allow all homeworks" on public.homeworks;
create policy "Allow all homeworks"
  on public.homeworks
  for all
  using (true)
  with check (true);

drop policy if exists "Allow all submissions" on public.submissions;
create policy "Allow all submissions"
  on public.submissions
  for all
  using (true)
  with check (true);

drop policy if exists "Allow all homework_progress" on public.homework_progress;
create policy "Allow all homework_progress"
  on public.homework_progress
  for all
  using (true)
  with check (true);

drop policy if exists "Allow all student_states" on public.student_states;
create policy "Allow all student_states"
  on public.student_states
  for all
  using (true)
  with check (true);

-- 실시간 동기화(Realtime) 활성화 (이미 등록된 테이블은 건너뜀)
do $$
declare
  tbl text;
begin
  foreach tbl in array array['homeworks', 'submissions', 'homework_progress', 'student_states'] loop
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
