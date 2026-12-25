-- Online play: players, their villages, colonies (clans) and parcels between members.
-- The tables are closed to everybody. The game only uses the functions below, which check who is asking.

create table public.players (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (name ~ '^[[:alnum:]][[:alnum:] ''_-]{0,14}[[:alnum:]]$'),
  created_at timestamptz not null default now()
);

create table public.villages (
  player_id uuid primary key references public.players (id) on delete cascade,
  save text not null check (length(save) <= 500000),
  -- Goes up with every save, so two devices cannot silently overwrite each other.
  revision bigint not null default 1,
  -- What the colony list shows without opening the whole save.
  dam smallint not null default 1,
  animals integer not null default 0,
  nights integer not null default 0,
  alarm text check (alarm in ('cave', 'snow')),
  saved_at timestamptz not null default now()
);

create table public.colonies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '^[[:alnum:]][[:alnum:] ''_-]{0,18}[[:alnum:]]$'),
  code text not null unique,
  created_at timestamptz not null default now()
);

create table public.members (
  player_id uuid primary key references public.players (id) on delete cascade,
  colony_id uuid not null references public.colonies (id) on delete cascade,
  joined_at timestamptz not null default now()
);
create index members_colony_idx on public.members (colony_id);

create table public.parcels (
  id bigint generated always as identity primary key,
  from_id uuid references public.players (id) on delete set null,
  from_name text not null,
  to_id uuid not null references public.players (id) on delete cascade,
  good text,
  amount integer not null default 0,
  guard jsonb,
  created_at timestamptz not null default now(),
  taken_at timestamptz,
  check ((good is null) <> (guard is null))
);
create index parcels_waiting_idx on public.parcels (to_id) where taken_at is null;
create index parcels_sent_idx on public.parcels (from_id, to_id, created_at);

alter table public.players enable row level security;
alter table public.villages enable row level security;
alter table public.colonies enable row level security;
alter table public.members enable row level security;
alter table public.parcels enable row level security;
revoke all on public.players, public.villages, public.colonies, public.members, public.parcels from public, anon, authenticated;

-- Helpers that players cannot call live outside the public schema.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create function private.player() returns uuid
language plpgsql stable set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or not exists (select 1 from public.players where id = me) then
    raise exception 'no_player';
  end if;
  return me;
end $$;

create function private.same_colony(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.members x join public.members y on y.colony_id = x.colony_id
    where x.player_id = a and y.player_id = b
  )
$$;

create function private.new_code() returns text
language sql volatile set search_path = '' as $$
  -- No letters that look alike.
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + get_byte(b, i) % 31, 1), '')
  from (select extensions.gen_random_bytes(8) as b) r, generate_series(0, 7) i
$$;

-- Leaves nothing behind: an empty colony disappears.
create function private.leave(me uuid) returns void
language plpgsql set search_path = '' as $$
declare old uuid;
begin
  delete from public.members where player_id = me returning colony_id into old;
  if old is null then return; end if;
  perform 1 from public.colonies where id = old for update;
  delete from public.colonies c where c.id = old and not exists (select 1 from public.members m where m.colony_id = old);
end $$;

create function public.set_name(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'no_player'; end if;
  insert into public.players (id, name) values ((select auth.uid()), trim(p_name))
  on conflict (id) do update set name = excluded.name;
end $$;

-- Everything the colony screen needs in one go.
create function public.overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'no_player'; end if;
  return jsonb_build_object(
    'name', (select name from public.players where id = me),
    'revision', coalesce((select revision from public.villages where player_id = me), 0),
    'colony', (
      select jsonb_build_object('name', c.name, 'code', c.code, 'members', (
        select jsonb_agg(jsonb_build_object(
          'id', p.id, 'name', p.name, 'me', p.id = me, 'dam', v.dam, 'animals', v.animals,
          'nights', v.nights, 'alarm', v.alarm, 'seen', extract(epoch from v.saved_at) * 1000
        ) order by m.joined_at)
        from public.members m join public.players p on p.id = m.player_id left join public.villages v on v.player_id = p.id
        where m.colony_id = c.id))
      from public.colonies c join public.members mine on mine.colony_id = c.id where mine.player_id = me),
    'parcels', coalesce((
      select jsonb_agg(jsonb_build_object('id', w.id, 'from', w.from_name, 'good', w.good, 'amount', w.amount, 'guard', w.guard) order by w.id)
      from (select * from public.parcels where to_id = me and taken_at is null order by id limit 50) w), '[]'::jsonb)
  );
end $$;

create function public.load_village() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('save', save, 'revision', revision) from public.villages where player_id = (select auth.uid())
$$;

-- Returns the new revision, or null when another device saved in the meantime.
create function public.save_village(p_save text, p_revision bigint, p_dam integer, p_animals integer, p_nights integer, p_alarm text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.player();
  result bigint;
begin
  if p_save is null or left(p_save, 1) <> '{' then raise exception 'bad_save'; end if;
  if p_revision = 0 then
    insert into public.villages (player_id, save, dam, animals, nights, alarm)
    values (me, p_save, least(greatest(p_dam, 1), 99), least(greatest(p_animals, 0), 9999), least(greatest(p_nights, 0), 99999), p_alarm)
    on conflict (player_id) do nothing returning revision into result;
  else
    update public.villages set save = p_save, revision = revision + 1, saved_at = now(), alarm = p_alarm,
      dam = least(greatest(p_dam, 1), 99), animals = least(greatest(p_animals, 0), 9999), nights = least(greatest(p_nights, 0), 99999)
    where player_id = me and revision = p_revision returning revision into result;
  end if;
  return result;
end $$;

create function public.found_colony(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.player();
  made uuid;
begin
  perform private.leave(me);
  insert into public.colonies (name, code) values (trim(p_name), private.new_code()) returning id into made;
  insert into public.members (player_id, colony_id) values (me, made);
end $$;

create function public.join_colony(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.player();
  target uuid;
begin
  -- The lock keeps two people from taking the last place together.
  select id into target from public.colonies where code = upper(regexp_replace(p_code, '[^[:alnum:]]', '', 'g')) for update;
  if target is null then raise exception 'no_colony'; end if;
  if exists (select 1 from public.members where player_id = me and colony_id = target) then return; end if;
  if (select count(*) from public.members where colony_id = target) >= 20 then raise exception 'colony_full'; end if;
  perform private.leave(me);
  insert into public.members (player_id, colony_id) values (me, target);
end $$;

create function public.leave_colony() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.leave(private.player());
end $$;

create function public.visit(p_player uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.same_colony(private.player(), p_player) then raise exception 'not_in_colony'; end if;
  return (select save from public.villages where player_id = p_player);
end $$;

-- Goods or a guard for somebody in the same colony. Limits per day keep it a gift, not a pipeline.
create function public.send_parcel(p_to uuid, p_good text, p_amount integer, p_guard jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.player();
  most integer;
begin
  if p_to = me or not private.same_colony(me, p_to) then raise exception 'not_in_colony'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  if p_guard is not null then
    if p_good is not null or jsonb_typeof(p_guard) <> 'object' or length(p_guard::text) > 300 then raise exception 'bad_parcel'; end if;
    if (select count(*) from public.parcels where from_id = me and to_id = p_to and guard is not null and created_at > now() - interval '1 day') >= 2 then
      raise exception 'enough_today';
    end if;
  else
    most := case when p_good in ('log', 'plank', 'stone', 'herb', 'fish', 'berry', 'clam') then 20
      when p_good = 'iron' then 10 when p_good = 'gold' then 5 when p_good = 'crystal' then 3
      when p_good in ('pie', 'jam', 'stew') then 1 end;
    if most is null or p_amount is null or p_amount < 1 or p_amount > most then raise exception 'bad_parcel'; end if;
    if (select count(*) from public.parcels where from_id = me and to_id = p_to and guard is null and created_at > now() - interval '1 day') >= 5 then
      raise exception 'enough_today';
    end if;
  end if;
  insert into public.parcels (from_id, from_name, to_id, good, amount, guard)
  values (me, (select name from public.players where id = me), p_to, p_good, coalesce(p_amount, 0), p_guard);
end $$;

-- Called after the parcels are in the saved village, so nothing gets lost on the way.
create function public.took_parcels(p_ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.parcels set taken_at = now() where to_id = private.player() and id = any (p_ids) and taken_at is null;
end $$;

create function public.delete_me() returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then raise exception 'no_player'; end if;
  perform private.leave(me);
  delete from auth.users where id = me;
end $$;

-- Every new function can be called by anybody until this is taken away.
revoke execute on all functions in schema private from public, anon, authenticated;
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('set_name', 'overview', 'load_village', 'save_village', 'found_colony', 'join_colony', 'leave_colony', 'visit', 'send_parcel', 'took_parcels', 'delete_me')
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
