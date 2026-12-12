-- الملاذ الآمن — تكييف قاعدة البيانات الحالية (لا يحذف أي جدول ولا بيانات)

-- 1) رقم الحساب المجهول: العمود account_number هو identity أصلاً (يتزايد تلقائياً)
--    نتأكد فقط أن العداد لا يعطي رقماً مستعملاً من قبل
do $$
declare seq text; lv bigint; called boolean; mx bigint;
begin
  seq := pg_get_serial_sequence('public.profiles', 'account_number');
  if seq is not null then
    execute format('select last_value, is_called from %s', seq) into lv, called;
    mx := coalesce((select max(account_number) from public.profiles), 0);
    if mx >= (case when called then lv + 1 else lv end) then
      perform setval(seq, mx, true);
    end if;
  end if;
end $$;

-- 2) إنشاء الملف الشخصي تلقائياً عند أي حساب جديد
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3) الكاتب يؤخذ من الجلسة تلقائياً
alter table public.stories       alter column author_id set default auth.uid();
alter table public.comments      alter column author_id set default auth.uid();
alter table public.reports       alter column author_id set default auth.uid();
alter table public.user_problems alter column author_id set default auth.uid();
alter table public.drafts        alter column author_id set default auth.uid();

-- ملء رقم الحساب في القصص والتعليقات القديمة إن كان فارغاً
update public.stories  s set account_number = p.account_number from public.profiles p where p.id = s.author_id and s.account_number is null;
update public.comments c set account_number = p.account_number from public.profiles p where p.id = c.author_id and c.account_number is null;

-- 4) حراس: رقم الكاتب لا يُزوَّر، وحدود الطول، وردود من مستوى واحد
create or replace function public.stories_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare n bigint;
begin
  if char_length(btrim(new.content)) = 0 or char_length(new.content) > 20000 or char_length(new.title) > 200 then
    raise exception 'invalid story text' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    select account_number into n from public.profiles where id = auth.uid();
    if n is null then raise exception 'no profile' using errcode = '42501'; end if;
    new.account_number := n;
  else
    new.author_id := old.author_id;
    new.account_number := old.account_number;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists stories_guard on public.stories;
create trigger stories_guard before insert or update on public.stories
  for each row execute function public.stories_guard();

create or replace function public.comments_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare n bigint; p public.comments;
begin
  if char_length(btrim(new.content)) = 0 or char_length(new.content) > 5000 then
    raise exception 'invalid comment text' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    select account_number into n from public.profiles where id = auth.uid();
    if n is null then raise exception 'no profile' using errcode = '42501'; end if;
    new.account_number := n;
    if new.parent_id is not null then
      select * into p from public.comments where id = new.parent_id;
      if p.id is null or p.story_id <> new.story_id or p.parent_id is not null then
        raise exception 'invalid parent' using errcode = 'P0002';
      end if;
    end if;
  else
    new.author_id := old.author_id;
    new.account_number := old.account_number;
    new.created_at := old.created_at;
    new.story_id := old.story_id;
    new.parent_id := old.parent_id;
  end if;
  return new;
end $$;
drop trigger if exists comments_guard on public.comments;
create trigger comments_guard before insert or update on public.comments
  for each row execute function public.comments_guard();

-- 5) البلاغات: لا تكرار، والهدف يجب أن يكون موجوداً
do $$
begin
  create unique index if not exists reports_author_target_idx on public.reports (author_id, target_id);
exception when unique_violation then
  raise notice 'يوجد في reports بلاغات مكررة قديمة، لذلك تم تخطي الفهرس الفريد (لم يُحذف أي شيء).';
end $$;
create or replace function public.reports_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.target_type = 'story' and not exists (select 1 from public.stories where id = new.target_id) then
    raise exception 'target not found' using errcode = 'P0002';
  end if;
  if new.target_type = 'comment' and not exists (select 1 from public.comments where id = new.target_id) then
    raise exception 'target not found' using errcode = 'P0002';
  end if;
  return new;
end $$;
drop trigger if exists reports_guard on public.reports;
create trigger reports_guard before insert on public.reports
  for each row execute function public.reports_guard();

-- 6) فهارس + عرض خفيف لقائمة القصص
create index if not exists stories_created_idx on public.stories (created_at desc);
create index if not exists stories_category_created_idx on public.stories (category, created_at desc);
create index if not exists comments_story_idx on public.comments (story_id, created_at);

create or replace view public.story_cards with (security_invoker = true) as
select s.id, s.author_id, s.account_number as author_num, s.category as cat, s.title,
       left(s.content, 300) as preview, s.created_at,
       (select count(*) from public.comments c where c.story_id = s.id and c.parent_id is null) as comment_count
from public.stories s
where s.is_published = true;

-- 7) صلاحيات الجداول (RLS الموجود عندك يبقى كما هو)
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.stories, public.comments to authenticated;
grant select, insert on public.reports to authenticated;
grant insert on public.user_problems to authenticated;
grant select on public.story_cards to authenticated;
