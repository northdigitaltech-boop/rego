/* ============================================================
 * phase141 — trusted email domains and registration security
 *
 * ADDITIVE AND IDEMPOTENT. New tables, functions and two triggers on
 * auth.users. No existing account is changed, suspended or deleted.
 * ROLLBACK at the bottom.
 *
 * ---------------------------------------------------------------------------
 * WHAT IT ENFORCES
 *
 *   New registrations (email/password AND every OAuth provider) and
 *   email-address changes are accepted only when the address is on an
 *   approved domain:
 *
 *     blocked list  → rejected ("disposable")       — checked first
 *     trusted list  → allowed
 *     anything else → rejected ("unsupported")      — default deny
 *
 *   Exact domain match on the text after the single "@", lower-cased.
 *   "user@gmail.com.fake.com" and "user@fakegmail.com" are different
 *   domains and are rejected; an address with two "@" is invalid.
 *
 * WHERE IT IS ENFORCED — three layers, all reading the same function
 *
 *   1. hook_before_user_created(jsonb)   Supabase "Before User Created"
 *      Auth Hook. Runs for email/password and OAuth sign-ups and returns
 *      the friendly message. MUST BE SWITCHED ON in the dashboard:
 *      Authentication → Hooks → Before User Created → Postgres function
 *      public.hook_before_user_created.
 *
 *   2. BEFORE INSERT trigger on auth.users. The backstop: it enforces the
 *      same rule even if the hook is never switched on, or a row arrives
 *      some other way. Its error is less friendly ("Database error saving
 *      new user"), which is why the hook exists as well.
 *
 *   3. BEFORE UPDATE trigger on auth.users for email changes. Fires only
 *      when email / email_change actually changes to a new address, so a
 *      sign-in by an existing user on an unlisted domain is untouched.
 *
 *   These run inside the auth server, so they also apply to the admin
 *   API. To create or move an account onto a company/government/
 *   university domain, approve that domain first in Admin → Authentication
 *   & Security.
 *
 * FAIL-OPEN ON INTERNAL ERROR ONLY
 *   If the policy lookup itself throws (a table dropped by mistake), the
 *   triggers ALLOW the write rather than lock every visitor out of
 *   registering. A rejected domain is a decision, not an error, and is
 *   always enforced.
 *
 * EXISTING USERS
 *   Not touched. auth_unsupported_accounts() lists them for review.
 * ============================================================ */

do $$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'public.is_admin() missing — run phase29-auth-profiles.sql first.';
  end if;
end $$;


/* ============================================================
 * 1. TABLES
 * ============================================================ */
create table if not exists public.auth_email_domains (
  domain      text primary key
              check (domain = lower(domain) and domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'),
  list        text not null check (list in ('trusted', 'blocked')),
  note        text,
  created_by  uuid,
  created_at  timestamptz not null default now()
);

create table if not exists public.auth_security_settings (
  id                     boolean primary key default true check (id),
  registrations_enabled  boolean not null default true,
  enforce_allowlist      boolean not null default true,
  /* Which "Continue with …" buttons the sign-in page shows. Each provider
     must ALSO be configured in Supabase → Authentication → Providers. */
  oauth_providers        text[]  not null default array['google'],
  updated_at             timestamptz not null default now(),
  updated_by             uuid,
  constraint oauth_known check (
    oauth_providers <@ array['google','azure','facebook','github','apple','linkedin_oidc']
  )
);
insert into public.auth_security_settings (id) values (true) on conflict (id) do nothing;

/* Rejected attempts. The full address is NOT stored — only its domain and
   a masked form — so this log cannot become a list of harvested emails. */
create table if not exists public.auth_rejections (
  id            bigserial primary key,
  created_at    timestamptz not null default now(),
  email_domain  text,
  email_masked  text,
  provider      text,
  reason        text not null,
  source        text not null
);
create index if not exists auth_rejections_time_idx on public.auth_rejections (created_at desc);
create index if not exists auth_rejections_domain_idx on public.auth_rejections (email_domain);

/* Every change to the two configuration tables, written by trigger so the
   UI cannot skip it. Append-only: no update/delete policy exists. */
create table if not exists public.auth_security_audit (
  id           bigserial primary key,
  at           timestamptz not null default now(),
  actor        uuid,
  actor_email  text,
  action       text not null,
  detail       jsonb
);
create index if not exists auth_security_audit_time_idx on public.auth_security_audit (at desc);


/* ============================================================
 * 2. SEED — the approved providers, and known disposable/fake domains
 *    (do nothing on conflict: an admin's later choice is never undone
 *    by re-running this file)
 * ============================================================ */
insert into public.auth_email_domains (domain, list, note) values
  ('gmail.com', 'trusted', 'Approved provider'),
  ('googlemail.com', 'trusted', 'Approved provider'),
  ('outlook.com', 'trusted', 'Approved provider'),
  ('hotmail.com', 'trusted', 'Approved provider'),
  ('live.com', 'trusted', 'Approved provider'),
  ('msn.com', 'trusted', 'Approved provider'),
  ('yahoo.com', 'trusted', 'Approved provider'),
  ('icloud.com', 'trusted', 'Approved provider'),
  ('me.com', 'trusted', 'Approved provider'),
  ('mac.com', 'trusted', 'Approved provider'),
  ('proton.me', 'trusted', 'Approved provider'),
  ('protonmail.com', 'trusted', 'Approved provider'),
  ('pm.me', 'trusted', 'Approved provider'),
  ('aol.com', 'trusted', 'Approved provider'),
  ('gmx.com', 'trusted', 'Approved provider'),
  ('gmx.net', 'trusted', 'Approved provider'),
  ('zoho.com', 'trusted', 'Approved provider'),
  ('zohomail.com', 'trusted', 'Approved provider'),
  /* Rego's own mailboxes (info@, support@ …). */
  ('rego.services', 'trusted', 'Rego company domain')
on conflict (domain) do nothing;

insert into public.auth_email_domains (domain, list, note) values
  ('10minutemail.com', 'blocked', 'Disposable or placeholder'),
  ('10minutemail.net', 'blocked', 'Disposable or placeholder'),
  ('20minutemail.com', 'blocked', 'Disposable or placeholder'),
  ('33mail.com', 'blocked', 'Disposable or placeholder'),
  ('abc.com', 'blocked', 'Disposable or placeholder'),
  ('anonbox.net', 'blocked', 'Disposable or placeholder'),
  ('armyspy.com', 'blocked', 'Disposable or placeholder'),
  ('asdf.com', 'blocked', 'Disposable or placeholder'),
  ('boun.cr', 'blocked', 'Disposable or placeholder'),
  ('burnermail.io', 'blocked', 'Disposable or placeholder'),
  ('byom.de', 'blocked', 'Disposable or placeholder'),
  ('cuvox.de', 'blocked', 'Disposable or placeholder'),
  ('dayrep.com', 'blocked', 'Disposable or placeholder'),
  ('discard.email', 'blocked', 'Disposable or placeholder'),
  ('dispostable.com', 'blocked', 'Disposable or placeholder'),
  ('domain.com', 'blocked', 'Disposable or placeholder'),
  ('dropmail.me', 'blocked', 'Disposable or placeholder'),
  ('dummy.com', 'blocked', 'Disposable or placeholder'),
  ('einrot.com', 'blocked', 'Disposable or placeholder'),
  ('email.com', 'blocked', 'Disposable or placeholder'),
  ('emailondeck.com', 'blocked', 'Disposable or placeholder'),
  ('emailtemporario.com.br', 'blocked', 'Disposable or placeholder'),
  ('example.com', 'blocked', 'Disposable or placeholder'),
  ('example.net', 'blocked', 'Disposable or placeholder'),
  ('example.org', 'blocked', 'Disposable or placeholder'),
  ('fake.com', 'blocked', 'Disposable or placeholder'),
  ('fakeinbox.com', 'blocked', 'Disposable or placeholder'),
  ('fakemail.com', 'blocked', 'Disposable or placeholder'),
  ('fakemail.net', 'blocked', 'Disposable or placeholder'),
  ('fakemailgenerator.com', 'blocked', 'Disposable or placeholder'),
  ('gerdilo.com', 'blocked', 'Disposable or placeholder'),
  ('getairmail.com', 'blocked', 'Disposable or placeholder'),
  ('getnada.com', 'blocked', 'Disposable or placeholder'),
  ('grr.la', 'blocked', 'Disposable or placeholder'),
  ('guerrillamail.biz', 'blocked', 'Disposable or placeholder'),
  ('guerrillamail.com', 'blocked', 'Disposable or placeholder'),
  ('guerrillamail.de', 'blocked', 'Disposable or placeholder'),
  ('guerrillamail.info', 'blocked', 'Disposable or placeholder'),
  ('guerrillamail.net', 'blocked', 'Disposable or placeholder'),
  ('guerrillamail.org', 'blocked', 'Disposable or placeholder'),
  ('guerrillamailblock.com', 'blocked', 'Disposable or placeholder'),
  ('harakirimail.com', 'blocked', 'Disposable or placeholder'),
  ('inboxbear.com', 'blocked', 'Disposable or placeholder'),
  ('inboxkitten.com', 'blocked', 'Disposable or placeholder'),
  ('jetable.org', 'blocked', 'Disposable or placeholder'),
  ('mail-temporaire.fr', 'blocked', 'Disposable or placeholder'),
  ('mail.com', 'blocked', 'Disposable or placeholder'),
  ('mail.tm', 'blocked', 'Disposable or placeholder'),
  ('mail7.io', 'blocked', 'Disposable or placeholder'),
  ('mailcatch.com', 'blocked', 'Disposable or placeholder'),
  ('maildrop.cc', 'blocked', 'Disposable or placeholder'),
  ('mailduck.io', 'blocked', 'Disposable or placeholder'),
  ('maileater.com', 'blocked', 'Disposable or placeholder'),
  ('mailexpire.com', 'blocked', 'Disposable or placeholder'),
  ('mailforspam.com', 'blocked', 'Disposable or placeholder'),
  ('mailinator.com', 'blocked', 'Disposable or placeholder'),
  ('mailinator.net', 'blocked', 'Disposable or placeholder'),
  ('mailnesia.com', 'blocked', 'Disposable or placeholder'),
  ('mailnull.com', 'blocked', 'Disposable or placeholder'),
  ('mailsac.com', 'blocked', 'Disposable or placeholder'),
  ('mailtemp.info', 'blocked', 'Disposable or placeholder'),
  ('mailtothis.com', 'blocked', 'Disposable or placeholder'),
  ('meltmail.com', 'blocked', 'Disposable or placeholder'),
  ('minuteinbox.com', 'blocked', 'Disposable or placeholder'),
  ('moakt.com', 'blocked', 'Disposable or placeholder'),
  ('mohmal.com', 'blocked', 'Disposable or placeholder'),
  ('mt2015.com', 'blocked', 'Disposable or placeholder'),
  ('mytemp.email', 'blocked', 'Disposable or placeholder'),
  ('nada.email', 'blocked', 'Disposable or placeholder'),
  ('no-reply.com', 'blocked', 'Disposable or placeholder'),
  ('no-spam.ws', 'blocked', 'Disposable or placeholder'),
  ('noreply.com', 'blocked', 'Disposable or placeholder'),
  ('nowhere.com', 'blocked', 'Disposable or placeholder'),
  ('nowmymail.com', 'blocked', 'Disposable or placeholder'),
  ('objectmail.com', 'blocked', 'Disposable or placeholder'),
  ('onetimeemail.net', 'blocked', 'Disposable or placeholder'),
  ('pokemail.net', 'blocked', 'Disposable or placeholder'),
  ('rhyta.com', 'blocked', 'Disposable or placeholder'),
  ('sample.com', 'blocked', 'Disposable or placeholder'),
  ('sharklasers.com', 'blocked', 'Disposable or placeholder'),
  ('shitmail.me', 'blocked', 'Disposable or placeholder'),
  ('sogetthis.com', 'blocked', 'Disposable or placeholder'),
  ('spam4.me', 'blocked', 'Disposable or placeholder'),
  ('spambox.us', 'blocked', 'Disposable or placeholder'),
  ('spamdecoy.net', 'blocked', 'Disposable or placeholder'),
  ('spamfree24.org', 'blocked', 'Disposable or placeholder'),
  ('spamgourmet.com', 'blocked', 'Disposable or placeholder'),
  ('spamherelots.com', 'blocked', 'Disposable or placeholder'),
  ('superrito.com', 'blocked', 'Disposable or placeholder'),
  ('teleworm.us', 'blocked', 'Disposable or placeholder'),
  ('temp-mail.io', 'blocked', 'Disposable or placeholder'),
  ('temp-mail.org', 'blocked', 'Disposable or placeholder'),
  ('temp.com', 'blocked', 'Disposable or placeholder'),
  ('tempail.com', 'blocked', 'Disposable or placeholder'),
  ('tempinbox.com', 'blocked', 'Disposable or placeholder'),
  ('tempmail.dev', 'blocked', 'Disposable or placeholder'),
  ('tempmail.net', 'blocked', 'Disposable or placeholder'),
  ('tempmail.plus', 'blocked', 'Disposable or placeholder'),
  ('tempmailaddress.com', 'blocked', 'Disposable or placeholder'),
  ('tempmailo.com', 'blocked', 'Disposable or placeholder'),
  ('tempr.email', 'blocked', 'Disposable or placeholder'),
  ('test.com', 'blocked', 'Disposable or placeholder'),
  ('test.net', 'blocked', 'Disposable or placeholder'),
  ('thankyou2010.com', 'blocked', 'Disposable or placeholder'),
  ('throwawaymail.com', 'blocked', 'Disposable or placeholder'),
  ('tmail.ws', 'blocked', 'Disposable or placeholder'),
  ('tmails.net', 'blocked', 'Disposable or placeholder'),
  ('trash-mail.com', 'blocked', 'Disposable or placeholder'),
  ('trashmail.com', 'blocked', 'Disposable or placeholder'),
  ('trashmail.de', 'blocked', 'Disposable or placeholder'),
  ('trashmail.me', 'blocked', 'Disposable or placeholder'),
  ('trashmail.net', 'blocked', 'Disposable or placeholder'),
  ('trbvm.com', 'blocked', 'Disposable or placeholder'),
  ('vomoto.com', 'blocked', 'Disposable or placeholder'),
  ('wegwerfmail.de', 'blocked', 'Disposable or placeholder'),
  ('xyz.com', 'blocked', 'Disposable or placeholder'),
  ('yopmail.com', 'blocked', 'Disposable or placeholder'),
  ('yopmail.fr', 'blocked', 'Disposable or placeholder'),
  ('yopmail.net', 'blocked', 'Disposable or placeholder'),
  ('zetmail.com', 'blocked', 'Disposable or placeholder')
on conflict (domain) do nothing;


insert into public.auth_email_domains (domain, list, note) values
  ('tempmail.com', 'blocked', 'Disposable or placeholder'),
  ('tmpmail.org', 'blocked', 'Disposable or placeholder'),
  ('tmpmail.net', 'blocked', 'Disposable or placeholder')
on conflict (domain) do nothing;


/* ============================================================
 * 3. THE DECISION — one function, used by every layer
 * ============================================================ */

/** Domain of an address, lower-cased; null when the address is malformed. */
create or replace function public.auth_email_domain(p_email text)
returns text
language sql
immutable
as $$
  select case
    when p_email is null then null
    when lower(btrim(p_email)) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then null
    else rtrim(split_part(lower(btrim(p_email)), '@', 2), '.')
  end
$$;

/** 'ok' | 'invalid' | 'disposable' | 'unsupported' */
create or replace function public.auth_email_decision(p_email text)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  d text := public.auth_email_domain(p_email);
  l text;
  enforce boolean;
begin
  if d is null then
    return 'invalid';
  end if;
  select list into l from public.auth_email_domains where domain = d;
  if l = 'blocked' then
    return 'disposable';
  end if;
  if l = 'trusted' then
    return 'ok';
  end if;
  select enforce_allowlist into enforce from public.auth_security_settings where id;
  if coalesce(enforce, true) then
    return 'unsupported';
  end if;
  return 'ok';
end $$;

comment on function public.auth_email_decision is
  'Registration policy for an email address: ok, invalid, disposable (blocked list) or unsupported (not on the trusted list).';

revoke all on function public.auth_email_decision(text) from public;
grant execute on function public.auth_email_decision(text) to anon, authenticated, service_role;

/** What the sign-up page needs to know. No secrets. */
create or replace function public.auth_public_settings()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'registrations_enabled', s.registrations_enabled,
    'oauth_providers', to_jsonb(s.oauth_providers)
  )
  from public.auth_security_settings s where s.id
$$;
revoke all on function public.auth_public_settings() from public;
grant execute on function public.auth_public_settings() to anon, authenticated, service_role;

create or replace function public.auth_reject_message(p_reason text)
returns text
language sql
immutable
as $$
  select case p_reason
    when 'disposable'  then 'Temporary or disposable email addresses are not permitted. Please use a permanent email address.'
    when 'unsupported' then 'This email domain is not supported. Please register using a trusted email provider such as Gmail, Outlook, Yahoo, or iCloud.'
    when 'closed'      then 'New registrations are currently closed. Please try again later.'
    else 'Please enter a valid email address.'
  end
$$;

create or replace function public.auth_log_rejection(p_email text, p_provider text, p_reason text, p_source text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  e text := lower(btrim(coalesce(p_email, '')));
  loc text := split_part(e, '@', 1);
begin
  insert into public.auth_rejections (email_domain, email_masked, provider, reason, source)
  values (
    public.auth_email_domain(e),
    case when e = '' then null
         else left(loc, 1) || repeat('*', greatest(length(loc) - 1, 1)) || '@' || coalesce(public.auth_email_domain(e), '?') end,
    nullif(p_provider, ''),
    p_reason,
    p_source
  );
exception when others then
  null;  -- logging must never be the reason a request fails
end $$;
revoke all on function public.auth_log_rejection(text, text, text, text) from public;


/* ============================================================
 * 4. LAYER 1 — Supabase "Before User Created" hook
 *    Returns {} to allow, or {"error": {...}} to refuse.
 * ============================================================ */
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email    text := event->'user'->>'email';
  v_provider text := coalesce(event->'user'->'app_metadata'->>'provider', 'email');
  v_reason   text;
  v_open     boolean;
begin
  select registrations_enabled into v_open from public.auth_security_settings where id;
  if coalesce(v_open, true) = false then
    v_reason := 'closed';
  else
    v_reason := public.auth_email_decision(v_email);
  end if;

  if v_reason = 'ok' then
    return '{}'::jsonb;
  end if;

  perform public.auth_log_rejection(v_email, v_provider, v_reason, 'hook');
  return jsonb_build_object(
    'error', jsonb_build_object('http_code', 403, 'message', public.auth_reject_message(v_reason))
  );
end $$;

revoke all on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant usage on schema public to supabase_auth_admin;
    grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
  end if;
end $$;


/* ============================================================
 * 5. LAYERS 2 AND 3 — triggers on auth.users
 * ============================================================ */
create or replace function public.auth_users_email_guard()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email  text;
  v_reason text;
  v_open   boolean;
begin
  if tg_op = 'INSERT' then
    v_email := new.email;
    /* Phone-only or anonymous rows have no email to judge. */
    if v_email is null or btrim(v_email) = '' then
      return new;
    end if;
    begin
      select registrations_enabled into v_open from public.auth_security_settings where id;
      v_reason := case when coalesce(v_open, true) then public.auth_email_decision(v_email) else 'closed' end;
    exception when others then
      return new;  -- fail open on an internal error only (see header)
    end;
  else
    /* Only a CHANGE to a new address is judged. */
    if new.email is distinct from old.email and coalesce(btrim(new.email), '') <> '' then
      v_email := new.email;
    elsif to_jsonb(new) ? 'email_change'
          and (to_jsonb(new)->>'email_change') is distinct from (to_jsonb(old)->>'email_change')
          and coalesce(btrim(to_jsonb(new)->>'email_change'), '') <> '' then
      v_email := to_jsonb(new)->>'email_change';
    else
      return new;
    end if;
    begin
      v_reason := public.auth_email_decision(v_email);
    exception when others then
      return new;
    end;
  end if;

  if v_reason = 'ok' then
    return new;
  end if;

  /* The log row is written by a separate statement in the hook path; here
     the exception rolls this statement back, so nothing can be logged from
     inside it. The hook (layer 1) is what records rejections. */
  raise exception '%', public.auth_reject_message(v_reason) using errcode = '42501';
end $$;

do $$
begin
  if to_regclass('auth.users') is not null then
    drop trigger if exists auth_users_email_guard_ins on auth.users;
    create trigger auth_users_email_guard_ins
      before insert on auth.users
      for each row execute function public.auth_users_email_guard();

    drop trigger if exists auth_users_email_guard_upd on auth.users;
    create trigger auth_users_email_guard_upd
      before update on auth.users
      for each row execute function public.auth_users_email_guard();
  else
    raise notice 'auth.users not found — triggers not attached';
  end if;
end $$;


/* ============================================================
 * 6. WHO MAY CHANGE THE POLICY — admins only, and every change is logged
 * ============================================================ */
alter table public.auth_email_domains     enable row level security;
alter table public.auth_security_settings enable row level security;
alter table public.auth_rejections        enable row level security;
alter table public.auth_security_audit    enable row level security;

drop policy if exists auth_domains_admin  on public.auth_email_domains;
create policy auth_domains_admin on public.auth_email_domains
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists auth_settings_admin on public.auth_security_settings;
create policy auth_settings_admin on public.auth_security_settings
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists auth_rejections_admin_read on public.auth_rejections;
create policy auth_rejections_admin_read on public.auth_rejections
  for select using (public.is_admin());

drop policy if exists auth_audit_admin_read on public.auth_security_audit;
create policy auth_audit_admin_read on public.auth_security_audit
  for select using (public.is_admin());

create or replace function public.auth_security_audit_trg()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_action text;
  v_detail jsonb;
begin
  if tg_table_name = 'auth_email_domains' then
    if tg_op = 'DELETE' then
      v_action := 'domain_removed';
      v_detail := jsonb_build_object('domain', old.domain, 'list', old.list);
    elsif tg_op = 'INSERT' then
      v_action := 'domain_added';
      v_detail := jsonb_build_object('domain', new.domain, 'list', new.list, 'note', new.note);
    else
      v_action := 'domain_changed';
      v_detail := jsonb_build_object('domain', new.domain, 'from', old.list, 'to', new.list);
    end if;
  else
    v_action := 'settings_changed';
    v_detail := jsonb_build_object(
      'registrations_enabled', jsonb_build_array(old.registrations_enabled, new.registrations_enabled),
      'enforce_allowlist',     jsonb_build_array(old.enforce_allowlist, new.enforce_allowlist),
      'oauth_providers',       jsonb_build_array(to_jsonb(old.oauth_providers), to_jsonb(new.oauth_providers))
    );
  end if;

  insert into public.auth_security_audit (actor, actor_email, action, detail)
  values (auth.uid(), auth.email(), v_action, v_detail);

  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

drop trigger if exists auth_domains_audit on public.auth_email_domains;
create trigger auth_domains_audit
  after insert or update or delete on public.auth_email_domains
  for each row execute function public.auth_security_audit_trg();

drop trigger if exists auth_settings_audit on public.auth_security_settings;
create trigger auth_settings_audit
  after update on public.auth_security_settings
  for each row execute function public.auth_security_audit_trg();


/* ============================================================
 * 7. REPORT — existing accounts on domains that would now be refused.
 *    Read-only. Admins only. Nothing is changed.
 * ============================================================ */
create or replace function public.auth_unsupported_accounts()
returns table (user_id uuid, email text, email_domain text, reason text, created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only.' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, public.auth_email_domain(u.email::text),
           public.auth_email_decision(u.email::text), u.created_at, u.last_sign_in_at
      from auth.users u
     where u.email is not null
       and public.auth_email_decision(u.email::text) <> 'ok'
     order by u.created_at desc;
end $$;
revoke all on function public.auth_unsupported_accounts() from public;
grant execute on function public.auth_unsupported_accounts() to authenticated;


/* What is in place now (the editor shows the last result). */
select
  (select count(*) from public.auth_email_domains where list = 'trusted') as trusted_domains,
  (select count(*) from public.auth_email_domains where list = 'blocked') as blocked_domains,
  (select count(*) from pg_trigger where tgname like 'auth_users_email_guard_%' and not tgisinternal) as triggers_on_auth_users,
  public.auth_email_decision('user@gmail.com')           as gmail,
  public.auth_email_decision('user@gmail.com.fake.com')  as subdomain_trick,
  public.auth_email_decision('user@mailinator.com')      as disposable;


/* ------------------------------------------------------------------
 * ROLLBACK — removes enforcement; existing accounts were never touched.
 * (First switch the hook off in Authentication → Hooks.)
 *
 * drop trigger if exists auth_users_email_guard_ins on auth.users;
 * drop trigger if exists auth_users_email_guard_upd on auth.users;
 * drop function if exists public.auth_users_email_guard();
 * drop function if exists public.hook_before_user_created(jsonb);
 * drop function if exists public.auth_unsupported_accounts();
 * drop function if exists public.auth_public_settings();
 * drop function if exists public.auth_log_rejection(text, text, text, text);
 * drop function if exists public.auth_reject_message(text);
 * drop function if exists public.auth_email_decision(text);
 * drop function if exists public.auth_email_domain(text);
 * drop table if exists public.auth_security_audit;
 * drop table if exists public.auth_rejections;
 * drop table if exists public.auth_security_settings;
 * drop table if exists public.auth_email_domains;
 * drop function if exists public.auth_security_audit_trg();
 * ------------------------------------------------------------------ */
