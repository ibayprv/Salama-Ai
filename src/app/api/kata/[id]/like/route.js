import { publik, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';
import { idSah, pilihan, InputSalah } from '@/lib/server/validasi';

export const POST = publik('like', 60, 60_000, async ({ isi, params }) => {
  const aksi = pilihan(isi.aksi, 'Aksi', ['like', 'unlike']);
  const likes = hasil(await supabaseAdmin().rpc('ubah_like', {
    id_kata: idSah(params.id),
    selisih: aksi === 'like' ? 1 : -1,
  }));
  if (likes === null) throw new InputSalah('Kata tidak ditemukan.');
  return { likes };
});
