import { publik, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';
import { idSah, teks } from '@/lib/server/validasi';

export const POST = publik('komentar', 10, 60_000, async ({ isi }) =>
  hasil(await supabaseAdmin().from('komentar_kata').insert([{
    kata_id: idSah(isi.kata_id),
    nama: teks(isi.nama, 'Nama', 80),
    komentar: teks(isi.komentar, 'Komentar', 500),
  }]).select())
);
