import { khususAdmin, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';
import { idSah, pilihan, InputSalah } from '@/lib/server/validasi';

// Usulan baru berbentuk JSON {kata, arti, contoh}. Laporan lama hanya teks kata.
function bacaUsulan(usulan) {
  try {
    const isi = JSON.parse(usulan);
    if (isi && typeof isi === 'object') {
      return Object.fromEntries(
        ['kata', 'arti', 'contoh'].filter((k) => isi[k]).map((k) => [k, String(isi[k])])
      );
    }
  } catch { /* laporan lama */ }
  return usulan ? { kata: usulan } : {};
}

export const PATCH = khususAdmin(async ({ isi, params }) => {
  const id = idSah(params.id);
  const status = pilihan(isi.status, 'Status', ['disetujui', 'ditolak']);
  const db = supabaseAdmin();

  const laporan = hasil(await db.from('laporan_koreksi').select('*').eq('id', id).single());
  // Kalau katanya sudah dihapus, database mengosongkan kata_id di laporan ini.
  if (laporan.kata_id === null && status === 'disetujui') {
    throw new InputSalah('Kata untuk laporan ini sudah dihapus. Tolak atau hapus laporannya.');
  }
  const perubahan = status === 'disetujui' ? bacaUsulan(laporan.usulan_perbaikan) : {};

  // Kata diubah lebih dulu. Kalau langkah ini gagal, laporan tetap menunggu dan bisa dicoba lagi.
  if (laporan.kata_id !== null) {
    hasil(await db.from('kata').update({ ...perubahan, status: 'aktif' }).eq('id', laporan.kata_id));
  }
  hasil(await db.from('laporan_koreksi').update({ status }).eq('id', id));
});
