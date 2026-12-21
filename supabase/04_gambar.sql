-- LANGKAH 1 gambar otomatis: tabel antrean, trigger, dan tempat menyimpan gambar.
-- Tabel kata tidak diubah isinya. Yang ditambah hanya trigger.
begin;

-- Kunci gambar adalah arti + kelas kata, bukan ID kata.
-- Jadi lami, kame, dan alo (semuanya "dingin") memakai satu gambar yang sama.
create or replace function public.kunci_gambar(arti text, kelas text)
returns text language sql immutable set search_path = '' as $$
  select lower(trim(arti)) || '|' || coalesce(kelas, '');
$$;

create table public.gambar_arti (
  kunci          text primary key,
  arti           text not null,
  kelas          text not null,
  -- antre: menunggu dibuat, proses: sedang dibuat, tinjau: menunggu persetujuan admin
  -- tampil: terlihat di kamus, gagal: sudah 3 kali dicoba, tanpa: memang tidak digambar
  status         text not null default 'antre'
                 check (status in ('antre', 'proses', 'tinjau', 'tampil', 'gagal', 'tanpa')),
  berkas         text,
  petunjuk       text not null default '',
  pesan          text,
  percobaan      int not null default 0,
  coba_lagi_pada timestamptz not null default now(),
  mulai_pada     timestamptz,
  dibuat_pada    timestamptz not null default now()
);

-- Publik hanya boleh membaca tiga kolom, dan hanya baris yang sudah disetujui.
alter table public.gambar_arti enable row level security;
revoke all on public.gambar_arti from anon, authenticated;
grant select (kunci, berkas, status) on public.gambar_arti to anon;
create policy "publik baca gambar yang disetujui" on public.gambar_arti
  for select to anon using (status = 'tampil');

-- Kata bilangan digambar oleh kode di halaman kamus, supaya jumlahnya pasti tepat.
-- Kata ganti sulit digambarkan. Keduanya tidak dikirim ke AI.
create or replace function public.status_awal_gambar(kelas text)
returns text language sql immutable set search_path = '' as $$
  select case when kelas in ('kata_benda', 'kata_kerja', 'kata_sifat') then 'antre' else 'tanpa' end;
$$;

-- Setiap kata baru, atau kata yang artinya diubah, otomatis masuk antrean.
create or replace function public.antre_gambar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.gambar_arti (kunci, arti, kelas, status)
  values (public.kunci_gambar(new.arti, new.kelas_kata), trim(new.arti),
          coalesce(new.kelas_kata, ''), public.status_awal_gambar(new.kelas_kata))
  on conflict (kunci) do nothing;
  return new;
end;
$$;

create trigger kata_masuk_antrean_gambar
after insert or update of arti, kelas_kata on public.kata
for each row execute function public.antre_gambar();

-- Dipanggil pembuat gambar: ambil beberapa pekerjaan dan tandai "proses",
-- supaya dua proses tidak mengerjakan kata yang sama.
create or replace function public.ambil_antrean_gambar(jumlah int)
returns setof public.gambar_arti language sql set search_path = '' as $$
  update public.gambar_arti g
  set status = 'proses', percobaan = g.percobaan + 1, mulai_pada = now()
  where g.kunci in (
    select a.kunci from public.gambar_arti a
    where (
        (a.status = 'antre' and a.coba_lagi_pada <= now())
        -- proses yang macet lebih dari 5 menit diambil lagi
        or (a.status = 'proses' and a.mulai_pada < now() - interval '5 minutes')
      )
      -- arti yang katanya sudah dihapus tidak perlu digambar
      and exists (
        select 1 from public.kata k where public.kunci_gambar(k.arti, k.kelas_kata) = a.kunci
      )
    order by a.dibuat_pada, a.kunci
    limit least(greatest(jumlah, 0), 5)
    for update skip locked
  )
  returning g.*;
$$;

-- Kunci acak yang hanya diketahui database. Jadwal mengirimnya ke pembuat gambar,
-- lalu pembuat gambar menanyakan ke database apakah kuncinya benar.
select vault.create_secret(
  replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'kunci_pembuat_gambar');

create or replace function public.kunci_pembuat_benar(kunci text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'kunci_pembuat_gambar' and decrypted_secret = kunci
  );
$$;

-- Hanya server yang boleh memanggil fungsi-fungsi ini.
revoke execute on function
  public.kunci_gambar(text, text), public.status_awal_gambar(text), public.antre_gambar(),
  public.ambil_antrean_gambar(int), public.kunci_pembuat_benar(text)
from public, anon, authenticated;
grant execute on function
  public.kunci_gambar(text, text), public.status_awal_gambar(text),
  public.ambil_antrean_gambar(int), public.kunci_pembuat_benar(text)
to service_role;
grant all on public.gambar_arti to service_role;

-- Tempat menyimpan gambar. Publik bisa membuka gambar, tetapi tidak bisa mengunggah.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gambar-kata', 'gambar-kata', true, 3145728, array['image/jpeg']);

-- Masukkan semua kata yang sudah ada ke antrean.
insert into public.gambar_arti (kunci, arti, kelas, status)
select distinct on (public.kunci_gambar(arti, kelas_kata))
       public.kunci_gambar(arti, kelas_kata), trim(arti),
       coalesce(kelas_kata, ''), public.status_awal_gambar(kelas_kata)
from public.kata
order by public.kunci_gambar(arti, kelas_kata), id
on conflict (kunci) do nothing;

commit;
