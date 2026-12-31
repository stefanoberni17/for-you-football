/**
 * «Oggi non ho i miei attrezzi» (Ste, 31/12): una seduta sola cambia versione con quello che ha sotto mano, il resto della
 * settimana e il setup non si toccano. Qui la parte pura, usata anche dalla pagina; il cambio lo fa il server
 * (lib/cambioAttrezzi, POST /api/training/plan/attrezzi).
 */
import type { PlanSession } from './trainingEngine';
import { ATTREZZATURA_OPZIONI } from './trainingSetup';

export type Attrezzo = (typeof ATTREZZATURA_OPZIONI)[number];

/** Nomi corti: qui si sceglie in piedi, prima di allenarsi. */
export const ATTREZZO_BREVE: Record<Attrezzo, string> = {
  palestra: 'Palestra', manubri: 'Manubri', kettlebell: 'Kettlebell', 'palla medica': 'Palla medica', sbarra: 'Sbarra',
  'piccoli attrezzi': 'Elastici, asciugamano', campo: 'Campo', muro: 'Muro', headball: 'Headball',
};

export function attrezziValidi(v: unknown): Attrezzo[] | null {
  if (!Array.isArray(v)) return null;
  return ATTREZZATURA_OPZIONI.filter((a) => v.includes(a));
}

/** «manubri e sbarra» · «solo corpo libero» */
export function fraseAttrezzi(a: readonly string[]): string {
  if (!a.length) return 'solo corpo libero';
  const n = a.map((x) => (ATTREZZO_BREVE[x as Attrezzo] ?? x).toLowerCase());
  return n.length === 1 ? n[0] : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`;
}

/** La seduta com'era prima del cambio (nel suo giorno di adesso): da qui ripartono un secondo cambio, i recuperi e il blocco del Base. */
export function sedutaOriginale(s: PlanSession): PlanSession {
  const c = s.cambio_attrezzi;
  return c ? { ...c.prima, giorno: s.giorno, posticipata_da: s.posticipata_da, spostata_da: s.spostata_da, spostamenti: s.spostamenti, cambio_attrezzi: undefined } : s;
}
