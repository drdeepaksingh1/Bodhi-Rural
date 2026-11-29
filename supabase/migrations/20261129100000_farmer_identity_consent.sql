alter table public.farmer_applications
  add column if not exists identity_verification_method text,
  add column if not exists identity_consent_version text,
  add column if not exists identity_consented_at timestamptz;

create or replace function public.record_farmer_identity_consent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.identity_verification_method = 'aadhaar_follow_up' then
    if new.identity_consent_version is distinct from 'farmer-identity-follow-up-v1' then
      raise exception 'Consent is required for Aadhaar follow-up.' using errcode = '23514';
    end if;
    new.identity_consented_at := statement_timestamp();
  elsif new.identity_verification_method is null or new.identity_verification_method = 'alternative' then
    if new.identity_consent_version is not null then
      raise exception 'Aadhaar consent must match the selected verification method.' using errcode = '23514';
    end if;
    new.identity_consented_at := null;
  else
    raise exception 'Invalid identity verification method.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger farmer_identity_consent_on_insert
before insert on public.farmer_applications
for each row execute function public.record_farmer_identity_consent();
