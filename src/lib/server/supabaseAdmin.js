import 'server-only';
import { createClient } from '@supabase/supabase-js';

// Client ini memakai secret key yang MELEWATI Row Level Security.
// 'server-only' membuat build gagal kalau file ini sampai diimpor halaman browser.
let client = null;

export function supabaseAdmin() {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) throw new Error('SUPABASE_SECRET_KEY belum diisi di environment server');
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}
