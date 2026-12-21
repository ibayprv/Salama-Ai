-- LANGKAH 3 gambar otomatis. Jalankan SETELAH fungsi buat-gambar terpasang.
-- Setiap menit database membangunkan fungsi buat-gambar.
-- Menghentikan jadwal: select cron.unschedule('buat-gambar-kosakata');
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule('buat-gambar-kosakata', '* * * * *', $$
  select net.http_post(
    url := 'https://arecznmsmjoxrgycfljx.supabase.co/functions/v1/buat-gambar',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-kunci-pembuat', (select decrypted_secret from vault.decrypted_secrets
                          where name = 'kunci_pembuat_gambar')),
    body := '{}'::jsonb,
    timeout_milliseconds := 100000)
  -- Kalau antrean kosong, tidak ada permintaan yang dikirim.
  where exists (
    select 1 from public.gambar_arti
    where (status = 'antre' and coba_lagi_pada <= now())
       or (status = 'proses' and mulai_pada < now() - interval '5 minutes'));
$$);
