-- Phase 5B: Moodboard grants, RLS, and private image storage
--
-- RLS -----------------------------------------------------------------------

-- Moodboards are readable with `moodboards.read` and every mutation goes
-- through the Phase 5B RPCs.
drop policy if exists moodboards_select_authorized on public.moodboards;
create policy moodboards_select_authorized
  on public.moodboards
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'moodboards.read')));

drop policy if exists moodboard_cards_select_authorized on public.moodboard_cards;
create policy moodboard_cards_select_authorized
  on public.moodboard_cards
  for select
  to authenticated
  using ((select private.has_production_capability(production_id, 'moodboards.read')));

revoke all on table public.moodboards from anon, authenticated;
revoke all on table public.moodboard_cards from anon, authenticated;

grant select on table public.moodboards to authenticated;
grant select on table public.moodboard_cards to authenticated;

-- Private image bucket ------------------------------------------------------
-- The images of the image cards live in a private bucket. The object path is
-- `{productionId}/{moodboardId}/{cardId}/{uuid}.{ext}`, so the storage
-- policies can resolve both the production and the card from the path.

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'moodboard-images',
  'moodboard-images',
  false,
  5242880,
  array[
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create or replace function private.storage_path_moodboard_id(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if object_name is null or position('/' in object_name) <= 1 then
    return null;
  end if;

  return split_part(object_name, '/', 2)::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

create or replace function private.storage_path_moodboard_card_id(object_name text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if object_name is null or position('/' in object_name) <= 1 then
    return null;
  end if;

  return split_part(object_name, '/', 3)::uuid;
exception
  when invalid_text_representation then
    return null;
end;
$$;

create or replace function private.can_access_moodboard_storage(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_production_capability(
           private.storage_path_production_id(object_name),
           'moodboards.read'
         );
$$;

drop policy if exists moodboard_images_insert_authorized on storage.objects;
create policy moodboard_images_insert_authorized
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'moodboard-images'
    and (select private.has_production_capability(
      private.storage_path_production_id(name),
      'moodboards.manage'
    ))
  );

drop policy if exists moodboard_images_select_authorized on storage.objects;
create policy moodboard_images_select_authorized
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'moodboard-images'
    and (select private.can_access_moodboard_storage(name))
  );

drop policy if exists moodboard_images_update_authorized on storage.objects;
create policy moodboard_images_update_authorized
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'moodboard-images'
    and (select private.can_access_moodboard_storage(name))
  )
  with check (
    bucket_id = 'moodboard-images'
    and (select private.can_access_moodboard_storage(name))
  );

drop policy if exists moodboard_images_delete_authorized on storage.objects;
create policy moodboard_images_delete_authorized
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'moodboard-images'
    and (select private.can_access_moodboard_storage(name))
  );

-- Function grants -----------------------------------------------------------
-- The public wrappers are security invoker, so `authenticated` also needs
-- EXECUTE on the private implementations they call.

revoke all on function private.snap_to_moodboard_grid(numeric) from public, anon;
revoke all on function private.storage_path_moodboard_id(text) from public, anon;
revoke all on function private.storage_path_moodboard_card_id(text) from public, anon;
revoke all on function private.can_access_moodboard_storage(text) from public, anon;

revoke all on function private.create_moodboard(uuid, text, text) from public, anon;
revoke all on function private.update_moodboard(uuid, uuid, text, text) from public, anon;
revoke all on function private.delete_moodboard(uuid, uuid) from public, anon;
revoke all on function private.create_moodboard_card(uuid, uuid, public.moodboard_card_type, numeric, numeric, numeric, numeric, integer, text, text) from public, anon;
revoke all on function private.update_moodboard_card(uuid, uuid, uuid, numeric, numeric, numeric, numeric, integer, text, text, integer) from public, anon;
revoke all on function private.move_moodboard_card(uuid, uuid, uuid, numeric, numeric, integer, integer) from public, anon;
revoke all on function private.attach_moodboard_card_image(uuid, uuid, uuid, text, text, text, integer) from public, anon;
revoke all on function private.delete_moodboard_card(uuid, uuid, uuid) from public, anon;

revoke all on function public.create_moodboard(uuid, text, text) from public, anon;
revoke all on function public.update_moodboard(uuid, uuid, text, text) from public, anon;
revoke all on function public.delete_moodboard(uuid, uuid) from public, anon;
revoke all on function public.create_moodboard_card(uuid, uuid, public.moodboard_card_type, numeric, numeric, numeric, numeric, integer, text, text) from public, anon;
revoke all on function public.update_moodboard_card(uuid, uuid, uuid, numeric, numeric, numeric, numeric, integer, text, text, integer) from public, anon;
revoke all on function public.move_moodboard_card(uuid, uuid, uuid, numeric, numeric, integer, integer) from public, anon;
revoke all on function public.attach_moodboard_card_image(uuid, uuid, uuid, text, text, text, integer) from public, anon;
revoke all on function public.delete_moodboard_card(uuid, uuid, uuid) from public, anon;

grant execute on function private.can_access_moodboard_storage(text) to authenticated;

grant execute on function private.create_moodboard(uuid, text, text) to authenticated;
grant execute on function private.update_moodboard(uuid, uuid, text, text) to authenticated;
grant execute on function private.delete_moodboard(uuid, uuid) to authenticated;
grant execute on function private.create_moodboard_card(uuid, uuid, public.moodboard_card_type, numeric, numeric, numeric, numeric, integer, text, text) to authenticated;
grant execute on function private.update_moodboard_card(uuid, uuid, uuid, numeric, numeric, numeric, numeric, integer, text, text, integer) to authenticated;
grant execute on function private.move_moodboard_card(uuid, uuid, uuid, numeric, numeric, integer, integer) to authenticated;
grant execute on function private.attach_moodboard_card_image(uuid, uuid, uuid, text, text, text, integer) to authenticated;
grant execute on function private.delete_moodboard_card(uuid, uuid, uuid) to authenticated;

grant execute on function public.create_moodboard(uuid, text, text) to authenticated;
grant execute on function public.update_moodboard(uuid, uuid, text, text) to authenticated;
grant execute on function public.delete_moodboard(uuid, uuid) to authenticated;
grant execute on function public.create_moodboard_card(uuid, uuid, public.moodboard_card_type, numeric, numeric, numeric, numeric, integer, text, text) to authenticated;
grant execute on function public.update_moodboard_card(uuid, uuid, uuid, numeric, numeric, numeric, numeric, integer, text, text, integer) to authenticated;
grant execute on function public.move_moodboard_card(uuid, uuid, uuid, numeric, numeric, integer, integer) to authenticated;
grant execute on function public.attach_moodboard_card_image(uuid, uuid, uuid, text, text, text, integer) to authenticated;
grant execute on function public.delete_moodboard_card(uuid, uuid, uuid) to authenticated;

-- Realtime publication ------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'moodboards'
  ) then
    alter publication supabase_realtime add table public.moodboards;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'moodboard_cards'
  ) then
    alter publication supabase_realtime add table public.moodboard_cards;
  end if;
end;
$$;
