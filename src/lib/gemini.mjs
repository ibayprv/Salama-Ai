import { GoogleGenAI } from '@google/genai';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

// Dibaca saat dipanggil, bukan saat file dimuat, supaya nilai .env.local selalu ikut.
// trim() membuang spasi atau baris baru yang sering ikut saat menyalin API key.
export function getGeminiConfig() {
  return {
    apiKey: (process.env.GEMINI_API_KEY || '').trim(),
    model: (process.env.GEMINI_MODEL || '').trim() || DEFAULT_MODEL,
  };
}

export async function askGemini({ contents, systemInstruction }) {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) throw new Error('GEMINI_API_KEY kosong');

  const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 25000 } });
  const response = await ai.models.generateContent({
    model,
    contents,
    config: { systemInstruction, maxOutputTokens: 2048 },
  });

  const text = response.text?.trim();
  if (!text) {
    const reason = response.candidates?.[0]?.finishReason || response.promptFeedback?.blockReason;
    throw new Error(`Gemini mengirim jawaban kosong (${reason || 'tanpa alasan'})`);
  }
  return text;
}

// Menerjemahkan error Gemini menjadi penyebab dan langkah perbaikan.
export function explainGeminiError(error) {
  const message = error?.message || String(error);
  const status = error?.status;

  if (message.includes('GEMINI_API_KEY kosong')) {
    return 'API key belum terpasang. Isi GEMINI_API_KEY di .env.local atau di Vercel, lalu jalankan ulang atau redeploy.';
  }
  if (/reported as leaked/i.test(message)) {
    return 'API key diblokir Google karena pernah bocor. Buat key baru di Google AI Studio dan hapus key lama.';
  }
  if (/API key not valid|API_KEY_INVALID|API key expired/i.test(message)) {
    return 'API key salah, terpotong, atau kedaluwarsa. Salin ulang key dari Google AI Studio.';
  }
  if (status === 401 || status === 403) {
    return 'Google menolak akses key ini. Cek status key dan project di Google AI Studio.';
  }
  if (status === 404) {
    return `Model "${getGeminiConfig().model}" tidak ditemukan. Ganti GEMINI_MODEL dengan model yang masih aktif.`;
  }
  if (status === 429) {
    return /limit: 0\b/.test(message)
      ? 'Project ini tidak punya kuota gratis untuk model tersebut. Coba project baru atau cek kuota di Google AI Studio.'
      : 'Kuota sedang habis. Tunggu sebentar lalu coba lagi.';
  }
  if (status >= 500) {
    return 'Server Gemini sedang sibuk. Coba lagi beberapa menit lagi.';
  }
  return 'Penyebab belum dikenali. Baca pesan asli dari Google.';
}
