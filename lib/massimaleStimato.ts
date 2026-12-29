/**
 * Il massimale che si aggiorna da solo (Ste, 29/12): «durante le settimane, quando abbiamo aumentato i pesi, possiamo stimare il
 * nuovo massimale ancora prima della settimana dei test e proporre il peso che reputiamo massimale per le ripetizioni che deve
 * fare, o l'esercizio skill del suo livello». Vale lo stesso a corpo libero: lì si stima quante ripetizioni farebbe.
 *
 * Da ogni serie: ripetizioni fatte + quelle che aveva ancora (10 − voto, al massimo `RISERVA_MAX`) → massimale con la formula che
 * l'app usa già per i test (Brzycki). Il test resta la misura; le sedute la spostano nel frattempo:
 *  - verso l'alto subito, ma al massimo di `SALITA_MAX_PCT` a seduta (un numero scritto male non deve raddoppiare i pesi);
 *  - verso il basso solo se due sedute di fila dicono meno, con serie vicine al limite (voto da 8): una giornata storta o una
 *    settimana di scarico non contano.
 * Modulo puro.
 */
import { LADDER_AREE, latestResult, type TestResultRow } from './trainingEngine';
import { esercizioById } from './trainingCatalog';
import { esercizioV2ById } from './trainingCatalogV2';
import { stima1RM } from './trainingRulesV2';
import type { SetLogRow } from './trainingAdapt';

/** Ripetizioni che poteva ancora fare: oltre tre il voto è troppo impreciso. */
export const RISERVA_MAX = 3;
/** Una serie facile (voto fino a 4) ne aveva molte di più: si contano 5, altrimenti chi impara resterebbe sempre allo stesso peso. */
export const RISERVA_FACILE = 5;
export const VOTO_FACILE = 4;
/** Senza voto si resta prudenti: come se ne avesse ancora una. */
export const RISERVA_SENZA_VOTO = 1;
/** Oltre queste ripetizioni la formula non è affidabile. */
export const REPS_STIMA_MAX = 10;
/** Da questo voto la serie era vicina al limite: solo queste possono abbassare la stima. */
export const VOTO_VICINO_AL_LIMITE = 8;
export const SALITA_MAX_PCT = 0.1;
/** Differenza sotto cui la stima non cambia niente. */
const RUMORE_PCT = 0.02;

export interface Massimale { valore: number; da: 'test' | 'sedute'; data: string | null }

type Log = Pick<SetLogRow, 'session_key' | 'esercizio_id' | 'unita' | 'quantita_prevista' | 'quantita_fatta' | 'carico_previsto_kg' | 'carico_fatto_kg' | 'rpe' | 'esecuzione' | 'created_at'>;
const fatte = (l: Log) => l.quantita_fatta ?? l.quantita_prevista;
const riserva = (l: Log) => (l.rpe == null ? RISERVA_SENZA_VOTO : l.rpe <= VOTO_FACILE ? RISERVA_FACILE : Math.min(RISERVA_MAX, Math.max(0, 10 - l.rpe)));

/** Il massimo che dice una serie: kg con i pesi, ripetizioni a corpo libero. null = non si può usare. */
export function massimoDallaSerie(l: Log): number | null {
  if ((l.unita || 'reps') !== 'reps' || l.esecuzione === 'non_riesco') return null;
  const reps = fatte(l);
  if (!(reps >= 1)) return null;
  const kg = l.carico_fatto_kg ?? l.carico_previsto_kg;
  if (kg != null && kg > 0) {
    const tot = Math.min(12, reps + riserva(l));
    if (reps > REPS_STIMA_MAX) return null;
    const m = stima1RM(kg, tot);
    return Number.isFinite(m) ? m : null;
  }
  return reps + riserva(l);
}

/** La serie migliore di ogni seduta, dalla più vecchia. */
function perSeduta(logs: readonly Log[], dopo: string | null): { valore: number; dura: boolean; data: string }[] {
  const m = new Map<string, { valore: number; dura: boolean; data: string }>();
  for (const l of logs) {
    if (dopo && l.created_at <= dopo) continue;
    const v = massimoDallaSerie(l);
    if (v == null) continue;
    const x = m.get(l.session_key);
    const dura = (l.rpe ?? 0) >= VOTO_VICINO_AL_LIMITE;
    if (!x) m.set(l.session_key, { valore: v, dura, data: l.created_at });
    else { x.dura = x.dura || dura; x.valore = Math.max(x.valore, v); if (l.created_at > x.data) x.data = l.created_at; }
  }
  return [...m.values()].sort((a, b) => a.data.localeCompare(b.data));
}

/** Parte dal test (se c'è) e lo sposta con le sedute fatte dopo. */
export function aggiornaMassimale(test: { valore: number; data: string | null } | null, logs: readonly Log[]): Massimale | null {
  const sedute = perSeduta(logs, test?.data ?? null);
  let m: Massimale | null = test && test.valore > 0 ? { valore: test.valore, da: 'test', data: test.data } : null;
  let sotto: number | null = null;
  for (const s of sedute) {
    if (!m) { m = { valore: s.valore, da: 'sedute', data: s.data }; continue; }
    if (s.valore > m.valore * (1 + RUMORE_PCT)) { m = { valore: Math.min(s.valore, Math.max(m.valore * (1 + SALITA_MAX_PCT), m.valore + 1)), da: 'sedute', data: s.data }; sotto = null; }
    else if (s.valore < m.valore * (1 - RUMORE_PCT)) {
      if (!s.dura) continue; // serie comode: dicono solo che almeno quello lo fa
      if (sotto != null) { m = { valore: Math.max(sotto, s.valore), da: 'sedute', data: s.data }; sotto = null; } else sotto = s.valore;
    } else sotto = null;
  }
  return m;
}

const perEsercizio = (logs: readonly Log[]) => {
  const m = new Map<string, Log[]>();
  for (const l of logs) { if (!m.has(l.esercizio_id)) m.set(l.esercizio_id, []); m.get(l.esercizio_id)!.push(l); }
  return m;
};

/** I massimali in kg di tutti gli esercizi con i pesi: dai test di palestra e dalle sedute. `test` = kg per id v2 con la data. */
export function massimaliAggiornati(test: Readonly<Record<string, { valore: number; data: string | null }>>, logs: readonly Log[]): Record<string, Massimale> {
  const out: Record<string, Massimale> = {};
  const byEx = perEsercizio(logs.filter((l) => (l.carico_fatto_kg ?? l.carico_previsto_kg ?? 0) > 0));
  for (const id of new Set([...Object.keys(test), ...byEx.keys()])) {
    if (!esercizioV2ById(id)) continue;
    const m = aggiornaMassimale(test[id] ?? null, byEx.get(id) ?? []);
    if (m) out[id] = { ...m, valore: Math.round(m.valore * 2) / 2 };
  }
  return out;
}

/**
 * I test delle scale con il massimo aggiornato dalle sedute: stesse righe `skill:<id>`, in testa. Servono solo a comporre le sedute:
 * nella Carta e nella pagina dei test restano i test veri. Solo in su: un gradino passato non si perde per una settimana stanca.
 */
export function scaleAggiornate(results: readonly (TestResultRow & { created_at?: string | null })[], logs: readonly Log[]): TestResultRow[] {
  const nuovi: TestResultRow[] = [];
  for (const [id, ls] of perEsercizio(logs.filter((l) => !((l.carico_fatto_kg ?? l.carico_previsto_kg ?? 0) > 0)))) {
    const ex = esercizioById(id);
    if (!ex || ex.unita !== 'reps' || !(LADDER_AREE as string[]).includes(ex.area)) continue;
    const prima = latestResult(results as TestResultRow[], `skill:${id}`) as (TestResultRow & { created_at?: string | null }) | null | undefined;
    const m = aggiornaMassimale(prima ? { valore: prima.valore, data: prima.created_at ?? null } : null, ls);
    if (!m || m.da !== 'sedute') continue;
    const valore = Math.floor(m.valore);
    // Il gradino 1 vive nel test base (`test-push`…): lì la stima non serve, il test base si fa sempre
    if (prima ? valore <= prima.valore : ex.gradino === 1) continue;
    nuovi.push({ ...(prima ?? {}), test_id: `skill:${id}`, valore } as TestResultRow);
  }
  return nuovi.length ? [...nuovi, ...results] : [...results];
}

/** Il peso con cui lavora adesso per esercizio: il più alto delle ultime `sedute` (nello scarico usa meno, e non deve far ripartire da lì). */
export function pesiAttuali(logs: readonly Log[], sedute = 4): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, ls] of perEsercizio(logs)) {
    const per = new Map<string, { kg: number; data: string }>();
    for (const l of ls) {
      const kg = l.carico_fatto_kg ?? l.carico_previsto_kg ?? 0;
      if (!(kg > 0) || l.esecuzione === 'non_riesco') continue;
      const x = per.get(l.session_key);
      if (!x || kg > x.kg) per.set(l.session_key, { kg, data: l.created_at });
    }
    const ultime = [...per.values()].sort((a, b) => b.data.localeCompare(a.data)).slice(0, sedute);
    if (ultime.length) out[id] = Math.max(...ultime.map((x) => x.kg));
  }
  return out;
}

/** Il peso per fare queste ripetizioni tenendone `ancora` di riserva, dal massimale (la formula al contrario). */
export function pesoPerRipetizioni(massimale: number, reps: number, ancora = 1): number {
  return massimale * (1.0278 - 0.0278 * Math.min(20, Math.max(1, reps + ancora)));
}
/** Quante ripetizioni regge con questo peso (la stessa formula al contrario). */
export const ripetizioniConPeso = (massimale: number, kg: number): number => (1.0278 - kg / massimale) / 0.0278;
/** Il peso dopo che esiste: kettlebell +4, manubri +1 fino a 10 e poi +2, bilanciere +2,5. */
export const pesoSuccessivo = (kg: number, tipo: 'bilanciere' | 'kettlebell' | 'manubrio'): number => kg + (tipo === 'bilanciere' ? 2.5 : tipo === 'kettlebell' ? 4 : kg >= 10 ? 2 : 1);
/** Arrotondato in giù al peso che esiste: bilanciere 2,5 kg (mai sotto la barra), kettlebell 4, manubri 1 (2 sopra i 10). */
export function pesoEsistente(kg: number, tipo: 'bilanciere' | 'kettlebell' | 'manubrio'): number {
  if (tipo === 'bilanciere') return Math.max(20, Math.floor((kg + 0.01) / 2.5) * 2.5);
  if (tipo === 'kettlebell') return Math.max(4, Math.floor((kg + 0.01) / 4) * 4);
  return kg > 10 ? Math.floor((kg + 0.01) / 2) * 2 : Math.max(1, Math.floor(kg + 0.01));
}
