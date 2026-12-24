-- Навыки и уровни задач, признаки попытки, подсказки, назначения учителя, «свои данные» (N8),
-- флаг active у задач и вопросов тестов.
-- Миграция только добавляет: прежние колонки и строки не меняются и не удаляются.
-- Тексты задач, эталоны, подсказки и объяснения в репозиторий не входят: он публичный.
-- RLS включён, политик нет, права только у service_role (как в остальных таблицах).

-- ---------- задачи ----------
alter table public.tasks
  add column code text unique,
  add column block smallint check (block between 1 and 7),
  add column skill_code text check (skill_code in ('N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7')),
  add column level smallint check (level between 1 and 3),
  -- {"вариант": "код ошибки"} и [{"value": число, "error": "код ошибки"}]: только сервер
  add column option_errors jsonb check (option_errors is null or jsonb_typeof(option_errors) = 'object'),
  add column wrong_values jsonb check (wrong_values is null or jsonb_typeof(wrong_values) = 'array'),
  -- подсказка отдаётся по кнопке, объяснение — только после верного ответа
  add column hint_kk text,
  add column explain_kk text,
  -- {"type": "bar"|"line", "label": колонка, "value": колонка}
  add column chart jsonb check (chart is null or jsonb_typeof(chart) = 'object'),
  add column active boolean not null default true,
  add constraint tasks_skill_level_together check ((skill_code is null) = (level is null));

-- Диаграмма задачи 4 раньше была записана в коде.
update public.tasks set chart = '{"type": "bar", "label": 0, "value": 1}' where order_no = 4;

-- Новые колонки только в конце: иначе create or replace view не сработает.
-- Служебных полей (эталоны, ошибки, подсказка, объяснение) здесь нет.
create or replace view public.tasks_public with (security_invoker = true) as
select id, order_no, skill, dataset_id, statement_kk, answer_type, options,
       code, block, skill_code, level, chart, (hint_kk is not null) as has_hint
from public.tasks
where active;

revoke all on public.tasks_public from anon, authenticated;

-- ---------- подсказки ----------
create table public.hint_views (
  student_id uuid not null references public.students (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  opened_at timestamptz not null default now(),
  primary key (student_id, task_id)
);
create index hint_views_task_id_idx on public.hint_views (task_id);

-- ---------- признаки попытки ----------
alter table public.attempts
  add column first_attempt boolean not null default false,
  add column hint_used boolean not null default false,
  add column retake boolean not null default false,
  add column error_code text;

-- Признаки ставит база, а не приложение: две одновременные попытки не станут обе «первыми».
create function public.attempts_set_flags() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.student_id::text || new.task_id::text, 0));
  new.first_attempt := not exists (
    select 1 from public.attempts a where a.student_id = new.student_id and a.task_id = new.task_id
  );
  new.hint_used := exists (
    select 1 from public.hint_views h where h.student_id = new.student_id and h.task_id = new.task_id
  );
  -- перепрохождение: задача уже была решена верно
  new.retake := exists (
    select 1 from public.attempts a
    where a.student_id = new.student_id and a.task_id = new.task_id and a.is_correct
  );
  return new;
end;
$$;
revoke all on function public.attempts_set_flags() from public, anon, authenticated;

create trigger attempts_set_flags before insert on public.attempts
for each row execute function public.attempts_set_flags();

-- Прежние попытки: те же признаки задним числом.
update public.attempts a set
  first_attempt = not exists (
    select 1 from public.attempts b
    where b.student_id = a.student_id and b.task_id = a.task_id and (b.created_at, b.id) < (a.created_at, a.id)
  ),
  retake = exists (
    select 1 from public.attempts b
    where b.student_id = a.student_id and b.task_id = a.task_id and b.is_correct
      and (b.created_at, b.id) < (a.created_at, a.id)
  );

-- ---------- назначения учителя ----------
-- student_id пустой: назначение всему классу. Личное назначение важнее классного.
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid references public.students (id) on delete cascade,
  skill_code text not null check (skill_code in ('N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7')),
  level smallint not null check (level between 1 and 3),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);
-- Не больше одного действующего назначения на класс и на ученика.
create unique index assignments_one_active_idx
  on public.assignments (class_id, student_id) nulls not distinct
  where cancelled_at is null;
create index assignments_student_id_idx on public.assignments (student_id);

-- ---------- «Менің деректерім» (N8) ----------
create table public.own_projects (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  topic text not null check (topic in ('budget', 'sport', 'other')),
  title text not null check (char_length(title) between 1 and 80),
  question text not null default '' check (char_length(question) <= 300),
  unit text not null default '' check (char_length(unit) <= 20),
  -- [{"label": текст, "value": число}]
  rows jsonb not null default '[]' check (jsonb_typeof(rows) = 'array' and jsonb_array_length(rows) <= 31),
  conclusion text not null default '' check (char_length(conclusion) <= 2000),
  submitted_at timestamptz,
  score smallint check (score between 0 and 2),
  scored_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (score is null or submitted_at is not null)
);
create index own_projects_student_id_idx on public.own_projects (student_id);

-- ---------- вопросы тестов ----------
alter table public.test_questions add column active boolean not null default true;
-- Скрытый вопрос не занимает номер: уникальность только среди действующих.
alter table public.test_questions drop constraint test_questions_test_id_position_key;
create unique index test_questions_active_position_idx
  on public.test_questions (test_id, position) where active;

-- ---------- доступ ----------
alter table public.hint_views enable row level security;
alter table public.assignments enable row level security;
alter table public.own_projects enable row level security;
revoke all on public.hint_views, public.assignments, public.own_projects from anon, authenticated;
grant all on public.hint_views, public.assignments, public.own_projects to service_role;
grant select on public.tasks_public to service_role;
