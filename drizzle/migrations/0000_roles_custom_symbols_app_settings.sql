create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Brukere leser egen rolle" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.handle_new_user_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(new.email) = 'oystein@gutu.no' then
    if new.email_confirmed_at is not null then
      insert into public.user_roles (user_id, role) values (new.id, 'admin')
      on conflict (user_id, role) do nothing;
    end if;
  else
    insert into public.user_roles (user_id, role) values (new.id, 'user')
    on conflict (user_id, role) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_user_role() from public, anon, authenticated;

create trigger on_auth_user_created_role
after insert on auth.users
for each row execute function public.handle_new_user_role();

create trigger on_auth_user_confirmed_role
after update of email_confirmed_at on auth.users
for each row
when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
execute function public.handle_new_user_role();

create table public.custom_symbols (
  code_key text primary key,
  category text not null,
  code text not null,
  file_name text not null,
  svg_content text not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
grant select on public.custom_symbols to anon, authenticated;
grant insert, update, delete on public.custom_symbols to authenticated;
grant all on public.custom_symbols to service_role;
alter table public.custom_symbols enable row level security;
create policy "Alle kan lese symboler" on public.custom_symbols
  for select to anon, authenticated using (true);
create policy "Admin legger til symboler" on public.custom_symbols
  for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin endrer symboler" on public.custom_symbols
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin sletter symboler" on public.custom_symbols
  for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
grant select on public.app_settings to anon, authenticated;
grant insert, update, delete on public.app_settings to authenticated;
grant all on public.app_settings to service_role;
alter table public.app_settings enable row level security;
create policy "Alle kan lese innstillinger" on public.app_settings
  for select to anon, authenticated using (true);
create policy "Admin legger til innstillinger" on public.app_settings
  for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin endrer innstillinger" on public.app_settings
  for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin sletter innstillinger" on public.app_settings
  for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));