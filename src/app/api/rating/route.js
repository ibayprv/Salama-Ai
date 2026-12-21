import crypto from 'crypto';
import { publik, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';
import { bulat, teks } from '@/lib/server/validasi';

export const POST = publik('rating', 10, 60 * 60_000, async ({ isi }) =>
  hasil(await supabaseAdmin().from('rating').insert([{
    bintang: bulat(isi.bintang, 'Bintang', 1, 5),
    komentar: teks(isi.komentar, 'Komentar', 280),
    device_hash: `web_${crypto.randomUUID()}`,
  }]).select())
);
