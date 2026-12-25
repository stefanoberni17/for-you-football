import { NextRequest, NextResponse } from 'next/server';
import { logEvent } from '@/lib/events';
import { createClient } from '@supabase/supabase-js';
import { getAuthUser } from '@/lib/auth';
import { todayItaly } from '@/lib/dateItaly';
import { momentoDi } from '@/lib/battito';

export const dynamic = 'force-dynamic';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder'
);

const todayDate = todayItaly;

/** Il battito dal client: intero 30-220, variabilità 0-400 o null, qualità buona o media (una misura scarsa non si salva). */
function battitoValido(x: unknown): { bpm: number; rmssd: number | null; qualita: 'buona' | 'media' } | null {
  if (!x || typeof x !== 'object') return null;
  const { bpm, rmssd, qualita } = x as { bpm?: unknown; rmssd?: unknown; qualita?: unknown };
  if (typeof bpm !== 'number' || !Number.isFinite(bpm) || bpm < 30 || bpm > 220) return null;
  if (qualita !== 'buona' && qualita !== 'media') return null;
  const r = typeof rmssd === 'number' && Number.isFinite(rmssd) && rmssd >= 0 && rmssd <= 400 ? Math.round(rmssd) : null;
  return { bpm: Math.round(bpm), rmssd: r, qualita };
}

// ─── GET /api/checkin?userId=X ────────────────────────────────────────────────
// Ritorna il check-in di oggi per l'utente (null se non esiste)
export async function GET(request: NextRequest) {
  try {
    const authUserId = await getAuthUser(request);
    const { searchParams } = new URL(request.url);
    const userId = authUserId;
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const { data, error } = await supabaseAdmin
      .from('daily_checkin')
      .select('*')
      .eq('user_id', userId)
      .eq('date', todayDate())
      .maybeSingle();

    if (error) throw error;

    return NextResponse.json({ checkin: data });
  } catch (error: any) {
    console.error('❌ GET /api/checkin:', error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// ─── POST /api/checkin ────────────────────────────────────────────────────────
// Salva (upsert) il check-in del giorno corrente
export async function POST(request: NextRequest) {
  try {
    const authUserId = await getAuthUser(request);
    const body = await request.json();
    const userId = authUserId;
    if (!userId) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }
    const { physicalState, sleepHours, recoveryQuality, mentalState, presenceYesterday, gambeIndolenzite } = body;

    // Validazione 0-10 per i campi numerici
    const numFields = { physicalState, recoveryQuality, mentalState, presenceYesterday, gambeIndolenzite };
    for (const [key, val] of Object.entries(numFields)) {
      if (val !== null && val !== undefined && (typeof val !== 'number' || val < 0 || val > 10)) {
        return NextResponse.json({ error: `${key} deve essere un numero tra 0 e 10` }, { status: 400 });
      }
    }

    const riga = {
      user_id: userId,
      date: todayDate(),
      physical_state: physicalState ?? null,
      sleep_hours: sleepHours ?? null,
      recovery_quality: recoveryQuality ?? null,
      mental_state: mentalState ?? null,
    };
    // Presenza di ieri (migration 029): se la colonna non c'è ancora, il check-in si salva lo stesso senza
    let { data, error } = await supabaseAdmin
      .from('daily_checkin')
      .upsert({ ...riga, presence_yesterday: presenceYesterday ?? null }, { onConflict: 'user_id,date' })
      .select()
      .single();
    if (error && /presence_yesterday/.test(error.message)) {
      ({ data, error } = await supabaseAdmin.from('daily_checkin').upsert(riga, { onConflict: 'user_id,date' }).select().single());
    }

    if (error) throw error;

    // Gambe indolenzite (migration 047, solo a chi usa il Corpo): scritte a parte, senza la colonna il check-in resta salvato
    if (typeof gambeIndolenzite === 'number') {
      const { error: errG } = await supabaseAdmin.from('daily_checkin').update({ gambe_indolenzite: Math.round(gambeIndolenzite) })
        .eq('user_id', userId).eq('date', todayDate());
      if (errG) console.warn('gambe indolenzite non salvate (migration 047?):', errG.message);
    }

    // Il battito dal dito (migration 044, facoltativo): scritto a parte, così senza la colonna il check-in resta salvato.
    // Si scrive solo se c'è: un secondo salvataggio senza misura non cancella quella di prima.
    const battito = battitoValido(body.battito);
    let battitoSalvato: boolean | undefined;
    if (battito) {
      // Nel check-in è la misura del mattino, con l'ora (migration 045: senza la colonna si salva senza ora)
      const valori = { battito_bpm: battito.bpm, battito_rmssd: battito.rmssd, battito_qualita: battito.qualita };
      let { error: errB } = await supabaseAdmin.from('daily_checkin')
        .update({ ...valori, battito_ora: new Date().toISOString() })
        .eq('user_id', userId).eq('date', todayDate());
      if (errB && /battito_ora/.test(errB.message)) {
        ({ error: errB } = await supabaseAdmin.from('daily_checkin').update(valori).eq('user_id', userId).eq('date', todayDate()));
      }
      battitoSalvato = !errB;
      if (errB) console.warn('checkin battito non salvato (migration 044?):', errB.message);
      else logEvent(userId, 'battito_misurato', { qualita: battito.qualita });
    }
    logEvent(userId, 'checkin_saved');

    return NextResponse.json({ success: true, checkin: data, ...(battitoSalvato === undefined ? {} : { battitoSalvato }) });
  } catch (error: any) {
    console.error('❌ POST /api/checkin:', error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// ─── PATCH /api/checkin ───────────────────────────────────────────────────────
// Il battito misurato FUORI dal check-in (15/12, Ste: «aggiungilo fuori check in»): da I tuoi dati e dalla Home.
// Con il check-in di oggi già fatto si aggiorna la sua riga; senza, si crea una riga con il solo battito
// (non è un check-in: `checkinFatto` in lib/checkinRighe.ts, e il foglio del mattino si apre lo stesso).
// Il check-in fatto dopo non la cancella: il POST scrive solo le sue colonne.
// Mattino o sera lo decide l'ora italiana del server (`momentoDi`, dalle 13 è sera; migration 045): la sera ha
// colonne sue, così non entra nel confronto del mattino. Una misura per momento al giorno, vale l'ultima.
export async function PATCH(request: NextRequest) {
  try {
    const userId = await getAuthUser(request);
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const battito = battitoValido(body?.battito);
    if (!battito) return NextResponse.json({ error: 'misura_non_valida' }, { status: 400 });
    const adesso = new Date();
    const momento = momentoDi(adesso);
    const base = { user_id: userId, date: todayDate() };
    const salva = (valori: Record<string, unknown>) => supabaseAdmin.from('daily_checkin')
      .upsert({ ...base, ...valori }, { onConflict: 'user_id,date' }).select().single();

    let { data, error } = momento === 'sera'
      ? await salva({ battito_sera_bpm: battito.bpm, battito_sera_rmssd: battito.rmssd, battito_sera_qualita: battito.qualita, battito_sera_ora: adesso.toISOString() })
      : await salva({ battito_bpm: battito.bpm, battito_rmssd: battito.rmssd, battito_qualita: battito.qualita, battito_ora: adesso.toISOString() });
    if (error && momento === 'sera' && /battito_sera/.test(error.message)) {
      return NextResponse.json({ success: false, skipped: 'migration_045', momento });
    }
    if (error && /battito_ora/.test(error.message)) {
      ({ data, error } = await salva({ battito_bpm: battito.bpm, battito_rmssd: battito.rmssd, battito_qualita: battito.qualita }));
    }
    if (error) {
      if (/battito_/.test(error.message)) return NextResponse.json({ success: false, skipped: 'migration_044', momento });
      throw error;
    }
    logEvent(userId, 'battito_misurato', { qualita: battito.qualita, fuoriCheckin: true, momento });
    return NextResponse.json({ success: true, checkin: data, momento });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error('❌ PATCH /api/checkin:', msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
