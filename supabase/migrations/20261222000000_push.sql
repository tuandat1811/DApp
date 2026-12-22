-- Push notifications for the web app (the iPhone PWA). Needs the sync migration first.
-- Do not paste this file by itself: `node scripts/setup-push.mjs` writes push-setup.local.sql,
-- which is this file plus the secret. Safe to run again.
--
-- How it works: every 15 seconds push_send_due() looks for to-do reminders and cooking timers
-- that are due, and asks the app's server (src/app/api/push+api.ts) to send each one.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- One row per browser or installed web app that turned notifications on.
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  -- To-dos store a clock time only; this says whose clock.
  tz text not null,
  locale text not null default 'vi',
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_owner_idx on public.push_subscriptions (owner_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "Own rows" on public.push_subscriptions;
create policy "Own rows" on public.push_subscriptions for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

-- Saved through a function: a device that changes accounts moves its row to the new account,
-- which row-level security would not allow directly.
create or replace function public.push_subscribe(
  p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_locale text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  insert into public.push_subscriptions (owner_id, endpoint, p256dh, auth, tz, locale)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, p_tz, p_locale)
  on conflict (endpoint) do update set
    owner_id = excluded.owner_id, p256dh = excluded.p256dh, auth = excluded.auth,
    tz = excluded.tz, locale = excluded.locale;
end;
$$;
revoke execute on function public.push_subscribe(text, text, text, text, text) from public, anon;
grant execute on function public.push_subscribe(text, text, text, text, text) to authenticated;

-- Running cooking timers. Only the device that started one is told.
create table if not exists public.push_timers (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null,
  title text not null check (char_length(title) <= 200),
  body text not null check (char_length(body) <= 500),
  fire_at timestamptz not null
);
create index if not exists push_timers_fire_idx on public.push_timers (fire_at);
alter table public.push_timers enable row level security;
drop policy if exists "Own rows" on public.push_timers;
create policy "Own rows" on public.push_timers for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
revoke all on public.push_timers from anon, authenticated;
grant select, insert, delete on public.push_timers to authenticated;

-- What was sent already, so nothing is sent twice. Not readable by the app.
create table if not exists public.push_sent (
  subscription_id uuid not null references public.push_subscriptions (id) on delete cascade,
  key text not null,
  request_id bigint,
  sent_at timestamptz not null default now(),
  primary key (subscription_id, key)
);
alter table public.push_sent enable row level security;
revoke all on public.push_sent from anon, authenticated;

-- When a to-do's reminder goes off; null for a date, time or time zone that makes no sense,
-- so one bad row cannot stop everyone's reminders.
create or replace function public.push_reminder_at(p_date text, p_time text, p_tz text)
returns timestamptz
language plpgsql stable set search_path = '' as $$
begin
  return (p_date || ' ' || p_time)::timestamp at time zone p_tz;
exception when others then
  return null;
end;
$$;

create or replace function public.push_send_due() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_secret text;
  v_due record;
  v_request bigint;
  v_count integer := 0;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_secret';
  if v_secret is null then
    raise exception 'push_secret is missing: run the file written by scripts/setup-push.mjs';
  end if;

  -- 410: the push service says the app was removed or notifications were turned off.
  delete from public.push_subscriptions s
  using public.push_sent p
  join net._http_response r on r.id = p.request_id
  where p.subscription_id = s.id and r.status_code = 410;
  delete from public.push_sent where sent_at < now() - interval '2 days';
  delete from public.push_timers where fire_at < now() - interval '1 hour';

  for v_due in
    select r.subscription_id, r.endpoint, r.p256dh, r.auth, r.key, r.title, r.body
    from (
      select s.id as subscription_id, s.endpoint, s.p256dh, s.auth,
        'todo:' || t.id || '@' || t.due_date || ' ' || t.remind_time as key,
        case when s.locale = 'en' then '⏰ Reminder' else '⏰ Nhắc việc' end as title,
        t.remind_time || ' · ' || left(coalesce(t.title, ''), 300) as body,
        public.push_reminder_at(t.due_date, t.remind_time, s.tz) as due_at,
        -- A reminder set for a time already past stays quiet, as the app says it will.
        greatest(s.created_at, t.synced_at) as known_at
      from public.push_subscriptions s
      join public.todos t on t.owner_id = s.owner_id
      where not t.deleted and t.done is not true and t.remind_time is not null
        -- Text dates sort like dates; two days covers every time zone.
        and t.due_date between to_char(now() - interval '2 days', 'YYYY-MM-DD')
          and to_char(now() + interval '2 days', 'YYYY-MM-DD')
    ) r
    where r.due_at <= now() and r.due_at > now() - interval '10 minutes'
      and r.known_at <= r.due_at + interval '30 seconds'
    union all
    select s.id, s.endpoint, s.p256dh, s.auth, 'timer:' || m.id, m.title, m.body
    from public.push_timers m
    join public.push_subscriptions s on s.endpoint = m.endpoint and s.owner_id = m.owner_id
    where m.fire_at <= now() and m.fire_at > now() - interval '10 minutes'
  loop
    insert into public.push_sent (subscription_id, key) values (v_due.subscription_id, v_due.key)
      on conflict do nothing;
    continue when not found;
    v_request := net.http_post(
      url := 'https://dapp.expo.app/api/push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret),
      body := jsonb_build_object(
        'subscription', jsonb_build_object(
          'endpoint', v_due.endpoint, 'p256dh', v_due.p256dh, 'auth', v_due.auth),
        'message', jsonb_build_object('title', v_due.title, 'body', v_due.body, 'tag', v_due.key)),
      timeout_milliseconds := 15000
    );
    update public.push_sent set request_id = v_request
      where subscription_id = v_due.subscription_id and key = v_due.key;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke execute on function public.push_send_due() from public, anon, authenticated;
revoke execute on function public.push_reminder_at(text, text, text) from public, anon, authenticated;

select cron.schedule('dapp-push', '15 seconds', 'select public.push_send_due()');
-- pg_cron logs every run; keep a day of it.
select cron.schedule('dapp-push-log', '17 3 * * *', $$
  delete from cron.job_run_details d using cron.job j
  where j.jobid = d.jobid and j.jobname like 'dapp-push%' and d.start_time < now() - interval '1 day'
$$);
