/**
 * I conti tra chili, ripetizioni e voto (Brzycki), separati da `massimaleStimato` perché li usa anche il player: niente import pesanti.
 */
export type TipoPeso = 'bilanciere' | 'kettlebell' | 'manubrio';

/** Ripetizioni che poteva ancora fare: oltre tre il voto è troppo impreciso. */
export const RISERVA_MAX = 3;
/** Una serie facile (voto fino a 4) ne aveva molte di più: si contano 5, altrimenti chi impara resterebbe sempre allo stesso peso. */
export const RISERVA_FACILE = 5;
export const VOTO_FACILE = 4;
/** Senza voto si resta prudenti: come se ne avesse ancora una. */
export const RISERVA_SENZA_VOTO = 1;
/** Quante ripetizioni aveva ancora, dal voto della serie. */
export const riservaDalVoto = (voto: number | null | undefined): number => (voto == null ? RISERVA_SENZA_VOTO : voto <= VOTO_FACILE ? RISERVA_FACILE : Math.min(RISERVA_MAX, Math.max(0, 10 - voto)));

/** Il peso per fare queste ripetizioni tenendone `ancora` di riserva, dal massimale (la formula al contrario). */
export function pesoPerRipetizioni(massimale: number, reps: number, ancora = 1): number {
  return massimale * (1.0278 - 0.0278 * Math.min(20, Math.max(1, reps + ancora)));
}
/** Quante ripetizioni regge con questo peso (la stessa formula al contrario). */
export const ripetizioniConPeso = (massimale: number, kg: number): number => (1.0278 - kg / massimale) / 0.0278;
/** Il peso dopo che esiste: kettlebell +4, manubri +1 fino a 10 e poi +2, bilanciere +2,5. */
export const pesoSuccessivo = (kg: number, tipo: TipoPeso): number => kg + (tipo === 'bilanciere' ? 2.5 : tipo === 'kettlebell' ? 4 : kg >= 10 ? 2 : 1);
/** Arrotondato in giù al peso che esiste: bilanciere 2,5 kg (mai sotto la barra), kettlebell 4, manubri 1 (2 sopra i 10). */
export function pesoEsistente(kg: number, tipo: TipoPeso): number {
  if (tipo === 'bilanciere') return Math.max(20, Math.floor((kg + 0.01) / 2.5) * 2.5);
  if (tipo === 'kettlebell') return Math.max(4, Math.floor((kg + 0.01) / 4) * 4);
  return kg > 10 ? Math.floor((kg + 0.01) / 2) * 2 : Math.max(1, Math.floor(kg + 0.01));
}
