// Cek API key Gemini tanpa membuka web. Jalankan: npm run cek-gemini
import { existsSync } from 'node:fs';
import { askGemini, explainGeminiError, getGeminiConfig } from '../src/lib/gemini.mjs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const { apiKey, model } = getGeminiConfig();
console.log(`API key : ${apiKey ? `terpasang (${apiKey.length} karakter)` : 'KOSONG'}`);
console.log(`Model   : ${model}`);

try {
  const text = await askGemini({
    contents: [{ role: 'user', parts: [{ text: 'Balas dengan satu kalimat sapaan singkat.' }] }],
  });
  console.log(`\nBERHASIL. Jawaban Gemini: ${text}`);
} catch (error) {
  console.error(`\nGAGAL. ${explainGeminiError(error)}`);
  console.error(`Pesan asli: ${error.message}`);
  process.exitCode = 1;
}
