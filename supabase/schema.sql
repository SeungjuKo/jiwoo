-- 설월여고 과외 숙제 & 체크리스트 웹앱 Supabase 테이블 스키마
-- Supabase 대시보드 > SQL Editor에 그대로 붙여넣고 Run 하세요.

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
  memo text default ''
);

-- RLS 활성화 및 과외 앱용 읽기/쓰기 정책
alter table public.homeworks enable row level security;
alter table public.submissions enable row level security;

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

-- 실시간 동기화(Realtime) 활성화
alter publication supabase_realtime add table public.homeworks;
alter publication supabase_realtime add table public.submissions;
