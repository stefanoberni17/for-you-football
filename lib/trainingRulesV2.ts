/**
 * FYF Training — regole v2 per qualità (docs/training-formalizzazione-v2.md §2-§4).
 *
 * Tutto ciò che decide numeri e limiti per gli esercizi del catalogo v2 sta QUI:
 * bounds per qualità (serie, reps/durata, % carico, recupero), finestre rispetto
 * alla partita, gating del carico per età/esperienza/livello, convivenze vietate.
 * Il validatore (trainingEngine.validatePlan) li applica agli item che referenziano
 * ESERCIZI_V2; il planner LLM li riceve nel prompt ma non può scavalcarli.
 */
import { attrezziDisponibili, esercizioV2ById, LIVELLO_ORDINE, type AttrezzaturaV2, type ExerciseV2, type LivelloMinV2, type QualitaV2 } from './trainingCatalogV2';
import { arrotondaPeso, KG_SENZA_MASSIMALE_MAX_F, pesoCorporeoValido, pesoPerRagazza, type Sesso } from './sesso';

// ─── Bounds per qualità ──────────────────────────────────────────────────────
//
// Per la forza in palestra il "regime" (max / esplosiva / base) è deciso dal
// piano (item.regime); per le altre qualità i bounds dipendono dalla qualità
// dell'esercizio. reps* vale per unità 'reps'; sec* per 'secondi'; min* per 'minuti'.

export type RegimeForza = 'max' | 'esplosiva' | 'base';

export interface BoundsV2 {
  serieMin: number; serieMax: number;
  repsMin?: number; repsMax?: number;
  secMin?: number; secMax?: number;
  minMin?: number; minMax?: number;
  caricoMinPct?: number; caricoMaxPct?: number; // % del massimale stimato (Brzycki)
  recuperoMinSec: number; recuperoMaxSec?: number;
  esecuzione?: string;
}

/** Forza con carico (palestra / kettlebell) — §2.1 [STE] */
export const BOUNDS_FORZA: Record<RegimeForza, BoundsV2> = {
  max:       { serieMin: 3, serieMax: 5, repsMin: 2, repsMax: 4,  caricoMinPct: 80, caricoMaxPct: 90, recuperoMinSec: 120, esecuzione: 'controllata' },
  esplosiva: { serieMin: 3, serieMax: 5, repsMin: 4, repsMax: 6,  caricoMinPct: 60, caricoMaxPct: 70, recuperoMinSec: 90, recuperoMaxSec: 120, esecuzione: 'esplosiva' },
  base:      { serieMin: 3, serieMax: 4, repsMin: 6, repsMax: 12, caricoMaxPct: 80, recuperoMinSec: 90, esecuzione: 'controllata' },
};

/** Bounds per qualità (esercizi v2 non "forza con carico") — §2.4-§2.6 [STE + DATI] */
export const BOUNDS_QUALITA: Partial<Record<QualitaV2, BoundsV2>> = {
  // corpo libero parte bassa/alta senza carico: come forza di base
  'forza-parte-bassa': { serieMin: 2, serieMax: 4, repsMin: 5, repsMax: 15, secMin: 15, secMax: 180, recuperoMinSec: 60 }, // corpo libero: accessori (tibialis, calf) fino a 30 reps — vedi ACCESSORI_CORPO_LIBERO_REPS_MAX
  'forza-parte-alta':  { serieMin: 2, serieMax: 5, repsMin: 3, repsMax: 15, secMin: 10, secMax: 120, recuperoMinSec: 60 },
  'core':              { serieMin: 2, serieMax: 4, repsMin: 8, repsMax: 30, secMin: 15, secMax: 120, recuperoMinSec: 30 },
  // kettlebell / lanci: esplosivo, reps medio-basse
  'forza-esplosiva':   { serieMin: 3, serieMax: 5, repsMin: 3, repsMax: 15, secMin: 10, secMax: 40, recuperoMinSec: 60, esecuzione: 'esplosiva' },
  // pliometria estensiva A TEMPO (può superare i 100 contatti) — [STE]
  'pliometria-estensiva': { serieMin: 2, serieMax: 4, secMin: 20, secMax: 120, repsMin: 10, repsMax: 30, recuperoMinSec: 30 }, // a tempo ≥60": anche 1 serie (pogo 1×60") — [STE, test Utente E.]
  // pliometria intensiva: 30-60 contatti per seduta, reps basse, recuperi lunghi — [STE]
  'pliometria-intensiva': { serieMin: 2, serieMax: 5, repsMin: 2, repsMax: 12, recuperoMinSec: 60 },
  // velocità: sprint 3-10" con recupero ≥ 1:10 — [DATI: 9-11 × 3" rec 50"]
  'velocita':          { serieMin: 2, serieMax: 12, repsMin: 1, repsMax: 6, secMin: 3, secMax: 30, recuperoMinSec: 40 }, // T sprint 2 serie — [STE]
  // aerobica: blocchi ~4' (3-5'), 12-20' effettivi, rec 3' — [STE]
  'resistenza-aerobica': { serieMin: 4, serieMax: 6, minMin: 4, minMax: 6, secMin: 240, secMax: 360, recuperoMinSec: 120, recuperoMaxSec: 240 }, // Ste, 15/10: serie da 4-5-6', recupero 2-3', 4-6 serie per livello (i blocchi Everfit sono fidati: qui passano solo gli item composti) — [STE]
  // metabolico: 15-70" intermittenti, 4-19 serie, rec 20-90" — [DATI]
  'resistenza-metabolico': { serieMin: 4, serieMax: 19, secMin: 15, secMax: 70, repsMin: 1, repsMax: 4, recuperoMinSec: 20, recuperoMaxSec: 90 },
  // RSA: 20-30" massimali, 6-12 serie a blocchi da 4, rec 40-60" — [STE]
  'resistenza-rsa':    { serieMin: 6, serieMax: 12, secMin: 20, secMax: 30, repsMin: 1, repsMax: 2, recuperoMinSec: 40, recuperoMaxSec: 60 },
  'fascia-prevenzione': { serieMin: 1, serieMax: 3, secMin: 20, secMax: 240, repsMin: 8, repsMax: 30, minMin: 1, minMax: 5, recuperoMinSec: 20 },
  'tecnica-palleggi':  { serieMin: 1, serieMax: 4, minMin: 2, minMax: 10, repsMin: 5, repsMax: 30, secMin: 60, secMax: 600, recuperoMinSec: 30 },
  'tecnica-passaggi':  { serieMin: 1, serieMax: 4, minMin: 2, minMax: 10, repsMin: 5, repsMax: 30, secMin: 60, secMax: 600, recuperoMinSec: 30 },
  'tecnica-conduzione': { serieMin: 1, serieMax: 5, minMin: 2, minMax: 10, repsMin: 2, repsMax: 10, secMin: 60, secMax: 600, recuperoMinSec: 30 },
  'tecnica-tiro':      { serieMin: 1, serieMax: 5, minMin: 2, minMax: 10, repsMin: 2, repsMax: 10, secMin: 60, secMax: 600, recuperoMinSec: 30 },
  'tecnica-visione':   { serieMin: 1, serieMax: 4, minMin: 2, minMax: 10, repsMin: 2, repsMax: 10, secMin: 60, secMax: 600, recuperoMinSec: 30 },
  'riscaldamento':     { serieMin: 1, serieMax: 6, secMin: 10, secMax: 120, repsMin: 5, repsMax: 20, minMin: 1, minMax: 10, recuperoMinSec: 0 },
  'mobilita-recupero': { serieMin: 1, serieMax: 2, minMin: 2, minMax: 40, secMin: 30, secMax: 600, recuperoMinSec: 0 },
};

/**
 * Formato ATTIVAZIONE (riscaldamento neuromuscolare: A-skip, saltelli, navette, allunghi):
 * raffiche brevi, molte serie, recupero corto — [STE, set 2026]. Si attiva con
 * item.schema === 'attivazione' sulle qualità fascia/plio estensiva/velocità/riscaldamento/metabolico.
 */
export const BOUNDS_ATTIVAZIONE: BoundsV2 = { serieMin: 3, serieMax: 8, secMin: 5, secMax: 20, repsMin: 5, repsMax: 20, recuperoMinSec: 15, recuperoMaxSec: 30 };
export const QUALITA_ATTIVAZIONE: ReadonlySet<QualitaV2> = new Set<QualitaV2>(['fascia-prevenzione', 'pliometria-estensiva', 'velocita', 'riscaldamento', 'resistenza-metabolico']);
/** Accessori parte bassa a corpo libero (tibialis, calf raises…): fino a 30 reps — [STE] */
export const ACCESSORI_CORPO_LIBERO_REPS_MAX = 30;

/** RSA: le serie vanno a blocchi da 4 con 2-3' tra i blocchi — [STE] */
export const RSA_BLOCCO = { serie: 4, recuperoBloccoMinSec: 120, recuperoBloccoMaxSec: 180 } as const;

/** Pliometria intensiva: contatti totali per seduta — [STE] */
// Conteggio serie × reps senza raddoppio dei lati. Blocchi di Ste: B1 short 48 · B1 69 · B2 96 · PRO1 101 · A1 158.
// Soglia per LIVELLO su indicazione di Ste (set 2026): B 100 · A 160 · PRO 200.
export const PLIO_INTENSIVA_CONTATTI = { min: 30, max: 100 } as const; // max = livello B (retrocompatibilità)
export const PLIO_INTENSIVA_CONTATTI_MAX: Record<LivelloMinV2, number> = { B: 100, A: 120, PRO: 140 }; // 24/12: era 160 / 200, gli studi stanno intorno a 80 e non oltre 120; col livello sale la difficoltà del salto, non il numero

/**
 * Sprint MASSIMALI per seduta (Ste, 25/9): 6-8, 6 se nella settimana c'è già l'EMOM della parte alta con lo sprint.
 * Contano Sprint, Sprint 10 m e le sue varianti; NON salto+sprint, sprint con palla, T-sprint, né le Salite Sprint
 * (blocco metabolico di Ste da 14 salite: non sono sprint piani massimali — da confermare con Ste).
 */
export const SPRINT_MAX_SEDUTA = 8;
export const SPRINT_MAX_CON_EMOM = 6;
/** A 2 giorni dalla partita (Ste, 18/10: "non molto volume"): tetto di sprint per seduta più basso. Valore a tavolino. */
export const SPRINT_MAX_VICINO_PARTITA = 6;
export const SPRINT_MASSIMALI_IDS: ReadonlySet<string> = new Set([
  'vel-sprint', 'vel-sprint-10-m',
  'vel-sprint-con-partenza-in-ginocchio', 'vel-piegamento-a-terra-e-sprint', 'vel-giro-180-piegamento-e-sprint',
  'vel-sprint-con-partenza-in-ginocchio-laterale', 'vel-burpee-e-sprint',
]);
/**
 * Sprint corti (Ste, 28/10: "sprint 10-15 m non li considero troppo pesanti"): fino a SPRINT_CORTO_METRI non contano
 * nel tetto della settimana né in quello della seduta (6-8); a seduta ne bastano al massimo SPRINT_CORTI_MAX_SEDUTA.
 * `vel-sprint-10-m` è corto per definizione.
 */
export const SPRINT_CORTO_METRI = 15;
export const SPRINT_CORTI_MAX_SEDUTA = 10;
/**
 * Fasce per distanza nella seduta (Ste, 28/10): al massimo 2 sprint oltre 50 m, 4 oltre 35, 6 oltre 25, 8 oltre 15.
 * "Oltre" = più lungo di (un 50 m sta nella fascia dei 35). Le applica `limaSprint`, dal più lungo.
 */
export const SPRINT_FASCE_SEDUTA: readonly { oltre: number; max: number }[] = [
  { oltre: 50, max: 2 }, { oltre: 35, max: 4 }, { oltre: 25, max: 6 }, { oltre: 15, max: 8 },
];
const SPRINT_CORTI_IDS: ReadonlySet<string> = new Set(['vel-sprint-10-m']);
type ItemSprint = { esercizio_id: string; serie: number; quantita: number; unita?: string };
/** I metri di uno sprint a metri; null se l'item non è a metri (a ripetizioni la distanza non si sa). */
export function metriSprint(it: ItemSprint): number | null {
  return (it.unita ?? esercizioV2ById(it.esercizio_id)?.unita) === 'metri' ? it.quantita : null;
}
/** Uno sprint corto: `vel-sprint-10-m` o fino a SPRINT_CORTO_METRI. */
export function isSprintCorto(it: ItemSprint): boolean {
  if (SPRINT_CORTI_IDS.has(it.esercizio_id)) return true;
  const m = metriSprint(it);
  return m != null && m <= SPRINT_CORTO_METRI;
}
/** Gli sprint massimali che pesano (sulla seduta e sulla settimana): tutti tranne i corti. */
export function contaSprintPesanti(items: ItemSprint[]): number {
  return contaSprintMassimali(items.filter((it) => !isSprintCorto(it)));
}
/** Gli sprint corti (≤ SPRINT_CORTO_METRI). */
export function contaSprintCorti(items: ItemSprint[]): number {
  return contaSprintMassimali(items.filter((it) => isSprintCorto(it)));
}

/** Sprint massimali in una lista di item: a metri una serie = uno sprint; a reps serie × reps (EMOM: giri × reps). */
export function contaSprintMassimali(items: { esercizio_id: string; serie: number; quantita: number; unita?: string }[]): number {
  let n = 0;
  for (const it of items) {
    if (!SPRINT_MASSIMALI_IDS.has(it.esercizio_id)) continue;
    const unita = it.unita ?? esercizioV2ById(it.esercizio_id)?.unita;
    n += unita === 'metri' ? it.serie : it.serie * Math.max(1, it.quantita);
  }
  return n;
}

// ─── Finestra partita: ultimo giorno utile prima della partita — §3 [STE] ───
//
// valore = giorni prima della partita entro cui la qualità è VIETATA (es. 3 →
// vietata a −1, −2, −3 e il giorno stesso). 0 = sempre ammessa.

export const FINESTRA_PARTITA: Record<QualitaV2, number> = {
  'forza-parte-bassa': 1, 'forza-parte-alta': 1, 'core': 1, // fisica: giorno partita e −1 (regola v1)
  'forza-esplosiva': 2,
  // 18/10, Ste (risposta 3): "rapidità, velocità e tiro ok prima della partita ma distanze brevi e poche reps; 2 giorni prima si
  // può fare qualcosa in più" → velocità ammessa a −2 (prima vietata), a −1 solo il blocco pre partita (PRE_PARTITA_ID in
  // trainingVelocita, saltato dal validatore a −1)
  'velocita': 1, // a −2 solo corta (sprint fino a VELOCITA_PURA_METRI) e con poco volume (SPRINT_MAX_VICINO_PARTITA): expandPiano
  'pliometria-estensiva': 1,
  'pliometria-intensiva': 2, // a −2 in dose piccola (PLIO_INTENSIVA_MENO2, max 4×2), a −1 solo con reps minime (PLIO_INTENSIVA_MENO1, 2×2)
  // 18/10, Ste: "metabolico-resistenza va bene da 2 giorni dopo la partita fino a 3 giorni prima: con la partita la domenica
  // da martedì a giovedì, il top sarebbe mercoledì" → vietata a 2, 1 e 0 giorni dalla partita, ammessa da 3 (16/10 era 3, prima 4)
  'resistenza-aerobica': 2, 'resistenza-metabolico': 2, 'resistenza-rsa': 2,
  'fascia-prevenzione': 0, 'tecnica-palleggi': 0, 'tecnica-passaggi': 0, 'tecnica-conduzione': 0,
  'tecnica-tiro': 0, 'tecnica-visione': 0, 'riscaldamento': 0,
  'mobilita-recupero': 1, // yoga/recupero guidato: mai il giorno prima o il giorno della partita — [STE]
  'test': 2, 'da-classificare': 4,
};
/** Il blocco di Ste per il giorno PRIMA della partita (18/10): l'unico di velocità ammesso a −1 (il validatore salta la finestra per i suoi item quel giorno). */
export const PRE_PARTITA_ID = 'rapidita-velocita-e-tiro-pre-partita';
/** Forza massima vietata fino a qui: dal 27/12 a 3 giorni dalla partita si può, con una sola massimale (Ste); prima era 3 */
export const FINESTRA_FORZA_MAX = 2;
/** Pliometria intensiva ammessa a −1 solo ridotta al minimo — [STE] */
export const PLIO_INTENSIVA_MENO1 = { serieMax: 2, repsMax: 2 } as const;
/** Pliometria intensiva a −2 in dose piccola (Ste, 25/10: "si può fare a 2 gg dalla partita con dosi piccole, max 4×2"). */
export const PLIO_INTENSIVA_MENO2 = { serieMax: 4, repsMax: 2 } as const;

/**
 * Giorni passati dall'ULTIMA partita (0 = giorno partita, 1 = il giorno dopo…), con la settimana che gira: con la partita la
 * domenica il martedì è +2. null se nessuna partita. Serve all'asse "dopo la partita" (18/10): senza il resoconto si assume
 * che abbia giocato tutta la partita (precauzionale, Ste).
 */
export function giorniDallaPartita(giorno: number, matchDays: number[]): number | null {
  let best: number | null = null;
  for (const md of matchDays) {
    const d = giorno >= md ? giorno - md : giorno + 7 - md;
    if (best === null || d < best) best = d;
  }
  return best;
}

/** Giorni tra il giorno `giorno` (1=Lun…7=Dom) e la prossima partita nella settimana (0 = giorno partita). null se nessuna partita dopo. */
export function giorniAllaPartita(giorno: number, matchDays: number[]): number | null {
  let best: number | null = null;
  for (const md of matchDays) {
    const d = md >= giorno ? md - giorno : md + 7 - giorno; // partita nella settimana successiva
    if (best === null || d < best) best = d;
  }
  return best;
}

// ─── Gating carico — §2.3 [STE] ──────────────────────────────────────────────

export interface ProfiloCarico { eta: number | null; esperienzaPalestra: boolean; livello: LivelloMinV2 }

/**
 * % massima del massimale. Dal 28/12 uguale per tutti, minorenni compresi (Ste: «il limite va cambiato, facciamo decidere ai test»):
 * chi ha il massimale dell'esercizio può arrivarci vicino, e il tetto vero sono le ripetizioni (`limaCarichi`). Senza massimale
 * vale il peso di partenza. Prima: 60 % sotto i 18 anni o senza esperienza, 90 % solo ad avanzati e PRO con esperienza, 70 % gli altri.
 */
export const CARICO_MAX_PCT = 93;
export function caricoMaxPct(p?: ProfiloCarico): number { void p; return CARICO_MAX_PCT; }

/**
 * Carico in kg SENZA massimale (review 25/9): i blocchi di Ste portano kg che erano prescrizioni
 * Everfit per clienti specifici (squat 3×80/90/95); senza il test in palestra nessuno sa che % siano
 * per QUESTO ragazzo. Oltre questo tetto il server lima (lib/trainingCarico) e il validatore rifiuta.
 */
export const KG_SENZA_MASSIMALE_MAX = 20;
/** Il tetto senza massimale per questa persona: 12 kg per le ragazze (13/11, lib/sesso.ts). */
export const kgSenzaMassimaleMax = (sesso?: Sesso | null) => (sesso === 'F' ? KG_SENZA_MASSIMALE_MAX_F : KG_SENZA_MASSIMALE_MAX);

/** Il peso corporeo a cui il peso di partenza del catalogo è "giusto" (16/11): la tabella di docs/pesi-peso-corporeo-2026-11.md. */
export const PESO_RIFERIMENTO_KG = 70;
/** Il peso dal peso corporeo non supera quello del catalogo di più del 25 % (il primo giorno, poi decide la dose). [proposta] */
export const PESO_BW_TETTO = 1.25;
/**
 * Il peso di partenza di un esercizio per questa persona: il catalogo (per chi pesa 70 kg) in proporzione al peso
 * corporeo, mai oltre +25 %, arrotondato al peso che esiste; il bilanciere da 20 kg è la barra e resta fisso.
 * Ragazze: × 0,8 / 0,6 se il peso viene dal peso corporeo, × 0,65 / 0,55 altrimenti (lib/sesso.ts). null = senza pesi.
 */
export function pesoPartenzaKg(e: Pick<ExerciseV2, 'pesoKg' | 'pesoPer' | 'qualita'> | undefined, sesso?: Sesso | null, pesoCorporeo?: number | null): { kg: number; conBw: boolean } | null {
  if (!e?.pesoKg) return null;
  const parteAlta = e.qualita === 'forza-parte-alta';
  const conBw = pesoCorporeoValido(pesoCorporeo) && !(e.pesoPer === 'bilanciere' && e.pesoKg <= 20);
  if (conBw) {
    const x = Math.min(e.pesoKg * (pesoCorporeo! / PESO_RIFERIMENTO_KG), e.pesoKg * PESO_BW_TETTO);
    return { kg: sesso === 'F' ? pesoPerRagazza(x, e.pesoPer ?? null, parteAlta, true) : arrotondaPeso(x, e.pesoPer ?? null), conBw };
  }
  return { kg: sesso === 'F' ? Math.min(e.pesoKg, pesoPerRagazza(e.pesoKg, e.pesoPer ?? null, parteAlta)) : e.pesoKg, conBw };
}

/**
 * Il limite in kg senza massimale vale solo per il PESO DI PARTENZA (16/11, Ste: «ci sta il limite in partenza ma poi non deve
 * esserci un limite massimo: il limite è quanto peso il ragazzo riesce a fare per le reps»): 20 kg (12 per le ragazze), o il
 * suo peso di partenza dal peso corporeo se è più alto. I kg che vengono dai suoi log (`kg_dai_log`) non hanno tetto.
 */
export function tettoKgSenzaMassimale(ex: ExerciseV2 | undefined, ctx: { sesso?: Sesso | null; pesoCorporeo?: number | null }): number {
  const p = pesoPartenzaKg(ex, ctx.sesso, ctx.pesoCorporeo);
  return Math.max(kgSenzaMassimaleMax(ctx.sesso), p?.kg ?? 0);
}

/** Brzycki (foglio CALCOLO MASSIMALI del File_DB): 1RM = peso / (1.0278 − 0.0278 × reps) */
export function stima1RM(peso: number, reps: number): number {
  if (reps < 1 || reps > 12) return NaN; // fuori dal range in cui la formula è affidabile
  return peso / (1.0278 - 0.0278 * reps);
}

// ─── Convivenze e ordine in seduta — §4 [PROPOSTA] ──────────────────────────

/** Coppie di qualità che non stanno nella stessa seduta. */
export const CONVIVENZE_VIETATE: [QualitaV2 | 'forza-max', QualitaV2][] = [
  ['forza-max', 'resistenza-aerobica'],
  ['resistenza-rsa', 'pliometria-intensiva'],
];
/**
 * Nello stesso giorno: non vietato, sconsigliato (solo nel prompt, il piano base non lo fa). Vuoto dal 18/10 sera: Ste,
 * "pliometria non troppo pesante può essere anche buona dopo Fmax, come sviluppo" (il 18/10 mattina era "sconsigliato",
 * fino al 17/10 vietato). Resta la struttura per coppie future.
 */
export const CONVIVENZE_SCONSIGLIATE: [QualitaV2 | 'forza-max', QualitaV2][] = [];
/**
 * Convivenze vietate a livello di BLOCCO (qualità dominante di due blocchi diversi nella stessa seduta): velocità e
 * resistenza mai lo stesso giorno (Ste, 18/10: "mai anche con velocità"). A livello di esercizio non si può: i blocchi
 * "Resistenza alla velocità" e "Salite metabolico" di Ste hanno dentro sia sprint che resistenza.
 */
export const CONVIVENZE_BLOCCHI_VIETATE: [QualitaV2, QualitaV2[]][] = [
  ['velocita', ['resistenza-aerobica', 'resistenza-metabolico', 'resistenza-rsa']],
  ['pliometria-intensiva', ['resistenza-rsa']], // 26/10: anche a livello di blocco (`re-rsa` è composto dal server, i suoi item sono il test navetta e la palla)
];

/** Ordine "neuromuscolare prima del metabolico": indice più basso = prima nella seduta. */
export const ORDINE_QUALITA: Partial<Record<QualitaV2, number>> = {
  'riscaldamento': 0, 'fascia-prevenzione': 1,
  'velocita': 2, 'pliometria-intensiva': 3, 'pliometria-estensiva': 3, 'forza-esplosiva': 4,
  'forza-parte-bassa': 5, 'forza-parte-alta': 5, 'core': 6,
  'resistenza-rsa': 7, 'resistenza-metabolico': 8, 'resistenza-aerobica': 9,
  // mobilita-recupero: fuori dal controllo — in apertura (pallina, mobilità) non è un blocco metabolico [bug trovato col test Utente E.]
};

/** Qualità considerate "fisiche" (contano nel tetto sedute fisiche v1 e nelle finestre partita). */
export const QUALITA_FISICHE: ReadonlySet<QualitaV2> = new Set<QualitaV2>([
  'forza-parte-bassa', 'forza-parte-alta', 'core', 'forza-esplosiva', 'pliometria-estensiva', 'pliometria-intensiva',
  'velocita', 'resistenza-aerobica', 'resistenza-metabolico', 'resistenza-rsa',
]);

// ─── Validazione item v2 (chiamata da trainingEngine.validatePlan) ──────────


export interface ContestoV2 {
  livello: LivelloMinV2;          // fascia dell'atleta (B/A/PRO) dall'AMRAP
  livelloPerQualita?: Partial<Record<QualitaV2, LivelloMinV2>>; // 25/9: livello dai test di ogni qualità (lib/trainingLivelli)
  attrezzatura: AttrezzaturaV2[]; // cosa ha a disposizione (corpo libero sempre incluso)
  inCoppia: boolean;              // può allenarsi con un compagno
  ruoli?: readonly string[];      // dal profilo (portiere, difensore…): i blocchi P1 solo per i portieri (18/10)
  eta: number | null;
  esperienzaPalestra: boolean;
  massimali?: Record<string, number>; // 1RM stimati per esercizio (id v2) — necessari per regime max/esplosiva
  pesoCorporeo?: number | null;   // 16/11: i pesi di partenza del catalogo in rapporto al peso corporeo (lib/trainingBlocks.ts)
  sesso?: Sesso | null;           // 13/11: ragazza → pesi di partenza più bassi e tetto senza massimale a 12 kg (lib/sesso.ts)
}

export interface ItemV2 {
  esercizio_id: string;
  serie: number;
  quantita: number;
  recupero_sec: number;
  schema?: string;
  regime?: RegimeForza;   // forza con carico: 'max' | 'esplosiva' | 'base'
  carico_pct?: number;    // % del massimale stimato
  carico_kg?: number;     // carico assoluto (blocchi / log per serie): se c'è il massimale diventa una % e passa gli stessi controlli
  kg_dai_log?: boolean;   // 16/11: kg arrivati dai suoi log (la dose sale da quello che ha chiuso): niente tetto
  blocco_id?: string;
  ruolo?: string;         // la seduta di forza a giri (lib/trainingForza)
}

const CON_CARICO: ReadonlySet<AttrezzaturaV2> = new Set(['palestra', 'manubri', 'kettlebell']);

function isForzaConCarico(ex: ExerciseV2, it: ItemV2): boolean {
  const forza = ex.qualita === 'forza-parte-bassa' || ex.qualita === 'forza-parte-alta' || ex.qualita === 'forza-esplosiva';
  // regime/carico espliciti = il piano lo usa con carico; altrimenti conta l'attrezzatura
  return forza && (it.regime !== undefined || it.carico_pct !== undefined || CON_CARICO.has(ex.attrezzatura));
}

function boundsPerItem(ex: ExerciseV2, it: ItemV2): BoundsV2 | null {
  if (isForzaConCarico(ex, it)) return BOUNDS_FORZA[it.regime ?? 'base'];
  if (it.schema === 'attivazione' && QUALITA_ATTIVAZIONE.has(ex.qualita)) return BOUNDS_ATTIVAZIONE;
  const b = BOUNDS_QUALITA[ex.qualita];
  if (!b) return null;
  if (ex.qualita === 'forza-parte-bassa' && ex.attrezzatura === 'corpo libero' && ex.unita === 'reps') return { ...b, repsMax: ACCESSORI_CORPO_LIBERO_REPS_MAX };
  if (ex.qualita === 'pliometria-estensiva' && ex.unita === 'secondi' && it.quantita >= 60) return { ...b, serieMin: 1 };
  return b;
}

function quantitaOk(b: BoundsV2, unita: string): { min: number; max: number } | null {
  if (unita === 'secondi' && b.secMin !== undefined && b.secMax !== undefined) return { min: b.secMin, max: b.secMax };
  if (unita === 'minuti' && b.minMin !== undefined && b.minMax !== undefined) return { min: b.minMin, max: b.minMax };
  if (unita === 'reps' && b.repsMin !== undefined && b.repsMax !== undefined) return { min: b.repsMin, max: b.repsMax };
  if (unita === 'metri') return null; // distanze: non vincolate in v2.0
  return null;
}

/** Livello dell'atleta per una qualità: quello dei suoi test se c'è, altrimenti la fascia globale. */
export const livelloPerQualita = (ctx: ContestoV2, q: QualitaV2 | undefined): LivelloMinV2 =>
  (q && ctx.livelloPerQualita?.[q]) || ctx.livello;

/**
 * Valida un item che referenzia il catalogo v2. Ritorna le violazioni (vuoto = ok).
 * `giorniAllaPartita`: null se nessuna partita in settimana.
 */
export function validateItemV2(
  it: ItemV2, ctx: ContestoV2, giorniPartita: number | null, opts: { skipBounds?: boolean; skipSoloLivello?: boolean; skipAttrezzatura?: boolean } = {}
): { errors: string[]; ex: ExerciseV2 | null } {
  const errors: string[] = [];
  const ex = esercizioV2ById(it.esercizio_id);
  if (!ex) return { errors: [`esercizio sconosciuto: "${it.esercizio_id}" (solo catalogo)`], ex: null };
  const n = `"${ex.nome}"`;

  if (!ex.attivo) errors.push(`${n}: non disponibile (${ex.attrezzatura === 'headball' ? 'serve la Headball' : ex.inCoppia ? 'solo in coppia' : 'escluso'})`);
  // Livello: decide la DOSE, non l'accesso — un esercizio "A" a un atleta B va a dose ridotta
  // (serie al minimo, quantità entro metà range); solo gli esercizi marcati soloLivello sono esclusi — [STE, set 2026]
  const livelloAtleta = livelloPerQualita(ctx, ex.qualita);
  const sottoLivello = LIVELLO_ORDINE[ex.livelloMin] > LIVELLO_ORDINE[livelloAtleta];
  // skipSoloLivello: item nato da un blocco di Ste di livello ≤ atleta — il blocco vince sull'esercizio
  if (sottoLivello && ex.soloLivello && !opts.skipSoloLivello)
    errors.push(`${n}: richiede livello ${ex.livelloMin}, l'atleta è ${livelloAtleta}${ex.notaLivello ? ` (${ex.notaLivello})` : ''}`);
  const disp = attrezziDisponibili(ctx.attrezzatura);
  if (!disp.has(ex.attrezzatura) && !opts.skipAttrezzatura) errors.push(`${n}: serve ${ex.attrezzatura}, non disponibile`);
  if (ex.inCoppia && !ctx.inCoppia) errors.push(`${n}: serve un compagno`);
  // Un esercizio di categoria "test" non va nel piano (batteria dedicata)… salvo dentro un blocco FIDATO di Ste (18/10): nei
  // suoi workout "Rapidità Ankle Stiffness - Test" (16 blocchi), "TEST NAVETTA" e i palleggi dei test sono usati come
  // esercizi, e quei blocchi non passavano mai (stesso caso del broad jump del 15/10, risolto allora con un alias)
  const testComeEsercizio = ex.qualita === 'test' && !!opts.skipBounds;
  if (ex.qualita === 'test' && !testComeEsercizio) errors.push(`${n}: i test non vanno nel piano (batteria dedicata)`);

  // Bounds
  const b = opts.skipBounds ? null : boundsPerItem(ex, it);
  if (b) {
    if (it.serie < b.serieMin || it.serie > b.serieMax)
      errors.push(`${n}: ${it.serie} serie fuori bounds ${b.serieMin}-${b.serieMax}`);
    const q = quantitaOk(b, ex.unita);
    if (q && (it.quantita < q.min || it.quantita > q.max))
      errors.push(`${n}: ${it.quantita} ${ex.unita} fuori bounds ${q.min}-${q.max}`);
    if (sottoLivello && !ex.soloLivello) {
      const serieMax = b.serieMin;
      const qMax = q ? Math.round((q.min + q.max) / 2) : null;
      if (it.serie > serieMax) errors.push(`${n}: esercizio di livello ${ex.livelloMin} per un atleta ${livelloAtleta} → dose ridotta, max ${serieMax} serie`);
      if (qMax !== null && it.quantita > qMax) errors.push(`${n}: esercizio di livello ${ex.livelloMin} per un atleta ${livelloAtleta} → dose ridotta, max ${qMax} ${ex.unita}`);
    }
    if (it.recupero_sec < b.recuperoMinSec)
      errors.push(`${n}: recupero ${it.recupero_sec}" sotto il minimo ${b.recuperoMinSec}"`);
    if (b.recuperoMaxSec !== undefined && it.recupero_sec > b.recuperoMaxSec)
      errors.push(`${n}: recupero ${it.recupero_sec}" oltre il massimo ${b.recuperoMaxSec}"`);
  }

  // Forza con carico: gating e massimale
  const forzaConCarico = isForzaConCarico(ex, it);
  if (forzaConCarico) {
    const regime = it.regime ?? 'base';
    const maxPct = caricoMaxPct({ eta: ctx.eta, esperienzaPalestra: ctx.esperienzaPalestra, livello: ctx.livello });
    if (regime === 'max' && maxPct < 80) errors.push(`${n}: forza massima non ammessa per questo profilo (carico max ${maxPct}%)`);
    // carico assoluto con massimale noto → stessa verifica in % (gating + regime)
    const oneRm = ctx.massimali?.[ex.id];
    if (it.carico_pct === undefined && it.carico_kg !== undefined && oneRm && oneRm > 0 && !it.kg_dai_log) {
      const pct = Math.round((it.carico_kg / oneRm) * 100);
      if (pct > maxPct) errors.push(`${n}: ${it.carico_kg} kg = ${pct}% del massimale stimato (${oneRm} kg), oltre il massimo ammesso ${maxPct}%`);
    }
    if (it.carico_pct !== undefined) {
      if (it.carico_pct > maxPct) errors.push(`${n}: carico ${it.carico_pct}% oltre il massimo ammesso ${maxPct}%`);
      const rb = BOUNDS_FORZA[regime];
      if (rb.caricoMinPct !== undefined && it.carico_pct < rb.caricoMinPct) errors.push(`${n}: carico ${it.carico_pct}% sotto il minimo del regime ${regime} (${rb.caricoMinPct}%)`);
      if (rb.caricoMaxPct !== undefined && it.carico_pct > rb.caricoMaxPct) errors.push(`${n}: carico ${it.carico_pct}% oltre il massimo del regime ${regime} (${rb.caricoMaxPct}%)`);
    }
    if ((regime === 'max' || regime === 'esplosiva') && !(ctx.massimali && ctx.massimali[ex.id]))
      errors.push(`${n}: regime ${regime} richiede il massimale stimato (batteria palestra non fatta)`);
  }
  // Rete di sicurezza sui kg di PARTENZA (vale ANCHE per gli item fidati dei blocchi): senza massimale non si supera
  // `tettoKgSenzaMassimale`; con massimale il tetto è caricoMaxPct (età, esperienza, livello). I kg arrivati dai suoi log
  // (`kg_dai_log`, 16/11) non hanno tetto: il limite è quello che chiude per le ripetizioni previste.
  if (it.carico_kg !== undefined && it.carico_kg > 0 && !it.kg_dai_log) {
    const oneRm = ctx.massimali?.[ex.id];
    const tetto = tettoKgSenzaMassimale(ex, ctx);
    if (!(oneRm && oneRm > 0) && it.carico_kg > tetto)
      errors.push(`${n}: ${it.carico_kg} kg senza massimale stimato (per partire al massimo ${tetto} kg, poi si sale dai suoi kg)`);
  }

  // Finestra partita per qualità (un test usato come esercizio in un blocco di Ste segue il blocco, non la finestra "test")
  // La potenza in coda alla parte alta (3 serie corte) sta anche a 2 giorni dalla partita (Ste, 27/12: parte alta, poi poco di veloce)
  const potenzaAlta = giorniPartita === 2 && it.ruolo === 'potenza' && !!it.blocco_id?.startsWith('pa-');
  if (giorniPartita !== null && !testComeEsercizio && !potenzaAlta) {
    const regimeMax = forzaConCarico && it.regime === 'max';
    const finestra = regimeMax ? FINESTRA_FORZA_MAX : (ex.finestraPartita ?? FINESTRA_PARTITA[ex.qualita]);
    if (giorniPartita <= finestra) {
      const plioDose = ex.qualita === 'pliometria-intensiva' ? (giorniPartita === 1 ? PLIO_INTENSIVA_MENO1 : giorniPartita === 2 ? PLIO_INTENSIVA_MENO2 : null) : null;
      const plioVicinoOk = !!plioDose && it.serie <= plioDose.serieMax && it.quantita <= plioDose.repsMax;
      if (!plioVicinoOk)
        errors.push(`${n}: ${regimeMax ? 'forza massima' : ex.qualita} a ${giorniPartita} giorni dalla partita (vietata entro ${finestra})`);
    }
  }
  return { errors, ex };
}

/** Controlli a livello di seduta sugli esercizi v2: convivenze, contatti pliometria intensiva, ordine. */
export function validateSessionV2(items: { it: ItemV2; ex: ExerciseV2 }[], titolo: string, opts: { trusted?: boolean; livello?: LivelloMinV2 } = {}): string[] {
  const errors: string[] = [];
  const qualita = new Set<QualitaV2 | 'forza-max'>();
  for (const { it, ex } of items) {
    qualita.add(ex.qualita);
    if (it.regime === 'max') qualita.add('forza-max');
  }
  for (const [a, b] of CONVIVENZE_VIETATE) {
    if (qualita.has(a) && qualita.has(b)) errors.push(`seduta "${titolo}": ${a} e ${b} non stanno nella stessa seduta`);
  }
  const contatti = items
    .filter(({ ex }) => ex.qualita === 'pliometria-intensiva' && ex.unita === 'reps')
    .reduce((acc, { it }) => acc + it.serie * it.quantita, 0);
  const maxContatti = PLIO_INTENSIVA_CONTATTI_MAX[opts.livello ?? 'B'];
  if (contatti > maxContatti) // 24/12: vale anche sui blocchi di Ste (il server li lima prima: limaContatti)
    errors.push(`seduta "${titolo}": ${contatti} contatti di pliometria intensiva, oltre il massimo ${maxContatti} per il livello ${opts.livello ?? 'B'}`);
  // Sprint massimali: tetto per seduta (Ste, 25/9) — il planner v2 li lima da solo, qui la rete di sicurezza
  // (dal 28/10 il tetto vale sugli sprint oltre 15 m; i corti hanno il loro, le fasce per distanza le applica limaSprint)
  const sprint = contaSprintPesanti(items.map(({ it }) => it));
  if (sprint > SPRINT_MAX_SEDUTA)
    errors.push(`seduta "${titolo}": ${sprint} sprint massimali, oltre il tetto di ${SPRINT_MAX_SEDUTA} a seduta`);
  const corti = contaSprintCorti(items.map(({ it }) => it));
  if (corti > SPRINT_CORTI_MAX_SEDUTA)
    errors.push(`seduta "${titolo}": ${corti} sprint corti, oltre il tetto di ${SPRINT_CORTI_MAX_SEDUTA} a seduta`);
  // Ordine: nessuna qualità metabolica prima di velocità/pliometria
  let maxOrdineVisto = -1;
  for (const { ex } of items) {
    const o = ORDINE_QUALITA[ex.qualita];
    if (o === undefined) continue;
    if (o >= 7 && maxOrdineVisto >= 0) { /* metabolico: ok dopo qualsiasi cosa */ }
    if (o <= 4 && maxOrdineVisto >= 7)
      errors.push(`seduta "${titolo}": ${ex.qualita} dopo un blocco di resistenza — il neuromuscolare va prima del metabolico`);
    maxOrdineVisto = Math.max(maxOrdineVisto, o);
  }
  return errors;
}
