// Pembuat gambar kosakata. Dibangunkan setiap menit oleh jadwal di 05_jadwal_gambar.sql.
// Alurnya: ambil 3 arti dari antrean, minta AI teks menulis petunjuk gambar,
// minta AI gambar menggambar, simpan ke Storage, lalu tunggu persetujuan admin.
import { createClient } from 'npm:@supabase/supabase-js@2.106.2';
import { bacaPetunjuk, GAYA, jedaKuota, kuotaHabis, pesanUntukAI } from './petunjuk.mjs';

const BUCKET = 'gambar-kata';
const MODEL_TEKS = '@cf/aisingapore/gemma-sea-lion-v4-27b-it'; // terlatih untuk bahasa Asia Tenggara
const MODEL_GAMBAR = '@cf/black-forest-labs/flux-1-schnell';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Baris = { kunci: string; arti: string; kelas: string; petunjuk: string; berkas: string | null; percobaan: number };

class GagalAI extends Error {
  constructor(pesan: string, public kuota: boolean) { super(pesan); }
}

async function panggilAI(model: string, isi: unknown) {
  const akun = Deno.env.get('CLOUDFLARE_ACCOUNT_ID')?.trim();
  const token = Deno.env.get('CLOUDFLARE_API_TOKEN')?.trim();
  if (!akun || !token) throw new GagalAI('Secret Cloudflare belum diisi di Supabase.', false);
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(akun)}/ai/run/${model}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(isi),
    signal: AbortSignal.timeout(40_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.result) {
    const pesan = (json.errors ?? []).map((e: { message?: string }) => e.message).join('; ');
    throw new GagalAI(`Cloudflare ${res.status}: ${pesan || 'tanpa keterangan'}`.slice(0, 300), kuotaHabis(res.status, pesan));
  }
  return json.result;
}

async function ubah(baris: Baris, isi: Record<string, unknown>) {
  const { error } = await db.from('gambar_arti').update(isi).eq('kunci', baris.kunci).eq('status', 'proses');
  if (error) throw error;
}

async function kerjakan(baris: Baris) {
  try {
    const petunjuk = bacaPetunjuk(await panggilAI(MODEL_TEKS, { messages: pesanUntukAI(baris), max_tokens: 120, temperature: 0.3 }));
    if (petunjuk === null) {
      await ubah(baris, { status: 'tanpa', pesan: 'AI menilai arti ini sulit digambarkan.' });
      return 'tanpa';
    }

    const { image } = await panggilAI(MODEL_GAMBAR, { prompt: `${petunjuk} ${GAYA}`, steps: 4 });
    if (!image) throw new GagalAI('Cloudflare tidak mengirim gambar.', false);
    const isi = Uint8Array.from(atob(image), (c) => c.charCodeAt(0));

    // Nama file selalu baru, supaya browser tidak menampilkan gambar lama dari cache.
    const berkas = `${crypto.randomUUID()}.jpg`;
    const unggah = await db.storage.from(BUCKET).upload(berkas, isi, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (unggah.error) throw unggah.error;
    await ubah(baris, { status: 'tinjau', berkas, pesan: null });
    if (baris.berkas) await db.storage.from(BUCKET).remove([baris.berkas]);
    return 'jadi';
  } catch (e) {
    const err = e as Error;
    console.error('buat-gambar', baris.kunci, err.message);
    if (e instanceof GagalAI && e.kuota) {
      // Kuota gratis habis: tidak dihitung gagal, lanjut besok setelah kuota diisi ulang.
      await ubah(baris, {
        status: 'antre', percobaan: baris.percobaan - 1, coba_lagi_pada: jedaKuota(new Date()),
        pesan: 'Kuota gratis Cloudflare hari ini habis. Lanjut otomatis besok.',
      });
      return 'kuota';
    }
    const menyerah = baris.percobaan >= 3;
    await ubah(baris, {
      status: menyerah ? 'gagal' : 'antre',
      coba_lagi_pada: new Date(Date.now() + baris.percobaan * 5 * 60_000).toISOString(),
      pesan: err.message.slice(0, 300),
    });
    return 'gagal';
  }
}

Deno.serve(async (req) => {
  const jawab = (status: number, isi: unknown) => Response.json(isi, { status });
  if (req.method !== 'POST') return jawab(405, { error: 'Pakai POST' });

  // Tanpa kunci yang benar, tidak ada kuota yang terpakai.
  const kunci = req.headers.get('x-kunci-pembuat') ?? '';
  const cek = kunci ? await db.rpc('kunci_pembuat_benar', { kunci }) : { data: false, error: null };
  if (cek.error) return jawab(500, { error: 'Gagal memeriksa kunci' });
  if (cek.data !== true) return jawab(401, { error: 'Tidak diizinkan' });

  const { data, error } = await db.rpc('ambil_antrean_gambar', { jumlah: 3 });
  if (error) {
    console.error('buat-gambar antrean', error);
    return jawab(500, { error: 'Gagal membaca antrean' });
  }
  const hasil = await Promise.allSettled((data as Baris[]).map(kerjakan));
  return jawab(200, { hasil: hasil.map((h) => (h.status === 'fulfilled' ? h.value : 'error')) });
});
