import 'server-only';
import crypto from 'crypto';
import { cookies } from 'next/headers';

// Isi cookie: <waktu habis>.<tanda tangan>
// Orang bisa membaca atau mengganti isinya, tapi tanpa SESSION_SECRET
// mereka tidak bisa membuat tanda tangan yang cocok.
const NAMA = 'salama_admin';
const UMUR_DETIK = 2 * 60 * 60; // 2 jam

function tandaTangan(teks) {
  const rahasia = process.env.SESSION_SECRET;
  if (!rahasia || rahasia.length < 32) {
    throw new Error('SESSION_SECRET belum diisi atau kurang dari 32 karakter');
  }
  return crypto.createHmac('sha256', rahasia).update(teks).digest('hex');
}

export async function buatSesi() {
  const habis = String(Date.now() + UMUR_DETIK * 1000);
  const nilai = `${habis}.${tandaTangan(habis)}`;
  (await cookies()).set(NAMA, nilai, {
    httpOnly: true, // JavaScript di browser tidak bisa membacanya
    secure: process.env.NODE_ENV === 'production', // hanya lewat HTTPS
    sameSite: 'strict', // tidak ikut terkirim dari situs lain
    path: '/',
    maxAge: UMUR_DETIK,
  });
}

export async function hapusSesi() {
  (await cookies()).delete(NAMA);
}

export async function sesiSah() {
  const [habis, ttd] = ((await cookies()).get(NAMA)?.value || '').split('.');
  if (!habis || !ttd) return false;
  const a = Buffer.from(ttd);
  const b = Buffer.from(tandaTangan(habis));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  return Date.now() < Number(habis);
}
