create type public.app_role as enum ('master', 'lider', 'comum');
create type public.file_visibility as enum ('all', 'sector', 'people');

create table public.sectors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.sectors to authenticated;
grant all on public.sectors to service_role;
alter table public.sectors enable row level security;
insert into public.sectors (name) values ('TI'), ('Financeiro'), ('Comercial');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  sector_id uuid references public.sectors(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_sector_id_idx on public.profiles (sector_id);
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
create index user_roles_user_id_idx on public.user_roles (user_id);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.user_sector(_user_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select sector_id from public.profiles where id = _user_id
$$;

create table public.files (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  size_bytes bigint not null default 0,
  storage_path text not null unique,
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  visibility public.file_visibility not null default 'all',
  sector_id uuid references public.sectors(id) on delete set null,
  created_at timestamptz not null default now()
);
create index files_uploaded_by_idx on public.files (uploaded_by);
create index files_sector_id_idx on public.files (sector_id);
create index files_created_at_idx on public.files (created_at desc);

create table public.file_shares (
  file_id uuid not null references public.files(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (file_id, user_id)
);
create index file_shares_user_id_idx on public.file_shares (user_id);

create or replace function public.can_see_file(_file_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.files f
    left join public.profiles o on o.id = f.uploaded_by
    where f.id = _file_id and (
      public.has_role(_user_id, 'master')
      or f.uploaded_by = _user_id
      or f.visibility = 'all'
      or (f.visibility = 'sector' and f.sector_id is not null and f.sector_id = public.user_sector(_user_id))
      or (f.visibility = 'people' and exists (select 1 from public.file_shares s where s.file_id = f.id and s.user_id = _user_id))
      or (public.has_role(_user_id, 'lider') and o.sector_id is not null and o.sector_id = public.user_sector(_user_id))
    )
  )
$$;

create or replace function public.can_manage_file(_file_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.files f
    left join public.profiles o on o.id = f.uploaded_by
    where f.id = _file_id and (
      public.has_role(_user_id, 'master')
      or f.uploaded_by = _user_id
      or (public.has_role(_user_id, 'lider') and o.sector_id is not null and o.sector_id = public.user_sector(_user_id))
    )
  )
$$;

grant select, insert, delete on public.files to authenticated;
grant all on public.files to service_role;
alter table public.files enable row level security;

grant select, insert, delete on public.file_shares to authenticated;
grant all on public.file_shares to service_role;
alter table public.file_shares enable row level security;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  sector_id uuid references public.sectors(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index messages_sector_created_idx on public.messages (sector_id, created_at);
create index messages_user_id_idx on public.messages (user_id);
grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;

create policy "Signed-in users read sectors" on public.sectors for select to authenticated using (true);
create policy "Master inserts sectors" on public.sectors for insert to authenticated with check (public.has_role(auth.uid(), 'master'));
create policy "Master updates sectors" on public.sectors for update to authenticated using (public.has_role(auth.uid(), 'master')) with check (public.has_role(auth.uid(), 'master'));
create policy "Master deletes sectors" on public.sectors for delete to authenticated using (public.has_role(auth.uid(), 'master'));

create policy "Signed-in users read profiles" on public.profiles for select to authenticated using (true);
create policy "Users update own name" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "Signed-in users read roles" on public.user_roles for select to authenticated using (true);

create policy "Read visible files" on public.files for select to authenticated using (public.can_see_file(id, auth.uid()));
create policy "Upload own files" on public.files for insert to authenticated
  with check (uploaded_by = auth.uid() and (visibility <> 'sector' or sector_id is not null));
create policy "Delete manageable files" on public.files for delete to authenticated using (public.can_manage_file(id, auth.uid()));

create policy "Read shares of visible files" on public.file_shares for select to authenticated using (public.can_see_file(file_id, auth.uid()));
create policy "Owner adds shares" on public.file_shares for insert to authenticated
  with check (exists (select 1 from public.files f where f.id = file_id and f.uploaded_by = auth.uid()));
create policy "Manager removes shares" on public.file_shares for delete to authenticated using (public.can_manage_file(file_id, auth.uid()));

create policy "Read allowed channels" on public.messages for select to authenticated
  using (sector_id is null or public.has_role(auth.uid(), 'master') or sector_id = public.user_sector(auth.uid()));
create policy "Post in allowed channels" on public.messages for insert to authenticated
  with check (user_id = auth.uid() and (sector_id is null or public.has_role(auth.uid(), 'master') or sector_id = public.user_sector(auth.uid())));

create or replace function public.admin_set_user(_user_id uuid, _role public.app_role, _sector_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'master') then
    raise exception 'Apenas Master pode alterar perfis';
  end if;
  if _role <> 'master' and public.has_role(_user_id, 'master')
     and (select count(*) from public.user_roles where role = 'master') < 2 then
    raise exception 'Mantenha ao menos um usuário Master';
  end if;
  delete from public.user_roles where user_id = _user_id;
  insert into public.user_roles (user_id, role) values (_user_id, _role);
  update public.profiles set sector_id = _sector_id, updated_at = now() where id = _user_id;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)), new.email);
  insert into public.user_roles (user_id, role)
  values (new.id, case when exists (select 1 from public.user_roles where role = 'master') then 'comum'::public.app_role else 'master'::public.app_role end);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.user_sector(uuid) from public, anon;
grant execute on function public.user_sector(uuid) to authenticated, service_role;
revoke execute on function public.can_see_file(uuid, uuid) from public, anon;
grant execute on function public.can_see_file(uuid, uuid) to authenticated, service_role;
revoke execute on function public.can_manage_file(uuid, uuid) from public, anon;
grant execute on function public.can_manage_file(uuid, uuid) to authenticated, service_role;
revoke execute on function public.admin_set_user(uuid, public.app_role, uuid) from public, anon;
grant execute on function public.admin_set_user(uuid, public.app_role, uuid) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create policy "Upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'portal-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Download visible files" on storage.objects for select to authenticated
  using (bucket_id = 'portal-files' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.files f where f.storage_path = name and public.can_see_file(f.id, auth.uid()))
  ));
create policy "Delete manageable stored files" on storage.objects for delete to authenticated
  using (bucket_id = 'portal-files' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.files f where f.storage_path = name and public.can_manage_file(f.id, auth.uid()))
  ));