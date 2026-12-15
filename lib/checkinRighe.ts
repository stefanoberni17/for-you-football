/**
 * Le righe di `daily_checkin` (15/12). Dal 15/12 il battito si misura anche fuori dal check-in
 * (I tuoi dati, `components/BattitoCard.tsx`): se il check-in di oggi non c'è, la misura crea
 * una riga con il solo battito. Quella riga NON è un check-in: non chiude il rituale del mattino,
 * non conta nelle medie, nelle serie di fila, per il Coach e per il Corpo.
 * Un check-in vero ha almeno uno dei quattro valori (il foglio li manda sempre tutti).
 */

/** Per `.or(...)` di Supabase: solo le righe con almeno un valore del check-in. */
export const FILTRO_CHECKIN_FATTO =
  'physical_state.not.is.null,sleep_hours.not.is.null,recovery_quality.not.is.null,mental_state.not.is.null';

export interface RigaCheckinValori {
  physical_state?: number | null;
  sleep_hours?: number | string | null;
  recovery_quality?: number | null;
  mental_state?: number | null;
}

/** La riga è un check-in fatto (non solo una misura del battito). */
export function checkinFatto(c: RigaCheckinValori | null | undefined): boolean {
  if (!c) return false;
  return [c.physical_state, c.sleep_hours, c.recovery_quality, c.mental_state].some((v) => v !== null && v !== undefined);
}
