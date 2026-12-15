import { NextRequest, NextResponse } from 'next/server';
import { FILTRO_CHECKIN_FATTO } from '@/lib/checkinRighe';
import { createClient } from '@supabase/supabase-js';
import { getAuthUser } from '@/lib/auth';
import { daysAgoItaly } from '@/lib/dateItaly';

export const dynamic = 'force-dynamic';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder'
);

// ─── GET /api/checkin/history?userId=X&days=30 ────────────────────────────────
// Ritorna tutti i check-in degli ultimi N giorni (default: 30)
export async function GET(request: NextRequest) {
  try {
    const authUserId = await getAuthUser(request);
    const { searchParams } = new URL(request.url);
    const userId = authUserId;
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const days = parseInt(searchParams.get('days') || '30');

    const fromDate = daysAgoItaly(days);

    // `*`: così `presence_yesterday` (migration 029) arriva quando c'è, senza rompere prima
    // Le righe con il solo battito (misurato fuori dal check-in, 15/12) arrivano solo con `conBattito=1`:
    // chi legge i check-in (statistiche, stato recente, recupero del Corpo) non le conta.
    let q = supabaseAdmin
      .from('daily_checkin')
      .select('*')
      .eq('user_id', userId)
      .gte('date', fromDate);
    if (searchParams.get('conBattito') !== '1') q = q.or(FILTRO_CHECKIN_FATTO);
    const { data, error } = await q.order('date', { ascending: true });

    if (error) throw error;

    return NextResponse.json({ checkins: data || [] });
  } catch (error: any) {
    console.error('❌ GET /api/checkin/history:', error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
