-- 룽탘 아카이브: Supabase SQL Editor에서 전체 실행하세요.
create extension if not exists pgcrypto;

create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  user_id uuid references auth.users(id) on delete cascade,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  title text not null,
  published_at date not null,
  type text not null default '기타',
  description text not null default '',
  interpretation text not null default '',
  source_url text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  file_path text not null,
  file_url text not null,
  mime_type text,
  size_bytes bigint,
  created_at timestamptz not null default now()
);

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique(user_id, name)
);

create table if not exists public.item_tags (
  item_id uuid not null references public.items(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key(item_id, tag_id)
);

create table if not exists public.item_relations (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  related_item_id uuid not null references public.items(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint no_self_relation check (item_id <> related_item_id),
  unique(item_id, related_item_id)
);

create index if not exists items_published_at_idx on public.items(published_at desc);
create index if not exists items_folder_id_idx on public.items(folder_id);
create index if not exists attachments_item_id_idx on public.attachments(item_id);
create index if not exists item_tags_tag_id_idx on public.item_tags(tag_id);

alter table public.folders enable row level security;
alter table public.items enable row level security;
alter table public.attachments enable row level security;
alter table public.tags enable row level security;
alter table public.item_tags enable row level security;
alter table public.item_relations enable row level security;

-- 모든 방문자는 아카이브 자료와 분류를 읽을 수 있습니다.
create policy "public can read folders" on public.folders for select using (true);
create policy "public can read items" on public.items for select using (true);
create policy "public can read attachments" on public.attachments for select using (true);
create policy "public can read tags" on public.tags for select using (true);
create policy "public can read item_tags" on public.item_tags for select using (true);
create policy "public can read relations" on public.item_relations for select using (true);

-- 로그인 회원은 자신이 만든 자료만 변경할 수 있습니다.
create policy "members create own folders" on public.folders for insert to authenticated with check (auth.uid() = user_id and is_system = false);
create policy "owners update own folders" on public.folders for update to authenticated using (auth.uid() = user_id and is_system = false) with check (auth.uid() = user_id and is_system = false);
create policy "owners delete own folders" on public.folders for delete to authenticated using (auth.uid() = user_id and is_system = false);

create policy "members create items" on public.items for insert to authenticated with check (auth.uid() = user_id);
create policy "owners update own items" on public.items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "owners delete own items" on public.items for delete to authenticated using (auth.uid() = user_id);

create policy "members add attachments" on public.attachments for insert to authenticated with check (auth.uid() = user_id and exists(select 1 from public.items i where i.id = item_id and i.user_id = auth.uid()));
create policy "owners delete attachments" on public.attachments for delete to authenticated using (auth.uid() = user_id);
create policy "members add tags" on public.tags for insert to authenticated with check (auth.uid() = user_id);
create policy "owners update tags" on public.tags for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "owners delete tags" on public.tags for delete to authenticated using (auth.uid() = user_id);
create policy "members link own tags" on public.item_tags for insert to authenticated with check (exists(select 1 from public.items i where i.id = item_id and i.user_id = auth.uid()) and exists(select 1 from public.tags t where t.id = tag_id and t.user_id = auth.uid()));
create policy "owners unlink own tags" on public.item_tags for delete to authenticated using (exists(select 1 from public.items i where i.id = item_id and i.user_id = auth.uid()));
create policy "members create own relations" on public.item_relations for insert to authenticated with check (auth.uid() = user_id and exists(select 1 from public.items i where i.id = item_id and i.user_id = auth.uid()) and exists(select 1 from public.items r where r.id = related_item_id));
create policy "owners delete own relations" on public.item_relations for delete to authenticated using (auth.uid() = user_id);

-- Storage bucket: 파일은 공개 열람, 업로드/삭제는 로그인한 소유자 폴더에 한정합니다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('archive-files', 'archive-files', true, 52428800, array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','application/pdf'])
on conflict (id) do update set public = true, file_size_limit = 52428800;

create policy "public can view archive files" on storage.objects for select using (bucket_id = 'archive-files');
create policy "members upload to own folder" on storage.objects for insert to authenticated with check (bucket_id = 'archive-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owners delete own archive files" on storage.objects for delete to authenticated using (bucket_id = 'archive-files' and (storage.foldername(name))[1] = auth.uid()::text);

-- 기본 폴더는 모든 방문자에게 보이며 누구도 수정/삭제할 수 없습니다.
create unique index if not exists folders_system_name_unique on public.folders(name) where is_system = true;
insert into public.folders (name, user_id, is_system) values
  ('공식 일러스트', null, true),
  ('공식 SNS', null, true),
  ('인터뷰 및 발언', null, true),
  ('영상 및 방송', null, true),
  ('이벤트 및 기념일', null, true),
  ('기타', null, true)
on conflict (name) where is_system = true do nothing;
