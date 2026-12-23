/* ============================================================
 * phase148 — let any genuine email domain register
 *
 * phase141 accepted only a short list of providers (Gmail, Outlook,
 * Yahoo …), so a hotel writing from info@theirhotel.com was refused.
 * This switches that list off. From now on:
 *
 *     blocked list (temporary / placeholder domains)  → still refused
 *     everything else                                 → allowed
 *
 * The person must still open the confirmation email, which is what proves
 * the address is real ("Confirm email" in Supabase → Authentication).
 *
 * SAFE TO RUN MORE THAN ONCE. Changes one setting and two list rows. No
 * account is touched and nothing is deleted. The same switch is in
 * Admin → Authentication & Security → Sign-in settings.
 * ROLLBACK at the bottom.
 * ============================================================ */

do $$
begin
  if to_regclass('public.auth_security_settings') is null then
    raise exception 'Run phase141-trusted-email-domains.sql first.';
  end if;
end $$;

/* The switch itself, and the default if the row is ever recreated. */
alter table public.auth_security_settings alter column enforce_allowlist set default false;
insert into public.auth_security_settings (id) values (true) on conflict (id) do nothing;
update public.auth_security_settings
   set enforce_allowlist = false, updated_at = now()
 where id and enforce_allowlist;

/* Two real mailbox providers were on the blocked list by mistake. Only the
   seeded rows are moved: a domain an admin blocked by hand stays blocked. */
update public.auth_email_domains
   set list = 'trusted', note = 'Real mailbox provider (phase148)'
 where domain in ('mail.com', 'email.com')
   and list = 'blocked'
   and note = 'Disposable or placeholder';

/* Expected: false | ok | ok | ok | disposable | invalid */
select
  (select enforce_allowlist from public.auth_security_settings where id) as only_listed_domains,
  public.auth_email_decision('info@company.com')     as company_email,
  public.auth_email_decision('info@hotel.com.pk')    as pakistani_company_email,
  public.auth_email_decision('someone@gmail.com')    as gmail,
  public.auth_email_decision('someone@mailinator.com') as temporary_email,
  public.auth_email_decision('not-an-email')         as malformed;

/* ------------------------------------------------------------------
 * ROLLBACK — back to the approved providers only.
 *
 * alter table public.auth_security_settings alter column enforce_allowlist set default true;
 * update public.auth_security_settings set enforce_allowlist = true, updated_at = now() where id;
 * update public.auth_email_domains set list = 'blocked', note = 'Disposable or placeholder'
 *  where domain in ('mail.com', 'email.com') and note = 'Real mailbox provider (phase148)';
 * ------------------------------------------------------------------ */
