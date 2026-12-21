import 'server-only';

// Pembatas jumlah permintaan per alamat IP, disimpan di memori.
// Cukup untuk satu server. Di layanan dengan banyak instance (misalnya Vercel)
// tiap instance menghitung sendiri, jadi batasnya lebih longgar.
const catatan = new Map();

export function ambilIp(request) {
  const daftar = request.headers.get('x-forwarded-for');
  return daftar ? daftar.split(',')[0].trim() : 'unknown';
}

export function melebihiBatas(request, nama, maks, jendelaMs) {
  const sekarang = Date.now();
  if (catatan.size > 5000) {
    for (const [k, v] of catatan) if (v.reset <= sekarang) catatan.delete(k);
  }
  const kunci = `${nama}:${ambilIp(request)}`;
  const data = catatan.get(kunci);
  if (!data || data.reset <= sekarang) {
    catatan.set(kunci, { jumlah: 1, reset: sekarang + jendelaMs });
    return false;
  }
  data.jumlah += 1;
  return data.jumlah > maks;
}
