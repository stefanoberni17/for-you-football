/**
 * "Il Campo oggi" (20/10, riordino della home): la lettura LEGGERA del Campo per la home e per la tab bar.
 * Niente rombo, carico, mese o livelli (quelli stanno in /api/training/state): solo la seduta di oggi,
 * le sedute della settimana con il loro stato, i giorni squadra/partita e i resoconti da chiedere.
 * Server-only (service role). Fail-soft: ogni lettura che manca lascia il pezzo vuoto, mai un errore.
 */
import { calendarioDellaSettimana } from '@/lib/settimanaServer';
import { loadStatoDolore } from './trainingDoloreServer';
import { applicaFaseDolore, faseRiga } from './doloreFasi';
import { accessoCampo } from './trainingAccess';
import { createClient } from '@supabase/supabase-js';
import { loadSquadraCompleta, mondayOfThisWeekRome, oggiDowRome, todayRome } from './trainingPlanner';
import { loadResoconti } from './trainingResocontoServer';
import { applicaResoconti, resocontiDaChiedere, type TipoResoconto } from './trainingResoconto';
import { giorniSquadra } from './trainingLoad';
import { giorniPartita } from './trainingSquadra';
import { statoSeduta, type StatoSeduta } from './trainingRequest';
import { nomeBloccoAtleta } from './trainingLabels';
import type { PlanSession } from './trainingEngine';
import { getConsents } from './consent';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder'
);

export interface SedutaOggi {
  giorno: number;
  titolo: string;
  tipo: PlanSession['tipo'];
  durataMin: number;
  aperturaMin: number;
  descrizione: string;        // "Fascia + Forza parte alta" (nomi senza codici) o "8 esercizi"
  stato: StatoSeduta;
  recupero: boolean;
  facoltativa: boolean;       // 23/11: ripartenza dopo uno stop
  proposte: string[];         // 'togli' | 'aggiungi' | … dal resoconto
}

export interface CampoOggi {
  accesso: boolean;           // profiles.training_access
  consensiMancanti: boolean;  // "Prima di iniziare" (idoneità, dati salute) non ancora accettato: la seduta si apre solo dall'hub
  painHold: boolean;
  /** Dolore a fasce (16/11): la riga di adesso, per la home (null senza). */
  doloreRiga?: string | null;
  oggiDow: number;            // 1=Lun … 7=Dom
  lunedi: string;             // YYYY-MM-DD
  haPiano: boolean;           // piano della settimana corrente
  /** 19/12: c'era un piano, ma di una settimana passata: la Home prepara quello nuovo come fa l'hub (il piano automatico). */
  pianoStale?: boolean;
  seduta: SedutaOggi | null;  // di oggi, o di ieri ancora recuperabile
  prossima: SedutaOggi | null;
  sedute: SedutaOggi[];       // tutta la settimana, in ordine di giorno
  trainingDays: number[];     // giorni squadra effettivi (calendario o abitudine del setup)
  matchDays: number[];        // giorni partita effettivi (calendario o partita abituale)
  settimanaConfermata?: boolean; // 10/11: il ragazzo ha detto squadra e partita di questa settimana (lib/settimanaServer.ts)
  squadraDaSetup?: boolean;   // 9/11: i giorni squadra vengono dall'abitudine del setup (la settimana non li ha)
  partitaDaSetup?: boolean;   // 9/11: la partita viene dalla partita abituale del setup
  resocontiDaChiedere: { data: string; tipo: TipoResoconto }[];
}

const VUOTO = (oggiDow: number, lunedi: string): CampoOggi => ({
  accesso: false, consensiMancanti: false, painHold: false, oggiDow, lunedi, haPiano: false, seduta: null, prossima: null, sedute: [],
  trainingDays: [], matchDays: [], resocontiDaChiedere: [],
});

function descrizioneSeduta(s: PlanSession): string {
  return s.blocchi?.length ? s.blocchi.map((b) => nomeBloccoAtleta(b.nome)).join(' + ') : `${s.items?.length ?? 0} esercizi`;
}

export async function loadCampoOggi(userId: string): Promise<CampoOggi> {
  const oggiDow = oggiDowRome();
  const lunedi = mondayOfThisWeekRome();
  const [{ data: prof }, accesso] = await Promise.all([
    supabaseAdmin.from('profiles').select('training_pain_hold').eq('user_id', userId).maybeSingle(),
    accessoCampo(userId),
  ]);
  // Il Campo del pacchetto (Fisico o Completo) o acceso a mano; in pausa la home non propone sedute
  if (!accesso || accesso.inPausa) return VUOTO(oggiDow, lunedi);

  const [{ data: lastPlan }, { data: calendar }, { squadra, partita }, resoconti, consensi, statoDolore] = await Promise.all([
    supabaseAdmin.from('training_plans').select('id, week_start, plan').eq('user_id', userId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    calendarioDellaSettimana(userId).then((c) => ({ data: c })),
    loadSquadraCompleta(userId),
    loadResoconti(userId), // finestra intera: i livelli 2-3 del resoconto guardano i giorni dopo e i giorni consecutivi
    getConsents(userId).catch(() => null),
    loadStatoDolore(userId),
  ]);

  // Completamenti su TUTTI i piani della settimana (rigenera/modifica salvano una riga nuova)
  const fatti = new Set<number>();
  const haPiano = !!lastPlan?.plan && String(lastPlan.week_start) >= lunedi;
  if (haPiano && lastPlan) {
    const { data: piani } = await supabaseAdmin.from('training_plans').select('id').eq('user_id', userId).eq('week_start', lastPlan.week_start);
    const ids = (piani || []).map((p: { id: string }) => p.id);
    const { data: comp } = await supabaseAdmin.from('training_session_completions').select('session_key').eq('user_id', userId).in('plan_id', ids.length ? ids : [lastPlan.id]);
    for (const c of comp || []) {
      const g = Number(String(c.session_key).split('#')[1]);
      if (Number.isInteger(g)) fatti.add(g);
    }
  }
  // Il piano con i resoconti applicati (serie facoltative, giorni più leggeri): le `proposte` nascono qui, il piano salvato non le ha
  const oggi = todayRome();
  const conResoconti = haPiano ? applicaResoconti(lastPlan!.plan as Parameters<typeof applicaResoconti>[0], { weekStart: String(lastPlan!.week_start), oggi, resoconti, squadra, fatteGiorni: fatti, soloSicurezza: !(accesso.manuale || accesso.regole.feedback) }).plan : null;
  // Dolore a fasce (16/11): nello stop niente sedute, con la zona ferma senza gli esercizi della zona (come nello state)
  const planAdattato = conResoconti && statoDolore ? applicaFaseDolore(conResoconti, statoDolore, { oggiDow, fatteGiorni: fatti }).plan : conResoconti;
  const sedute: SedutaOggi[] = planAdattato
    ? ([...((planAdattato as { sedute?: PlanSession[] }).sedute || [])].sort((a, b) => a.giorno - b.giorno)).map((s) => ({
      giorno: s.giorno, titolo: s.titolo, tipo: s.tipo, durataMin: s.durata_min, aperturaMin: s.apertura_min ?? 0,
      descrizione: descrizioneSeduta(s), stato: statoSeduta(s.giorno, oggiDow, fatti.has(s.giorno)),
      recupero: !!s.recupero, facoltativa: !!s.facoltativa, proposte: (s.proposte ?? []).map((p) => p.tipo),
    }))
    : [];
  const seduta = sedute.find((s) => s.stato === 'oggi') ?? sedute.find((s) => s.stato === 'recuperabile') ?? null;
  const prossima = sedute.find((s) => s.stato === 'futura') ?? null;

  const trainingDays = giorniSquadra(calendar?.training_days || [], squadra, calendar?.confermata);
  const matchDays = giorniPartita(calendar?.match_days || [], partita, calendar?.confermata);
  return {
    accesso: true,
    consensiMancanti: !!consensi && !(consensi.has('training_idoneita') && consensi.has('health_data')),
    painHold: prof?.training_pain_hold === true,
    doloreRiga: statoDolore ? faseRiga(statoDolore, oggi) : null,
    oggiDow, lunedi, haPiano, pianoStale: !!lastPlan?.plan && !haPiano, seduta, prossima, sedute,
    trainingDays, matchDays,
    settimanaConfermata: !!calendar?.confermata,
    squadraDaSetup: !calendar?.confermata && trainingDays.length > 0,
    partitaDaSetup: !calendar?.confermata && matchDays.length > 0,
    resocontiDaChiedere: resocontiDaChiedere({ oggi, trainingDays, matchDays, resoconti, settimanaPrima: {
      trainingDays: giorniSquadra(calendar?.scorsa?.training_days || [], squadra, !!calendar?.scorsa),
      matchDays: giorniPartita(calendar?.scorsa?.match_days || [], partita, !!calendar?.scorsa),
    } }),
  };
}
