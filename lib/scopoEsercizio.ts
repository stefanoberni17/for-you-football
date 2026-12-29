/**
 * Lo stesso esercizio, quattro modi di allenarlo (Ste, 29/12): cambiano peso, ripetizioni, recupero e a cosa si pensa.
 * Qui si legge il modo dalla dose che c'è nel piano e lo si dice al ragazzo; le regole su quando usare quale modo stanno in
 * docs/forza-core.md. Modulo puro.
 */
import { isCore } from './coreForza';
import { esercizioById } from './trainingCatalog';
import { esercizioV2ById } from './trainingCatalogV2';

/** Quello che serve di un item (il player e la pagina seduta hanno i loro tipi). */
export interface ItemConScopo {
  esercizio_id: string; quantita: number; recupero_sec: number;
  schema?: string; unita?: string; regime?: string; adattamento?: string; ruolo?: string; test_in_seduta?: unknown;
}

export type Scopo = 'forza' | 'volume' | 'tecnica' | 'esplosiva';
export const SCOPI: Record<Scopo, { nome: string; pensa: string }> = {
  forza: { nome: 'Forza massima', pensa: 'Conta chiudere ogni ripetizione. Tra una serie e l\'altra recupera tutto.' },
  volume: { nome: 'Volume', pensa: 'Tante ripetizioni pulite e recuperi corti. La fatica arriva piano.' },
  tecnica: { nome: 'Tecnica', pensa: 'Carico leggero: ogni ripetizione pulita e alla velocità giusta.' },
  esplosiva: { nome: 'Forza esplosiva', pensa: 'Ogni ripetizione alla massima velocità. Quando rallenti, la serie è finita.' },
};

/** Fino a qui le ripetizioni sono da forza. */
export const SCOPO_FORZA_REPS_MAX = 6;
/** Con 7 ripetizioni decide il recupero: da qui è forza, sotto è volume. */
export const SCOPO_FORZA_RECUPERO_SEC = 90;

/** Il modo in cui si allena questo esercizio oggi, o null (tenute, test, circuiti al minuto, contorno, tecnica con la palla). */
export function scopoItem(it: ItemConScopo): Scopo | null {
  // Nella seduta di forza lo dice il ruolo della serie
  if (it.ruolo) return it.ruolo === 'massimale' ? 'forza' : it.ruolo === 'volume' ? 'volume' : it.ruolo === 'tecnica' ? 'tecnica' : it.ruolo === 'potenza' ? 'esplosiva' : null;
  if (it.test_in_seduta || (it.schema && it.schema !== 'fisso')) return null;
  const v2 = esercizioV2ById(it.esercizio_id);
  const unita = it.unita ?? v2?.unita ?? esercizioById(it.esercizio_id)?.unita;
  if (unita !== 'reps') return null;
  if (it.regime === 'esplosiva' || v2?.qualita === 'forza-esplosiva' || v2?.qualita === 'pliometria-intensiva') return 'esplosiva';
  if (!isCore(it.esercizio_id)) return null;
  if (it.adattamento === 'esecuzione') return 'tecnica';
  if (it.regime === 'max' || it.quantita <= SCOPO_FORZA_REPS_MAX) return 'forza';
  return it.quantita === SCOPO_FORZA_REPS_MAX + 1 && it.recupero_sec >= SCOPO_FORZA_RECUPERO_SEC ? 'forza' : 'volume';
}
