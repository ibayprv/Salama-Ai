import { publik, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';
import { bulat, teks } from '@/lib/server/validasi';

export const POST = publik('skor', 60, 10 * 60_000, async ({ isi }) =>
  hasil(await supabaseAdmin().from('skor_kuis').insert([{
    bahasa_kuis: teks(isi.bahasa_kuis, 'Bahasa kuis', 30),
    skor: bulat(isi.skor, 'Skor', 0, 1000),
    total_soal: bulat(isi.total_soal, 'Total soal', 1, 100),
  }]).select())
);
