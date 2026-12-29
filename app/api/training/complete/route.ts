import { NextRequest, NextResponse } from 'next/server';
import { STATI_FASCIA, ZONE_FASCIA, type StatoFascia } from '@/lib/trainingFascia';
import { createClient } from '@supabase/supabase-js';
import { getAuthUser } from '@/lib/auth';
import { puoScrivereCampo } from '@/lib/trainingAccess';
import { detectPain } from '@/lib/trainingPlanner';
// Voto 1-10 → le tre scelte storiche (i consumatori vecchi leggono `feedback`): stessa soglia della memoria dei blocchi
import { feedbackDaRpe, GIUDIZI, type Giudizio } from '@/lib/trainingMemoriaBlocchi';
import { dataDiGiorno } from '@/lib/trainingResoconto';
import { risultatiDallaSeduta, type RisultatoConData } from '@/lib/trainingRitest';
import type { SetLogRow } from '@/lib/trainingAdapt';
import { chiudiProva } from '@/lib/letturaServer';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder'
);

// Il feedback sulla seduta intera resta a tre valori (vincolo della colonna); i blocchi ne hanno quattro (29/12)
const FEEDBACK_SEDUTA = ['facile', 'ok', 'duro'] as const;
type FeedbackSeduta = (typeof FEEDBACK_SEDUTA)[number];

/**
 * POST { plan_id, giorno, feedback?, rpe?, blocchi?, note? } → seduta completata.
 * `rpe` 1-10 sulla seduta intera e `blocchi` [{ id, nome, giudizio }] (migration 026): se le colonne
 * mancano, il completamento passa lo stesso senza (`skipped: 'migration_026'`).
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthUser(request);
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const scrivi = await puoScrivereCampo(userId);
    if (!scrivi.ok) return NextResponse.json({ error: scrivi.motivo }, { status: scrivi.motivo === 'in_pausa' ? 409 : 403 });

    const body = await request.json();
    const { plan_id, giorno, note } = body;
    if (!plan_id || !giorno) return NextResponse.json({ error: 'plan_id e giorno obbligatori' }, { status: 400 });
    const rpe = body.rpe == null ? null : Number(body.rpe);
    if (rpe !== null && (!Number.isInteger(rpe) || rpe < 1 || rpe > 10)) return NextResponse.json({ error: 'rpe non valido' }, { status: 400 });
    let feedback: FeedbackSeduta | null = (FEEDBACK_SEDUTA as readonly string[]).includes(body.feedback) ? body.feedback : null;
    if (body.feedback && !feedback) return NextResponse.json({ error: 'feedback non valido' }, { status: 400 });
    if (!feedback && rpe !== null) feedback = feedbackDaRpe(rpe);
    // Giudizio per blocco: solo righe ben formate, max 8
    // Giudizio per blocco (facile/giusto/duro) OPPURE, per il rolling (28/9), zone + stato (ok/teso/fastidio)
    type BloccoIn = { id?: unknown; nome?: unknown; giudizio?: unknown; zone?: unknown; stato?: unknown; saltato?: unknown; fatti?: unknown; totali?: unknown };
    // 19/12: esercizi fatti sul totale del blocco (lib/trainingSaltati); un blocco saltato per intero non ha giudizio
    const conteggi = (b: BloccoIn) => {
      const totali = Number(b.totali), fatti = Number(b.fatti);
      if (!Number.isInteger(totali) || totali < 1 || totali > 60 || !Number.isInteger(fatti) || fatti < 0) return {};
      return { fatti: Math.min(fatti, totali), totali };
    };
    const blocchi = Array.isArray(body.blocchi)
      ? (body.blocchi as unknown[]).filter((b): b is BloccoIn => !!b && typeof b === 'object' && typeof (b as BloccoIn).id === 'string')
        .map((b) => {
          const id = String(b.id).slice(0, 80);
          const nome = typeof b.nome === 'string' ? b.nome.slice(0, 80) : id;
          const c = conteggi(b);
          if (b.saltato === true || c.fatti === 0) return { id, nome, saltato: true as const, fatti: 0, totali: c.totali ?? 1 };
          if ((GIUDIZI as readonly string[]).includes(String(b.giudizio))) return { id, nome, giudizio: b.giudizio as Giudizio, ...c };
          const zone = Array.isArray(b.zone) ? (b.zone as unknown[]).filter((z): z is string => typeof z === 'string' && (ZONE_FASCIA as readonly string[]).includes(z)).slice(0, ZONE_FASCIA.length) : [];
          const stato = (STATI_FASCIA as readonly string[]).includes(String(b.stato)) ? (b.stato as StatoFascia) : null;
          if (!zone.length && !stato) return c.totali ? { id, nome, ...c } : null;
          return { id, nome, zone, stato: stato ?? 'teso', ...c };
        })
        .filter((b): b is NonNullable<typeof b> => b !== null).slice(0, 12)
      : [];

    // Migration 032 (20/10): durata reale dal player (secondi, 1'-4h) e giorno programmato dal piano (week_start + giorno − 1)
    const durataSec = body.durata_reale_sec == null ? null : Math.round(Number(body.durata_reale_sec));
    const durataReale = durataSec != null && Number.isFinite(durataSec) && durataSec >= 60 && durataSec <= 14400 ? durataSec : null;
    let dataProgrammata: string | null = null;
    try {
      const { data: planRow } = await supabaseAdmin.from('training_plans').select('week_start').eq('id', plan_id).eq('user_id', userId).maybeSingle();
      const ws = (planRow as { week_start?: string } | null)?.week_start;
      const g = Number(giorno);
      if (ws && Number.isInteger(g) && g >= 1 && g <= 7) dataProgrammata = dataDiGiorno(String(ws).slice(0, 10), g);
    } catch { /* fail-soft: senza data programmata */ }

    const sessionKey = `${plan_id}#${giorno}`;
    const base = {
      user_id: userId, plan_id, session_key: sessionKey, feedback,
      note: typeof note === 'string' ? note.slice(0, 500) : null,
    };
    let skipped: string | undefined;
    const con026 = { ...base, rpe, feedback_blocchi: blocchi.length ? blocchi : null };
    let { error } = await supabaseAdmin.from('training_session_completions')
      .upsert({ ...con026, data_programmata: dataProgrammata, durata_reale_sec: durataReale }, { onConflict: 'user_id,session_key' });
    if (error && /data_programmata|durata_reale_sec/i.test(error.message)) {
      // Migration 032 non applicata: si salva senza data programmata e durata reale
      skipped = 'migration_032';
      ({ error } = await supabaseAdmin.from('training_session_completions').upsert(con026, { onConflict: 'user_id,session_key' }));
    }
    if (error && /rpe|feedback_blocchi|column/i.test(error.message)) {
      // Migration 026 non applicata: si salva come prima
      skipped = 'migration_026';
      ({ error } = await supabaseAdmin.from('training_session_completions').upsert(base, { onConflict: 'user_id,session_key' }));
    }
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // "La scala si aggiorna anche durante le settimane" (Ste, 26/10): dai log della seduta, le serie alla soglia del gradino
    // diventano un risultato skill vero (fire-and-forget, fail-soft: la seduta è già salvata)
    aggiornaScaleDaiLog(userId, sessionKey, rpe).catch((e) => console.error('training/complete: scale dai log', e));

    // Regola dolore: nota che segnala dolore → pain-hold finché l'utente non sblocca
    let painHold = false;
    if (typeof note === 'string' && detectPain(note)) {
      painHold = true;
      await supabaseAdmin.from('profiles').update({ training_pain_hold: true }).eq('user_id', userId);
    }

    // Si era detto più stanco del solito: cosa hanno detto gli esercizi (27/12, lib/letturaRagazzo)
    const lettura = await chiudiProva(userId, sessionKey, rpe).catch(() => null);

    return NextResponse.json({ success: true, painHold, lettura, ...(skipped ? { skipped } : {}) });
  } catch (err) {
    console.error('training/complete error:', err);
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
}

/** Legge i log per serie della seduta e i risultati salvati; i gradini raggiunti in seduta diventano righe `skill:<id>`. */
async function aggiornaScaleDaiLog(userId: string, sessionKey: string, votoSeduta: number | null): Promise<void> {
  const [{ data: logs, error: eLogs }, { data: results }] = await Promise.all([
    supabaseAdmin.from('training_set_logs').select('session_key, esercizio_id, serie, lato, unita, quantita_prevista, quantita_fatta, carico_previsto_kg, carico_fatto_kg, rpe, created_at')
      .eq('user_id', userId).eq('session_key', sessionKey).limit(200),
    supabaseAdmin.from('training_test_results').select('test_id, valore, livello_calcolato, punteggio_calcolato, created_at')
      .eq('user_id', userId).order('created_at', { ascending: false }).limit(400),
  ]);
  if (eLogs || !logs?.length) return;
  const rows = (logs as SetLogRow[]).map((l) => ({ ...l, quantita_prevista: Number(l.quantita_prevista), quantita_fatta: l.quantita_fatta == null ? null : Number(l.quantita_fatta) }));
  const nuovi = risultatiDallaSeduta(rows, ((results || []) as RisultatoConData[]).map((r) => ({ ...r, valore: Number(r.valore) })), votoSeduta);
  if (!nuovi.length) return;
  // Sessione test aperta o nuova (come /api/training/test): i risultati in seduta non la chiudono
  let { data: session } = await supabaseAdmin.from('training_test_sessions').select('id').eq('user_id', userId).is('completed_at', null).order('started_at', { ascending: false }).limit(1).maybeSingle();
  if (!session) {
    const { data: created } = await supabaseAdmin.from('training_test_sessions').insert({ user_id: userId, tipo: 'ritest' }).select('id').single();
    session = created;
  }
  if (!session) return;
  await supabaseAdmin.from('training_test_results').insert(nuovi.map((n) => ({
    user_id: userId, test_session_id: session!.id, test_id: `skill:${n.skill_esercizio_id}`, valore: n.valore, livello_calcolato: 'skill', punteggio_calcolato: 0,
  })));
}
