import { publik, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';
import { idSah, teks, InputSalah } from '@/lib/server/validasi';

export const POST = publik('koreksi', 10, 60_000, async ({ isi }) => {
  let usulan;
  try {
    usulan = JSON.parse(isi.usulan_perbaikan);
  } catch {
    throw new InputSalah('Usulan perbaikan tidak valid.');
  }

  const db = supabaseAdmin();
  const id = idSah(isi.kata_id);
  hasil(await db.from('laporan_koreksi').insert([{
    kata_id: id,
    pelapor_info: teks(isi.pelapor_info, 'Nama pelapor', 200),
    kata_salah: teks(isi.kata_salah, 'Kata', 200),
    usulan_perbaikan: JSON.stringify({
      kata: teks(usulan?.kata, 'Usulan kata', 200),
      arti: teks(usulan?.arti, 'Usulan arti', 500),
      contoh: teks(usulan?.contoh, 'Usulan contoh', 1000, { wajib: false }),
    }),
    alasan: teks(isi.alasan, 'Alasan', 1000),
    sumber: teks(isi.sumber, 'Sumber', 500, { wajib: false }),
  }]));
  hasil(await db.from('kata').update({ status: 'dalam_review' }).eq('id', id));
  return { terkirim: true };
});
