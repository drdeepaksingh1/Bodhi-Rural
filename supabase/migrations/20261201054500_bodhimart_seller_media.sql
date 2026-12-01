alter table public.marketplace_products
  add column if not exists video_path text;

alter table public.marketplace_products
  drop constraint if exists marketplace_products_image_gallery_limit_check,
  add constraint marketplace_products_image_gallery_limit_check
    check (cardinality(image_gallery) <= 9 and array_position(image_gallery, null::text) is null),
  add constraint marketplace_products_video_path_check
    check (video_path is null or video_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.mp4
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bodhimart-product-videos', 'bodhimart-product-videos', false, 52428800, array['video/mp4']);

create policy "Product video owner can upload" on storage.objects for insert to authenticated
with check (
  bucket_id = 'bodhimart-product-videos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.marketplace_sellers
    where user_id = (select auth.uid()) and status = 'ACTIVE'
  )
);

create policy "Product video owner can read" on storage.objects for select to authenticated
using (bucket_id = 'bodhimart-product-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Product video owner can remove" on storage.objects for delete to authenticated
using (bucket_id = 'bodhimart-product-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bodhimart-product-videos', 'bodhimart-product-videos', false, 52428800, array['video/mp4']);

create policy "Product video owner can upload" on storage.objects for insert to authenticated
with check (bucket_id = 'bodhimart-product-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Product video owner can read" on storage.objects for select to authenticated
using (bucket_id = 'bodhimart-product-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Product video owner can remove" on storage.objects for delete to authenticated
using (bucket_id = 'bodhimart-product-videos' and (storage.foldername(name))[1] = (select auth.uid())::text);
