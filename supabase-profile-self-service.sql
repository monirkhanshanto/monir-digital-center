-- Monir Digital Center: profile self-service migration
-- Run after monir-digital-center-supabase-schema-v2.sql in the same Supabase project.
alter table public.profiles
  add column if not exists phone text not null default '',
  add column if not exists address text not null default '',
  add column if not exists avatar_url text;

-- Users can update only the explicitly approved fields through this function.
-- Role, permissions, active status and account ownership remain protected.
create or replace function public.update_my_profile(
  p_display_name text,
  p_phone text default '',
  p_address text default '',
  p_avatar_url text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.current_user_is_active() then
    raise exception 'Active authenticated account required';
  end if;

  update public.profiles
  set display_name = left(coalesce(trim(p_display_name), ''), 100),
      phone = left(coalesce(trim(p_phone), ''), 30),
      address = left(coalesce(trim(p_address), ''), 250),
      avatar_url = p_avatar_url,
      updated_at = now()
  where id = auth.uid();

  if not found then
    raise exception 'Profile not found';
  end if;
end;
$$;

revoke all on function public.update_my_profile(text,text,text,text) from public, anon;
grant execute on function public.update_my_profile(text,text,text,text) to authenticated;

-- Publicly readable avatar URLs; only the signed-in owner can manage objects
-- inside the folder named with their Auth UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars', 'profile-avatars', false, 3145728,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists profile_avatars_public_read on storage.objects;
drop policy if exists profile_avatars_owner_read on storage.objects;
drop policy if exists profile_avatars_owner_insert on storage.objects;
drop policy if exists profile_avatars_owner_update on storage.objects;
drop policy if exists profile_avatars_owner_delete on storage.objects;

create policy profile_avatars_owner_read
on storage.objects for select to authenticated
using (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy profile_avatars_owner_insert
on storage.objects for insert to authenticated
with check (
  bucket_id = 'profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy profile_avatars_owner_update
on storage.objects for update to authenticated
using (
  bucket_id = 'profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy profile_avatars_owner_delete
on storage.objects for delete to authenticated
using (
  bucket_id = 'profile-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
