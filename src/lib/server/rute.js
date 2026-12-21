import 'server-only';
import { NextResponse } from 'next/server';
import { sesiSah } from './sesi';
import { melebihiBatas } from './batas';
import { InputSalah } from './validasi';

const gagal = (pesan, status) =>
  NextResponse.json({ data: null, error: { message: pesan } }, { status });

// Lempar error database supaya ditangani di satu tempat.
export function hasil({ data, error }) {
  if (error) throw error;
  return data;
}

async function jalankan(request, konteks, kerja) {
  try {
    const params = konteks?.params ? await konteks.params : {};
    let isi = {};
    if (request.method !== 'GET') {
      isi = await request.json().catch(() => null);
      if (!isi || typeof isi !== 'object' || Array.isArray(isi)) {
        return gagal('Format data tidak valid.', 400);
      }
    }
    const data = await kerja({ isi, params, request });
    return NextResponse.json({ data: data ?? null, error: null });
  } catch (err) {
    if (err instanceof InputSalah) return gagal(err.message, 400);
    if (err?.code === '23503') return gagal('Data terkait tidak ditemukan atau masih dipakai.', 409);
    // Detail asli hanya masuk log server, tidak dikirim ke browser.
    console.error('[Salama AI]', request.method, new URL(request.url).pathname, err);
    return gagal('Terjadi kesalahan server.', 500);
  }
}

// Untuk route publik: siapa pun boleh memanggil, tapi jumlahnya dibatasi.
export const publik = (nama, maks, jendelaMs, kerja) => async (request, konteks) => {
  if (melebihiBatas(request, nama, maks, jendelaMs)) {
    return gagal('Terlalu banyak permintaan. Coba lagi beberapa saat.', 429);
  }
  return jalankan(request, konteks, kerja);
};

// Untuk route admin: sesi SELALU dicek sebelum kerja dijalankan.
export const khususAdmin = (kerja) => async (request, konteks) => {
  let sah = false;
  try {
    sah = await sesiSah();
  } catch (err) {
    console.error('[Salama AI] Sesi:', err.message);
  }
  if (!sah) return gagal('Sesi berakhir. Silakan login kembali.', 401);
  return jalankan(request, konteks, kerja);
};
