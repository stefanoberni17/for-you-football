/**
 * La lettura del ragazzo dal database (27/12, regole pure in lib/letturaRagazzo.ts). Server-only, fail-soft: senza la migration 048
 * o senza abbastanza dati l'app non chiede niente e tutto resta com'era.
 */
import { createClient } from '@supabase/supabase-js';
import { addDays } from './carta';
import { FILTRO_CHECKIN_FATTO } from './checkinRighe';
import {
  andamentoCore, avvisoDiOggi, domandaStanchezza, dopoIlPrimoCore, dopoLaRisposta, provaSeduta, sensazioniDiFila, SOLITO_GIORNI,
  type AvvisoOggi, type Cambiato, type CheckinGiorno, type EsitoRisposta, type EsitoSeduta, type MotivoDomanda, type ProvaSeduta, type TipoStanchezza,
} from './letturaRagazzo';
import { isSedutaPesante } from './letturaSedute';
import { loadAbitudine, TABELLA_SETTIMANE } from './settimanaServer';
import type { SetLogRow } from './trainingAdapt';
import type { WeekPlan } from './trainingEngine';
import { mondayOfThisWeekRome, oggiDowRome, todayRome } from './trainingPlanner';
import { dataRoma } from './trainingMemoriaBlocchi';
import { nomeBloccoAtleta } from './trainingLabels';

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder',
);
const TABELLA = 'stanchezza_risposte';
const PROVA_GIORNI = 7; // una prova aperta vale per le sedute dei 7 giorni dopo

interface RigaStanchezza { id: string; data: string; motivo: MotivoDomanda; tipo: TipoStanchezza | null; cambiato: Cambiato | null; azione: EsitoRisposta['azione'] | null; esito: EsitoSeduta | null; esito_data: string | null }
const num = (x: unknown) => (x == null ? null : Number(x));

/** Le domande già fatte, dalla più vecchia; null senza la tabella (migration 048). */
async function loadRighe(userId: string): Promise<RigaStanchezza[] | null> {
  const { data, error } = await db.from(TABELLA).select('id, data, motivo, tipo, cambiato, azione, esito, esito_data').eq('user_id', userId).order('data', { ascending: false }).limit(12);
  return error ? null : ((data || []) as RigaStanchezza[]).reverse();
}

async function loadLogs(userId: string, giorni = 70): Promise<SetLogRow[]> {
  const { data } = await db.from('training_set_logs')
    .select('session_key, esercizio_id, serie, lato, unita, quantita_prevista, quantita_fatta, carico_previsto_kg, carico_fatto_kg, rpe, created_at')
    .eq('user_id', userId).gte('created_at', new Date(Date.now() - giorni * 86_400_000).toISOString()).order('created_at', { ascending: false }).limit(1000);
  return ((data || []) as SetLogRow[]).map((l) => ({ ...l, quantita_prevista: Number(l.quantita_prevista), quantita_fatta: num(l.quantita_fatta), carico_previsto_kg: num(l.carico_previsto_kg), carico_fatto_kg: num(l.carico_fatto_kg) }));
}

async function loadStorico(userId: string, oggi: string): Promise<CheckinGiorno[]> {
  const { data } = await db.from('daily_checkin').select('*').eq('user_id', userId).gte('date', addDays(oggi, -(SOLITO_GIORNI + 60))).or(FILTRO_CHECKIN_FATTO).order('date');
  return (data || []).map((c: Record<string, unknown>) => ({ date: String(c.date).slice(0, 10), fisico: num(c.physical_state), recupero: num(c.recovery_quality), sonno: num(c.sleep_hours), mentale: num(c.mental_state), gambe: num(c.gambe_indolenzite) }));
}

/** Le date delle partite delle ultime 9 settimane: quelle che ha segnato, altrimenti il giorno abituale. */
async function loadPartite(userId: string, lunedi: string): Promise<string[]> {
  const primo = addDays(lunedi, -56);
  const [{ data }, abitudine] = await Promise.all([db.from(TABELLA_SETTIMANE).select('lunedi, match_days').eq('user_id', userId).gte('lunedi', primo), loadAbitudine(userId)]);
  const per = new Map((data || []).map((r: { lunedi: string; match_days: number[] | null }) => [String(r.lunedi).slice(0, 10), r.match_days ?? []] as const));
  return Array.from({ length: 9 }, (_, i) => addDays(primo, i * 7)).flatMap((l) => (per.get(l) ?? abitudine?.matchDays ?? []).map((g) => addDays(l, Number(g) - 1)));
}

/** La settimana del giro: 1, 2, 3 di spinta o scarico, dai piani salvati. */
async function loadPiani(userId: string, lunedi: string): Promise<{ plan: WeekPlan | null; planId: string | null; scarico: boolean; spinta: 1 | 2 | 3 | undefined }> {
  const { data } = await db.from('training_plans').select('id, week_start, plan, created_at').eq('user_id', userId).gte('week_start', addDays(lunedi, -21)).order('created_at', { ascending: false }).limit(30);
  const per = new Map<string, { id: string; plan: WeekPlan }>();
  for (const p of (data || []) as { id: string; week_start: string; plan: WeekPlan }[]) { const w = String(p.week_start).slice(0, 10); if (!per.has(w)) per.set(w, p); }
  const ora = per.get(lunedi) ?? null;
  let n = 0;
  for (let i = 0; i < 4; i++) { const p = per.get(addDays(lunedi, -7 * i)); if (!p || p.plan?.scarico) break; n++; }
  return { plan: ora?.plan ?? null, planId: ora?.id ?? null, scarico: !!ora?.plan?.scarico, spinta: n ? (Math.min(3, n) as 1 | 2 | 3) : undefined };
}

export interface LetturaOggi { avviso: AvvisoOggi | null; giorno: number | null; domanda: MotivoDomanda | null }

/** Dopo il check-in: c'è una domanda da fare, o un avviso sulla seduta di oggi? La domanda viene prima. */
export async function letturaDiOggi(userId: string, conFeedback: boolean): Promise<LetturaOggi> {
  const oggi = todayRome(); const lunedi = mondayOfThisWeekRome(); const dow = oggiDowRome();
  const [storico, partite, piani, righe, logs] = await Promise.all([loadStorico(userId, oggi), loadPartite(userId, lunedi), loadPiani(userId, lunedi), loadRighe(userId), loadLogs(userId)]);
  const seduta = piani.plan?.sedute?.find((s) => s.giorno === dow) ?? null;
  let fatta = false;
  if (seduta && piani.planId) {
    const { data } = await db.from('training_session_completions').select('completed_at').eq('user_id', userId).gte('completed_at', `${addDays(oggi, -1)}T00:00:00Z`);
    fatta = (data || []).some((x: { completed_at: string }) => dataRoma(x.completed_at) === oggi);
  }
  const domanda = conFeedback && righe
    ? domandaStanchezza({ storico, oggi, partite, ultimaDomanda: righe[righe.length - 1]?.data ?? null, coreScendono: andamentoCore(logs, oggi).stato === 'scendono' })
    : null;
  const nome = seduta?.titolo ? `«${nomeBloccoAtleta(seduta.titolo)}»` : undefined;
  const avviso = !domanda && !fatta ? avvisoDiOggi({ storico, oggi, partite, sedutaPesante: isSedutaPesante(seduta), nomeSeduta: nome }) : null;
  return { avviso, giorno: avviso && seduta ? seduta.giorno : null, domanda };
}

/** Salva la risposta e dice cosa si fa. `tipo` null = ha chiuso senza rispondere: non cambia niente e non si richiede per una settimana. */
export async function salvaRisposta(userId: string, r: { motivo: MotivoDomanda; tipo: TipoStanchezza | null; cambiato: Cambiato | null }): Promise<EsitoRisposta | null> {
  const oggi = todayRome();
  let esito: EsitoRisposta | null = null;
  if (r.tipo) {
    const [righe, piani] = await Promise.all([loadRighe(userId), loadPiani(userId, mondayOfThisWeekRome())]);
    const passati = (righe ?? []).filter((x) => x.tipo === 'spossato' && x.esito).map((x) => x.esito as EsitoSeduta);
    esito = dopoLaRisposta({ motivo: r.motivo, tipo: r.tipo, cambiato: r.cambiato ?? 'niente', spinta: !piani.scarico, settimanaDiSpinta: piani.spinta, sensazioni: sensazioniDiFila(passati) });
  }
  const { error } = await db.from(TABELLA).upsert({ user_id: userId, data: oggi, motivo: r.motivo, tipo: r.tipo, cambiato: r.cambiato, azione: esito?.azione ?? null }, { onConflict: 'user_id,data' });
  if (error) console.warn('stanchezza non salvata (migration 048?):', error.message);
  return esito;
}

/** La prova ancora aperta: la risposta diceva «guardiamo la prossima seduta» e nessuna seduta ha ancora deciso. */
const provaAperta = (righe: RigaStanchezza[] | null, oggi: string) => (righe ?? []).filter((x) => x.azione === 'prova' && (!x.esito || x.esito === 'da_rivedere' || x.esito === 'non_si_vede') && x.data >= addDays(oggi, -PROVA_GIORNI)).pop() ?? null;

/** Dopo l'ultima serie di un core, con una prova aperta: se va peggio del solito si propone lì la versione leggera. */
export async function verificaPrimoCore(userId: string, sessionKey: string, esercizioId: string): Promise<boolean> {
  if (!provaAperta(await loadRighe(userId), todayRome())) return false;
  return dopoIlPrimoCore(await loadLogs(userId, 50), sessionKey, esercizioId) === 'proponi_leggera';
}

/** A fine seduta: se c'è una prova aperta la chiude con quello che hanno detto gli esercizi. */
export async function chiudiProva(userId: string, sessionKey: string, votoSeduta: number | null): Promise<Pick<ProvaSeduta, 'esito' | 'testo'> | null> {
  const oggi = todayRome();
  const aperta = provaAperta(await loadRighe(userId), oggi);
  if (!aperta) return null;
  const [logs, { data: prima }] = await Promise.all([
    loadLogs(userId, 50),
    db.from('training_session_completions').select('rpe').eq('user_id', userId).neq('session_key', sessionKey).not('rpe', 'is', null).order('completed_at', { ascending: false }).limit(6),
  ]);
  const p = provaSeduta({ logs, sessionKey, votoSeduta, votiPrima: (prima || []).map((x: { rpe: number }) => Number(x.rpe)) });
  if (p.esito === 'non_si_vede') return null; // una seduta di fascia o tecnica non decide: si aspetta la prossima
  await db.from(TABELLA).update({ esito: p.esito, esito_data: oggi }).eq('id', aperta.id);
  return { esito: p.esito, testo: p.testo };
}

/** Per la pagina della seduta: perché questa settimana le sedute pesanti partono già leggere, o null. Il ragazzo può sempre scegliere «Normale». */
export async function leggeraQuestaSettimana(userId: string): Promise<{ motivo: string } | null> {
  const oggi = todayRome(); const lunedi = mondayOfThisWeekRome();
  const righe = await loadRighe(userId);
  const ultima = (righe ?? [])[(righe ?? []).length - 1];
  if (!ultima) return null;
  if (ultima.esito === 'vera' && ultima.esito_data && ultima.esito_data >= lunedi) return { motivo: 'Gli esercizi importanti ti sono costati più del solito: questa settimana le sedute pesanti sono più leggere.' };
  if (ultima.azione === 'riposo' && ultima.data >= addDays(oggi, -3)) return { motivo: 'Hai avuto un malanno: se non stai ancora bene oggi riposa, altrimenti parti con la versione leggera.' };
  return null;
}
