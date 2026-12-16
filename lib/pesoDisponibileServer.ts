/** I pesi più pesanti che ha (migration 046, `profiles.training_pesi`). Senza la migration ritorna null. */
import { createClient } from '@supabase/supabase-js';
import { parsePesiMax, pesiMaxVuoti, type PesiMax } from './pesoDisponibile';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder'
);

export async function loadPesiMax(userId: string): Promise<PesiMax | null> {
  try {
    const { data, error } = await supabaseAdmin.from('profiles').select('training_pesi').eq('user_id', userId).maybeSingle();
    if (error) return null; // migration 046 non applicata
    const p = parsePesiMax((data as { training_pesi?: unknown } | null)?.training_pesi);
    return pesiMaxVuoti(p) ? null : p;
  } catch { return null; }
}
