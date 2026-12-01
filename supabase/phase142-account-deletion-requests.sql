/* ============================================================
 * phase142 — account deletion requests
 *
 * ADDITIVE AND IDEMPOTENT. One table, three functions, RLS.
 * No existing row, table or policy is changed. ROLLBACK at the bottom.
 *
 * WHY
 *   Google Play requires apps with accounts to let users request deletion
 *   of their account and data, in the app and at a public web URL. REGO
 *   had only an admin-side delete. This lets a signed-in user ask, see the
 *   state of their request and cancel it; an admin then completes it with
 *   the existing /api/admin/delete-user route, which marks it completed.
 *
 * DESIGN
 *   - Users never write the table directly. request_account_deletion() and
 *     cancel_account_deletion() take the identity from auth.uid() /
 *     auth.email(), so nobody can file or cancel a request for someone else.
 *   - One open (pending) request per user, enforced by a unique index.
 *   - No foreign key to auth.users on purpose: the request row is the record
 *     that the deletion was asked for and done, and must survive it.
 *   - Admins (public.is_admin()) can read and update everything.
 * ============================================================ */

do $$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'public.is_admin() missing — run phase29-auth-profiles.sql first.';
  end if;
end $$;

create table if not exists public.account_deletion_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null,
  email         text not null,
  reason        text check (reason is null or length(reason) <= 1000),
  status        text not null default 'pending'
                check (status in ('pending', 'completed', 'cancelled', 'rejected')),
  source        text not null default 'web' check (source in ('web', 'android_app')),
  created_at    timestamptz not null default now(),
  processed_at  timestamptz,
  processed_by  uuid,
  admin_note    text check (admin_note is null or length(admin_note) <= 1000)
);

create unique index if not exists account_deletion_one_pending
  on public.account_deletion_requests (user_id) where status = 'pending';
create index if not exists account_deletion_status_idx
  on public.account_deletion_requests (status, created_at desc);

alter table public.account_deletion_requests enable row level security;

drop policy if exists account_deletion_own_read on public.account_deletion_requests;
create policy account_deletion_own_read on public.account_deletion_requests
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists account_deletion_admin_write on public.account_deletion_requests;
create policy account_deletion_admin_write on public.account_deletion_requests
  for update using (public.is_admin()) with check (public.is_admin());


/* File a request for the signed-in user. Returns the request row.
   Calling it again while one is pending returns that one unchanged. */
create or replace function public.request_account_deletion(p_reason text default null, p_source text default 'web')
returns public.account_deletion_requests
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text := auth.email();
  v_row   public.account_deletion_requests;
begin
  if v_uid is null or coalesce(v_email, '') = '' then
    raise exception 'Please sign in to request account deletion.' using errcode = '42501';
  end if;

  select * into v_row from public.account_deletion_requests
   where user_id = v_uid and status = 'pending';
  if found then
    return v_row;
  end if;

  insert into public.account_deletion_requests (user_id, email, reason, source)
  values (
    v_uid,
    lower(v_email),
    nullif(left(btrim(coalesce(p_reason, '')), 1000), ''),
    case when p_source = 'android_app' then 'android_app' else 'web' end
  )
  returning * into v_row;
  return v_row;
end $$;

/* Withdraw the signed-in user's pending request. True if one was cancelled. */
create or replace function public.cancel_account_deletion()
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n int;
begin
  if auth.uid() is null then
    raise exception 'Please sign in.' using errcode = '42501';
  end if;
  update public.account_deletion_requests
     set status = 'cancelled', processed_at = now()
   where user_id = auth.uid() and status = 'pending';
  get diagnostics n = row_count;
  return n > 0;
end $$;

revoke all on function public.request_account_deletion(text, text) from public, anon;
revoke all on function public.cancel_account_deletion() from public, anon;
grant execute on function public.request_account_deletion(text, text) to authenticated;
grant execute on function public.cancel_account_deletion() to authenticated;

notify pgrst, 'reload schema';

select count(*) as pending_deletion_requests
  from public.account_deletion_requests where status = 'pending';


/* ------------------------------------------------------------------
 * ROLLBACK
 *
 * drop function if exists public.cancel_account_deletion();
 * drop function if exists public.request_account_deletion(text, text);
 * drop table if exists public.account_deletion_requests;
 * ------------------------------------------------------------------ */
