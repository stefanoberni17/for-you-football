/**
 * I ruoli delle serie nella seduta di forza (29/12, lib/trainingForza) e cosa si può togliere: con meno tempo, vicino alla partita,
 * da stanchi, con un dolore. Mai meno ripetizioni e mai chili più bassi per far stare una seduta nel tempo. Modulo puro e leggero:
 * lo usano anche le pagine.
 */
import type { BloccoItem } from './trainingBlocks';

export type RuoloForza = 'riscaldamento' | 'avvicinamento' | 'massimale' | 'leggera' | 'lavoro' | 'volume' | 'tecnica' | 'test' | 'potenza' | 'contorno';
export const RUOLO_LABEL: Record<RuoloForza, string> = {
  riscaldamento: 'Riscaldamento', avvicinamento: 'Avvicinamento', massimale: 'Massimale', leggera: 'Serie più leggera', lavoro: 'Serie di lavoro',
  volume: 'Volume', tecnica: 'Tecnica', test: 'Test', potenza: 'Potenza', contorno: 'Contorno',
};
/** Ruoli in cui serie, ripetizioni e chili li decide la seduta: la dose dai log per esercizio non li tocca (guarderebbe la media di serie diverse). */
const DOSE_DELLA_SEDUTA: ReadonlySet<string> = new Set<RuoloForza>(['avvicinamento', 'massimale', 'leggera', 'lavoro', 'volume', 'tecnica', 'test']);
/** (La potenza senza pesi resta a 5 ripetizioni veloci: se è facile non se ne fanno di più, si va più veloci.) */
export const doseDellaSeduta = (it: { ruolo?: string; carico_kg?: number }): boolean => !!it.ruolo && (DOSE_DELLA_SEDUTA.has(it.ruolo) || (it.ruolo === 'potenza' && !it.carico_kg));

/** Minuti: una serie dura ~35 secondi (per lato due volte), più il recupero; + 5 di mobilità. */
export function durataForza(items: readonly Pick<BloccoItem, 'serie' | 'quantita' | 'unita' | 'recupero_sec' | 'perLato'>[]): number {
  const sec = items.reduce((a, it) => a + it.serie * ((it.unita === 'secondi' ? it.quantita : Math.min(45, 10 + it.quantita * 3)) * (it.perLato ? 2 : 1) + it.recupero_sec), 0);
  return Math.round(sec / 60) + 5;
}

/** L'ordine in cui escono le cose con meno tempo (Ste): giro leggero, un contorno, volume, altro contorno, potenza, seconda massimale. */
export function tagliaPerTempo<T extends { ruolo?: string; esercizio_id: string | null; serie: number }>(items: readonly T[], minuti: number, durata: (xs: readonly T[]) => number = durataForza as unknown as (xs: readonly T[]) => number): T[] {
  let out = [...items];
  const sta = () => durata(out) <= minuti;
  const via = (f: (it: T, i: number) => boolean) => { if (!sta()) out = out.filter((it, i) => !f(it, i)); };
  const ultimo = (r: string) => { let k = -1; out.forEach((it, i) => { if (it.ruolo === r) k = i; }); return k; };
  via((it) => it.ruolo === 'leggera');
  { const k = ultimo('contorno'); via((_, i) => i === k); }
  via((it) => it.ruolo === 'volume');
  via((it) => it.ruolo === 'contorno');
  via((it) => it.ruolo === 'riscaldamento');
  if (!sta()) out = unaMassimale(out);
  via((it) => it.ruolo === 'potenza');
  return out;
}

/** Una sola massimale per esercizio, niente giro leggero: a 3 giorni dalla partita, o con una seduta sola a settimana in stagione. */
export function unaMassimale<T extends { ruolo?: string; esercizio_id: string | null; serie: number }>(items: readonly T[], solo: (it: T) => boolean = () => true): T[] {
  const visti = new Set<string>();
  return items.filter((it) => {
    if (!solo(it)) return true;
    if (it.ruolo === 'leggera') return false;
    if (it.ruolo !== 'massimale') return true;
    if (visti.has(it.esercizio_id ?? '')) return false;
    visti.add(it.esercizio_id ?? '');
    return true;
  });
}

/**
 * La stessa seduta più leggera (stanco, squadra durissima, dolore): sugli esercizi colpiti restano l'avvicinamento e una sola
 * massimale; via giro leggero e volume; il test aspetta e diventa una serie pesante normale.
 */
export function alleggerisciForza<T extends { ruolo?: string; esercizio_id: string | null; serie: number; test_in_seduta?: unknown }>(items: readonly T[], colpito: (it: T) => boolean = () => true): T[] {
  if (!items.some((it) => it.ruolo)) return [...items];
  return unaMassimale(items, colpito).filter((it) => !(it.ruolo === 'volume' && colpito(it)))
    .map((it) => (it.ruolo === 'test' && colpito(it) ? { ...it, ruolo: 'massimale', test_in_seduta: undefined } : it));
}
