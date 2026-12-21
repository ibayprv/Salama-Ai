import { khususAdmin, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';
import { bacaKata, idSah, InputSalah } from '@/lib/server/validasi';

export const PATCH = khususAdmin(async ({ isi, params }) => {
  const id = idSah(params.id);
  const data = hasil(await supabaseAdmin().from('kata').update(bacaKata(isi)).eq('id', id).select());
  if (data.length === 0) throw new InputSalah(`Kata dengan ID ${id} tidak ditemukan.`);
  return data;
});
