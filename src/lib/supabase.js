import { createClient } from '@supabase/supabase-js';
import { seedWords, seedStats } from './seedData';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

let isSupabaseConfigured = false;
let supabase = null;

if (supabaseUrl && supabaseAnonKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    isSupabaseConfigured = true;
  } catch (error) {
    console.warn("Gagal menginisialisasi Supabase client:", error);
  }
}

// Database menyimpan dua nama dialek lama. Tampilan memakai nama baru.
const normalizeWord = (word) => {
  if (!word) return word;
  const newWord = { ...word };
  if (newWord.dialek === 'melayu_ternate') newWord.dialek = 'ternate';
  if (newWord.dialek === 'sula_standar') newWord.dialek = 'sula';
  return newWord;
};

// ==================== MOCK LOCAL STORAGE DATABASE ====================
// Berfungsi sebagai database lokal penuh jika Supabase belum terhubung

// CACHE BUSTER: Hapus data lama (versi sebelumnya dengan 300 kata bernomor)
// Setiap kali versi seed berubah, naikkan angka ini agar data lama di-reset
const SEED_DATA_VERSION = 'v7_dialek_ternate_sula';

// Helper to parse JSON corrections
const parseCorrectionUsulan = (usulanStr) => {
  try {
    const trimmed = usulanStr ? usulanStr.trim() : '';
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        return {
          kata: parsed.kata || '',
          arti: parsed.arti || '',
          contoh: parsed.contoh || ''
        };
      }
    }
  } catch (e) {
    // Fallback
  }
  return { kata: usulanStr, arti: null, contoh: null };
};

const initCacheBuster = () => {
  if (typeof window === 'undefined') return;
  const currentVersion = localStorage.getItem('salama_data_version');
  if (currentVersion !== SEED_DATA_VERSION) {
    // Hapus semua data lama yang usang
    localStorage.removeItem('salama_kata');
    localStorage.removeItem('salama_pengunjung');
    localStorage.removeItem('salama_skor_kuis');
    localStorage.removeItem('salama_rating');
    localStorage.removeItem('salama_laporan_koreksi');
    localStorage.removeItem('salama_komentar_kata');
    localStorage.removeItem('salama_visit_registered');
    localStorage.removeItem('salama_liked_words');
    // Tandai versi baru
    localStorage.setItem('salama_data_version', SEED_DATA_VERSION);
    console.log('[Salama AI] Data lama di-reset. Memuat dataset kosakata terbaru.');
  }
};

// Jalankan cache buster saat modul dimuat
initCacheBuster();

const getLocalData = (key, defaultVal) => {
  if (typeof window === 'undefined') return defaultVal;
  const stored = localStorage.getItem(key);
  if (!stored) {
    localStorage.setItem(key, JSON.stringify(defaultVal));
    return defaultVal;
  }
  try {
    return JSON.parse(stored);
  } catch (e) {
    return defaultVal;
  }
};

const setLocalData = (key, data) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(data));
};

// Fallback logic for words, corrections, ratings, stats, quiz scores, likes, comments
export const getLocalDb = () => {
  initCacheBuster();
  return {
    kata: getLocalData('salama_kata', seedWords),
    laporan_koreksi: getLocalData('salama_laporan_koreksi', []),
    rating: getLocalData('salama_rating', []),
    skor_kuis: getLocalData('salama_skor_kuis', []),
    pengunjung: getLocalData('salama_pengunjung', []),
    komentar_kata: getLocalData('salama_komentar_kata', [])
  };
};

export const localDb = {
  // Kata
  async getWords() {
    const db = getLocalDb();
    return { data: db.kata.filter(k => k.status === 'aktif' || k.status === 'dalam_review'), error: null };
  },
  async getAllWordsAdmin() {
    const db = getLocalDb();
    return { data: db.kata, error: null };
  },
  async insertWord(word) {
    const db = getLocalDb();
    const newWord = {
      ...word,
      id: db.kata.length ? Math.max(...db.kata.map(w => w.id)) + 1 : 1,
      likes: 0,
      status: word.status || 'aktif',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    db.kata.push(newWord);
    setLocalData('salama_kata', db.kata);
    return { data: [newWord], error: null };
  },
  async updateWord(id, updates) {
    const db = getLocalDb();
    const idx = db.kata.findIndex(w => w.id === Number(id));
    if (idx === -1) return { data: null, error: 'Word not found' };
    db.kata[idx] = { ...db.kata[idx], ...updates, updated_at: new Date().toISOString() };
    setLocalData('salama_kata', db.kata);
    return { data: [db.kata[idx]], error: null };
  },
  async deleteWord(id) {
    const db = getLocalDb();
    const filtered = db.kata.filter(w => w.id !== Number(id));
    setLocalData('salama_kata', filtered);
    // Resequence IDs after deletion
    this.resequenceLocalIds();
    return { error: null };
  },
  async deleteWords(ids) {
    const db = getLocalDb();
    const numericIds = ids.map(Number);
    const filtered = db.kata.filter(w => !numericIds.includes(Number(w.id)));
    setLocalData('salama_kata', filtered);
    // Resequence IDs after bulk deletion
    this.resequenceLocalIds();
    return { error: null };
  },
  resequenceLocalIds() {
    const db = getLocalDb();
    const sortedWords = [...db.kata].sort((a, b) => a.id - b.id);
    const idMap = {};
    sortedWords.forEach((word, index) => {
      const oldId = word.id;
      const newId = index + 1;
      if (oldId !== newId) {
        idMap[oldId] = newId;
        word.id = newId;
      }
    });
    // Update references in comments and corrections
    db.komentar_kata.forEach(c => { if (idMap[c.kata_id]) c.kata_id = idMap[c.kata_id]; });
    db.laporan_koreksi.forEach(c => { if (idMap[c.kata_id]) c.kata_id = idMap[c.kata_id]; });
    setLocalData('salama_kata', sortedWords);
    setLocalData('salama_komentar_kata', db.komentar_kata);
    setLocalData('salama_laporan_koreksi', db.laporan_koreksi);
  },
  async deleteCorrections(ids) {
    const db = getLocalDb();
    const numericIds = ids.map(Number);
    const filtered = db.laporan_koreksi.filter(c => !numericIds.includes(Number(c.id)));
    setLocalData('salama_laporan_koreksi', filtered);
    return { error: null };
  },
  async likeWord(id) {
    const db = getLocalDb();
    const idx = db.kata.findIndex(w => w.id === Number(id));
    if (idx === -1) return { data: null, error: 'Word not found' };
    const likes = Number(db.kata[idx].likes || 0) + 1;
    db.kata[idx] = { ...db.kata[idx], likes };
    setLocalData('salama_kata', db.kata);
    return { data: db.kata[idx], error: null };
  },
  async unlikeWord(id) {
    const db = getLocalDb();
    const idx = db.kata.findIndex(w => w.id === Number(id));
    if (idx === -1) return { data: null, error: 'Word not found' };
    const likes = Math.max(0, Number(db.kata[idx].likes || 0) - 1);
    db.kata[idx] = { ...db.kata[idx], likes };
    setLocalData('salama_kata', db.kata);
    return { data: db.kata[idx], error: null };
  },

  // Komentar Kata
  async getWordComments(kataId) {
    const db = getLocalDb();
    const filtered = db.komentar_kata.filter(c => c.kata_id === Number(kataId));
    return { data: filtered, error: null };
  },
  async getAllWordComments() {
    const db = getLocalDb();
    return { data: db.komentar_kata, error: null };
  },
  async insertWordComment(comment) {
    const db = getLocalDb();
    const newComment = {
      ...comment,
      id: db.komentar_kata.length ? Math.max(...db.komentar_kata.map(c => c.id)) + 1 : 1,
      created_at: new Date().toISOString()
    };
    db.komentar_kata.push(newComment);
    setLocalData('salama_komentar_kata', db.komentar_kata);
    return { data: [newComment], error: null };
  },

  // Laporan Koreksi (Koreksi Komunitas)
  async getCorrections() {
    const db = getLocalDb();
    return { data: db.laporan_koreksi, error: null };
  },
  async insertCorrection(correction) {
    const db = getLocalDb();
    const newCorr = {
      ...correction,
      id: db.laporan_koreksi.length ? Math.max(...db.laporan_koreksi.map(c => c.id)) + 1 : 1,
      status: 'menunggu',
      created_at: new Date().toISOString()
    };
    db.laporan_koreksi.push(newCorr);
    setLocalData('salama_laporan_koreksi', db.laporan_koreksi);
    
    if (correction.kata_id) {
      await this.updateWord(correction.kata_id, { status: 'dalam_review' });
    }

    return { data: [newCorr], error: null };
  },
  async updateCorrectionStatus(id, status) {
    const db = getLocalDb();
    const idx = db.laporan_koreksi.findIndex(c => c.id === Number(id));
    if (idx === -1) return { error: 'Correction not found' };
    
    const corr = db.laporan_koreksi[idx];
    corr.status = status;
    setLocalData('salama_laporan_koreksi', db.laporan_koreksi);

    if (status === 'disetujui' && corr.kata_id) {
      const parsed = parseCorrectionUsulan(corr.usulan_perbaikan);
      if (parsed.arti !== null) {
        // Structured update
        await this.updateWord(corr.kata_id, {
          kata: parsed.kata,
          arti: parsed.arti,
          contoh: parsed.contoh,
          status: 'aktif'
        });
      } else {
        // Fallback older single-field format
        await this.updateWord(corr.kata_id, {
          kata: corr.usulan_perbaikan,
          status: 'aktif'
        });
      }
    } else if (status === 'ditolak' && corr.kata_id) {
      await this.updateWord(corr.kata_id, { status: 'aktif' });
    }

    return { error: null };
  },

  async resequenceIds() {
    const db = getLocalDb();
    if (!db.kata || db.kata.length === 0) return { success: true };
    
    // Sort words ascending by current id
    db.kata.sort((a, b) => a.id - b.id);
    
    for (let i = 0; i < db.kata.length; i++) {
      const oldId = db.kata[i].id;
      const newId = i + 1;
      if (oldId !== newId) {
        // Update references first
        db.laporan_koreksi.forEach(c => {
          if (c.kata_id === oldId) c.kata_id = newId;
        });
        db.komentar_kata.forEach(c => {
          if (c.kata_id === oldId) c.kata_id = newId;
        });
        // Then update the word ID
        db.kata[i].id = newId;
      }
    }
    
    setLocalData('salama_kata', db.kata);
    setLocalData('salama_laporan_koreksi', db.laporan_koreksi);
    setLocalData('salama_komentar_kata', db.komentar_kata);
    
    return { success: true };
  },

  // Rating
  async getRatings() {
    const db = getLocalDb();
    return { data: db.rating, error: null };
  },
  async insertRating(rating) {
    const db = getLocalDb();
    const newRating = {
      ...rating,
      id: db.rating.length ? Math.max(...db.rating.map(r => r.id)) + 1 : 1,
      created_at: new Date().toISOString()
    };
    db.rating.unshift(newRating);
    setLocalData('salama_rating', db.rating);
    return { data: [newRating], error: null };
  },

  // Skor Kuis
  async getQuizScores() {
    const db = getLocalDb();
    return { data: db.skor_kuis, error: null };
  },
  async insertQuizScore(score) {
    const db = getLocalDb();
    const newScore = {
      ...score,
      id: db.skor_kuis.length ? Math.max(...db.skor_kuis.map(s => s.id)) + 1 : 1,
      created_at: new Date().toISOString()
    };
    db.skor_kuis.push(newScore);
    setLocalData('salama_skor_kuis', db.skor_kuis);
    return { data: [newScore], error: null };
  },

  // Visitor Counter
  async recordVisit() {
    if (typeof window === 'undefined') return { today: 0, total: 0, history: [] };
    
    const sessionKey = 'salama_visit_registered';
    const registered = sessionStorage.getItem(sessionKey);
    
    const db = getLocalDb();
    const todayStr = new Date().toISOString().split('T')[0];
    
    let todayRecord = db.pengunjung.find(p => p.tanggal === todayStr);
    if (!todayRecord) {
      todayRecord = { id: db.pengunjung.length + 1, tanggal: todayStr, jumlah: 0 };
      db.pengunjung.push(todayRecord);
    }

    if (!registered) {
      todayRecord.jumlah += 1;
      setLocalData('salama_pengunjung', db.pengunjung);
      sessionStorage.setItem(sessionKey, 'true');
    }

    const todayCount = todayRecord.jumlah;
    const totalCount = db.pengunjung.reduce((acc, curr) => acc + curr.jumlah, 0);

    return { today: todayCount, total: totalCount, history: db.pengunjung };
  }
};

// Semua operasi tulis lewat API route di server. Browser hanya membaca.
const kirim = async (url, method, isi) => {
  try {
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: isi === undefined ? undefined : JSON.stringify(isi)
    });
    const json = await res.json();
    if (!res.ok) return { data: null, error: json.error || { message: 'Permintaan gagal.' } };
    return { data: json.data, error: null };
  } catch (err) {
    console.error('[Salama AI] Koneksi gagal:', err);
    return { data: null, error: { message: 'Koneksi ke server gagal.' } };
  }
};

// ==================== DB LAYER SWITCHER ====================
export const db = {
  isFallback: !isSupabaseConfigured,
  
  async getWords() {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('kata')
        .select('*')
        .or('status.eq.aktif,status.eq.dalam_review')
        .order('kata', { ascending: true });
      if (error) console.error("Supabase getWords error:", error);
      return { data: data ? data.map(normalizeWord) : null, error };
    }
    return localDb.getWords();
  },

  async getAllWordsAdmin() {
    if (isSupabaseConfigured) {
      const { data, error } = await kirim('/api/admin/kata', 'GET');
      return { data: data ? data.map(normalizeWord) : null, error };
    }
    const result = await localDb.getAllWordsAdmin();
    return { ...result, data: result.data ? result.data.map(normalizeWord) : result.data };
  },

  // Peta kunci gambar ke nama file. Hanya berisi gambar yang sudah disetujui admin.
  async getGambar() {
    if (!isSupabaseConfigured) return { data: {}, error: null };
    const { data, error } = await supabase.from('gambar_arti').select('kunci, berkas').eq('status', 'tampil');
    if (error) console.error('Supabase getGambar error:', error);
    return { data: Object.fromEntries((data || []).map(g => [g.kunci, g.berkas])), error };
  },

  async getGambarAdmin() {
    if (!isSupabaseConfigured) return { data: [], error: null };
    return kirim('/api/admin/gambar', 'GET');
  },

  async aksiGambar(isi) {
    return kirim('/api/admin/gambar', 'POST', isi);
  },

  async insertWord(word) {
    if (isSupabaseConfigured) {
      const { data, error } = await kirim('/api/admin/kata', 'POST', word);
      return { data: data ? data.map(normalizeWord) : null, error };
    }
    return localDb.insertWord(word);
  },

  async updateWord(id, updates) {
    if (isSupabaseConfigured) {
      const { data, error } = await kirim(`/api/admin/kata/${id}`, 'PATCH', updates);
      return { data: data ? data.map(normalizeWord) : null, error };
    }
    return localDb.updateWord(id, updates);
  },

  async deleteWord(id) {
    if (isSupabaseConfigured) {
      return kirim('/api/admin/kata', 'DELETE', { ids: [id] });
    }
    return localDb.deleteWord(id);
  },

  async deleteWords(ids) {
    if (isSupabaseConfigured) {
      return kirim('/api/admin/kata', 'DELETE', { ids });
    }
    return localDb.deleteWords(ids);
  },

  async deleteCorrections(ids) {
    if (isSupabaseConfigured) {
      return kirim('/api/admin/koreksi', 'DELETE', { ids });
    }
    return localDb.deleteCorrections(ids);
  },

  async likeWord(id) {
    if (isSupabaseConfigured) {
      return kirim(`/api/kata/${id}/like`, 'POST', { aksi: 'like' });
    }
    return localDb.likeWord(id);
  },

  async unlikeWord(id) {
    if (isSupabaseConfigured) {
      return kirim(`/api/kata/${id}/like`, 'POST', { aksi: 'unlike' });
    }
    return localDb.unlikeWord(id);
  },

  // Komentar Kata
  async getWordComments(kataId) {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('komentar_kata')
        .select('*')
        .eq('kata_id', kataId)
        .order('id', { ascending: false });
      if (error) console.error("Supabase getWordComments error:", error);
      return { data, error };
    }
    return localDb.getWordComments(kataId);
  },

  async getAllWordComments() {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('komentar_kata')
        .select('*')
        .order('id', { ascending: false });
      if (error) console.error("Supabase getAllWordComments error:", error);
      return { data, error };
    }
    return localDb.getAllWordComments();
  },

  async insertWordComment(comment) {
    if (isSupabaseConfigured) {
      return kirim('/api/komentar', 'POST', comment);
    }
    return localDb.insertWordComment(comment);
  },

  // Laporan Koreksi (Koreksi Komunitas)
  async getCorrections() {
    if (isSupabaseConfigured) {
      return kirim('/api/admin/koreksi', 'GET');
    }
    return localDb.getCorrections();
  },

  async insertCorrection(correction) {
    if (isSupabaseConfigured) {
      return kirim('/api/koreksi', 'POST', correction);
    }
    return localDb.insertCorrection(correction);
  },

  async updateCorrectionStatus(id, status) {
    if (isSupabaseConfigured) {
      return kirim(`/api/admin/koreksi/${id}`, 'PATCH', { status });
    }
    return localDb.updateCorrectionStatus(id, status);
  },

  // Rating
  async getRatings() {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('rating')
        .select('*')
        .order('id', { ascending: false });
      if (error) console.error("Supabase getRatings error:", error);
      return { data, error };
    }
    return localDb.getRatings();
  },

  async insertRating(rating) {
    if (isSupabaseConfigured) {
      return kirim('/api/rating', 'POST', rating);
    }
    return localDb.insertRating(rating);
  },

  // Skor Kuis
  async getQuizScores() {
    if (isSupabaseConfigured) {
      const { data, error } = await supabase
        .from('skor_kuis')
        .select('*');
      if (error) console.error("Supabase getQuizScores error:", error);
      return { data, error };
    }
    return localDb.getQuizScores();
  },

  async insertQuizScore(score) {
    if (isSupabaseConfigured) {
      return kirim('/api/skor-kuis', 'POST', score);
    }
    return localDb.insertQuizScore(score);
  },

  // Visitor Counter
  async recordVisit() {
    if (isSupabaseConfigured) {
      try {
        // Satu tab browser dihitung satu kunjungan
        const sessionKey = 'salama_visit_registered';
        if (typeof window !== 'undefined' && !sessionStorage.getItem(sessionKey)) {
          sessionStorage.setItem(sessionKey, 'true');
          const { error } = await kirim('/api/kunjungan', 'POST', {});
          if (error) sessionStorage.removeItem(sessionKey);
        }

        const { data, error } = await supabase
          .from('pengunjung')
          .select('*')
          .order('tanggal', { ascending: true });
        if (error) throw error;

        const todayStr = new Date().toISOString().split('T')[0];
        return {
          today: data.find(r => r.tanggal === todayStr)?.jumlah || 0,
          total: data.reduce((acc, curr) => acc + curr.jumlah, 0),
          history: data
        };
      } catch (err) {
        console.error("Supabase recordVisit error:", err);
      }
    }
    return localDb.recordVisit();
  }
};
export default supabase;
