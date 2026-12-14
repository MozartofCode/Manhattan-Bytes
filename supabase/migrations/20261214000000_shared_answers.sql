-- Shared one-tap answers: "How busy is it?" and "Would you go again?".
-- An answer is a place, the answer and the time. Nothing in it says who gave it.
-- The tables sit in their own schema that the web API can't see; visitors only reach
-- the four public.mb_* functions below. That is why those are SECURITY DEFINER.
create schema manhattan_bytes;
revoke all on schema manhattan_bytes from public;

create table manhattan_bytes.answers (
  -- Made up by the visitor's browser, a new one per answer, so they can change or delete it.
  ticket uuid primary key,
  place text not null check (place ~ '^[a-z0-9-]{3,90}$'),
  busy smallint check (busy between 0 and 2), -- quiet, steady, packed
  again boolean,
  at timestamptz not null default now(),
  check (num_nonnulls(busy, again) = 1)
);
create index answers_busy on manhattan_bytes.answers (at) where busy is not null;
create index answers_again on manhattan_bytes.answers (place) where again is not null;

-- Spam limits. An internet address is never stored: only a scrambled mark that counts taps,
-- made with a secret that changes and is thrown away every day.
create table manhattan_bytes.secrets (day date primary key, secret bytea not null);
create table manhattan_bytes.taps (mark bytea primary key, n int not null, until timestamptz not null);

alter table manhattan_bytes.answers enable row level security;
alter table manhattan_bytes.secrets enable row level security;
alter table manhattan_bytes.taps enable row level security;

/** Counts one more tap for this mark and says whether it's still within the limit. */
create function manhattan_bytes.within(scope text, most int, lasts interval) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare today date := (now() at time zone 'utc')::date; key bytea; seen int;
begin
  insert into manhattan_bytes.secrets values (today, extensions.gen_random_bytes(32)) on conflict do nothing;
  select s.secret into key from manhattan_bytes.secrets s where s.day = today;
  insert into manhattan_bytes.taps as t values (extensions.hmac(convert_to(scope, 'utf8'), key, 'sha256'), 1, now() + lasts)
    on conflict (mark) do update set n = case when t.until < now() then 1 else t.n + 1 end, until = case when t.until < now() then excluded.until else t.until end
    returning n into seen;
  return seen <= most;
end $$;

/** Saves one answer, or changes it when the ticket is the same. False means a limit was reached. */
create function public.mb_say(ticket uuid, place text, busy int default null, again boolean default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  h json := nullif(current_setting('request.headers', true), '')::json;
  who text := coalesce(h ->> 'cf-connecting-ip', split_part(h ->> 'x-forwarded-for', ',', 1), 'unknown');
begin
  if random() < 0.02 then
    delete from manhattan_bytes.secrets s where s.day < (now() at time zone 'utc')::date;
    delete from manhattan_bytes.taps t where t.until < now();
    delete from manhattan_bytes.answers a where a.at < now() - interval '1 year';
  end if;
  -- People in one restaurant often share an address, so a place takes several a day from the same one.
  if not manhattan_bytes.within('who ' || who, 40, interval '1 hour') then return false; end if;
  if not manhattan_bytes.within('at ' || who || ' ' || mb_say.place, 12, interval '1 day') then return false; end if;
  if not manhattan_bytes.within('everyone', 2000, interval '1 hour') then return false; end if;
  -- This database is shared with another app: never take more than about 40 MB of it.
  if (select c.reltuples from pg_catalog.pg_class c where c.oid = 'manhattan_bytes.answers'::regclass) > 200000 then return false; end if;
  insert into manhattan_bytes.answers as a (ticket, place, busy, again) values (mb_say.ticket, mb_say.place, mb_say.busy, mb_say.again)
    on conflict on constraint answers_pkey do update set busy = excluded.busy, again = excluded.again, at = now() where a.place = excluded.place;
  return true;
end $$;

/** Takes answers back; only the browser that gave them knows their tickets. Also clears what has expired (a daily job calls it with none). */
create function public.mb_forget(tickets uuid[]) returns void
language sql security definer set search_path = '' as $$
  delete from manhattan_bytes.answers a where a.ticket = any (mb_forget.tickets[1:500]) or a.at < now() - interval '1 year';
  delete from manhattan_bytes.secrets s where s.day < (now() at time zone 'utc')::date;
  delete from manhattan_bytes.taps t where t.until < now();
$$;

/** What to show now: places with enough answers, as totals. */
create function public.mb_heard() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'again', coalesce((select json_object_agg(x.place, json_build_array(x.yes, x.total)) from (
      select a.place, count(*) filter (where a.again) as yes, count(*) as total
      from manhattan_bytes.answers a where a.again is not null group by a.place having count(*) >= 5) x), '{}'::json),
    'busy', coalesce((select json_agg(json_build_array(x.place, x.busy, x.people, x.minutes)) from (
      select distinct on (a.place) a.place, a.busy, count(*) as people, floor(extract(epoch from now() - max(a.at)) / 60)::int as minutes
      from manhattan_bytes.answers a where a.busy is not null and a.at > now() - interval '1 hour'
      group by a.place, a.busy having count(*) >= 2 order by a.place, count(*) desc, max(a.at) desc) x), '[]'::json));
$$;

/** What the weekly job learns from: how busy people said places were, by weekday and hour in New York. */
create function public.mb_learn() returns json
language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_array(x.place, x.day, x.hour, x.busy, x.n)), '[]'::json) from (
    select a.place, extract(dow from a.at at time zone 'America/New_York')::int as day, extract(hour from a.at at time zone 'America/New_York')::int as hour, a.busy, count(*) as n
    from manhattan_bytes.answers a where a.busy is not null and a.at > now() - interval '1 year' group by 1, 2, 3, 4) x;
$$;

revoke all on all functions in schema manhattan_bytes from public;
revoke all on function public.mb_say(uuid, text, int, boolean), public.mb_forget(uuid[]), public.mb_heard(), public.mb_learn() from public;
grant execute on function public.mb_say(uuid, text, int, boolean), public.mb_forget(uuid[]), public.mb_heard(), public.mb_learn() to anon, authenticated;
