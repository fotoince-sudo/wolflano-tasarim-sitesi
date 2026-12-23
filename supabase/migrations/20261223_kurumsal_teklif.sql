-- Kurumsal teklif talepleri (23.12.2026): markasını bastırmak isteyen firmalar, en az 100 adet (siparişin toplamı).
-- Sitede toptan fiyat yok; her talebe MGOO ya da Türkiye atölyesinden alınan fiyatla ayrı teklif verilir.
-- Kayıt yalnız "kurumsal-teklif" sunucu fonksiyonundan (service role) girer; yönetici okur ve durumunu günceller.
create table if not exists public.kurumsal_teklif(
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  kaynak text not null default 'site',          -- site | studyo | shopify
  dil text not null default 'tr',
  firma text not null,
  yetkili text not null,
  mail text not null,
  tel text,
  urun text,
  adet integer not null check (adet >= 100),
  renkler text,
  bedenler jsonb,
  beden_sonra boolean not null default false,
  baski_yerleri text[] not null default '{}',
  markalama text[] not null default '{}',
  teslim_tarihi date,
  teslim_yeri text,
  notu text,
  logo_path text,
  tasarim_path text,
  status text not null default 'yeni' check (status in ('yeni','teklif verildi','numune','üretimde','tamamlandı','kapandı')),
  admin_notu text,
  ip_hash text
);
create index if not exists kurumsal_teklif_created on public.kurumsal_teklif(created_at desc);
create index if not exists kurumsal_teklif_ip on public.kurumsal_teklif(ip_hash, created_at desc);
alter table public.kurumsal_teklif enable row level security;
drop policy if exists "kurumsal teklif admin read" on public.kurumsal_teklif;
drop policy if exists "kurumsal teklif admin update" on public.kurumsal_teklif;
drop policy if exists "kurumsal teklif admin delete" on public.kurumsal_teklif;
create policy "kurumsal teklif admin read" on public.kurumsal_teklif for select to authenticated using (public.is_wf_admin());
create policy "kurumsal teklif admin update" on public.kurumsal_teklif for update to authenticated using (public.is_wf_admin()) with check (public.is_wf_admin());
create policy "kurumsal teklif admin delete" on public.kurumsal_teklif for delete to authenticated using (public.is_wf_admin());
