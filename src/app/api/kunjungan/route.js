import { publik, hasil } from '@/lib/server/rute';
import { supabaseAdmin } from '@/lib/server/supabaseAdmin';

export const POST = publik('kunjungan', 60, 60_000, async () => {
  hasil(await supabaseAdmin().rpc('catat_kunjungan'));
  return { tercatat: true };
});
