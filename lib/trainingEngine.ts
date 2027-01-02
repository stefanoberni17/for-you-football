/**
 * FYF Training — motore deterministico v0.
 *
 * Tutto ciò che decide numeri e limiti sta QUI, non nel prompt del planner:
 * scoring dei test, placement sulle catene, calcolo reps AMRAP, e soprattutto
 * validatePlan — il guardiano che rifiuta qualunque piano fuori da catalogo,
 * bounds e regole (partite, tetto sedute, durate), qualunque cosa dica l'LLM.
 */
import {
  BOUNDS, ESERCIZI, REGOLE, ROMBO_GRUPPI, ROMBO_PUNTE, TESTS,
  TECNICA_ITEM_MAX, TECNICA_ITEM_MIN, TECNICA_RECUPERO_MIN_SEC,
  catenaByArea, esercizioById, punteggioLivelli, testById,
  type AreaForza, type AreaGambe, type FasciaLivello, type TestLivello, type TrainingExercise, type TrainingTest,
} from './trainingCatalog';

import { giorniAllaPartita, PRE_PARTITA_ID, validateItemV2, validateSessionV2, type ContestoV2, livelloPerQualita } from './trainingRulesV2';
import { testV2ById } from './trainingTestsV2';
import { LIVELLO_ORDINE, type ExerciseV2 } from './trainingCatalogV2';
import { bloccoById } from './trainingBlocks';
import type { Spostamento } from './spostamenti';
import type { Atteso } from './faticaAttesa';
import { soglieTest, type Sesso } from './sesso';

export interface TestResultRow {
  test_id: string; valore: number; livello_calcolato: string; punteggio_calcolato: number;
  dettaglio?: Record<string, unknown> | null; // migration 018 (lift: peso, reps, rapporto, senza_peso_corporeo)
}

// ─── Scoring ─────────────────────────────────────────────────────────────────

export function livelloFromValore(test: TrainingTest, valore: number, sesso?: Sesso | null): TestLivello {
  const s = soglieTest(test.id, test.soglie, sesso); // 13/11: soglie per le ragazze (lib/sesso.ts)
  if (valore >= s.pro) return 'pro';
  if (valore >= s.avanzato) return 'avanzato';
  if (valore >= s.intermedio) return 'intermedio';
  return 'base';
}

/**
 * Punteggio 0-100 ancorato ai livelli (vedi `punteggioLivelli`): 40 alla soglia intermedio,
 * 60 ad avanzato, 80 a PRO, 100 un gradino oltre. Il valore salvato in `punteggio_calcolato`
 * resta la storia; il rombo lo RICALCOLA dal valore con le regole correnti (buildRombo).
 */
export function punteggioFromValore(test: TrainingTest, valore: number, sesso?: Sesso | null): number {
  return punteggioLivelli(soglieTest(test.id, test.soglie, sesso), 'max', valore);
}

export function scoreTest(testId: string, valore: number, sesso?: Sesso | null): { livello: TestLivello; punteggio: number } | null {
  const test = testById(testId);
  if (!test) return null;
  return { livello: livelloFromValore(test, valore, sesso), punteggio: punteggioFromValore(test, valore, sesso) };
}

// ─── Check-in giornaliero → adattamento carico ──────────────────────────────

export interface CheckinSnapshot { fisico: number | null; sonno: number | null; recupero: number | null; mentale: number | null; /** gambe indolenzite 0-10, 10 = molto (migration 047) */ gambe?: number | null }

/**
 * Oggi la fatica è troppa? Fisico o recupero bassi, gambe molto indolenzite, o poco sonno. Sul sonno (24/12) conta la
 * settimana più della singola notte: sotto 5 ore sempre, sotto 6 solo se anche la media è sotto 7 (o non c'è ancora).
 */
export function isFaticaAlta(c: CheckinSnapshot | null, media?: { sonno: number; giorni: number } | null): boolean {
  if (!c) return false;
  return (c.fisico !== null && c.fisico <= REGOLE.scaricoFisicoMax)
    || (c.recupero !== null && c.recupero <= REGOLE.scaricoRecuperoMax)
    || (c.gambe != null && c.gambe >= REGOLE.scaricoGambeMin)
    || (c.sonno !== null && (c.sonno < REGOLE.scaricoSonnoNotteOre
      || (c.sonno < REGOLE.scaricoSonnoMinOre && !(media && media.giorni >= 3 && media.sonno >= REGOLE.sonnoMediaBuonaOre))));
}

/** Oggi la testa è altrove? (check-in: stato mentale ≤ 3 — non è fatica, ma la seduta va semplice) */
export function isTestaAltrove(c: CheckinSnapshot | null): boolean {
  if (!c) return false;
  return c.mentale !== null && c.mentale <= REGOLE.scaricoMentaleMax;
}

/** La media del sonno degli ultimi 7 check-in (righe dalla più recente), per `isFaticaAlta`; null senza dati. */
export function mediaSonno7(righe: readonly { sleep_hours?: number | string | null }[]): { sonno: number; giorni: number } | null {
  const v = righe.slice(0, 7).filter((r) => r.sleep_hours != null).map((r) => Number(r.sleep_hours)).filter(Number.isFinite);
  return v.length ? { sonno: v.reduce((a, b) => a + b, 0) / v.length, giorni: v.length } : null;
}

/** Periodo prolungato con poco sonno/recupero? (medie ultimi 7 giorni) */
export function isPeriodoScarso(media: { sonno: number; recupero: number; giorni: number } | null): boolean {
  if (!media || media.giorni < 3) return false; // servono almeno 3 check-in per parlare di periodo
  return media.recupero <= REGOLE.periodoScaricoRecuperoMedia
    || media.sonno < REGOLE.periodoScaricoSonnoMediaOre;
}

// ─── Scala skill (ladder) ────────────────────────────────────────────────────
//
// Il test base dà il punto di partenza; poi l'utente testa il max su ogni
// esercizio successivo della catena (in salita finché supera la soglia, in
// discesa se nemmeno il test base la regge). L'esercizio AMRAP è il più
// avanzato sopra soglia; il gradino di lavoro non è più stimato, è misurato.
// Le righe skill sono salvate come test_id = 'skill:<esercizio_id>'.

export const LADDER_AREE: AreaForza[] = ['spinta', 'tirata', 'core', 'lombari', 'squat', 'affondi', 'rdl', 'bridge'];

const LADDER_BASE_TEST: Record<AreaForza, string> = {
  spinta: 'test-push', tirata: 'test-pull', core: 'test-core', lombari: 'test-lombari',
  squat: 'test-squat', affondi: 'test-affondi', rdl: 'test-rdl', bridge: 'test-bridge',
};

/**
 * Scala gambe (docs/training-parte-bassa.md, Ste 29/9): soglia PER GRADINO, alta in basso e bassa in cima
 * (quantità per lato dove l'esercizio è per lato). [proposta, da tarare sui primi test]
 */
export const SOGLIE_GAMBE: Record<AreaGambe, number[]> = {
  squat:   [25, 15, 10, 8, 5, 5],
  affondi: [15, 15, 12, 12, 10, 8, 5],
  rdl:     [20, 12, 10, 10, 8, 8],
  bridge:  [25, 15, 12, 10, 10, 6, 6, 5],
};

export const LADDER_SOGLIE: Record<AreaForza, number> = {
  spinta: REGOLE.ladderMinPushReps,
  tirata: REGOLE.ladderMinPullReps,
  core: REGOLE.ladderMinHoldSec,
  lombari: REGOLE.ladderMinHoldSec,
  squat: SOGLIE_GAMBE.squat[0], affondi: SOGLIE_GAMBE.affondi[0], rdl: SOGLIE_GAMBE.rdl[0], bridge: SOGLIE_GAMBE.bridge[0],
};

/**
 * Soglie a scalare (Ste, 22/9/2026): sui gradini alti 20 push / 10 pull sono troppi.
 * Spinta: 20 fino all'arciere (gradini 1-4), 10 dal one-arm negativo (5-6), 5 dal one-arm (7-8).
 * Tirata: 10 fino alla presa larga (1-6), 5 dall'archer (7-10). Core e lombari: 60" su tutti.
 */
export function sogliaGradino(area: AreaForza, gradino: number): number {
  if (area === 'spinta') return gradino >= 7 ? 5 : gradino >= 5 ? 10 : LADDER_SOGLIE.spinta;
  if (area === 'tirata') return gradino >= 7 ? 5 : LADDER_SOGLIE.tirata;
  if (area in SOGLIE_GAMBE) {
    const t = SOGLIE_GAMBE[area as AreaGambe];
    return t[Math.min(Math.max(gradino, 1), t.length) - 1];
  }
  return LADDER_SOGLIE[area];
}

export interface LadderPoint { esercizioId: string; nome: string; gradino: number; valore: number; unita: string; soglia: number }
export interface LadderState {
  area: AreaForza;
  soglia: number;                   // soglia del gradino base (per i gradini alti vedi `sogliaGradino` / `LadderPoint.soglia`)
  points: LadderPoint[];            // max misurati (test base + skill), dal gradino più basso
  next: (TrainingExercise & { soglia: number }) | null; // prossimo esercizio da testare, con la SUA soglia (null = scala completa)
  amrap: LadderPoint | null;        // esercizio scelto per la stazione AMRAP (null = nessuno sopra soglia)
  gradinoEsecuzione: number;
  gradinoLavoro: number;            // usato per il placement delle sedute
}

export function ladderForArea(results: TestResultRow[], area: AreaForza): LadderState | null {
  const baseTest = testById(LADDER_BASE_TEST[area])!;
  const base = latestResult(results, baseTest.id);
  if (!base || !baseTest.esercizioId) return null; // prima serve il test base

  // Core/lombari: la scala corre solo sulle tenute (la soglia "1 minuto" non ha senso sui reps)
  const catena = catenaByArea(area).filter((e) =>
    area === 'core' || area === 'lombari' ? e.unita === 'secondi' : true
  );
  const soglia = LADDER_SOGLIE[area];

  const byEx = new Map<string, number>();
  byEx.set(baseTest.esercizioId, base.valore);
  for (const e of catena) {
    const r = latestResult(results, `skill:${e.id}`);
    if (r) byEx.set(e.id, r.valore);
  }
  const points: LadderPoint[] = catena
    .filter((e) => byEx.has(e.id))
    .map((e) => ({ esercizioId: e.id, nome: e.nome, gradino: e.gradino, valore: byEx.get(e.id)!, unita: e.unita, soglia: sogliaGradino(area, e.gradino) }));

  const qualifying = points.filter((p) => p.valore >= p.soglia);
  const amrap = qualifying.length > 0 ? qualifying[qualifying.length - 1] : null;
  const highest = points[points.length - 1];
  const lowest = points[0];

  let nextEx: TrainingExercise | null = null;
  if (highest.valore >= highest.soglia) {
    nextEx = catena.find((e) => e.gradino > highest.gradino) || null; // si sale
  } else if (!amrap && lowest.gradino > 1) {
    nextEx = [...catena].reverse().find((e) => e.gradino < lowest.gradino) || null; // si scende
  }
  const next = nextEx ? { ...nextEx, soglia: sogliaGradino(area, nextEx.gradino) } : null;

  const tested = points.filter((p) => p.valore > 0);
  const gradinoEsecuzione = tested.length > 0 ? tested[tested.length - 1].gradino : 1;
  const gradinoLavoro = amrap
    ? Math.min(gradinoEsecuzione, amrap.gradino + 1)
    : Math.max(1, tested[0]?.gradino ?? 1);

  return { area, soglia, points, next, amrap, gradinoEsecuzione, gradinoLavoro };
}

// ─── Placement ───────────────────────────────────────────────────────────────

/** Gradino di LAVORO per ogni catena: misurato dalla scala skill se c'è, altrimenti stimato (entryMap). */
export function placementFromResults(results: TestResultRow[]): Record<string, number> {
  const gradini: Record<string, number> = {};
  for (const test of TESTS) {
    if (!test.area || !test.entryMap) continue;
    const r = latestResult(results, test.id);
    if (!r) continue;
    const livello = livelloFromValore(test, r.valore);
    gradini[test.area] = test.entryMap[livello];
  }
  for (const area of LADDER_AREE) {
    const l = ladderForArea(results, area);
    // points > 1 = almeno un punto oltre il test base → gradino misurato, non stimato
    if (l && l.points.length > 1) gradini[area] = l.gradinoLavoro;
  }
  return gradini;
}

export function latestResult(results: TestResultRow[], testId: string): TestResultRow | undefined {
  // results ordinati dal più recente (le API li passano così)
  return results.find((r) => r.test_id === testId);
}

/** Fascia B/A/PRO dall'ultimo AMRAP; null se mai fatto (→ default B). */
export function fasciaFromResults(results: TestResultRow[]): FasciaLivello {
  const amrap = latestResult(results, 'test-amrap');
  if (!amrap) return 'B';
  const livello = livelloFromValore(testById('test-amrap')!, amrap.valore);
  if (livello === 'pro' || livello === 'avanzato') return livello === 'pro' ? 'PRO' : 'A';
  return 'B';
}

// ─── AMRAP — 40% push/pull · 70% tenute cap 30", sull'esercizio della scala ──

export interface AmrapStation { area: string; esercizioId: string; nome: string; quantita: number; unita: string }

// Ogni stazione usa l'esercizio scelto dalla scala skill (il più avanzato sopra
// soglia): le % sono calcolate sul max misurato su QUELL'esercizio. Se la scala
// non ha ancora un esercizio sopra soglia, si ripiega sul punto più basso
// misurato, con quantità mai oltre il 40% del suo max (niente stazioni impossibili).
export function buildAmrapCircuit(results: TestResultRow[]): AmrapStation[] {
  const stations: AmrapStation[] = [];

  const repsStation = (area: AreaForza, minReps: number) => {
    const l = ladderForArea(results, area);
    if (!l) return;
    const p = l.amrap ?? l.points[0];
    if (!p) return;
    const calc = Math.round(p.valore * (area === 'spinta' ? REGOLE.amrapPushPct : REGOLE.amrapPullPct));
    // sopra soglia: almeno il minimo; fallback sotto soglia: mai oltre il calcolato (min 1)
    const reps = l.amrap ? Math.max(minReps, calc) : Math.max(1, Math.min(minReps, calc));
    stations.push({ area, esercizioId: p.esercizioId, nome: p.nome, quantita: reps, unita: 'reps' });
  };
  const holdStation = (area: AreaForza) => {
    const l = ladderForArea(results, area);
    if (!l) return;
    const p = l.amrap ?? l.points[0];
    if (!p) return;
    const sec = Math.min(REGOLE.amrapHoldCapSec, Math.max(REGOLE.amrapHoldMinSec, Math.round(p.valore * REGOLE.amrapHoldPct)));
    stations.push({ area, esercizioId: p.esercizioId, nome: p.nome, quantita: sec, unita: 'secondi' });
  };

  repsStation('spinta', REGOLE.amrapPushMin);
  holdStation('core');
  repsStation('tirata', REGOLE.amrapPullMin);
  holdStation('lombari');
  return stations;
}

// ─── Rombo card ──────────────────────────────────────────────────────────────

export interface RomboPunta {
  key: string; label: string; gruppo: string;
  score: number | null;          // ultimo risultato di ogni test (regole correnti), media
  scoreIniziale: number | null;  // PRIMO risultato di ogni test (la partenza), stessa media
  delta: number | null;          // score − scoreIniziale (0 se testato una volta sola)
  fatti: number; totali: number; nonValutabili: number;
}
export interface RomboGruppo extends Omit<RomboPunta, 'gruppo'> { punte: string[] }

/**
 * Punteggio di un risultato con le REGOLE CORRENTI dei test (non quello salvato):
 * v1 → soglie del catalogo; v2 campo → soglie e verso; palestra → rapporto 1RM/peso corporeo
 * (dal `dettaglio`, altrimenti valore/peso se noto). null = non valutabile (lift senza peso corporeo,
 * test sconosciuto, punto scala skill).
 */
export function punteggioRisultato(r: TestResultRow, sesso?: Sesso | null): number | null {
  const v1 = testById(r.test_id);
  if (v1) return punteggioLivelli(soglieTest(v1.id, v1.soglie, sesso), 'max', Number(r.valore));
  const v2 = testV2ById(r.test_id);
  if (!v2) return null;
  if (v2.lift) {
    const d = r.dettaglio || {};
    let rapporto = typeof d.rapporto === 'number' ? d.rapporto : Number(d.rapporto);
    if (!Number.isFinite(rapporto) || rapporto <= 0) {
      const peso = Number(d.peso_corporeo);
      rapporto = Number.isFinite(peso) && peso > 0 ? Number(r.valore) / peso : NaN;
    }
    return Number.isFinite(rapporto) && rapporto > 0 ? punteggioLivelli(soglieTest(v2.id, v2.soglie, sesso), v2.verso, rapporto) : null;
  }
  return punteggioLivelli(soglieTest(v2.id, v2.soglie, sesso), v2.verso, Number(r.valore));
}

/**
 * Livello di un risultato con le regole correnti (13/11): dal punteggio, che è ancorato alle soglie (40 intermedio,
 * 60 avanzato, 80 PRO). null = non valutabile: chi chiama usa il livello salvato.
 */
export function livelloRisultato(r: TestResultRow, sesso?: Sesso | null): TestLivello | null {
  const p = punteggioRisultato(r, sesso);
  if (p === null || !Number.isFinite(p)) return null;
  return p >= 80 ? 'pro' : p >= 60 ? 'avanzato' : p >= 40 ? 'intermedio' : 'base';
}

function firstResult(results: TestResultRow[], testId: string): TestResultRow | undefined {
  for (let i = results.length - 1; i >= 0; i--) if (results[i].test_id === testId) return results[i];
  return undefined;
}
const media = (xs: number[]) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;

/**
 * Rombo DETTAGLIATO (11 punte): per ogni punta la media dei punteggi (regole correnti) dell'ULTIMO
 * risultato di ogni test, e la stessa media sul PRIMO risultato (la partenza) per il confronto nel tempo.
 */
export function buildRombo(results: TestResultRow[], sesso?: Sesso | null): RomboPunta[] {
  return ROMBO_PUNTE.map((p) => {
    const scores: number[] = [], iniziali: number[] = [];
    let fatti = 0, nonValutabili = 0;
    for (const tid of p.testIds) {
      const r = latestResult(results, tid);
      if (!r) continue;
      fatti++;
      const sc = punteggioRisultato(r, sesso);
      if (sc === null) { nonValutabili++; continue; }
      scores.push(sc);
      const primo = firstResult(results, tid);
      const sc0 = primo ? punteggioRisultato(primo, sesso) : null;
      iniziali.push(sc0 ?? sc); // primo risultato non valutabile (es. senza peso) → parte dall'attuale
    }
    const score = media(scores), scoreIniziale = media(iniziali);
    return { key: p.key, label: p.label, gruppo: p.gruppo, score, scoreIniziale, delta: score !== null && scoreIniziale !== null ? score - scoreIniziale : null, fatti, totali: p.testIds.length, nonValutabili };
  });
}

/** Rombo BASE (6 punte): ogni gruppo è la media delle sue punte dettagliate con un punteggio (peso uguale per punta, non per test). */
export function buildRomboBase(punte: RomboPunta[]): RomboGruppo[] {
  return ROMBO_GRUPPI.map((g) => {
    const mie = punte.filter((p) => p.gruppo === g.key);
    const conScore = mie.filter((p) => p.score !== null);
    const score = media(conScore.map((p) => p.score as number));
    const scoreIniziale = media(conScore.map((p) => p.scoreIniziale ?? (p.score as number)));
    return {
      key: g.key, label: g.label, punte: mie.map((p) => p.key), score, scoreIniziale,
      delta: score !== null && scoreIniziale !== null ? score - scoreIniziale : null,
      fatti: mie.reduce((a, p) => a + p.fatti, 0), totali: mie.reduce((a, p) => a + p.totali, 0),
      nonValutabili: mie.reduce((a, p) => a + p.nonValutabili, 0),
    };
  });
}

// ─── Il piano e il suo validatore ────────────────────────────────────────────

export interface PlanItem {
  esercizio_id: string;
  serie: number;
  quantita: number;          // reps, secondi o minuti in base all'unità dell'esercizio
  recupero_sec: number;
  schema?: string;           // 'fisso' | 'amrap' | 'tabata' | 'emom' | 'max_reps'
  nota?: string;
  // Catalogo v2 — forza con carico (docs/training-formalizzazione-v2.md §2.1)
  regime?: 'max' | 'esplosiva' | 'base';
  carico_pct?: number;       // % del massimale stimato (Brzycki)
  carico_kg?: number;        // carico assoluto proposto (dai blocchi Everfit o dal log per serie)
  blocco_id?: string;        // blocco della libreria da cui viene l'item (lib/trainingBlocks)
  per_lato?: boolean;        // dai blocchi Everfit (each_side): dx poi sx, quantità indicata PER LATO (non dimezzata)
  emom_gruppo?: string;      // EMOM a rotazione (Ste, 17/9): gli item con lo stesso gruppo si alternano un minuto ciascuno; serie = giri, quantita = reps al minuto, recupero = il resto del minuto
  unita?: 'reps' | 'secondi' | 'minuti' | 'metri'; // SOLO se diversa dal catalogo: in Everfit Ste ha programmato a tempo un esercizio a reps (EMOM 30") o viceversa
  // Progressioni (lib/trainingProgressione): cosa il server ha cambiato rispetto al programma di Ste
  adattamento?: 'sali' | 'scendi' | 'gradino' | 'lato' | 'leggero' | 'ripasso' | 'esecuzione' | 'dolore' | 'limitazione'; // limitazione (punto 4, 26/10): stessa riduzione, dalle zone del setup, cronica // dolore (M9, 26/10, lib/trainingDolore): serie ×0.7 e kg ×0.8 sugli esercizi della zona segnalata // ripasso (28/9): esercizio di tecnica difficile l'ultima volta, rimesso in coda; esecuzione (punto 18): gradino sotto / meno dopo "faccio fatica" o "non riesco"
  lato_extra?: 'dx' | 'sx';  // una serie in più, solo su questo lato (lato più debole)
  // Resoconto dopo squadra/partita (19/10, lib/trainingResoconto): 'togli' = l'esercizio si può saltare; 'aggiungi' = una serie in più se se la sente
  facoltativo?: 'togli' | 'aggiungi';
  facoltativo_motivo?: string;
  peso_max?: { da: number }; // 16/12 (lib/pesoDisponibile): il piano chiedeva `da` kg, lui ne ha al massimo carico_kg (setup): ripetizioni rifatte
  kg_dai_log?: boolean; // 16/11 (Ste): kg arrivati dai suoi log dalla dose (sale finché chiude le ripetizioni): il validatore non li tetta
  resoconto?: 'leggero' | 'ridotto'; // cosa ha fatto il resoconto su questo item (serie ×0.7 / reps ×0.8), separato da `adattamento` che resta della progressione
  dopo_partita?: { scala: number; serie_piene: number }; // gambe il giorno dopo la partita (26/10): serie × scala (0.4-0.75) dalla dose piena; applicaResoconti le ricalcola se il resoconto arriva dopo il piano
  aumento_settimana?: { daGiorno: number; da: string }; // M5 (26/10, lib/trainingAumenti): un passo in più già in settimana perché il giorno `daGiorno` era molto leggero; `da` = la dose del piano
  ruolo?: string;            // la seduta di forza a giri (29/12, lib/trainingForza): avvicinamento, massimale, leggera, volume…
  atteso?: Atteso;           // la fatica prevista della serie (lib/faticaAttesa, 2/1): il player ci confronta il voto e cambia la serie dopo
  giro?: string;             // titolo del giro («Primo giro», «Volume», «Potenza»)
  test_in_seduta?: TestInSeduta; // ri-test integrato (26/10, lib/trainingRitest): questo item è una SERIE TEST (preparatoria + massimo), il risultato va salvato come test
}
/** Serie test dentro una seduta (26/10): skill = gradino della scala (`skill:<esercizio>`), test = test v1/v2 da campo o tecnica, lift = massimale in palestra (peso × reps). */
export interface TestInSeduta {
  tipo: 'skill' | 'test' | 'lift';
  id: string;                 // skill: id dell'esercizio della catena; test/lift: id del test (test-… / t2-…)
  nome: string;
  unita: 'reps' | 'secondi' | 'cm' | 'kg';
  gruppo: 'forza' | 'tecnica' | 'palestra' | 'campo';
  soglia?: number;            // skill: la soglia del gradino (per il messaggio "sopra N sali")
  prep?: number | null;       // serie preparatoria: quantità (reps o secondi) prima della serie al massimo
  perche?: string;            // una riga per l'atleta
}
export interface PlanSession {
  /** Fisico Base (3/11): la seduta è troppo vicina alla partita del calendario di adesso → "salta o fai la versione leggera" (niente riallineamento). */
  avviso_partita?: string;
  giorno: number;            // 1=Lun … 7=Dom
  titolo: string;
  tipo: 'mix' | 'fisica' | 'tecnica' | 'skill' | 'fascia' | 'recupero';
  durata_min: number;        // minuti dei blocchi principali: l'apertura (rolling) sta fuori, in apertura_min
  apertura_min?: number;     // minuti dell'apertura facoltativa in testa (8/10: "+N' se hai tempo"), fuori dal tetto di durata
  items: PlanItem[];
  spiegazione?: string;
  blocchi?: { id: string; nome: string; qualita: string; durataMin: number; leggero?: boolean; nota?: string }[]; // planner v2: blocchi impilati (leggero = serie ×0.7 scelto da Claude; nota = passo deciso dalla memoria dei blocchi)
  posticipata_da?: number;   // l'utente l'ha spostata al giorno dopo (giorno originale) — una volta sola
  spostamenti?: Spostamento[]; // 10/11 (lib/spostamenti): la storia degli spostamenti (generazione, calendario, posticipo), per spiegarli accanto al testo del preparatore
  spostata_da?: number;      // M8 (26/10, lib/trainingCalendario): il server l'ha spostata perché il calendario è cambiato (giorno di prima)
  recupero?: boolean;        // riproposta uguale perché saltata la settimana precedente
  facoltativa?: boolean;     // 23/11: ripartenza dopo uno stop, le sedute oltre la seconda sono facoltative (Ste: «dopo stop facciamo con facoltativa»)
  cambio_attrezzi?: { attrezzi: string[]; righe: string[]; prima: PlanSession }; // 31/12 (lib/cambioAttrezzi): versione con gli attrezzi di oggi; `prima` = la seduta com'era
  proposte?: { tipo: 'yoga-recupero' | 'togli' | 'aggiungi' | 'leggera'; motivo: string }[]; // dal resoconto (19/10): il programma propone, il ragazzo sceglie
}
export interface WeekPlan {
  sedute: PlanSession[];
  messaggio?: string;
  violazioni?: string[];     // piano di sicurezza: cosa il planner AI non è riuscito a rispettare (per capire e correggere)
  nota?: string;             // settimana già avviata: giornate ridotte ai giorni rimasti (mostrata nell'hub)
  aggiustamenti?: string[];  // cosa il server ha sistemato nel piano di Claude (lib/trainingRiparazione) o le giornate prese dal piano base
  vuoto_dolore?: string;     // 17/11: con il dolore non resta niente di adatto in libreria (zona): settimana vuota voluta, non un piano base
  rinunce?: string[];        // 17/11: le correzioni fatte per rendere la settimana possibile, dette al ragazzo (mai più «settimana base»)
  non_generabile?: string[]; // 17/11: nessuna settimana possibile; i motivi (Ste avvisato su Telegram)
  dopo_dolore?: string;      // dolore a fasce (16/11): piano rifatto dopo un ok (data ISO); non conta nel tetto delle rigenerazioni
  adattato_calendario?: string; // M8 (26/10): piano salvato dall'adattamento al calendario cambiato (data ISO); non conta nel tetto delle rigenerazioni
  blocco?: { inizio: string; settimana: number; di: number }; // Fisico Base (3/11, lib/trainingBlocco): settimana del blocco di 4
  scritto_il?: string;       // 10/11: il giorno in cui il preparatore ha scritto titoli, spiegazioni e messaggio (AAAA-MM-GG): l'hub lo data
  scarico?: boolean;         // M11 (26/10): piano di una settimana di scarico (serie ×0.6, varianti short): la distanza tra gli scarichi e il ri-test partono da qui
}

const TIPI_FISICI = new Set(['mix', 'fisica', 'skill']);
const AREE_FORZA = new Set(['spinta', 'tirata', 'core', 'lombari', 'laterale', 'squat', 'affondi', 'rdl', 'bridge']);

/**
 * Il guardiano. Ritorna la lista di violazioni (vuota = piano valido).
 * Il piano NON tocca il DB finché questa lista non è vuota.
 */
export function validatePlan(
  plan: WeekPlan,
  ctx: {
    fascia: FasciaLivello; matchDays: number[]; trainingDays: number[]; painHold: boolean; hasSbarra: boolean;
    maxDurataRichiesta?: number; oggiDow?: number;
    // Catalogo v2 (qualità fisiche complete): se assente, gli esercizi v2 vengono rifiutati
    v2?: ContestoV2;
    maxSeduteFisiche?: number;   // tetto per fase (planner v2); default REGOLE.maxSeduteFisicheSettimana
    trustBlocks?: boolean;       // items con blocco_id (workout di Ste): niente controllo bounds, restano sicurezza/finestre/livello
  }
): string[] {
  const errors: string[] = [];
  if (!plan?.sedute || !Array.isArray(plan.sedute) || plan.sedute.length === 0) {
    return ['piano vuoto o malformato'];
  }

  // Giorni vietati alla fisica: giorno partita e giorno prima
  const vietatiFisica = new Set<number>();
  for (const md of ctx.matchDays) {
    vietatiFisica.add(md);
    vietatiFisica.add(md === 1 ? 7 : md - 1);
  }

  let seduteFisiche = 0;
  for (const s of plan.sedute) {
    if (!s.giorno || s.giorno < 1 || s.giorno > 7) errors.push(`seduta "${s.titolo}": giorno non valido`);
    // Settimana già iniziata: niente sedute nei giorni passati
    if (ctx.oggiDow && s.giorno >= 1 && s.giorno < ctx.oggiDow)
      errors.push(`seduta "${s.titolo}" al giorno ${s.giorno}: già passato (oggi è il giorno ${ctx.oggiDow})`);
    if (TIPI_FISICI.has(s.tipo)) {
      seduteFisiche++;
      if (ctx.painHold) errors.push(`seduta fisica "${s.titolo}" con pain-hold attivo`);
      if (vietatiFisica.has(s.giorno)) errors.push(`seduta fisica "${s.titolo}" il giorno ${s.giorno}: vietata (partita o giorno prima)`);
    }
    const maxDur = ctx.maxDurataRichiesta ?? REGOLE.maxDurataSedutaMin;
    if (s.durata_min > maxDur) errors.push(`seduta "${s.titolo}": ${s.durata_min}' oltre il massimo (${maxDur}')`);
    if (!Array.isArray(s.items) || s.items.length === 0) { errors.push(`seduta "${s.titolo}": senza esercizi`); continue; }

    const itemsV2: { it: PlanItem; ex: ExerciseV2 }[] = [];
    const gpSeduta = giorniAllaPartita(s.giorno, ctx.matchDays);
    for (const it of s.items) {
      const ex = esercizioById(it.esercizio_id);
      if (!ex) {
        // Non è nel catalogo v1: prova il catalogo v2 (solo se il contesto v2 è abilitato)
        if (!ctx.v2) { errors.push(`esercizio sconosciuto: "${it.esercizio_id}" (solo catalogo)`); continue; }
        const blocco = ctx.trustBlocks && it.blocco_id ? bloccoById(it.blocco_id) : undefined;
        // La tecnica composta (`te-*`, 26/10) è costruita dal server al livello dell'atleta sugli esercizi dei workout di Ste: vale come un blocco di Ste (es. un piede interno-collo-esterno, livello A, sta nel palleggi B1 di Ste)
        const bloccoDiSte = (!!blocco && (blocco.livello === null || LIVELLO_ORDINE[blocco.livello] <= LIVELLO_ORDINE[livelloPerQualita(ctx.v2, blocco.qualita)])) || (!!ctx.trustBlocks && !!it.blocco_id && it.blocco_id.startsWith('te-'));
        // Fidato anche il blocco VIRTUALE (parte alta dalle scale `pa-*`, gambe `pb-*`, kettlebell `kb-*`, apertura breve): non è nella libreria ma l'ha dosato il server
        const fidato = !!blocco || (!!ctx.trustBlocks && !!it.blocco_id && (it.blocco_id.startsWith('pa-') || it.blocco_id.startsWith('pb-') || it.blocco_id.startsWith('kb-') || it.blocco_id.startsWith('te-') || it.blocco_id.startsWith('re-') || it.blocco_id.startsWith('fo-') || it.blocco_id.startsWith('apertura-')));
        // Il blocco pre partita di Ste (18/10) vive il giorno prima della partita: lì la finestra della velocità non vale per i suoi item
        const gpItem = it.blocco_id === PRE_PARTITA_ID && gpSeduta === 1 ? null : gpSeduta;
        // La resistenza a serie (`re-*`, 26/10 sera) senza il campo è corsa fuori (strada, parco): fartlek e allunghi sono
        // segnati "campo" nel catalogo, ma il blocco lo compone il server con i suoi attrezzi (27/10: senza campo non passava mai)
        const attrezziDelBlocco = !!ctx.trustBlocks && !!it.blocco_id && it.blocco_id.startsWith('re-');
        const r = validateItemV2(it, ctx.v2, gpItem, { skipBounds: fidato, skipSoloLivello: bloccoDiSte, skipAttrezzatura: attrezziDelBlocco });
        errors.push(...r.errors);
        if (r.ex) itemsV2.push({ it, ex: r.ex });
        continue;
      }
      if (ex.area === 'tirata' && !ctx.hasSbarra) errors.push(`"${ex.nome}": tirata non attivabile senza sbarra`);
      const gp = giorniAllaPartita(s.giorno, ctx.matchDays);
      if (ex.area === 'mobilita' && gp !== null && gp <= 1)
        errors.push(`"${ex.nome}": yoga/recupero vietato il giorno della partita e il giorno prima`);
      if (ctx.trustBlocks && it.blocco_id) continue; // dose di un blocco di Ste: fidata
      if (AREE_FORZA.has(ex.area)) {
        const b = BOUNDS[ex.area as AreaForza | 'laterale'][ctx.fascia];
        if (it.schema === 'emom') {
          // EMOM: serie = minuti; a rotazione (emom_gruppo) i minuti sono la somma dei giri del gruppo
          const durata = it.emom_gruppo ? s.items.filter((x) => x.emom_gruppo === it.emom_gruppo).reduce((a, x) => a + x.serie, 0) : it.serie;
          if (durata < REGOLE.emomMinuti.min || durata > REGOLE.emomMinuti.max)
            errors.push(`"${ex.nome}" EMOM ${durata}': fuori range ${REGOLE.emomMinuti.min}-${REGOLE.emomMinuti.max}'`);
          if (ex.unita === 'reps' && (it.quantita < 1 || it.quantita > REGOLE.emomRepsMax))
            errors.push(`"${ex.nome}" EMOM: reps al minuto deve essere 1-${REGOLE.emomRepsMax} (poche, di qualità)`);
        } else {
          if (it.serie < b.serieMin || it.serie > b.serieMax)
            errors.push(`"${ex.nome}": ${it.serie} serie fuori bounds ${b.serieMin}-${b.serieMax} (fascia ${ctx.fascia})`);
          if (it.quantita < b.repsMin || it.quantita > b.repsMax)
            errors.push(`"${ex.nome}": ${it.quantita} ${ex.unita} fuori bounds ${b.repsMin}-${b.repsMax} (fascia ${ctx.fascia})`);
          if (it.recupero_sec < b.recuperoMinSec)
            errors.push(`"${ex.nome}": recupero ${it.recupero_sec}" sotto il minimo ${b.recuperoMinSec}"`);
        }
      } else if (ex.area === 'palleggi' || ex.area === 'muro' || ex.area === 'conduzione') {
        if (ex.unita === 'minuti' && (it.quantita < TECNICA_ITEM_MIN || it.quantita > TECNICA_ITEM_MAX))
          errors.push(`"${ex.nome}": ${it.quantita}' fuori range tecnica ${TECNICA_ITEM_MIN}-${TECNICA_ITEM_MAX}'`);
        if (it.recupero_sec < TECNICA_RECUPERO_MIN_SEC)
          errors.push(`"${ex.nome}": recupero ${it.recupero_sec}" sotto il minimo tecnica ${TECNICA_RECUPERO_MIN_SEC}"`);
      }
    }
    if (itemsV2.length > 0) errors.push(...validateSessionV2(itemsV2, s.titolo, { trusted: !!ctx.trustBlocks && itemsV2.every((x) => !!x.it.blocco_id), livello: ctx.v2 ? livelloPerQualita(ctx.v2, 'pliometria-intensiva') : undefined }));
  }
  const tetto = ctx.maxSeduteFisiche ?? REGOLE.maxSeduteFisicheSettimana;
  if (seduteFisiche > tetto)
    errors.push(`${seduteFisiche} sedute fisiche: oltre il tetto di ${tetto}/settimana`);
  return errors;
}

// ─── Fallback deterministico (se il planner LLM fallisce 2 volte) ───────────

export function fallbackWeekPlan(
  gradini: Record<string, number>, fascia: FasciaLivello,
  ctx: { matchDays: number[]; trainingDays: number[]; painHold: boolean; hasSbarra: boolean; oggiDow?: number }
): WeekPlan {
  const oggi = ctx.oggiDow ?? 1;
  const vietati = new Set<number>();
  for (const md of ctx.matchDays) { vietati.add(md); vietati.add(md === 1 ? 7 : md - 1); }
  const occupati = new Set([...ctx.trainingDays, ...ctx.matchDays]);
  const liberi = [1, 2, 3, 4, 5, 6, 7].filter((d) => d >= oggi && !occupati.has(d) && !vietati.has(d));
  const giorni = liberi.length >= 2
    ? liberi.slice(0, 2)
    : [1, 2, 3, 4, 5, 6, 7].filter((d) => d >= oggi && !vietati.has(d)).slice(0, 2);

  const b = BOUNDS.spinta[fascia];
  const pick = (area: AreaForza) => {
    const catena = ESERCIZI.filter((e) => e.area === area).sort((x, y) => x.gradino - y.gradino);
    return catena.find((e) => e.gradino === (gradini[area] || 1)) || catena[0];
  };
  const fasciaEx = ESERCIZI.filter((e) => e.area === 'fascia' && e.gradino === 1).slice(0, 2);
  const pall = ESERCIZI.find((e) => e.id === 'pall-1')!;

  // Se non resta nessun giorno libero da vincoli partita, la seduta scala a tecnica
  const giornoFisica = giorni[0] ?? oggi;
  const soloTecnica = ctx.painHold || vietati.has(giornoFisica);
  const fisica: PlanSession = {
    giorno: giornoFisica,
    titolo: 'Seduta mix: volume',
    tipo: soloTecnica ? 'tecnica' : 'mix',
    durata_min: fascia === 'B' ? REGOLE.durataMixB : 50,
    items: [
      ...fasciaEx.map((e) => ({ esercizio_id: e.id, serie: 2, quantita: 30, recupero_sec: 30, nota: 'Fascia in apertura' })),
      ...(soloTecnica ? [] : [
        { esercizio_id: pick('spinta').id, serie: b.serieMin + 1, quantita: Math.min(b.repsMax, 10), recupero_sec: b.recuperoMinSec },
        { esercizio_id: pick('core').id, serie: 3, quantita: Math.min(BOUNDS.core[fascia].repsMax, 40), recupero_sec: BOUNDS.core[fascia].recuperoMinSec },
        { esercizio_id: pick('lombari').id, serie: 2, quantita: Math.min(BOUNDS.lombari[fascia].repsMax, 30), recupero_sec: BOUNDS.lombari[fascia].recuperoMinSec },
      ]),
      { esercizio_id: pall.id, serie: 1, quantita: 5, recupero_sec: 60 },
    ],
    spiegazione: 'Piano base di sicurezza generato automaticamente.',
  };
  const tecnica: PlanSession = {
    giorno: giorni[1] ?? Math.min(7, oggi + 2),
    titolo: 'Seduta tecnica',
    tipo: 'tecnica',
    durata_min: 30,
    items: [
      ...fasciaEx.map((e) => ({ esercizio_id: e.id, serie: 2, quantita: 30, recupero_sec: 30, nota: 'Fascia in apertura' })),
      { esercizio_id: 'pall-1', serie: 1, quantita: 5, recupero_sec: 60 },
      { esercizio_id: 'muro-1', serie: 1, quantita: 5, recupero_sec: 60 },
      { esercizio_id: 'cond-1', serie: 3, quantita: 5, recupero_sec: 60 },
    ],
    spiegazione: 'Piano base di sicurezza generato automaticamente.',
  };
  return { sedute: [fisica, tecnica], messaggio: 'Piano base della settimana (generato in modalità sicura).' };
}
