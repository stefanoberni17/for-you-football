/**
 * La seduta di forza (Ste, 27-29/12 — docs/forza-core.md). Il server la compone sull'atleta: Claude sceglie quale e in che giorno.
 *
 * Tre parti: i CORE a giri (avvicinamento, massimale; seconda massimale; serie più leggera; poi il volume), la POTENZA fluida, il
 * CONTORNO. Due sedute, A e B, così squat e stacco non capitano mai nello stesso giorno:
 *   A = gambe davanti, spinta in avanti, tirata in alto · B = gambe dietro, spinta in alto, tirata in avanti.
 *
 * Blocchi: `fo-a` e `fo-b` tutto il corpo (chi ha poche sedute, off season); la parte alta pesante e le gambe pesanti prendono il
 * posto delle sedute «a serie» di prima e ne tengono gli id (`pa-serie`, `pb-serie` e le versioni brevi), così finestre partita, un
 * posto a settimana e recuperi restano quelli.
 *
 * Il giro di 4 settimane (Ste, 29/12): spinta, spinta, scarico (tecnica, esplosiva, una serie pesante comoda), ri-test con meno
 * volume su metà dei core. Chi è stanco non fa massimali piene. I chili vengono dal massimale aggiornato dalle sedute; a corpo libero
 * si muovono le ripetizioni e il gradino. Modulo puro.
 */
import { catenaByArea, esercizioById, type AreaForza, type TrainingExercise } from './trainingCatalog';
import { ladderForArea, sogliaGradino, type TestInSeduta, type TestResultRow } from './trainingEngine';
import { esercizioV2ById, LIVELLO_ORDINE, type LivelloMinV2 } from './trainingCatalogV2';
import { TESTS_V2 } from './trainingTestsV2';
import type { Blocco, BloccoItem } from './trainingBlocks';
import { durataForza, tagliaPerTempo, type RuoloForza } from './ruoliForza';
export * from './ruoliForza';
import { pesoEsistente, pesoPerRipetizioni, pesoSuccessivo, ripetizioniConPeso, type TipoPeso } from './massimaleStimato';
import { votoAtteso } from './faticaAttesa';
import type { PesiMax } from './pesoDisponibile';
import { PA_SERIE_ID, PA_SERIE_SHORT_ID } from './trainingParteAlta';
import { COPENHAGEN_FACILE_ID, COPENHAGEN_ID, NORDIC_IDS, NORDIC_PREVENZIONE_ID, PB_SERIE_ID, PB_SERIE_SHORT_ID } from './trainingParteBassa';

export const FO_A_ID = 'fo-a';
export const FO_B_ID = 'fo-b';
export const FO_IDS = [FO_A_ID, FO_B_ID] as const;
export const isForzaCompleta = (id: string) => id === FO_A_ID || id === FO_B_ID;

export type FaseGiro = 'spinta1' | 'spinta2' | 'scarico' | 'ritest' | 'calma';
export const FASE_GIRO_LABEL: Record<FaseGiro, string> = {
  spinta1: 'prima settimana di spinta', spinta2: 'seconda settimana di spinta', scarico: 'scarico: tecnica, forza esplosiva e una serie pesante comoda',
  ritest: 'ri-test: massimali e meno volume', calma: 'settimana senza massimali piene, sei stanco',
};

/** In che settimana del giro siamo. Lo scarico lo decidono i dati (`ciclo.isDeload`); il ri-test è la prima settimana dopo. */
export function faseDelGiro(o: { settimana: number; isDeload: boolean; settimaneDalloScarico: number | null; stanco: boolean }): FaseGiro {
  if (o.isDeload) return 'scarico';
  if (o.stanco) return 'calma';
  const dopo = o.settimaneDalloScarico ?? (o.settimana > 4 ? ((o.settimana - 1) % 4) + 1 : null);
  if (dopo === 1) return 'ritest';
  if (dopo != null) return dopo === 2 ? 'spinta1' : 'spinta2';
  return o.settimana >= 3 ? 'spinta2' : 'spinta1';
}

export type Slot = 'A1' | 'A2' | 'A3' | 'B1' | 'B2' | 'B3';
export const isSlotGambe = (s: Slot) => s === 'A1' || s === 'B1';

export interface OpzioniForza {
  results: TestResultRow[];                 // scale con il massimo aggiornato dalle sedute (`scaleAggiornate`)
  massimali: Record<string, number>;        // kg per id v2, aggiornati dalle sedute
  /** Esercizi con cui può fare massimali: test in palestra, o esperienza e un massimale stimato, o 4 settimane di lavoro (`prontiPerLeMassimali`). */
  pronti: ReadonlySet<string>;
  /** I pesi più pesanti che ha a casa (setup): se non bastano si fanno più ripetizioni, più lente, o si passa al corpo libero. */
  pesi?: PesiMax | null;
  /** Il peso con cui sta facendo le serie pesanti adesso, dalle ultime sedute: resta quello finché non arriva a 6-7 ripetizioni. */
  pesoAttuale?: Record<string, number>;
  repsMax: Record<string, number>;          // massimo stimato di ripetizioni a corpo libero, esercizi fuori dalle scale
  attrezzatura: readonly string[];
  hasSbarra: boolean;
  livelloAlta: LivelloMinV2;
  livelloBassa: LivelloMinV2;
  fase: FaseGiro;
  settimana: number;                        // indice della settimana: alterna A e B e ruota potenza e contorno
  ritestB: boolean;                         // quale metà si ritesta in questo giro
  /** Esercizi che non vengono ancora puliti («faccio fatica», «non riesco»): niente massimali, tecnica. */
  sporchi: ReadonlySet<string>;
}

// ─── Scelta dell'esercizio ───────────────────────────────────────────────────

type Scelta = { slot: Slot } & (
  | { tipo: 'kg'; id: string; peso: TipoPeso; max: number | null }
  | { tipo: 'scala'; area: AreaForza }
  | { tipo: 'reps'; id: string; max: number | null }
);

const KB_PUSH_ID = 'fpa-piegamenti-fyf-kettlebell';
const VERTICALI: { id: string; livello: LivelloMinV2 }[] = [
  { id: 'fpa-pike-push-up', livello: 'B' }, { id: 'fpa-pike-push-up-piedi-rialzati', livello: 'A' }, { id: 'fpa-handstand-push-up', livello: 'PRO' },
];
const ammesso = (l: LivelloMinV2, atleta: LivelloMinV2) => LIVELLO_ORDINE[l] <= LIVELLO_ORDINE[atleta];

/** Il suo peso più alto regge più di così: non è più forza, meglio un gradino a corpo libero (Ste: mai 15-20 ripetizioni). */
export const REPS_PESO_LEGGERO_MAX = 12;
const troppoLeggero = (s: Scelta, o: OpzioniForza): boolean => {
  if (s.tipo !== 'kg' || !s.max) return false;
  const alto = o.pesi?.[s.peso];
  return !!alto && ripetizioniConPeso(s.max, alto) > REPS_PESO_LEGGERO_MAX;
};

export function scegliCore(slot: Slot, o: OpzioniForza): Scelta | null {
  const ha = (a: string) => o.attrezzatura.includes(a);
  const kg = (id: string, peso: TipoPeso): Scelta => ({ slot, tipo: 'kg', id, peso, max: o.massimali[id] ?? null });
  const scala = (area: AreaForza): Scelta | null => (ladderForArea(o.results, area)?.points.length ? { slot, tipo: 'scala', area } : null);
  const reps = (id: string): Scelta => ({ slot, tipo: 'reps', id, max: o.repsMax[id] ?? null });
  const sbarra = o.hasSbarra || ha('sbarra');
  // A casa: manubri o kettlebell su una gamba o un braccio. Se il suo peso più alto è troppo leggero vince il corpo libero, quando c'è
  const casa = (manubri: string, kettlebell: string | null, altro: Scelta | null): Scelta | null => {
    const m = ha('manubri') ? kg(manubri, 'manubrio') : null, k = ha('kettlebell') && kettlebell ? kg(kettlebell, 'kettlebell') : null;
    return [m, k].find((s) => s && !troppoLeggero(s, o)) ?? altro ?? m ?? k;
  };
  switch (slot) {
    case 'A1': {
      if (ha('palestra')) return kg('fpb-squat', 'bilanciere');
      if (!ha('manubri') && ha('kettlebell') && !ladderForArea(o.results, 'squat')?.amrap) return kg('fpb-goblet-squat', 'kettlebell'); // chi comincia
      return casa('fpb-squat-bulgaro', 'fpb-bulgaro-kettlebell', scala('squat'));
    }
    case 'A2': return ha('palestra') ? kg('fpa-panca-piana-con-bilanciere', 'bilanciere') : casa('fpa-floor-press-manubri', null, scala('spinta')); // con il kettlebell il FYF Kettlebell Push-Up è il volume (serieScala)
    case 'A3': {
      const t = sbarra ? scala('tirata') : null;
      if (t) return t;
      return ha('palestra') ? kg('fpa-rematore-con-bilanciere', 'bilanciere') : casa('fpa-rematore-un-braccio-manubrio', 'fpa-gorilla-row', reps('fpa-rematore-sotto-al-tavolo'));
    }
    case 'B1': {
      if (ha('palestra')) return kg(ammesso('A', o.livelloBassa) || o.massimali['fpb-stacco-da-terra-con-bilanciere'] ? 'fpb-stacco-da-terra-con-bilanciere' : 'fpb-stacco-rumeno', 'bilanciere');
      // Il ponte facile non prende il posto dello stacco con i pesi, anche se sono leggeri: solo dal ponte sul rialzo in su
      const ponte = scala('bridge') ?? scala('rdl');
      const duro = (ladderForArea(o.results, 'bridge')?.amrap?.gradino ?? 0) >= 4;
      return casa('fpb-rdl-una-gamba-manubri', 'fpb-rdl-una-gamba-kettlebell', ha('manubri') || ha('kettlebell') ? (duro ? ponte : null) : ponte);
    }
    case 'B2': {
      if (ha('palestra')) return kg('fpa-overhead-press-con-bilanciere', 'bilanciere');
      const peso = casa('fpa-overhead-press-con-manubri-in-piedi', ammesso('A', o.livelloAlta) ? 'fpa-kettlebell-clean-to-push' : null, null);
      if (peso && !troppoLeggero(peso, o)) return peso;
      const v = VERTICALI.filter((x) => ammesso(x.livello, o.livelloAlta));
      // Con più di 12 ripetizioni stimate la variante è leggera: quella dopo, se il livello la ammette
      const primo = v.findIndex((x) => (o.repsMax[x.id] ?? 0) <= 12 && (v.indexOf(x) === v.length - 1 || o.repsMax[x.id] != null));
      return reps((v[primo] ?? v[v.length - 1]).id);
    }
    case 'B3': return ha('palestra') ? kg('fpa-rematore-con-bilanciere', 'bilanciere') : casa('fpa-rematore-un-braccio-manubrio', 'fpa-gorilla-row', reps(sbarra ? 'fpa-trazioni-australiane' : 'fpa-rematore-sotto-al-tavolo'));
  }
}

// ─── Le serie di un core ─────────────────────────────────────────────────────

/** Le serie di un core divise per giro. */
interface SerieCore { giro1: BloccoItem[]; giro2: BloccoItem[]; giro3: BloccoItem[]; volume: BloccoItem[] }
const vuota = (): SerieCore => ({ giro1: [], giro2: [], giro3: [], volume: [] });

export const RECUPERO_CORE_SEC = 105;        // «1 minuto e mezzo o 2» tra un esercizio e l'altro
export const RECUPERO_MASSIMALE_DA_SOLA_SEC = 150; // con un esercizio solo: 2 minuti e mezzo
export const RECUPERO_AVVICINAMENTO_SEC = 60;
export const RECUPERO_VOLUME_SEC = 60;
export const LEGGERA_PCT = 0.9;              // 10 % in meno della massimale
export const VOLUME_REPS = 8;
/** Con manubri e kettlebell: quante ripetizioni in più prima di passare al peso dopo. */
export const SCATTO_REPS = 3;
export const VOLUME_CORPO_LIBERO_PCT = 0.7;
/** Con più ripetizioni di così un gradino della scala non è lavoro da massimale: si passa a quello sopra. */
export const MASSIMALE_REPS_MAX_GRADINO = 6;
/**
 * Come si sale (Ste, 29/12): «trovo un peso con cui riesco a fare circa 3-4 ripetizioni massimo, arrivo a farne almeno 6-7, aumento
 * il peso in modo da tornare a farne 3-4». A corpo libero lo stesso con il gradino. Su una gamba o un braccio le stesse (31/12).
 */
export const REPS_PESO_NUOVO = 4;
export const REPS_PER_SALIRE = 7;
export const REPS_PIU_UN_LATO = 0;
const EPS = 0.05; // la stima va a mezzi chili: 6,97 ripetizioni sono 7

/** Il peso delle serie pesanti e quante ripetizioni farebbe al massimo con quel peso. */
export function pesoPesante(M: number, tipo: TipoPeso, o: { attuale?: number | null; alto?: number; unLato?: boolean } = {}): { kg: number; max: number } {
  const alto = o.alto ?? Infinity, piu = o.unLato ? REPS_PIU_UN_LATO : 0;
  const quante = (kg: number) => ripetizioniConPeso(M, kg) + EPS;
  const nuovo = Math.min(alto, pesoEsistente(pesoPerRipetizioni(M, REPS_PESO_NUOVO + piu, 0) + 0.01, tipo));
  const W = o.attuale ? Math.min(alto, o.attuale) : null;
  let kg = nuovo;
  if (W && quante(W) >= REPS_PESO_NUOVO + piu - 1) {
    kg = W; // sta salendo di ripetizioni con questo peso
    if (quante(W) >= REPS_PER_SALIRE + piu) {
      kg = Math.max(W, nuovo);
      // I pesi che ha vanno a scatti: al peso dopo si passa appena ne regge 3
      const su = Math.min(alto, pesoSuccessivo(W, tipo));
      if (kg === W && su > W && quante(su) >= 3) kg = su;
    }
  }
  return { kg, max: quante(kg) };
}
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, Math.round(x)));

function item(ex: { id: string; nome: string; perLato?: boolean }, ruolo: RuoloForza, serie: number, quantita: number, recupero: number, nota: string, extra: Partial<BloccoItem> = {}): BloccoItem {
  return { esercizio_id: ex.id, nomeEverfit: ex.nome, serie, quantita, unita: 'reps', recupero_sec: recupero, nota, ruolo, schema: 'fisso', ...(ex.perLato ? { perLato: true } : {}), ...extra };
}
const v2 = (id: string) => { const e = esercizioV2ById(id); return e && e.attivo !== false ? { id: e.id, nome: e.nome, perLato: e.perLato === true, unita: e.unita } : null; };
const itKg = (kg: number) => String(kg).replace('.', ',');

function serieKg(s: Extract<Scelta, { tipo: 'kg' }>, o: OpzioniForza, ritest: boolean): SerieCore | null {
  const ex = v2(s.id);
  if (!ex) return null;
  const out = vuota();
  const M = s.max;
  const alto = o.pesi?.[s.peso] ?? Infinity;
  const pct = (p: number) => Math.min(alto, pesoEsistente(M! * p, s.peso));
  /** I chili per queste ripetizioni. Con manubri e kettlebell i pesi vanno a scatti: appena regge il peso dopo passa a quello (Ste, 29/12:
   *  prima il peso, poi le ripetizioni); le ripetizioni salgono solo per arrivarci. */
  const dose = (reps: number, ancora: number): { kg: number; reps: number; nota: string } => {
    const giusto = pesoEsistente(pesoPerRipetizioni(M!, reps, ancora), s.peso);
    if (s.peso === 'bilanciere') return { kg: Math.min(alto, giusto), reps, nota: '' };
    const kg = Math.min(alto, giusto);
    const r = Math.floor(ripetizioniConPeso(M!, kg) - ancora);
    if (kg < alto && r > reps) {
      const su = Math.min(alto, pesoSuccessivo(kg, s.peso)), rSu = Math.floor(ripetizioniConPeso(M!, su) - Math.min(1, ancora));
      if (rSu >= Math.max(3, reps - (r >= reps + SCATTO_REPS ? 2 : 1))) return { kg: su, reps: Math.min(reps, rSu), nota: '' };
    }
    const quante = clamp(r, reps, reps + SCATTO_REPS);
    return { kg, reps: quante, nota: r > reps + SCATTO_REPS && kg === alto ? ` ${itKg(kg)} kg è il tuo peso più alto e per te è leggero: scendi in 3-5 secondi.` : '' };
  };
  const conKg = (kg: number): Partial<BloccoItem> => ({ carico_kg: kg, kgDaiLog: true });
  const pesi = { peso: s.peso, ...(Number.isFinite(alto) ? { alto } : {}) }; // per cambiare la serie dopo già in seduta (lib/faticaAttesa)
  const stima = M ? `Massimale stimato ${itKg(M)} kg.` : '';
  if (!M || !o.pronti.has(s.id) || o.sporchi.has(s.id)) {
    // Non lo conosce ancora, o non gli viene pulito: 3 serie uguali da 6, senza massimali
    const ruolo: RuoloForza = o.sporchi.has(s.id) ? 'tecnica' : 'lavoro';
    const d = M && ruolo === 'lavoro' ? dose(6, 3) : null;
    const extra = d ? conKg(d.kg) : M ? conKg(pct(0.6)) : {};
    const nota = ruolo === 'tecnica' ? 'Meno peso, prima il gesto pulito: poi si torna a salire.' : 'Impari il movimento: tre serie uguali, pulite, con ancora 3 ripetizioni in tasca. Le massimali arrivano dopo.';
    const n = o.fase === 'scarico' || o.fase === 'calma' ? 2 : 3;
    const una = () => item(ex, ruolo, 1, d?.reps ?? 6, RECUPERO_CORE_SEC, nota + (d?.nota ?? ''), { ...extra, ...(ruolo === 'lavoro' && extra.carico_kg ? { atteso: { voto: 7, ...pesi, sale: n === 3 } } : {}) });
    out.giro1.push(una()); if (n > 1) out.giro2.push(una()); if (n > 2) out.giro3.push(una());
    return out;
  }
  const avvicina = (reps: number, p: number) => item(ex, 'avvicinamento', 1, reps, RECUPERO_AVVICINAMENTO_SEC, 'Avvicinamento: non deve stancare.', conKg(pct(p)));
  const piu = ex.perLato ? REPS_PIU_UN_LATO : 0;
  const pesante = pesoPesante(M, s.peso, { attuale: o.pesoAttuale?.[s.id], alto, unLato: !!ex.perLato });
  const leggera = (kg: number, reps = 0) => {
    const giu = pesoEsistente(kg * LEGGERA_PCT, s.peso);
    // Con i kettlebell il peso sotto è troppo sotto: si tiene lo stesso e si fa qualche ripetizione in meno
    if (giu < kg * 0.85 && reps >= 5) return item(ex, 'leggera', 1, reps - 2, RECUPERO_CORE_SEC, 'Stesso peso, due ripetizioni in meno: pulite e veloci a salire.', conKg(kg));
    return leggeraKg(giu);
  };
  const leggeraKg = (giu: number) => item(ex, 'leggera', 1, 5 + piu / 2, RECUPERO_CORE_SEC, 'Una serie con meno peso, pulita e veloce a salire.', conKg(giu));
  if (o.fase === 'scarico') {
    out.giro1.push(avvicina(5, 0.6), item(ex, 'massimale', 1, 3 + piu, RECUPERO_CORE_SEC, 'Settimana di scarico: una serie pesante ma comoda, per non perdere forza.', conKg(piu ? dose(3 + piu, 3).kg : pct(0.8))));
    out.giro2.push(item(ex, 'tecnica', 2, 5, 90, 'Scendi controllato, sali veloce.', conKg(pct(0.6))));
    return out;
  }
  if (o.fase === 'calma') {
    out.giro1.push(avvicina(5, 0.6), item(ex, 'massimale', 1, Math.max(2, Math.floor(pesante.max) - 2), RECUPERO_CORE_SEC, 'Sei stanco: una serie pesante con margine e basta.', conKg(pesante.kg)));
    out.giro2.push(item(ex, 'tecnica', 2, 5, 90, 'Scendi controllato, sali veloce.', conKg(pct(0.6))));
    return out;
  }
  if (ritest) {
    const kg = pesante.kg;
    const t = TESTS_V2.find((x) => x.lift?.esercizioV2Id === s.id);
    out.giro1.push(avvicina(5, 0.65), avvicina(3, 0.8));
    const nota = `È il test: ${kg >= alto ? `con ${itKg(kg)} kg, il tuo peso più alto, fai quante ripetizioni pulite riesci, lente a scendere.` : `con ${itKg(kg)} kg fai tutte le ripetizioni pulite che riesci. Da ${REPS_PER_SALIRE + piu - 1} in su la prossima volta sale il peso.`}`;
    out.giro1.push(item(ex, 'test', 1, Math.max(2, Math.floor(pesante.max)), RECUPERO_CORE_SEC, nota, { ...conKg(kg),
      ...(t ? { test: { tipo: 'lift', id: t.id, nome: t.nome, unita: 'kg', gruppo: 'palestra', prep: null, perche: 'quante ne fai pulite con il tuo peso: l\'app stima il massimale' } satisfies TestInSeduta } : {}) }));
    out.giro2.push(leggera(kg));
    return out;
  }
  const { kg, max } = pesante;
  const reps = clamp(Math.floor(max) - 1, 2, REPS_PER_SALIRE + piu - 1); // una in tasca
  const leggero = max > REPS_PER_SALIRE + piu + 1 && kg === alto ? ` ${itKg(kg)} kg è il tuo peso più alto e per te è leggero: scendi in 3-5 secondi.` : '';
  const verso = o.pesoAttuale?.[s.id] && kg > o.pesoAttuale[s.id] ? ` Peso nuovo: si riparte da poche ripetizioni.` : ` Quando ne fai ${REPS_PER_SALIRE + piu - 1}-${REPS_PER_SALIRE + piu} pulite sale il peso.`;
  const mass = (nota: string) => item(ex, 'massimale', 1, reps, RECUPERO_CORE_SEC, nota, { ...conKg(kg), atteso: { voto: votoAtteso(max, reps), ...pesi, sale: true } });
  out.giro1.push(avvicina(5, 0.65), mass(`${ALMENO(reps)} ${stima}${verso}${leggero}`));
  out.giro2.push(mass(`${ALMENO(reps)} Se la prima è stata più facile o più dura del previsto, qui cambiano peso o ripetizioni.`));
  out.giro3.push(leggera(kg, reps));
  if (o.fase !== 'ritest') { const v = dose(VOLUME_REPS, 3); out.volume.push(item(ex, 'volume', 2, v.reps, RECUPERO_VOLUME_SEC, 'Restano 2 o 3 ripetizioni in tasca.', conKg(v.kg))); }
  return out;
}

/** «Devi farne almeno 4, se ne hai di più segna quante» (Ste, 30/12). */
const ALMENO = (n: number) => `Fanne almeno ${n}. Se ne hai di più falle, tienine una in tasca e segna quante.`;

const nomeV1 = (ex: TrainingExercise) => ({ id: ex.id, nome: ex.nome, perLato: ex.perLato });

function serieScala(s: Extract<Scelta, { tipo: 'scala' }>, o: OpzioniForza, ritest: boolean): SerieCore | null {
  const l = ladderForArea(o.results, s.area);
  if (!l?.points.length) return null;
  const out = vuota();
  const catena = catenaByArea(s.area);
  const lav = l.amrap ?? l.points[0];
  const ex = esercizioById(lav.esercizioId);
  if (!ex) return null;
  const punto = (id: string) => l.points.find((p) => p.esercizioId === id)?.valore ?? null;
  const sotto = [...catena].reverse().find((e) => e.gradino < ex.gradino && e.unita === 'reps');
  if (o.sporchi.has(ex.id)) {
    const giu = sotto ?? ex;
    const q = clamp((punto(giu.id) ?? lav.valore) * 0.5, 3, 8);
    for (const g of ['giro1', 'giro2', 'giro3'] as const) if (g !== 'giro3' || o.fase !== 'scarico') out[g].push(item(nomeV1(giu), 'tecnica', 1, q, RECUPERO_CORE_SEC, 'Prima il gesto pulito: poche ripetizioni, lente a scendere.'));
    return out;
  }
  if (!l.amrap) {
    // Nessun gradino passato: si costruisce, niente massimali
    const q = clamp(lav.valore * VOLUME_CORPO_LIBERO_PCT, 2, 15);
    const n = o.fase === 'scarico' || o.fase === 'calma' ? 2 : 3;
    for (let i = 0; i < n; i++) out[(['giro1', 'giro2', 'giro3'] as const)[i]].push(item(nomeV1(ex), 'lavoro', 1, q, RECUPERO_CORE_SEC, `Il tuo massimo adesso è circa ${lav.valore}: serie pulite, senza arrivare al limite.`));
    return out;
  }
  // La massimale: il gradino passato se è duro (fino a 8 ripetizioni), altrimenti quello sopra
  const sopra = catena.filter((e) => e.gradino > ex.gradino && e.unita === 'reps').sort((a, b) => a.gradino - b.gradino)[0];
  const maxSopra = sopra ? punto(sopra.id) : null;
  const usaSopra = !!sopra && lav.valore > MASSIMALE_REPS_MAX_GRADINO && !o.sporchi.has(sopra.id) && (maxSopra == null || maxSopra >= 3);
  const H = usaSopra ? sopra : ex;
  // Il gradino sopra mai provato: quanti ne farebbe, in proporzione alle soglie e poi la metà (caso vero di Ste: 14 One-Arm, 7 One-Arm Decline)
  const stimaSopra = sopra ? Math.max(4, Math.floor((lav.valore * sogliaGradino(s.area, sopra.gradino) / sogliaGradino(s.area, ex.gradino)) * 0.5)) : 4;
  const max = usaSopra ? maxSopra ?? stimaSopra : lav.valore;
  const facile = usaSopra ? ex : sotto; // il gradino di avvicinamento, volume e tecnica
  const maxFacile = facile ? (usaSopra ? lav.valore : punto(facile.id)) : null;
  const lenta = !usaSopra && max > MASSIMALE_REPS_MAX_GRADINO ? ' È già leggero per te: scendi in 3 secondi o aggiungi peso nello zaino.' : '';
  const avvicina = facile ? [item(nomeV1(facile), 'avvicinamento', 1, clamp((maxFacile ?? 8) * 0.4, 3, 5), RECUPERO_AVVICINAMENTO_SEC, 'Avvicinamento, un gradino sotto: non deve stancare.')] : [];
  const spinge = o.fase !== 'scarico' && o.fase !== 'calma';
  const massimale = (reps: number, nota: string) => item(nomeV1(H), 'massimale', 1, reps, RECUPERO_CORE_SEC, nota + lenta, { atteso: { voto: votoAtteso(max, reps), sale: spinge } });
  const tecnica = item(nomeV1(facile ?? H), 'tecnica', 2, clamp((maxFacile ?? max) * 0.45, 3, 6), 90, 'Scendi controllato, sali veloce.');
  if (o.fase === 'scarico' || o.fase === 'calma') {
    out.giro1.push(...avvicina, massimale(clamp(max * 0.5, 2, 4), o.fase === 'scarico' ? 'Settimana di scarico: una serie impegnativa ma comoda, per non perdere forza.' : 'Sei stanco: una serie con margine e basta.'));
    out.giro2.push(tecnica);
    return out;
  }
  if (ritest) {
    const t = l.next && esercizioById(l.next.id)?.unita === 'reps' && l.points[l.points.length - 1].valore >= l.points[l.points.length - 1].soglia ? l.next : null;
    const T = t ? esercizioById(t.id)! : H;
    const soglia = t ? t.soglia : l.points.find((p) => p.esercizioId === H.id)?.soglia ?? 5;
    out.giro1.push(...avvicina, item(nomeV1(T), 'test', 1, clamp(soglia, 3, 25), RECUPERO_CORE_SEC, t ? `È il test del gradino dopo: con ${soglia} pulite lo sblocchi.` : 'È il test: quante ne fai pulite. Da lì l\'app rifà le tue dosi.', {
      test: { tipo: 'skill', id: T.id, nome: T.nome, unita: 'reps', gruppo: 'forza', soglia, prep: null, perche: t ? 'il gradino da sbloccare' : 'il tuo massimo di oggi' } satisfies TestInSeduta }));
    if (facile) out.giro2.push(item(nomeV1(facile), 'leggera', 1, clamp((maxFacile ?? 8) * 0.5, 3, 8), RECUPERO_CORE_SEC, 'Una serie più leggera, pulita.'));
    return out;
  }
  const reps = clamp(Math.floor(max) - 1, 2, REPS_PER_SALIRE - 1);
  const nota = usaSopra && maxSopra == null ? `Il gradino dopo il tuo: provane ${reps}. Se non ne chiudi 3 pulite fai quello prima.` : `${ALMENO(reps)} Massimo stimato ${Math.floor(max)}.`;
  out.giro1.push(...avvicina, massimale(reps, nota));
  out.giro2.push(massimale(reps, `${ALMENO(reps)} Se la prima è stata più facile o più dura del previsto, qui cambiano le ripetizioni.`));
  if (facile) out.giro3.push(item(nomeV1(facile), 'leggera', 1, clamp((maxFacile ?? 8) * 0.5, 3, 8), RECUPERO_CORE_SEC, 'Un gradino sotto, pulita e veloce a salire.'));
  const kbPush = s.area === 'spinta' && o.attrezzatura.includes('kettlebell') && ammesso('A', o.livelloAlta) && !o.sporchi.has(KB_PUSH_ID) ? v2(KB_PUSH_ID) : null;
  if (o.fase !== 'ritest' && kbPush) {
    // Con il kettlebell il volume della spinta è il FYF Kettlebell Push-Up (scelta di Ste): un braccio, più ampiezza
    const m = o.repsMax[KB_PUSH_ID];
    out.volume.push(item(kbPush, 'volume', 2, m ? clamp(m * VOLUME_CORPO_LIBERO_PCT, 3, 12) : 5, RECUPERO_VOLUME_SEC, 'Restano 2 o 3 ripetizioni in tasca. Scendi fin dove resti pulito.'));
  } else if (o.fase !== 'ritest') {
    const qV = clamp((maxFacile ?? max) * VOLUME_CORPO_LIBERO_PCT, maxFacile != null && maxFacile >= 9 ? 6 : 3, 15);
    out.volume.push(item(nomeV1(facile ?? H), 'volume', 2, qV, RECUPERO_VOLUME_SEC, 'Restano 2 o 3 ripetizioni in tasca.'));
  }
  return out;
}

function serieReps(s: Extract<Scelta, { tipo: 'reps' }>, o: OpzioniForza): SerieCore | null {
  const ex = v2(s.id);
  if (!ex) return null;
  const out = vuota();
  const max = s.max;
  const n = o.fase === 'scarico' || o.fase === 'calma' ? 2 : 3;
  const duro = max != null && max <= MASSIMALE_REPS_MAX_GRADINO && !o.sporchi.has(s.id) && n === 3;
  const q = max == null ? 5 : duro ? clamp(Math.floor(max) - 1, 2, REPS_PER_SALIRE - 1) : clamp(max * (o.sporchi.has(s.id) ? 0.5 : 0.65), 3, 12);
  const nota = max == null ? 'Parti da qui: il voto dice quante ne hai davvero, poi l\'app rifà la dose.' : duro ? `Massimo stimato ${Math.floor(max)}: ne fai ${q} pulite.` : `Massimo stimato ${Math.floor(max)}: serie pulite, con margine.`;
  for (let i = 0; i < n; i++) out[(['giro1', 'giro2', 'giro3'] as const)[i]].push(item(ex, duro && i < 2 ? 'massimale' : 'lavoro', 1, q, RECUPERO_CORE_SEC, nota, max != null ? { atteso: { voto: votoAtteso(max, q), sale: n === 3 } } : {}));
  return out;
}

const SLOT_A: ReadonlySet<Slot> = new Set(['A1', 'A2', 'A3']);
function serieCore(slot: Slot, o: OpzioniForza): SerieCore | null {
  const s = scegliCore(slot, o);
  if (!s) return null;
  const ritest = o.fase === 'ritest' && SLOT_A.has(slot) === !o.ritestB;
  return s.tipo === 'kg' ? serieKg(s, o, ritest) : s.tipo === 'scala' ? serieScala(s, o, ritest) : serieReps(s, o);
}

// ─── Potenza e contorno ──────────────────────────────────────────────────────

export const KB_SQUAT_JUMP_ID = 'plioi-squat-jump-kettlebell';
export const POTENZA_PALLA = ['fesp-medicine-ball-slam', 'fesp-medicine-ball-lateral-throw', 'fesp-medicine-ball-rotational-slam'] as const;
/** I gradini della potenza con il kettlebell (Ste, 28/12): swing; clean, clean and press, rotational swing; rotational clean, snatch. */
export const POTENZA_KB: Record<LivelloMinV2, readonly string[]> = {
  B: ['fesp-kettlebell-swing', 'fesp-kettlebell-swing-una-mano'],
  A: ['fesp-kettlebell-dead-clean', 'fesp-kettlebell-rotational-swing', KB_SQUAT_JUMP_ID, 'fesp-kettlebell-swing-una-mano'],
  PRO: ['fesp-kettlebell-rotational-clean', 'fesp-kettlebell-snatch', KB_SQUAT_JUMP_ID, 'fesp-kettlebell-dead-clean'],
};
function potenza(o: OpzioniForza, alta: boolean): BloccoItem[] {
  const ha = (a: string) => o.attrezzatura.includes(a);
  const ruota = <T,>(xs: readonly T[]) => xs[Math.abs(o.settimana) % xs.length];
  // Prima il kettlebell, poi la palla medica (Ste, 28/12). Con tutti e due la palla va sulla parte alta: lanci e slam sono spinta e tronco
  const kb = ha('kettlebell') && !(alta && ha('palla medica'));
  const lista = alta || o.fase === 'scarico' || o.fase === 'calma' ? POTENZA_KB[o.livelloBassa].filter((x) => x !== KB_SQUAT_JUMP_ID) : POTENZA_KB[o.livelloBassa];
  const id = kb ? ruota(lista) : ha('palla medica') ? ruota(POTENZA_PALLA) : alta ? 'fesp-piegamenti-plyo' : ruota(['fesp-salto-in-lungo-da-fermo', 'fesp-salto-in-alto-da-fermo']);
  const ex = v2(id);
  if (!ex) return [];
  const salto = id.startsWith('fesp-salto');
  const q = id === 'fesp-kettlebell-swing' ? 8 : salto ? 3 : id === KB_SQUAT_JUMP_ID ? 4 : 5;
  const nota = id === KB_SQUAT_JUMP_ID ? 'Salta più in alto che puoi, il kettlebell resta leggero. Quando i salti si abbassano fermati.'
    : (POTENZA_PALLA as readonly string[]).includes(id) ? 'Palla da 3 a 5 kg: ogni lancio più forte che puoi.' : 'Gesto fluido: la forza parte dalle anche.';
  return [item(ex, 'potenza', 3, q, 75, nota)];
}
function contorno(o: OpzioniForza, cosa: { dietro: boolean; gambe: boolean; nordic: boolean }): BloccoItem[] {
  const out: BloccoItem[] = [];
  const pari = Math.abs(o.settimana) % 2 === 0;
  const serie = o.fase === 'scarico' || o.fase === 'calma' ? 1 : 2;
  const metti = (id: string, q: number, nota: string) => { const e = v2(id); if (e) out.push(item(e, 'contorno', serie, q, 45, nota, { unita: e.unita === 'secondi' ? 'secondi' : 'reps' })); };
  if (cosa.nordic && o.livelloBassa !== 'B' && o.fase !== 'scarico') metti(NORDIC_PREVENZIONE_ID, 4, 'Dietro la coscia: solo la discesa, più lenta che puoi, poi risali con le mani. Le prime volte il giorno dopo tira: è normale.');
  else if (cosa.dietro) metti(ammesso('A', o.livelloBassa) && pari ? 'fpb-elevated-hamstring-bridge-single-leg' : 'fpb-glute-bridge-ad-una-gamba', ammesso('A', o.livelloBassa) && pari ? 8 : 25, 'Catena posteriore: glutei e dietro la coscia, senza pesi.');
  else metti('core2-lower-back-curl', 15, 'Lombari: sali e scendi controllato.');
  if (cosa.gambe) metti(pari ? 'fpb-calf-raises' : 'fpb-tibialis-raises', 15, pari ? 'Polpacci e caviglia: sali veloce, scendi lento.' : 'Tibiale: tira su le punte, scendi lento.');
  metti(pari ? 'core2-side-plank' : 'core2-holllow-hold', 25, 'Core: corpo in linea, respira.');
  return out;
}
function riscaldamento(o: OpzioniForza): BloccoItem[] {
  const c = esercizioById(o.livelloBassa === 'B' ? COPENHAGEN_FACILE_ID : COPENHAGEN_ID);
  return c ? [item(nomeV1(c), 'riscaldamento', 2, 20, 30, 'Riscaldamento, interno coscia: corpo in linea, senza forzare. Se senti fastidio all\'inguine, non semplice fatica, fermati.', { unita: 'secondi' })] : [];
}
/** Il giorno dopo la partita, con la parte alta pesante: gambe solo dinamiche e senza pesi. */
function gambeDinamiche(): BloccoItem[] {
  const e = v2('fpb-affondi-in-camminata');
  return e ? [item(e, 'contorno', 2, 12, 45, 'Gambe leggere, senza pesi: serve a scioglierle.')] : [];
}

// ─── Le sedute ───────────────────────────────────────────────────────────────

const GIRI = { giro1: 'Primo giro', giro2: 'Secondo giro', giro3: 'Terzo giro', volume: 'Volume' } as const;
function componi(slots: readonly Slot[], o: OpzioniForza, fine: BloccoItem[], inizio: BloccoItem[] = []): BloccoItem[] | null {
  const cores = slots.map((s) => serieCore(s, o)).filter((c): c is SerieCore => !!c);
  if (cores.length < Math.min(2, slots.length)) return null;
  const out: BloccoItem[] = inizio.map((it) => ({ ...it, giro: 'Riscaldamento' }));
  for (const k of ['giro1', 'giro2', 'giro3', 'volume'] as const) for (const c of cores) for (const it of c[k]) out.push({ ...it, giro: GIRI[k] });
  for (const it of fine) out.push({ ...it, giro: it.ruolo === 'potenza' ? 'Potenza' : it.ruolo === 'lavoro' ? 'Secondo esercizio' : 'Contorno' });
  // Un esercizio pesante solo: tra una massimale e l'altra non lavora nessun'altra zona, quindi si recupera di più
  if (cores.length === 1) for (const it of out) if (it.ruolo === 'massimale' || it.ruolo === 'test' || it.ruolo === 'leggera') it.recupero_sec = RECUPERO_MASSIMALE_DA_SOLA_SEC;
  return out;
}

function blocco(id: string, nome: string, items: BloccoItem[], o: OpzioniForza, qualita: Blocco['qualita'], descrizione: string, extra: Partial<Blocco> = {}): Blocco {
  const qualitaSet: Blocco['qualitaSet'] = {};
  const attrezzatura = new Set<string>();
  for (const it of items) {
    const e1 = esercizioById(it.esercizio_id!), e2 = esercizioV2ById(it.esercizio_id!);
    const q: Blocco['qualita'] = e1 ? (e1.area === 'spinta' || e1.area === 'tirata' ? 'forza-parte-alta' : e1.area === 'squat' || e1.area === 'affondi' || e1.area === 'rdl' || e1.area === 'bridge' ? 'forza-parte-bassa' : 'core') : e2?.qualita ?? 'core';
    qualitaSet[q] = (qualitaSet[q] ?? 0) + it.serie;
    if (e1?.area === 'tirata') attrezzatura.add('sbarra');
    if (e2 && e2.attrezzatura !== 'corpo libero') attrezzatura.add(e2.attrezzatura);
  }
  return {
    id, nome, nomeEverfit: nome, famiglia: 'Seduta di forza', qualita, qualitaSet, livello: qualita === 'forza-parte-alta' ? o.livelloAlta : o.livelloBassa,
    progressione: null, variante: 'full', durataMin: durataForza(items), attrezzatura: [...attrezzatura], inCoppia: false, items, completo: true, mancanti: [],
    tags: ['forza', 'giri'], descrizione, senzaScarico: true, ...extra, // lo scarico è già nella composizione
  };
}

export const FORZA_BREVE_MIN = 40;

export function costruisciForza(o: OpzioniForza): Blocco[] {
  const out: Blocco[] = [];
  const fase = FASE_GIRO_LABEL[o.fase];
  const pari = Math.abs(o.settimana) % 2 === 0;
  const tutto = (slots: Slot[], id: string, nome: string, dietro: boolean) => {
    const items = componi(slots, o, [...potenza(o, false), ...contorno(o, { dietro, gambe: true, nordic: false })], riscaldamento(o));
    if (!items || !items.some((it) => isGambeCore(it)) ) return;
    out.push(blocco(id, nome, items, o, 'forza-parte-bassa', `Forza per tutto il corpo a giri (${fase}): gambe, spinta e tirata, poi potenza e contorno.`));
  };
  tutto(['A1', 'A2', 'A3'], FO_A_ID, 'Forza completa: seduta A', true);
  tutto(['B1', 'B2', 'B3'], FO_B_ID, 'Forza completa: seduta B', false);

  // Parte alta pesante: spinta in avanti, tirata in alto e a settimane alterne spinta in alto o tirata in avanti
  const stessa = (a: Slot, b: Slot) => { const x = scegliCore(a, o), y = scegliCore(b, o); return !!x && !!y && 'id' in x && 'id' in y && x.id === y.id; }; // senza sbarra la tirata è sempre il rematore
  const alta = componi(['A2', 'A3', pari || stessa('A3', 'B3') ? 'B2' : 'B3'], o, [...potenza(o, true), ...gambeDinamiche(), ...contorno(o, { dietro: false, gambe: false, nordic: false })]);
  if (alta) {
    out.push(blocco(PA_SERIE_ID, 'Parte alta: forza', alta, o, 'forza-parte-alta', `Parte alta pesante a giri (${fase}), poi potenza, gambe leggere senza pesi e core.`));
    const breve = tagliaPerTempo(alta, FORZA_BREVE_MIN);
    out.push(blocco(PA_SERIE_SHORT_ID, 'Parte alta: forza (versione breve)', breve, o, 'forza-parte-alta', `La parte alta pesante in versione breve (${fase}): restano le massimali.`));
  }
  // Gambe pesanti: un core (davanti nelle settimane pari, dietro nelle altre) e un secondo esercizio dell'altro lato, moderato
  const slot: Slot = pari ? 'A1' : 'B1';
  const usato: Slot = scegliCore(slot, o) ? slot : slot === 'A1' ? 'B1' : 'A1';
  const secondo = secondoGambe(usato, o);
  const gambe = componi([usato], o, [...secondo, ...potenza(o, false), ...contorno(o, { dietro: usato === 'A1', gambe: true, nordic: !coreNordic(usato, o) })], riscaldamento(o));
  if (gambe && secondo.length) {
    out.push(blocco(PB_SERIE_ID, 'Gambe: forza', gambe, o, 'forza-parte-bassa', `Gambe pesanti (${fase}): ${usato === 'A1' ? 'davanti' : 'dietro'} questa settimana, poi un secondo esercizio, potenza e contorno.`));
    const breve = tagliaPerTempo(gambe, FORZA_BREVE_MIN - 5);
    out.push(blocco(PB_SERIE_SHORT_ID, 'Gambe: forza (versione breve)', breve, o, 'forza-parte-bassa', `Le gambe pesanti in versione breve (${fase}): restano le massimali.`));
  }
  return out;
}

/** Il core dietro è già un eccentrico forte (Nordic, ponte in discesa): niente Nordic in più. */
const coreNordic = (s: Slot, o: OpzioniForza): boolean => !!serieCore(s, o)?.giro1.some((it) => NORDIC_IDS.has(it.esercizio_id ?? ''));

/** Il secondo esercizio di gambe: su una gamba, l'altro lato della coscia, tre serie medie. */
function secondoGambe(core: Slot, o: OpzioniForza): BloccoItem[] {
  const n = o.fase === 'scarico' || o.fase === 'calma' ? 2 : 3;
  if (o.attrezzatura.includes('palestra')) {
    const id = core === 'A1' ? 'fpb-stacco-rumeno' : 'fpb-squat-bulgaro';
    const e = v2(id), M = o.massimali[id];
    if (e) return [item(e, 'lavoro', n, 6, 90, `Secondo esercizio, ${core === 'A1' ? 'dietro la coscia' : 'su una gamba'}: serie pulite, con 3 ripetizioni in tasca.`,
      M ? { carico_kg: pesoEsistente(pesoPerRipetizioni(M, 6, 3), core === 'A1' ? 'bilanciere' : 'manubrio'), kgDaiLog: true, atteso: { voto: 7, peso: core === 'A1' ? 'bilanciere' : 'manubrio', sale: n === 3 } } : {})];
  }
  const attr = o.attrezzatura.includes('manubri') ? 'manubrio' as const : o.attrezzatura.includes('kettlebell') ? 'kettlebell' as const : null;
  if (attr) {
    const id = core === 'A1' ? (attr === 'manubrio' ? 'fpb-rdl-una-gamba-manubri' : 'fpb-rdl-una-gamba-kettlebell') : attr === 'manubrio' ? 'fpb-squat-bulgaro' : 'fpb-bulgaro-kettlebell';
    const e = v2(id), M = o.massimali[id];
    if (e && !troppoLeggero({ slot: core, tipo: 'kg', id, peso: attr, max: M ?? null }, o)) return [item(e, 'lavoro', n, 8, 75, `Secondo esercizio, ${core === 'A1' ? 'dietro la coscia' : 'davanti'}, su una gamba: serie pulite, con 3 ripetizioni in tasca.`,
      M ? { carico_kg: Math.min(o.pesi?.[attr] ?? Infinity, pesoEsistente(pesoPerRipetizioni(M, 8, 3), attr)), kgDaiLog: true, atteso: { voto: 7, peso: attr, ...(o.pesi?.[attr] ? { alto: o.pesi[attr] } : {}), sale: n === 3 } } : {})];
  }
  const area: AreaForza = core === 'A1' ? 'rdl' : 'affondi';
  const l = ladderForArea(o.results, area);
  const p = l?.amrap ?? l?.points[0];
  const ex = p ? esercizioById(p.esercizioId) : null;
  if (p && ex) return [{ ...item(nomeV1(ex), 'lavoro', n, clamp(p.valore * 0.65, 4, 12), 75, `Secondo esercizio, ${core === 'A1' ? 'dietro la coscia' : 'davanti'}: massimo stimato ${Math.floor(p.valore)}, serie pulite.`) }];
  const id = core === 'A1' ? 'fpb-elevated-hamstring-bridge-single-leg' : 'fpb-body-weight-bulgarian-split-squat';
  const e = v2(core === 'A1' && o.livelloBassa === 'B' ? 'fpb-glute-bridge-ad-una-gamba' : id);
  return e ? [item(e, 'lavoro', n, e.unita === 'secondi' ? 25 : 8, 75, 'Secondo esercizio, su una gamba: serie pulite.', { unita: e.unita === 'secondi' ? 'secondi' : 'reps' })] : [];
}

/** È una serie di gambe? (per alleggerire solo le gambe vicino alla partita) */
export function isSlotGambeItem(it: { esercizio_id: string | null }): boolean {
  const a = esercizioById(it.esercizio_id ?? '')?.area as string | undefined;
  return a ? ['squat', 'affondi', 'rdl', 'bridge'].includes(a) : esercizioV2ById(it.esercizio_id ?? '')?.qualita === 'forza-parte-bassa';
}
const isGambeCore = (it: BloccoItem) => {
  const a = esercizioById(it.esercizio_id!)?.area as string | undefined;
  return (it.giro ?? '').endsWith('giro') && (a ? ['squat', 'affondi', 'rdl', 'bridge'].includes(a) : esercizioV2ById(it.esercizio_id!)?.qualita === 'forza-parte-bassa');
};

/** Gli esercizi con i pesi con cui può fare le massimali (si decide per esercizio, non per la persona). */
export function prontiPerLeMassimali(o: { testFatti: Iterable<string>; massimali: Record<string, unknown>; esperienza: boolean; settimanePerEsercizio: ReadonlyMap<string, number> }): Set<string> {
  const out = new Set<string>(o.testFatti);
  for (const id of Object.keys(o.massimali)) if (o.esperienza || (o.settimanePerEsercizio.get(id) ?? 0) >= SETTIMANE_PER_LE_MASSIMALI) out.add(id);
  return out;
}
/** Chi impara un esercizio fa 4 settimane di serie medie prima delle massimali. */
export const SETTIMANE_PER_LE_MASSIMALI = 4;

/** Riga per il prompt del planner. */
export function forzaTesto(b: Blocco): string {
  const core = [...new Set(b.items.filter((it) => /giro$/.test(it.giro ?? '')).map((it) => it.nomeEverfit))];
  return `${b.id} = ${b.nome} (~${b.durataMin}'${b.attrezzatura.length ? `, ${b.attrezzatura.join('/')}` : ''}): ${core.join(' · ')}`;
}
