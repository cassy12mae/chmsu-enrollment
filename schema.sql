-- Run in Supabase: SQL Editor -> New query
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  student_id text unique not null, name text, program text, year int, campus text
);
create table enrollments (
  user_id uuid primary key references auth.users on delete cascade,
  type text, info jsonb, done jsonb default '{}', schol jsonb,
  enrolled boolean default false, enrolled_at timestamptz, ref text, updated_at timestamptz default now()
);
create table documents (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete cascade,
  key text not null, file_name text, path text, status text default 'review',
  unique (user_id, key)
);
alter table profiles enable row level security;
alter table enrollments enable row level security;
alter table documents enable row level security;

create policy "own profile" on profiles for select using (auth.uid() = id);
create policy "own enrollment" on enrollments for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own documents" on documents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Creates the profile when a freshman signs up (data comes from signUp metadata)
create function handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, student_id, name, program, year, campus)
  values (new.id, new.raw_user_meta_data->>'student_id', coalesce(new.raw_user_meta_data->>'name',''),
          new.raw_user_meta_data->>'program', (new.raw_user_meta_data->>'year')::int, new.raw_user_meta_data->>'campus');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Private bucket; each student can only touch the folder named with their user id
insert into storage.buckets (id, name, public) values ('documents', 'documents', false) on conflict do nothing;
create policy "own files" on storage.objects for all to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

-- Demo student: first add a user in Authentication -> Users (tick "Auto Confirm User") with email
-- 2024-00123-TC@students.chmsu.edu.ph and any password, then run:
-- insert into profiles select id,'2024-00123-TC','JUAN DELA CRUZ','BS Information Technology',2,'Talisay'
--   from auth.users where email = '2024-00123-TC@students.chmsu.edu.ph';
