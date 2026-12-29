-- أرشيف العيلة: جداول مقفولة، ما بيوصلها إلا الـ edge function
create table public.dar_links(id uuid primary key default gen_random_uuid(), key_hash text not null unique, role text not null check(role in('teller','keeper')), name text not null, person text, active boolean not null default true);
create table public.dar_people(id text primary key, name text not null, rel text not null default '', born int, place text not null default '', ord int not null default 1);
create table public.dar_stories(id uuid primary key, person text not null references public.dar_people(id), q text not null default '', title text not null default '', text text not null default '', teller text not null default '', year int, place text not null default '', path text, type text, secs int, status text not null default 'pending' check(status in('pending','new','done')), link uuid references public.dar_links(id), at timestamptz not null default now());
alter table public.dar_links enable row level security;
alter table public.dar_people enable row level security;
alter table public.dar_stories enable row level security;
revoke all on public.dar_links, public.dar_people, public.dar_stories from anon, authenticated;
grant all on public.dar_links, public.dar_people, public.dar_stories to service_role;
insert into storage.buckets(id,name,public,file_size_limit) values('dar-audio','dar-audio',false,52428800);
