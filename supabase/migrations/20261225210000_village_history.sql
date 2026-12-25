-- Earlier versions of every village, so that progress can be restored when something goes wrong.
-- Only for repairs by hand: no function gives players access.

create table public.village_history (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.players (id) on delete cascade,
  revision bigint not null,
  save text not null,
  dam smallint not null,
  animals integer not null,
  nights integer not null,
  saved_at timestamptz not null,
  kept_at timestamptz not null default now()
);
create index village_history_player_idx on public.village_history (player_id, kept_at desc);
alter table public.village_history enable row level security;
revoke all on public.village_history from public, anon, authenticated;

-- Keeps a version every ten minutes of play, and always when a village suddenly gets smaller.
create function private.keep_village() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.dam < old.dam or new.nights < old.nights or new.animals < old.animals - 2 or not exists (
    select 1 from public.village_history h where h.player_id = old.player_id and h.kept_at > now() - interval '10 minutes') then
    insert into public.village_history (player_id, revision, save, dam, animals, nights, saved_at)
    values (old.player_id, old.revision, old.save, old.dam, old.animals, old.nights, old.saved_at);
    -- The last forty, and the last one of each of the past thirty days.
    delete from public.village_history h where h.player_id = old.player_id
      and h.id not in (select k.id from public.village_history k where k.player_id = old.player_id order by k.id desc limit 40)
      and h.id not in (select max(d.id) from public.village_history d where d.player_id = old.player_id and d.kept_at > now() - interval '30 days' group by d.kept_at::date);
  end if;
  return new;
end $$;
revoke execute on function private.keep_village() from public, anon, authenticated;

create trigger keep_village before update of save on public.villages
for each row when (old.save is distinct from new.save) execute function private.keep_village();
