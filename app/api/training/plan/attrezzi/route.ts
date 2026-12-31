import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getAuthUser } from '@/lib/auth';
import { puoScrivereCampo } from '@/lib/trainingAccess';
import { loadContextV2 } from '@/lib/trainingPlannerV2';
import { cambiaAttrezzi } from '@/lib/cambioAttrezzi';
import { attrezziValidi, sedutaOriginale } from '@/lib/attrezziOggi';
import { mondayOfThisWeekRome, oggiDowRome } from '@/lib/trainingPlanner';
import { statoSeduta } from '@/lib/trainingRequest';
import type { WeekPlan } from '@/lib/trainingEngine';

export const maxDuration = 60;

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder'
);

/**
 * POST { plan_id, giorno, attrezzatura: string[] | null } — una seduta con gli attrezzi che ha oggi (Ste, 31/12).
 * `[]` = solo corpo libero, `null` = torna alla seduta di prima. Senza Claude, fuori dal tetto delle rigenerazioni; si aggiorna
 * la seduta nel piano salvato (come il posticipo: la chiave dei log resta la stessa), il setup non cambia.
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthUser(request);
    if (!userId) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    const scrivi = await puoScrivereCampo(userId);
    if (!scrivi.ok) return NextResponse.json({ error: scrivi.motivo }, { status: scrivi.motivo === 'in_pausa' ? 409 : 403 });
    const body = await request.json().catch(() => ({}));
    const planId = typeof body?.plan_id === 'string' ? body.plan_id : null;
    const giorno = Number(body?.giorno);
    const indietro = body?.attrezzatura === null;
    const attrezzatura = attrezziValidi(body?.attrezzatura);
    if (!planId || !Number.isInteger(giorno) || giorno < 1 || giorno > 7 || (!indietro && !attrezzatura)) return NextResponse.json({ error: 'plan_id, giorno e attrezzatura obbligatori' }, { status: 400 });

    const [{ data: row }, { data: ultimo }, { data: done }, { data: prof }] = await Promise.all([
      supabaseAdmin.from('training_plans').select('id, week_start, plan').eq('id', planId).eq('user_id', userId).maybeSingle(),
      supabaseAdmin.from('training_plans').select('id').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
      supabaseAdmin.from('training_session_completions').select('session_key').eq('user_id', userId).eq('plan_id', planId),
      supabaseAdmin.from('profiles').select('training_attrezzatura').eq('user_id', userId).maybeSingle(),
    ]);
    if (!row?.plan) return NextResponse.json({ error: 'piano non trovato' }, { status: 404 });
    if (ultimo?.id !== planId || row.week_start !== mondayOfThisWeekRome()) return NextResponse.json({ error: 'Il piano è cambiato: torna all\'allenamento e riapri la seduta.' }, { status: 409 });
    const plan = row.plan as WeekPlan;
    const attuale = plan.sedute.find((s) => s.giorno === giorno);
    if (!attuale) return NextResponse.json({ error: 'nessuna seduta in quel giorno' }, { status: 404 });
    const stato = statoSeduta(giorno, oggiDowRome(), (done || []).some((d: { session_key: string }) => d.session_key === `${planId}#${giorno}`));
    if (stato === 'fatta' || stato === 'saltata') return NextResponse.json({ error: stato === 'fatta' ? 'Questa seduta l\'hai già fatta.' : 'Questa seduta è passata.' }, { status: 409 });

    let seduta = sedutaOriginale(attuale);
    if (!indietro) {
      const livello = scrivi.accesso.manuale ? null : scrivi.accesso.livello;
      const ctx = await loadContextV2(userId, livello, attrezzatura!);
      const esito = cambiaAttrezzi(ctx, plan, giorno, attrezziValidi(prof?.training_attrezzatura) ?? []);
      if (!esito.seduta) {
        console.warn('training/plan/attrezzi: nessuna versione', JSON.stringify({ giorno, attrezzatura, violazioni: esito.violazioni }));
        return NextResponse.json({ error: 'Con questi attrezzi oggi non trovo una versione buona. Aggiungi quello che hai, oppure sposta la seduta a domani.' }, { status: 409 });
      }
      if (esito.invariata && !attuale.cambio_attrezzi) return NextResponse.json({ success: true, invariata: true });
      seduta = esito.seduta;
    }
    const nuovo: WeekPlan = { ...plan, sedute: plan.sedute.map((s) => (s.giorno === giorno ? seduta : s)) };
    const { error } = await supabaseAdmin.from('training_plans').update({ plan: nuovo }).eq('id', planId).eq('user_id', userId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('training/plan/attrezzi error:', err);
    return NextResponse.json({ error: 'internal' }, { status: 500 });
  }
}
