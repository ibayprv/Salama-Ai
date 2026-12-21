import { khususAdmin, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';
import { InputSalah, pilihan, teks } from '@/lib/server/validasi';

const KOLOM = 'kunci, arti, kelas, status, berkas, petunjuk, pesan, coba_lagi_pada';

export const GET = khususAdmin(async () =>
  hasil(await supabaseAdmin().from('gambar_arti').select(KOLOM).order('arti').limit(5000))
);

function daftarKunci(nilai) {
  if (!Array.isArray(nilai) || nilai.length === 0 || nilai.length > 50) {
    throw new InputSalah('Daftar gambar tidak valid.');
  }
  return nilai.map((k) => teks(k, 'Kunci gambar', 600));
}

// tampil: setujui gambar. ulang: buat gambar baru. tanpa: arti ini tidak perlu gambar.
export const POST = khususAdmin(async ({ isi }) => {
  const db = supabaseAdmin();
  const aksi = pilihan(isi.aksi, 'Aksi', ['tampil', 'ulang', 'tanpa']);
  const kunci = daftarKunci(isi.kunci);

  if (aksi === 'tampil') {
    return hasil(await db.from('gambar_arti').update({ status: 'tampil' })
      .in('kunci', kunci).eq('status', 'tinjau').not('berkas', 'is', null).select(KOLOM));
  }

  if (kunci.length !== 1) throw new InputSalah('Pilih satu gambar saja.');
  const perubahan = aksi === 'ulang'
    ? {
        status: 'antre', percobaan: 0, pesan: null, coba_lagi_pada: new Date().toISOString(),
        petunjuk: teks(isi.petunjuk, 'Petunjuk', 300, { wajib: false }),
      }
    : { status: 'tanpa', pesan: null };
  // Yang sedang dibuat tidak boleh diubah di tengah jalan.
  const data = hasil(await db.from('gambar_arti').update(perubahan)
    .eq('kunci', kunci[0]).neq('status', 'proses').select(KOLOM));
  if (data.length === 0) throw new InputSalah('Gambar sedang dibuat atau tidak ditemukan. Coba lagi sebentar.');
  return data;
});
