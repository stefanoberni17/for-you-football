/**
 * La fatica attesa (Ste, 30/12 e 2/1): per ogni esercizio sappiamo prima quanto dovrebbe costare. Il ragazzo non vede il numero.
 *
 *  - ESERCIZI PRINCIPALI: con quel peso ne farebbe N, gliene chiediamo meno, quindi la serie dovrebbe uscire a un certo voto. Molto più
 *    facile → la serie dopo sale già in seduta; più dura o non chiusa → scende. «Devi farne almeno 4, se ne hai di più segna quante.»
 *  - CONTORNO: deve restare leggero (5-6), anche dopo mesi. Sale finché resta leggero; se pesa di più (da 8) o non chiude, si toglie subito.
 *  - SALTI, SPRINT, GESTI ESPLOSIVI: è già massimo impegno, le ripetizioni non salgono.
 *  - FASCIA E PALLA: hanno il loro percorso, qui non si toccano.
 * Modulo puro, usato dal server e dal player.
 */
import { isCore } from './coreForza';
import { esercizioById } from './trainingCatalog';
import { esercizioV2ById } from './trainingCatalogV2';
import { stima1RM } from './trainingRulesV2';
import { pesoEsistente, pesoPerRipetizioni, pesoSuccessivo, RISERVA_FACILE, RISERVA_SENZA_VOTO, ripetizioniConPeso, type TipoPeso } from './formulaPeso';

/** Contorno: qui deve restare il voto delle serie. */
export const VOTO_CONTORNO = 6;
/** Contorno: da qui pesa più del previsto e si riduce già dalla volta dopo. */
export const VOTO_CONTORNO_TROPPO = 8;
/** Contorno con i pesi: da 8 a 12 ripetizioni, poi peso nuovo e si riparte (Ste, 31/12). */
export const CONTORNO_REPS_MIN = 8;
export const CONTORNO_REPS_MAX = 12;
/** Ripetizioni di differenza, tra quelle previste e quelle che aveva davvero, prima di toccare la serie dopo. */
export const SCARTO_REPS = 2;
/** La salita più grande tra una serie e l'altra: un voto sbagliato non deve raddoppiare niente. */
export const SALITA_IN_SEDUTA_MAX = 0.1;
/** Da quante ripetizioni possibili si passa al peso dopo; sotto, prima si fanno più ripetizioni (l'iter di Ste: da 3-4 a 6-7). */
export const REPS_PER_CAMBIARE_PESO = 7;

export type ProfiloFatica = 'principale' | 'contorno' | 'esplosivo' | 'percorso';
const ESPLOSIVE = new Set(['forza-esplosiva', 'pliometria-intensiva', 'pliometria-estensiva', 'velocita']);

/** Che tipo di fatica ci si aspetta da questo esercizio, fuori dai ruoli della seduta di forza. */
export function profiloFatica(esercizioId: string): ProfiloFatica {
  if (isCore(esercizioId)) return 'principale';
  const q = esercizioV2ById(esercizioId)?.qualita;
  if (q) return ESPLOSIVE.has(q) ? 'esplosivo' : q.startsWith('forza') || q === 'core' ? 'contorno' : 'percorso';
  const area = esercizioById(esercizioId)?.area;
  return area === 'core' || area === 'lombari' || area === 'laterale' ? 'contorno' : 'percorso';
}

/** Scritto dal server sulle serie dei principali: il voto previsto, che pesi esistono, il più alto che ha, e se oggi si può salire. */
export interface Atteso { voto: number; peso?: TipoPeso; alto?: number; sale: boolean }
/** Il voto che ci aspettiamo se con quel peso ne farebbe `max` e gliene chiediamo `reps`. */
export const votoAtteso = (max: number, reps: number): number => Math.min(10, Math.max(5, 10 - Math.round(Math.max(0, Math.floor(max) - reps))));

/** In seduta vale quello che il ragazzo legge sotto il voto («5, ne restavano 5»); oltre 5 il numero non vuol dire più niente. */
const restavano = (voto: number | null): number => (voto == null ? RISERVA_SENZA_VOTO : Math.min(RISERVA_FACILE, Math.max(0, 10 - voto)));

export interface SerieFatta { reps: number; kg?: number | null; voto: number | null; esecuzione?: string | null }
export interface SerieDopo { kg?: number; reps: number; verso: 'sale' | 'scende'; frase: string }

/** La serie dopo dello stesso esercizio, da com'è andata questa. null = resta com'è. */
export function serieDopo(prevista: { reps: number; kg?: number | null; atteso?: Atteso | null }, f: SerieFatta): SerieDopo | null {
  const a = prevista.atteso;
  if (!a || !(f.reps > 0)) return null;
  const kg = f.kg ?? prevista.kg ?? null;
  const possibili = f.reps + restavano(f.voto);
  const scarto = possibili - (prevista.reps + (10 - a.voto));
  const nonChiusa = f.reps < prevista.reps;
  // Ha usato lui un peso più alto: meno ripetizioni sono normali, decide quante ne aveva con quel peso
  const piuPesante = kg != null && prevista.kg != null && kg > prevista.kg;
  if (f.esecuzione === 'non_riesco' || (nonChiusa && !piuPesante) || (f.voto != null && scarto <= -SCARTO_REPS)) {
    const frase = nonChiusa ? 'La prima non l\'hai chiusa: così questa esce pulita.' : 'La prima è stata più dura del previsto: così questa esce pulita.';
    if (kg && a.peso) {
      const giu = pesoEsistente(kg * 0.95, a.peso);
      // Con manubri e kettlebell il peso sotto può essere troppo sotto: stesso peso, una ripetizione in meno
      if (giu < kg && giu >= kg * 0.88) return { kg: giu, reps: prevista.reps, verso: 'scende', frase };
      return { kg, reps: Math.max(1, Math.min(f.reps, prevista.reps - 1)), verso: 'scende', frase };
    }
    return { reps: Math.max(1, Math.min(f.reps, prevista.reps - 1)), verso: 'scende', frase };
  }
  if (!a.sale || scarto < SCARTO_REPS || f.esecuzione === 'fatica') return null;
  const facile = 'La prima è stata più facile del previsto.';
  const ancora = 10 - a.voto;
  if (kg && a.peso && possibili >= REPS_PER_CAMBIARE_PESO) {
    const alto = a.alto ?? Infinity;
    const M = stima1RM(kg, Math.min(12, possibili));
    const su = Math.min(alto, pesoSuccessivo(kg, a.peso));
    const giusto = Math.min(alto, kg * (1 + SALITA_IN_SEDUTA_MAX), pesoPerRipetizioni(M, prevista.reps, ancora));
    const nuovo = Math.max(su, pesoEsistente(giusto, a.peso));
    const reps = Math.min(prevista.reps, Math.floor(ripetizioniConPeso(M, nuovo) + 0.05 - Math.min(1, ancora)));
    if (nuovo > kg && reps >= 2) return { kg: nuovo, reps, verso: 'sale', frase: facile };
  }
  const reps = Math.min(prevista.reps + SCARTO_REPS + 1, possibili - Math.min(1, ancora));
  return reps > prevista.reps ? { ...(kg ? { kg } : {}), reps, verso: 'sale', frase: facile } : null;
}
