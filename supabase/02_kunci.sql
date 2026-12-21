-- LANGKAH 3. Jalankan SETELAH kode baru aktif di web yang dipakai orang.
-- Sebelum menjalankan: ekspor semua tabel ke CSV dan simpan hasil query ini.
--   select * from pg_policies where schemaname = 'public';
begin;

-- Hapus semua policy lama di enam tabel Salama AI.
do $$
declare p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public'
      and tablename in ('kata','laporan_koreksi','komentar_kata','rating','skor_kuis','pengunjung')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Nyalakan RLS. Tanpa policy yang cocok, permintaan publik ditolak.
alter table public.kata enable row level security;
alter table public.laporan_koreksi enable row level security;
alter table public.komentar_kata enable row level security;
alter table public.rating enable row level security;
alter table public.skor_kuis enable row level security;
alter table public.pengunjung enable row level security;

-- Cabut izin tulis dari publik.
revoke insert, update, delete, truncate on
  public.kata, public.laporan_koreksi, public.komentar_kata,
  public.rating, public.skor_kuis, public.pengunjung
from anon, authenticated;

-- Publik hanya boleh membaca. laporan_koreksi sengaja tidak punya policy baca.
create policy "publik baca kata" on public.kata
  for select to anon using (status in ('aktif', 'dalam_review'));
create policy "publik baca komentar" on public.komentar_kata for select to anon using (true);
create policy "publik baca rating" on public.rating for select to anon using (true);
create policy "publik baca skor" on public.skor_kuis for select to anon using (true);
create policy "publik baca pengunjung" on public.pengunjung for select to anon using (true);

-- Fungsi lama untuk mengatur penghitung ID, kalau pernah dibuat, tidak boleh dipanggil publik.
do $$
declare f record;
begin
  for f in select oid::regprocedure as nama from pg_proc
           where pronamespace = 'public'::regnamespace and proname = 'setval_kata_id'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.nama);
  end loop;
end $$;

commit;
