/**
 * «Ho meno tempo» su una seduta sola (Ste, 9/11): 30, 45 o 60' invece di rifare la settimana. Puro, test in
 * tests/sedutaCorta.test.ts.
 *
 * Nell'ordine: via gli esercizi facoltativi («togli» dal resoconto), poi i blocchi dall'ultimo (il primo blocco, il
 * principale, resta sempre, con il suo riscaldamento se è di velocità), poi le serie scendono in proporzione (mai sotto 1).
 * L'apertura facoltativa sta già fuori dal tempo e resta saltabile dal player. Vale solo per oggi, sul telefono: il piano
 * salvato non cambia e non conta come rigenerazione. Le serie test restano.
 */
import type { PlanSession } from './trainingEngine';
import { APERTURA_IDS } from './trainingFascia';
import { RISC_VELOCITA_ID } from './trainingVelocita';

export const MINUTI_CORTA = [30, 45, 60] as const;

/** Quello che serve di un item (la pagina della seduta ha il suo tipo). */
export interface ItemCorto { blocco_id?: string; facoltativo?: string; test_in_seduta?: unknown; serie: number }

export interface SedutaCorta<T extends ItemCorto = ItemCorto> {
  items: T[];
  blocchiTolti: string[];
  durataMin: number;
  righe: string[];
}

type Seduta<T> = Pick<PlanSession, 'durata_min' | 'blocchi'> & { items: T[] };

const isApertura = (id?: string) => !!id && APERTURA_IDS.has(id);

/** Le durate che si possono scegliere per questa seduta: solo quelle sotto la sua durata. */
export function minutiPossibili(s: Pick<PlanSession, 'durata_min'>): number[] {
  return MINUTI_CORTA.filter((m) => m < s.durata_min - 5);
}

export function accorciaSeduta<T extends ItemCorto>(s: Seduta<T>, minuti: number, nomeBlocco: (nome: string) => string = (n) => n): SedutaCorta<T> | null {
  if (!(minuti > 0) || s.durata_min <= minuti) return null;
  const righe: string[] = [];
  let durata = s.durata_min;
  let items = s.items.slice();

  // 1. via i facoltativi
  const facoltativi = items.filter((it) => it.facoltativo === 'togli' && !it.test_in_seduta);
  if (facoltativi.length) {
    // stima: la parte del blocco che se ne va
    for (const it of facoltativi) {
      const b = s.blocchi?.find((x) => x.id === it.blocco_id);
      const nelBlocco = items.filter((x) => x.blocco_id === it.blocco_id).length || 1;
      if (b) durata -= b.durataMin / nelBlocco;
    }
    items = items.filter((it) => !facoltativi.includes(it));
    righe.push(facoltativi.length === 1 ? 'Via l\'esercizio facoltativo.' : `Via i ${facoltativi.length} esercizi facoltativi.`);
  }

  // 2. via i blocchi dall'ultimo; il principale (il primo che non è apertura né riscaldamento) resta
  const blocchi = (s.blocchi ?? []).filter((b) => !isApertura(b.id));
  const principale = blocchi.find((b) => b.id !== RISC_VELOCITA_ID);
  const tolti: string[] = [];
  for (const b of [...blocchi].reverse()) {
    if (durata <= minuti) break;
    if (b.id === principale?.id || b.id === RISC_VELOCITA_ID) continue;
    if (items.some((it) => it.blocco_id === b.id && it.test_in_seduta)) continue;
    const resto = items.filter((it) => it.blocco_id !== b.id);
    if (resto.length === items.length) continue;
    items = resto;
    durata -= b.durataMin;
    tolti.push(b.id);
    righe.push(`Oggi salti: ${nomeBlocco(b.nome)}.`);
  }

  // 3. le serie in proporzione
  if (durata > minuti) {
    const scala = minuti / durata;
    items = items.map((it) => (isApertura(it.blocco_id) || it.test_in_seduta || it.blocco_id === RISC_VELOCITA_ID ? it : { ...it, serie: Math.max(1, Math.round(it.serie * scala)) }));
    righe.push(`Meno serie: circa il ${Math.round(scala * 100)} % di quelle previste.`);
    durata = minuti;
  }
  return { items, blocchiTolti: tolti, durataMin: Math.max(1, Math.round(durata)), righe };
}
