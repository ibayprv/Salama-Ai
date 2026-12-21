-- LANGKAH 4. Bukti bahwa kuncinya bekerja. Tidak mengubah data.
-- Hasil yang benar: semua baris kolom "aman" bernilai true.
select t.nama as tabel,
       c.relrowsecurity as rls_aktif,
       c.relrowsecurity
         and not has_table_privilege('anon', c.oid, 'INSERT')
         and not has_table_privilege('anon', c.oid, 'UPDATE')
         and not has_table_privilege('anon', c.oid, 'DELETE') as aman
from unnest(array['kata','laporan_koreksi','komentar_kata','rating','skor_kuis','pengunjung']) as t(nama)
join pg_class c on c.oid = ('public.' || t.nama)::regclass;
