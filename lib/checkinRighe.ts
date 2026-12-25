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

export interface RigaCheckinStorico extends RigaCheckinValori { date: string; presence_yesterday?: number | null; gambe_indolenzite?: number | null; battito_bpm?: number | null; battito_sera_bpm?: number | null }

export interface BaseCheckin { date: string; physicalState: number; sleepHours: number; recoveryQuality: number; mentalState: number; presenceYesterday: number; gambe: number }

const intero = (v: unknown, def: number, min = 0, max = 10) => {
  const n = Number(v);
  return v === null || v === undefined || !Number.isFinite(n) ? def : Math.min(max, Math.max(min, Math.round(n)));
};

/**
 * Il check-in di oggi parte dall'ultimo check-in fatto prima di oggi (19/12, Ste: «ti propone come base gli stessi voti
 * che hai dato il giorno prima, così basta che li modifichi un attimo»). Null se non ce n'è nessuno: valori di sempre.
 */
export function basePrecompilata(righe: readonly RigaCheckinStorico[], oggi: string): BaseCheckin | null {
  const prima = righe.filter((r) => r.date < oggi && checkinFatto(r)).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!prima) return null;
  const sonno = Number(prima.sleep_hours);
  return {
    date: prima.date,
    physicalState: intero(prima.physical_state, 5),
    sleepHours: Number.isFinite(sonno) && prima.sleep_hours !== null && prima.sleep_hours !== undefined ? Math.min(12, Math.max(4, Math.round(sonno * 2) / 2)) : 7,
    recoveryQuality: intero(prima.recovery_quality, 5),
    mentalState: intero(prima.mental_state, 5),
    presenceYesterday: intero(prima.presence_yesterday, 5),
    gambe: intero(prima.gambe_indolenzite, 2),
  };
}

/** Ha mai fatto un check-in? Ha mai misurato il battito? (per le spiegazioni della prima volta) */
export const haCheckin = (righe: readonly RigaCheckinStorico[]) => righe.some((r) => checkinFatto(r));
export const haBattito = (righe: readonly RigaCheckinStorico[]) => righe.some((r) => (r.battito_bpm ?? r.battito_sera_bpm) != null);
