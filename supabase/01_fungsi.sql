-- LANGKAH 1. Jalankan SEBELUM kode baru dirilis.
-- Hanya menambah fungsi. Web versi lama tetap jalan.
begin;

-- Tambah atau kurangi like dalam satu perintah, supaya dua klik bersamaan
-- tidak saling menimpa. Mengembalikan jumlah like terbaru.
create or replace function public.ubah_like(id_kata bigint, selisih int)
returns int language sql set search_path = '' as $$
  update public.kata
  set likes = greatest(0, coalesce(likes, 0) + case when selisih > 0 then 1 else -1 end)
  where id = id_kata and status in ('aktif', 'dalam_review')
  returning likes::int;
$$;

-- Tambah satu kunjungan hari ini. Kunci sementara mencegah dua baris untuk tanggal yang sama.
create or replace function public.catat_kunjungan()
returns void language plpgsql set search_path = '' as $$
declare
  hari date := (now() at time zone 'utc')::date;
begin
  perform pg_advisory_xact_lock(hashtext('salama_kunjungan'));
  update public.pengunjung set jumlah = jumlah + 1 where tanggal = hari;
  if not found then
    insert into public.pengunjung (tanggal, jumlah) values (hari, 1);
  end if;
end;
$$;

-- Hanya server (secret key) yang boleh memanggil kedua fungsi ini.
revoke execute on function public.ubah_like(bigint, int) from public, anon, authenticated;
revoke execute on function public.catat_kunjungan() from public, anon, authenticated;
grant execute on function public.ubah_like(bigint, int) to service_role;
grant execute on function public.catat_kunjungan() to service_role;

-- Samakan penghitung ID dengan ID terbesar, supaya tambah kata tidak bentrok.
select setval(pg_get_serial_sequence('public.kata', 'id'), (select coalesce(max(id), 1) from public.kata));

commit;
