-- KP STORE ASMSB: setup jadual kategori
-- Jalankan sekali sahaja di Supabase SQL Editor.
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

-- Salin kategori sedia ada dari products.category ke jadual categories
insert into public.categories (name)
select distinct trim(category)
from public.products
where category is not null and trim(category) <> ''
on conflict (name) do nothing;

alter table public.categories enable row level security;

-- Staff/pembeli boleh membaca kategori untuk penapis produk
drop policy if exists "categories_read_all" on public.categories;
create policy "categories_read_all"
on public.categories for select
to anon, authenticated
using (true);

-- Admin authenticated users boleh mengurus kategori
drop policy if exists "categories_admin_insert" on public.categories;
create policy "categories_admin_insert"
on public.categories for insert
to authenticated
with check (
  exists (select 1 from public.admins a where a.user_id = auth.uid())
);

drop policy if exists "categories_admin_update" on public.categories;
create policy "categories_admin_update"
on public.categories for update
to authenticated
using (
  exists (select 1 from public.admins a where a.user_id = auth.uid())
)
with check (
  exists (select 1 from public.admins a where a.user_id = auth.uid())
);

drop policy if exists "categories_admin_delete" on public.categories;
create policy "categories_admin_delete"
on public.categories for delete
to authenticated
using (
  exists (select 1 from public.admins a where a.user_id = auth.uid())
);
