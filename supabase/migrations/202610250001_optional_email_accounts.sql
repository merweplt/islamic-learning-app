-- Optional email accounts. Run in the chosen Supabase project before enabling signup.
begin;
create table public.email_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  content_opt_in boolean not null default false,
  consent_version text not null default 'email-content-v1',
  updated_at timestamptz not null default now()
);
create table public.email_consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  opted_in boolean not null,
  consent_version text not null,
  source text not null check (source in ('registration', 'settings')),
  recorded_at timestamptz not null default now()
);
alter table public.email_preferences enable row level security;
alter table public.email_consent_events enable row level security;
revoke all on public.email_preferences, public.email_consent_events from anon, authenticated;
grant select on public.email_preferences, public.email_consent_events to authenticated;
create policy "Read own email preferences" on public.email_preferences for select to authenticated using ((select auth.uid()) = user_id);
create policy "Read own consent history" on public.email_consent_events for select to authenticated using ((select auth.uid()) = user_id);

create function public.create_initial_email_preferences() returns trigger
language plpgsql security definer set search_path = '' as $$
declare requested boolean := coalesce(new.raw_user_meta_data ->> 'email_content_opt_in', 'false') = 'true';
begin
  insert into public.email_preferences(user_id, content_opt_in) values(new.id, requested);
  insert into public.email_consent_events(user_id, opted_in, consent_version, source) values(new.id, requested, 'email-content-v1', 'registration');
  return new;
end;
$$;
revoke all on function public.create_initial_email_preferences() from public, anon, authenticated;
create trigger optional_account_email_preferences after insert on auth.users for each row execute function public.create_initial_email_preferences();

-- Previously registered accounts remain opted out until they explicitly change their preference.
insert into public.email_preferences(user_id) select id from auth.users on conflict do nothing;

create function public.set_email_content_consent(enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare current_user_id uuid := auth.uid();
begin
  if current_user_id is null or enabled is null then raise exception 'Authenticated user required'; end if;
  if not exists(select 1 from auth.users where id = current_user_id and email_confirmed_at is not null) then raise exception 'Verified email required'; end if;
  insert into public.email_preferences(user_id, content_opt_in, updated_at) values(current_user_id, enabled, now())
    on conflict(user_id) do update set content_opt_in = excluded.content_opt_in, consent_version = 'email-content-v1', updated_at = now();
  insert into public.email_consent_events(user_id, opted_in, consent_version, source) values(current_user_id, enabled, 'email-content-v1', 'settings');
end;
$$;
revoke all on function public.set_email_content_consent(boolean) from public, anon;
grant execute on function public.set_email_content_consent(boolean) to authenticated;
-- Deliberately no public email-address list or client campaign-sending endpoint.
commit;
