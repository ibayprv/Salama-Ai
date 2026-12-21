import { khususAdmin, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';
import { daftarId } from '@/lib/server/validasi';

export const GET = khususAdmin(async () =>
  hasil(await supabaseAdmin().from('laporan_koreksi')
    .select('*, kata:kata_id(*)').order('id', { ascending: false }))
);

export const DELETE = khususAdmin(async ({ isi }) => {
  hasil(await supabaseAdmin().from('laporan_koreksi').delete().in('id', daftarId(isi.ids)));
});
