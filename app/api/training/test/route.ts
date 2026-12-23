import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getAuthUser } from '@/lib/auth';
import { puoScrivereCampo } from '@/lib/trainingAccess';
import { scoreTest } from '@/lib/trainingEngine';
import { esercizioById, testById } from '@/lib/trainingCatalog';
import { livelloV2, punteggioV2, scoreLift, testV2ById } from '@/lib/trainingTestsV2';
import { loadSesso } from '@/lib/sessoServer';
import { isIdVideo } from '@/lib/testVideo';
import { loadVelocitaOggi } from '@/lib/velocitaPartitaServer';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder'
);

const AREE_LADDER = new Set(['spinta', 'tirata', 'core', 'lombari', 'squat', 'affondi', 'rdl', 'bridge']);

/**
 * POST { test_id, valore }             → salva un risultato test (salvataggio incrementale,
 *                                         apre la sessione test se non ce n'è una aperta)
 * POST { skill_esercizio_id, valore }  → salva un punto della scala skill
 *                                         (riga test_id = 'skill:<esercizio_id>')
 * POST { test_id: 't2-…', valore }     → test v2 da campo (soglie File_DB, verso max/min)
 * POST { test_id: 't2-lift-…', peso, reps } → batteria palestra: 1RM Brzycki (valore),
 *                                         livello dal rapporto 1RM/peso corporeo (setup)
 * POST { test_id: 'video:…', valore, dettaglio } → test dal video (14/12): livello 'video', fuori da rombo e livelli
 *                                         finché Ste non decide le soglie; il dettaglio è l'analisi
 * POST { test_id: 'test-fascia-eq-dx', valore, dettaglio } → l'equilibrio misurato dal video, nel test di sempre
 * POST { action: 'complete' }          → chiude la sessione test aperta
 */

/** Il dettaglio dell'analisi dal video: un oggetto piccolo (niente video, niente punti della posa) */
const DETTAGLIO_MAX = 8000;
function dettaglioVideo(x: unknown): Record<string, unknown> | undefined {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return undefined;
  try { return JSON.stringify(x).length <= DETTAGLIO_MAX ? (x as Record<string, unknown>) : undefined; } catch { return undefined; }
}
export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthUser(request);
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const scrivi = await puoScrivereCampo(userId);
    if (!scrivi.ok) return NextResponse.json({ error: scrivi.motivo }, { status: scrivi.motivo === 'in_pausa' ? 409 : 403 });

    const body = await request.json();

    if (body?.action === 'complete') {
      const { error } = await supabaseAdmin.from('training_test_sessions')
        .update({ completed_at: new Date().toISOString() })
        .eq('user_id', userId).is('completed_at', null);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    const { test_id, skill_esercizio_id, valore } = body || {};
    const isSkill = typeof skill_esercizio_id === 'string' && skill_esercizio_id.length > 0;
    const isVideo = !isSkill && typeof test_id === 'string' && isIdVideo(test_id);
    const dettaglioDalVideo = dettaglioVideo(body?.dettaglio);
    const skillEx = isSkill ? esercizioById(skill_esercizio_id) : undefined;
    const testV2 = !isSkill && !isVideo && typeof test_id === 'string' ? testV2ById(test_id) : undefined;
    const test = isSkill || isVideo || testV2 ? undefined : testById(test_id);
    const isLift = !!testV2?.lift;
    // Lift: peso × reps; tutti gli altri: valore (decimali ammessi per i tempi)
    const num = isLift ? NaN : Number(valore);
    const peso = isLift ? Number(body.peso) : NaN;
    const reps = isLift ? Number(body.reps) : NaN;
    if (isLift) {
      if (!Number.isFinite(peso) || peso < 0 || peso > 500 || !Number.isInteger(reps) || reps < 1 || reps > 12) {
        return NextResponse.json({ error: 'Peso (0-500 kg) o ripetizioni (1-12) non validi' }, { status: 400 });
      }
    } else if (!Number.isFinite(num) || num < 0 || num > 10000
      || (isSkill ? !skillEx || !AREE_LADDER.has(skillEx.area) : !test && !testV2 && !isVideo)) {
      return NextResponse.json({ error: 'Test o valore non valido' }, { status: 400 });
    }

    // Sessione aperta o nuova (baseline se è la prima in assoluto)
    let { data: session } = await supabaseAdmin.from('training_test_sessions')
      .select('id').eq('user_id', userId).is('completed_at', null)
      .order('started_at', { ascending: false }).limit(1).maybeSingle();
    if (!session) {
      const { count } = await supabaseAdmin.from('training_test_sessions')
        .select('*', { count: 'exact', head: true }).eq('user_id', userId);
      const { data: created, error } = await supabaseAdmin.from('training_test_sessions')
        .insert({ user_id: userId, tipo: (count || 0) === 0 ? 'baseline' : 'ritest' })
        .select('id').single();
      if (error || !created) return NextResponse.json({ error: error?.message || 'session' }, { status: 500 });
      session = created;
    }

    // Inserimento con eventuale dettaglio (migration 018): se la colonna manca, riprova senza
    const insertRow = async (row: Record<string, unknown>, dettaglio?: Record<string, unknown>) => {
      const r1 = await supabaseAdmin.from('training_test_results').insert(dettaglio ? { ...row, dettaglio } : row);
      if (r1.error && dettaglio && /dettaglio/.test(r1.error.message)) {
        return supabaseAdmin.from('training_test_results').insert(row);
      }
      return r1;
    };

    // Ragazzo o ragazza (13/11): le soglie del livello per le ragazze (lib/sesso.ts); null = come prima
    const sesso = await loadSesso(userId);

    // Batteria v2 da campo o palestra
    if (testV2) {
      let valoreSalvato: number;
      let livello: string;
      let punteggio: number;
      let dettaglio: Record<string, unknown> | undefined;
      if (testV2.lift) {
        const { data: prof } = await supabaseAdmin.from('profiles').select('training_peso_kg').eq('user_id', userId).maybeSingle();
        const pesoCorporeo = prof?.training_peso_kg != null ? Number(prof.training_peso_kg) : null;
        const sc = scoreLift(testV2, peso, reps, pesoCorporeo, sesso);
        if (!Number.isFinite(sc.oneRm)) return NextResponse.json({ error: 'Non riesco a stimare il massimale: ripetizioni fuori range' }, { status: 400 });
        valoreSalvato = sc.oneRm;
        livello = sc.livello ?? 'base';
        punteggio = sc.punteggio ?? 0;
        dettaglio = { peso, reps, peso_corporeo: pesoCorporeo, rapporto: sc.rapporto, formula: 'brzycki', senza_peso_corporeo: pesoCorporeo === null };
      } else {
        valoreSalvato = num;
        livello = livelloV2(testV2, num, sesso);
        punteggio = punteggioV2(testV2, num, sesso);
      }
      const { error: insertError } = await insertRow({
        user_id: userId, test_session_id: session.id, test_id: testV2.id,
        valore: valoreSalvato, livello_calcolato: livello, punteggio_calcolato: punteggio,
      }, dettaglio ?? dettaglioDalVideo);
      if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });
      return NextResponse.json({ success: true, livello, punteggio, valore: valoreSalvato, dettaglio: dettaglio ?? null });
    }

    // Test dal video (14/12): niente livello né punteggio, il numero e l'analisi
    if (isVideo) {
      const { error: insertError } = await insertRow({
        user_id: userId, test_session_id: session.id, test_id, valore: num, livello_calcolato: 'video', punteggio_calcolato: 0,
      }, dettaglioDalVideo);
      if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });
      return NextResponse.json({ success: true, video: true });
    }

    // Punto scala skill: nessun livello/punteggio (non entra nel rombo), solo il max misurato
    if (isSkill && skillEx) {
      const { error: insertError } = await supabaseAdmin.from('training_test_results').insert({
        user_id: userId,
        test_session_id: session.id,
        test_id: `skill:${skillEx.id}`,
        valore: num,
        livello_calcolato: 'skill',
        punteggio_calcolato: 0,
      });
      if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });
      return NextResponse.json({ success: true, skill: true });
    }

    const scored = scoreTest(test_id, num, sesso)!;
    // l'equilibrio misurato dal video porta anche l'analisi (compensazioni, appoggi)
    const { error: insertError } = await insertRow({
      user_id: userId,
      test_session_id: session.id,
      test_id,
      valore: num,
      livello_calcolato: scored.livello,
      punteggio_calcolato: scored.punteggio,
    }, dettaglioDalVideo);
    if (insertError) return NextResponse.json({ error: insertError.message }, { status: 500 });

    return NextResponse.json({ success: true, livello: scored.livello, punteggio: scored.punteggio });
  } catch (err) {
    console.error('training/test error:', err);
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
}

/**
 * GET ?video=1 → i risultati dei test dal video dell'utente (14/12): righe `video:…`, l'equilibrio a occhi chiusi e
 * le tenute (plank, wall sit, affondo isometrico: anche quelli col cronometro, la pagina tiene quelli dal video),
 * dal più recente, con il dettaglio. Solo i propri dati, solo lettura.
 */
export async function GET(request: NextRequest) {
  try {
    const userId = await getAuthUser(request);
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const q = (conDettaglio: boolean) => supabaseAdmin.from('training_test_results')
      .select(conDettaglio ? 'test_id, valore, created_at, dettaglio' : 'test_id, valore, created_at')
      .eq('user_id', userId).or('test_id.like.video:%,test_id.like.test-fascia-eq-%,test_id.eq.test-core,test_id.eq.t2-wall-sit,test_id.like.t2-affondo-iso-%')
      .order('created_at', { ascending: false }).limit(200);
    const [r0, velocitaOggi] = await Promise.all([q(true), loadVelocitaOggi(userId)]);
    let r = r0;
    if (r.error && /dettaglio/.test(r.error.message)) r = await q(false);
    if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
    // I test di velocità vicino alla partita (21/12): il lucchetto di oggi per la corsa
    return NextResponse.json({ risultati: r.data ?? [], velocitaOggi });
  } catch (err) {
    console.error('training/test GET error:', err);
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
}
