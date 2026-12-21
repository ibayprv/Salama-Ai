// Aturan gambar kosakata yang dipakai halaman kamus dan admin.

// Harus sama dengan fungsi kunci_gambar di supabase/04_gambar.sql.
export const kunciGambar = (word) =>
  `${(word?.arti || '').trim().toLowerCase()}|${word?.kelas_kata || ''}`;

export const urlGambar = (berkas) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/gambar-kata/${berkas}`;

const BILANGAN = {
  satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10,
};

export const jumlahBilangan = (word) =>
  word?.kelas_kata === 'kata_bilangan' ? BILANGAN[(word.arti || '').trim().toLowerCase()] || 0 : 0;
