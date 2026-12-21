import { khususAdmin, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';
import { bacaKata, daftarId } from '@/lib/server/validasi';

export const GET = khususAdmin(async () =>
  hasil(await supabaseAdmin().from('kata').select('*').order('id', { ascending: false }))
);

export const POST = khususAdmin(async ({ isi }) =>
  hasil(await supabaseAdmin().from('kata').insert([bacaKata(isi)]).select())
);

export const DELETE = khususAdmin(async ({ isi }) => {
  hasil(await supabaseAdmin().from('kata').delete().in('id', daftarId(isi.ids)));
});
