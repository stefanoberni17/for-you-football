/**
 * Gli esercizi saltati (19/12, dal giro di prova: con 5 esercizi su 6 saltati la seduta contava piena e il blocco
 * avanzava). Il player conta, per blocco, gli esercizi fatti (almeno una serie) su quelli del blocco; la fine seduta li
 * manda dentro `feedback_blocchi` (`fatti`, `totali`, `saltato`), senza colonne nuove.
 *
 * - Un blocco saltato per intero non ha giudizio e non conta come fatto (memoria dei blocchi, pliometria, tecnica).
 * - Un blocco fatto per meno della metà (`BLOCCO_FATTO_MIN`) perde il giudizio: non fa salire né scendere il codice.
 * - Nel carico, senza una durata reale credibile, la durata del piano si scala sulla parte fatta.
 */

export const BLOCCO_FATTO_MIN = 0.5;

export interface BloccoConConteggio { id: string; giudizio?: string | null; saltato?: boolean | null; fatti?: number | null; totali?: number | null }

/** La parte di un blocco fatta (0-1), null se il blocco non porta i conteggi (sedute di prima del 19/12). */
export function quotaBlocco(b: BloccoConConteggio): number | null {
  if (b.saltato) return 0;
  if (b.totali == null || !(b.totali > 0) || b.fatti == null) return null;
  return Math.max(0, Math.min(1, b.fatti / b.totali));
}

/** Il blocco è stato fatto abbastanza da valere per la progressione? (Senza conteggi: sì, come prima.) */
export function bloccoFatto(b: BloccoConConteggio): boolean {
  const q = quotaBlocco(b);
  return q == null || q >= BLOCCO_FATTO_MIN;
}

/** La parte di una seduta fatta, dagli esercizi di tutti i blocchi con i conteggi; null se nessun blocco li ha. */
export function quotaSeduta(blocchi: readonly BloccoConConteggio[] | null | undefined): number | null {
  let fatti = 0, totali = 0;
  for (const b of blocchi ?? []) {
    if (b.totali == null || !(b.totali > 0)) continue;
    totali += b.totali;
    fatti += b.saltato ? 0 : Math.max(0, Math.min(b.totali, b.fatti ?? b.totali));
  }
  return totali > 0 ? fatti / totali : null;
}

/**
 * Le righe del feedback come le leggono memoria dei blocchi, tecnica, resistenza e pliometria: via i blocchi non fatti
 * abbastanza. `saltati` resta sulla riga così il ripiego "blocchi dal piano" non li rimette.
 */
export function pulisciSaltati<T extends { feedback_blocchi?: BloccoConConteggio[] | null; saltati?: number }>(righe: T[]): T[] {
  return righe.map((r) => {
    const fb = r.feedback_blocchi;
    if (!fb?.length) return r;
    const tenuti = fb.filter(bloccoFatto);
    if (tenuti.length === fb.length) return r;
    return { ...r, feedback_blocchi: tenuti, saltati: fb.length - tenuti.length };
  });
}

/** Conteggio degli esercizi fatti per blocco, dal player: `fatti` = esercizi con almeno una serie, `totali` = esercizi del blocco. */
export function conteggiPerBlocco(items: readonly { blocco_id?: string | null }[], saltatiIdx: ReadonlySet<number>, blocchiSaltati: readonly string[] = []): Record<string, { fatti: number; totali: number }> {
  const out: Record<string, { fatti: number; totali: number }> = {};
  items.forEach((it, i) => {
    const id = it.blocco_id;
    if (!id) return;
    const c = out[id] ??= { fatti: 0, totali: 0 };
    c.totali++;
    if (!saltatiIdx.has(i) && !blocchiSaltati.includes(id)) c.fatti++;
  });
  return out;
}
