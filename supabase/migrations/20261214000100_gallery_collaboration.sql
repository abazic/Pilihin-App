-- Enable collaborative photo selection per gallery.
alter table public.galleries add column if not exists collaboration_enabled boolean not null default false;
create table if not exists public.gallery_collaboration_selections (
  id uuid primary key default gen_random_uuid(),
  slug text not null references public.galleries(slug) on delete cascade,
  participant_id uuid not null,
  nickname text not null check (char_length(nickname) between 1 and 32),
  photo_id text not null,
  photo_name text not null,
  photo_url text not null,
  created_at timestamptz not null default now(),
  unique (slug, participant_id, photo_id)
);
create index if not exists gallery_collaboration_selections_slug_idx on public.gallery_collaboration_selections (slug);
alter table public.gallery_collaboration_selections enable row level security;
drop policy if exists "Public can read gallery collaboration selections" on public.gallery_collaboration_selections;
create policy "Public can read gallery collaboration selections" on public.gallery_collaboration_selections for select to anon, authenticated using (true);
drop policy if exists "Public can add gallery collaboration selections" on public.gallery_collaboration_selections;
create policy "Public can add gallery collaboration selections" on public.gallery_collaboration_selections for insert to anon, authenticated with check (true);
drop policy if exists "Public can remove gallery collaboration selections" on public.gallery_collaboration_selections;
create policy "Public can remove gallery collaboration selections" on public.gallery_collaboration_selections for delete to anon, authenticated using (true);
grant select, insert, delete on public.gallery_collaboration_selections to anon, authenticated;
alter table public.gallery_collaboration_selections replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.gallery_collaboration_selections;
exception when duplicate_object then null; when undefined_object then null; end $$;
