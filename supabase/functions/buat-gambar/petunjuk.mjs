// Aturan menulis petunjuk gambar. Dipisah dari index.ts supaya mudah dibaca dan diuji.

export const GAYA =
  'Flat vector illustration, simple rounded shapes, soft warm colors, single clear subject in the center, plain light cream background, no text, no letters.';

const ATURAN = `You write short image prompts for a children-friendly picture dictionary of the Ternate and Sula languages in North Maluku, Indonesia.
You get an Indonesian meaning, its word class and sometimes a hint from the editor.
Reply with ONE English sentence (max 30 words) describing a concrete scene that shows the meaning clearly. No quotes, no explanation.
Rules:
- Show the meaning itself, not the word as text. Never ask for letters or numbers in the picture.
- For verbs show one person or animal doing the action. For adjectives show the quality with strong contrast, for example a huge elephant next to a tiny mouse.
- Use the setting of tropical islands in eastern Indonesia only when it helps. A mosque is a small Indonesian mosque with a green dome or tiered roof, a crescent moon on top and a minaret.
- People wear modest everyday clothes. No blood, injury, weapons, corpses or nudity. Show harsh words such as death with a gentle symbol, for example a wilted flower.
- Draw rain, water and wind with clearly visible bold blue shapes, never pale ones.
- Follow the editor's hint when there is one.
- If the meaning is a function word that cannot be drawn (and, with, not, this, at) and there is no hint, reply exactly NONE.`;

const KELAS = { kata_benda: 'noun', kata_kerja: 'verb', kata_sifat: 'adjective', kata_ganti: 'pronoun', kata_bilangan: 'number' };

export function pesanUntukAI({ arti, kelas, petunjuk }) {
  return [
    { role: 'system', content: ATURAN },
    { role: 'user', content: `Meaning: ${arti}\nWord class: ${KELAS[kelas] ?? 'unknown'}${petunjuk ? `\nEditor hint: ${petunjuk}` : ''}` },
  ];
}

// Mengembalikan kalimat petunjuk, atau null kalau AI menilai artinya tidak bisa digambar.
export function bacaPetunjuk(hasil) {
  const mentah = hasil?.response ?? hasil?.choices?.[0]?.message?.content;
  const teks = typeof mentah === 'string' ? mentah.trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, ' ') : '';
  if (!teks) throw new Error('AI teks tidak memberi petunjuk gambar.');
  if (/^none\b/i.test(teks)) return null;
  return teks.slice(0, 600);
}

export function kuotaHabis(status, pesan) {
  return status === 429 && /neuron|daily|allocation/i.test(pesan || '');
}

// Kuota Cloudflare diisi ulang pukul 00.00 UTC, yaitu 09.00 WIT. Diberi jeda 5 menit.
export function jedaKuota(sekarang) {
  return new Date(Date.UTC(sekarang.getUTCFullYear(), sekarang.getUTCMonth(), sekarang.getUTCDate() + 1, 0, 5)).toISOString();
}
