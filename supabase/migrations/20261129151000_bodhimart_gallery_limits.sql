create function public.validate_bodhimart_gallery()
returns trigger language plpgsql set search_path = '' as $$
declare
  new_count integer;
  old_count integer;
begin
  if tg_op = 'UPDATE' and new.image_url is not distinct from old.image_url
      and new.image_gallery is not distinct from old.image_gallery
      and new.status is not distinct from old.status then
    return new;
  end if;

  select count(distinct btrim(url)) into new_count
  from unnest(array_prepend(new.image_url, coalesce(new.image_gallery, '{}'::text[]))) as images(url)
  where nullif(btrim(url), '') is not null;

  if new_count > 8 or cardinality(coalesce(new.image_gallery, '{}'::text[])) > 7 then
    raise exception 'A product can have one cover and up to seven additional photos.' using errcode = '23514';
  end if;

  if tg_op = 'UPDATE' then
    select count(distinct btrim(url)) into old_count
    from unnest(array_prepend(old.image_url, coalesce(old.image_gallery, '{}'::text[]))) as images(url)
    where nullif(btrim(url), '') is not null;

    if new.status = 'ACTIVE' and new_count < 3 and
       (old.status is distinct from 'ACTIVE' or new_count < old_count) then
      raise exception 'At least three different product photos are required to publish.' using errcode = '23514';
    end if;
  elsif new.status = 'ACTIVE' and new_count < 3 then
    raise exception 'At least three different product photos are required to publish.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger marketplace_product_photo_limits
before insert or update of image_url, image_gallery, status on public.marketplace_products
for each row execute function public.validate_bodhimart_gallery();
