// Aturan menulis petunjuk gambar. Dipisah dari index.ts supaya mudah dibaca dan diuji.

export const GAYA =
  'Flat vector illustration, simple rounded shapes, soft warm colors, single clear subject in the center, plain light cream background, no text, no letters.';

const ATURAN = `You write image prompts for a picture dictionary of the Ternate and Sula languages in North Maluku, Indonesia.
You get a meaning in INDONESIAN, its word class and sometimes a hint from the editor.
Beware of Indonesian words that look English: "air" means water, "batu" means stone, "abu" means ash.
Reply with exactly two lines:
ENGLISH: the English translation of the meaning
SCENE: one short English sentence (max 25 words) describing the picture
Rules for SCENE:
- For a noun, draw ONLY that object, large and alone, typical and easy to recognise. No people unless the noun itself is a person or body part. "air" is a clear glass of water with a big blue water drop.
- For a verb, show one person or animal clearly doing exactly that action.
- For an adjective, show two similar things side by side with strong contrast, for example a huge elephant next to a tiny mouse.
- Nothing extra that could suggest another meaning. Never ask for letters or numbers in the picture.
- A mosque is a small Indonesian mosque with a green dome, a crescent moon on top and a minaret.
- People are fully dressed in modest everyday clothes. No blood, injury, weapons, corpses or nudity. Show harsh words such as death with a gentle symbol, for example a wilted flower.
- Draw rain, water and wind with clearly visible bold blue shapes, never pale ones.
- Follow the editor's hint when there is one.
- If the meaning is a function word that cannot be drawn (and, with, not, this, at) and there is no hint, write SCENE: NONE`;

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
  // Baris ENGLISH hanya memaksa AI menerjemahkan dulu. Yang dipakai menggambar hanya baris SCENE.
  const adegan = typeof mentah === 'string' ? mentah.match(/SCENE:\s*([\s\S]+)/i)?.[1] ?? '' : '';
  const teks = adegan.trim().replace(/^["']+|["']+$/g, '').replace(/\s+/g, ' ');
  if (!teks) throw new Error('AI teks tidak memberi petunjuk gambar.');
  if (/^none\b/i.test(teks)) return null;
  return teks.slice(0, 600);
}

export function kuotaHabis(status, pesan) {
  return status === 429 && /neuron|daily|allocation/i.test(pesan || '');
}

// Menurut dokumentasi, kuota diisi ulang pukul 00.00 UTC (09.00 WIT), tetapi kenyataannya bisa terlambat.
// Karena itu antrean mencoba lagi setiap jam. Panggilan yang ditolak tidak memakai kuota.
export function jedaKuota(sekarang) {
  return new Date(sekarang.getTime() + 60 * 60_000).toISOString();
}
