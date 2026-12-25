-- Things colonies do together: building a lighthouse, and friendly raids between members who both want that.

create table public.projects (
  colony_id uuid primary key references public.colonies (id) on delete cascade,
  -- Finished floors.
  stage smallint not null default 0 check (stage between 0 and 5),
  -- What was given for the next floor.
  given jsonb not null default '{}'
);

create table public.gifts (
  colony_id uuid not null references public.colonies (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  total bigint not null default 0,
  primary key (colony_id, player_id)
);
create index gifts_player_idx on public.gifts (player_id);

create table public.raids (
  id bigint generated always as identity primary key,
  from_id uuid references public.players (id) on delete set null,
  from_name text not null,
  to_id uuid not null references public.players (id) on delete cascade,
  stars smallint check (stars between 0 and 3),
  loot jsonb not null default '{}',
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  seen_at timestamptz
);
create index raids_to_idx on public.raids (to_id, created_at);
create index raids_from_idx on public.raids (from_id, created_at);

-- Nobody is raided who did not ask for it.
alter table public.players add column raids_open boolean not null default false;

alter table public.projects enable row level security;
alter table public.gifts enable row level security;
alter table public.raids enable row level security;
revoke all on public.projects, public.gifts, public.raids from public, anon, authenticated;

create function private.floor_needs(p_stage integer) returns jsonb
language sql immutable set search_path = '' as $$
  select case p_stage
    when 0 then '{"log":400,"plank":300,"stone":300,"fish":200}'
    when 1 then '{"plank":800,"stone":800,"herb":200,"berry":400,"iron":100}'
    when 2 then '{"plank":1500,"stone":1500,"iron":500,"gold":150}'
    when 3 then '{"iron":1000,"gold":500,"crystal":150,"crate":400}'
    when 4 then '{"crystal":600,"crate":1000,"tool":500,"wheel":200}'
  end::jsonb
$$;

create function private.my_colony(me uuid) returns uuid
language sql stable set search_path = '' as $$
  select colony_id from public.members where player_id = me
$$;

-- The lighthouse, raids that wait to be read, and who can be raided.
create function public.colony_more() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := private.player();
  mine uuid := private.my_colony(me);
  floor_now smallint;
begin
  select stage into floor_now from public.projects where colony_id = mine;
  floor_now := coalesce(floor_now, 0);
  return jsonb_build_object(
    'open', (select raids_open from public.players where id = me),
    'project', case when mine is not null then jsonb_build_object(
      'stage', floor_now,
      'needs', private.floor_needs(floor_now),
      'given', coalesce((select given from public.projects where colony_id = mine), '{}'::jsonb),
      'gifts', coalesce((
        select jsonb_agg(jsonb_build_object('name', p.name, 'total', g.total) order by g.total desc)
        from public.gifts g join public.players p on p.id = g.player_id join public.members m on m.player_id = g.player_id and m.colony_id = mine
        where g.colony_id = mine), '[]'::jsonb)) end,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'open', p.raids_open,
        'stars', (select coalesce(sum(r.stars), 0) from public.raids r where r.from_id = p.id and r.finished_at is not null)
          + (select count(*) from public.raids r where r.to_id = p.id and r.stars = 0 and r.finished_at is not null),
        'ready', not exists (select 1 from public.raids r where r.from_id = me and r.to_id = p.id and r.created_at > now() - interval '12 hours')
          and (select count(*) from public.raids r where r.to_id = p.id and r.created_at > now() - interval '1 day') < 3))
      from public.members m join public.players p on p.id = m.player_id where m.colony_id = mine), '[]'::jsonb),
    'raids', coalesce((
      select jsonb_agg(jsonb_build_object('id', w.id, 'from', w.from_name, 'stars', w.stars, 'loot', w.loot) order by w.id)
      from (select * from public.raids where to_id = me and finished_at is not null and seen_at is null order by id limit 20) w), '[]'::jsonb)
  );
end $$;

-- Returns how much was really used. The game gives the rest back.
create function public.give_project(p_good text, p_amount integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.player();
  mine uuid := private.my_colony(me);
  now_at public.projects;
  needs jsonb;
  used integer;
begin
  if mine is null then raise exception 'not_in_colony'; end if;
  insert into public.projects (colony_id) values (mine) on conflict do nothing;
  -- The lock keeps two gifts at once from both counting for the last place.
  select * into now_at from public.projects where colony_id = mine for update;
  needs := private.floor_needs(now_at.stage);
  if needs is null or p_good is null or not needs ? p_good or p_amount is null or p_amount < 1 then return 0; end if;
  used := least(p_amount, (needs ->> p_good)::integer - coalesce((now_at.given ->> p_good)::integer, 0));
  if used <= 0 then return 0; end if;
  now_at.given := now_at.given || jsonb_build_object(p_good, coalesce((now_at.given ->> p_good)::integer, 0) + used);
  if not exists (select 1 from jsonb_each_text(needs) n where coalesce((now_at.given ->> n.key)::integer, 0) < n.value::integer) then
    now_at.stage := now_at.stage + 1;
    now_at.given := '{}';
  end if;
  update public.projects set stage = now_at.stage, given = now_at.given where colony_id = mine;
  insert into public.gifts (colony_id, player_id, total) values (mine, me, used)
  on conflict (colony_id, player_id) do update set total = public.gifts.total + excluded.total;
  return used;
end $$;

create function public.open_raids(p_open boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.players set raids_open = coalesce(p_open, false) where id = private.player();
end $$;

-- Gives the village to raid. One raid on the same friend every 12 hours, and three a day on anybody.
create function public.start_raid(p_to uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.player();
  village text;
  made bigint;
begin
  if p_to is null or p_to = me or not private.same_colony(me, p_to) then raise exception 'not_in_colony'; end if;
  if (select count(*) from public.players where id in (me, p_to) and raids_open) < 2 then raise exception 'raids_closed'; end if;
  perform pg_advisory_xact_lock(hashtextextended('raid' || p_to::text, 0));
  if exists (select 1 from public.raids where from_id = me and to_id = p_to and created_at > now() - interval '12 hours')
    or (select count(*) from public.raids where to_id = p_to and created_at > now() - interval '1 day') >= 3 then raise exception 'raided_enough'; end if;
  select save into village from public.villages where player_id = p_to;
  if village is null then raise exception 'no_village'; end if;
  insert into public.raids (from_id, from_name, to_id) values (me, (select name from public.players where id = me), p_to) returning id into made;
  return jsonb_build_object('id', made, 'save', village);
end $$;

-- Whatever the device says, a friend never loses more than this.
create function public.finish_raid(p_raid bigint, p_stars integer, p_loot jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.player();
  result smallint := least(greatest(coalesce(p_stars, 0), 0), 3);
begin
  if p_loot is null or jsonb_typeof(p_loot) <> 'object' or length(p_loot::text) > 400
    or exists (select 1 from jsonb_each(p_loot) l
      where l.key not in ('log', 'plank', 'stone', 'herb', 'fish', 'berry', 'iron', 'gold', 'crystal', 'crate', 'tool', 'wheel', 'clam', 'pie', 'jam', 'stew')
        or l.value::text !~ '^[0-9]{1,2}$' or l.value::text::integer > 30)
    or (select coalesce(sum(l.value::text::integer), 0) from jsonb_each(p_loot) l where l.value::text ~ '^[0-9]{1,2}$') > 100 then
    raise exception 'bad_raid';
  end if;
  update public.raids set stars = result, loot = case when result = 0 then '{}'::jsonb else p_loot end, finished_at = now()
  where id = p_raid and from_id = me and finished_at is null and created_at > now() - interval '30 minutes';
  if not found then raise exception 'bad_raid'; end if;
end $$;

-- Called after the result is in the saved village.
create function public.saw_raids(p_ids bigint[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.raids set seen_at = now() where to_id = private.player() and id = any (p_ids) and finished_at is not null and seen_at is null;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('colony_more', 'give_project', 'open_raids', 'start_raid', 'finish_raid', 'saw_raids')
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
