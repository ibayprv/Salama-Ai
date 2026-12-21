import 'server-only';

// Kesalahan input. Pesannya aman ditampilkan ke pengguna.
export class InputSalah extends Error {}

export function teks(nilai, nama, maks, { wajib = true } = {}) {
  if (nilai === undefined || nilai === null || nilai === '') {
    if (wajib) throw new InputSalah(`${nama} wajib diisi.`);
    return '';
  }
  if (typeof nilai !== 'string') throw new InputSalah(`${nama} harus berupa teks.`);
  const hasil = nilai.trim();
  if (wajib && !hasil) throw new InputSalah(`${nama} wajib diisi.`);
  if (hasil.length > maks) throw new InputSalah(`${nama} maksimal ${maks} karakter.`);
  return hasil;
}

export function bulat(nilai, nama, min, maks) {
  const angka = typeof nilai === 'string' && nilai.trim() !== '' ? Number(nilai) : nilai;
  if (!Number.isInteger(angka) || angka < min || angka > maks) {
    throw new InputSalah(`${nama} tidak valid.`);
  }
  return angka;
}

export function pilihan(nilai, nama, daftar) {
  if (!daftar.includes(nilai)) throw new InputSalah(`${nama} tidak valid.`);
  return nilai;
}

export const idSah = (nilai) => bulat(nilai, 'ID', 1, Number.MAX_SAFE_INTEGER);

export function daftarId(nilai) {
  if (!Array.isArray(nilai) || nilai.length === 0 || nilai.length > 1000) {
    throw new InputSalah('Daftar ID tidak valid.');
  }
  return nilai.map(idSah);
}

// Hanya kolom yang disebut di sini yang bisa masuk ke tabel kata.
// Kolom lain dari browser (misalnya id atau likes) diabaikan.
export function bacaKata(isi) {
  const slug = pilihan(isi.dialek, 'Dialek', ['ternate', 'melayu_ternate', 'tidore', 'sula', 'sula_standar']);
  return {
    kata: teks(isi.kata, 'Kosakata', 200),
    bahasa: pilihan(isi.bahasa, 'Bahasa', ['ternate', 'sula']),
    // Constraint di database memakai nama lama untuk dua dialek ini.
    dialek: { ternate: 'melayu_ternate', sula: 'sula_standar' }[slug] || slug,
    arti: teks(isi.arti, 'Arti', 500),
    kelas_kata: pilihan(isi.kelas_kata, 'Kelas kata', [
      'kata_benda', 'kata_kerja', 'kata_sifat', 'kata_ganti', 'kata_bilangan',
    ]),
    contoh: teks(isi.contoh, 'Contoh', 1000, { wajib: false }),
    status: pilihan(isi.status, 'Status', ['aktif', 'dalam_review']),
  };
}
