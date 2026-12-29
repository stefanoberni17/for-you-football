/**
 * La seduta pesante e la sua versione leggera (Ste, 27/12: docs/lettura-360.md passo 1). Puro: lo usano la pagina della seduta e il server.
 * Più leggera vuol dire: i core restano con meno serie, escono sprint e salti intensi, il contorno si accorcia.
 * Mai «una serie in meno a tutto», mai meno ripetizioni o meno chili.
 */
import { isCore } from './coreForza';
import { alleggerisciForza } from './ruoliForza';
import { esercizioV2ById } from './trainingCatalogV2';

const FRESCHI: ReadonlySet<string> = new Set(['velocita', 'pliometria-intensiva']);
const PESANTI: ReadonlySet<string> = new Set(['velocita', 'pliometria-intensiva', 'forza-esplosiva', 'resistenza-aerobica', 'resistenza-metabolico', 'resistenza-rsa']);
const qualitaDi = (id: string): string | null => esercizioV2ById(id)?.qualita ?? null;

export interface ItemMinimo { esercizio_id: string; serie: number; schema?: string; ruolo?: string; test_in_seduta?: unknown }

/** Una seduta con almeno un core o con sprint, salti, potenza o resistenza. Fascia, tecnica e recupero no. */
export function isSedutaPesante(s: { tipo: string; items: readonly ItemMinimo[] } | null | undefined): boolean {
  if (!s || !['fisica', 'mix'].includes(s.tipo)) return false;
  return s.items.some((it) => isCore(it.esercizio_id) || PESANTI.has(qualitaDi(it.esercizio_id) ?? ''));
}

const meno = (serie: number, core: boolean) => Math.max(core ? Math.min(2, serie) : 1, Math.round(serie * (core ? 0.7 : 0.6)));

/** La versione leggera. Se togliendo sprint e salti non resta niente di pesante, restano con metà serie. */
export function versioneLeggera<T extends ItemMinimo>(items: readonly T[]): T[] {
  if (items.some((it) => it.ruolo)) {
    // Seduta di forza a giri (29/12): una massimale per esercizio, via giro leggero, volume, test e salti; una serie di contorno
    return alleggerisciForza(items).filter((it) => !FRESCHI.has(qualitaDi(it.esercizio_id) ?? '') && !/^fesp-salto/.test(it.esercizio_id))
      .map((it) => (it.ruolo === 'contorno' || it.ruolo === 'lavoro' || it.ruolo === 'potenza' ? { ...it, serie: meno(it.serie, false) } : it));
  }
  const senza = items.filter((it) => !FRESCHI.has(qualitaDi(it.esercizio_id) ?? '') && !it.test_in_seduta);
  const resta = senza.some((it) => isCore(it.esercizio_id) || PESANTI.has(qualitaDi(it.esercizio_id) ?? ''));
  const base = resta ? senza : items.filter((it) => !it.test_in_seduta);
  return base.map((it) => (it.schema === 'emom' ? { ...it } : { ...it, serie: meno(it.serie, isCore(it.esercizio_id)) }));
}
