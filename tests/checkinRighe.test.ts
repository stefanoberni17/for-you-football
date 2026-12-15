import { describe, expect, it } from 'vitest';
import { checkinFatto, FILTRO_CHECKIN_FATTO } from '@/lib/checkinRighe';

describe('righe del check-in', () => {
  it('una riga con il solo battito non è un check-in', () => {
    expect(checkinFatto({ physical_state: null, sleep_hours: null, recovery_quality: null, mental_state: null })).toBe(false);
    expect(checkinFatto(null)).toBe(false);
  });
  it('basta un valore del check-in', () => {
    expect(checkinFatto({ physical_state: 5, sleep_hours: null, recovery_quality: null, mental_state: null })).toBe(true);
    expect(checkinFatto({ physical_state: null, sleep_hours: '7.5', recovery_quality: null, mental_state: null })).toBe(true);
    expect(checkinFatto({ physical_state: 0 })).toBe(true);
  });
  it('il filtro per Supabase guarda le quattro colonne', () => {
    for (const col of ['physical_state', 'sleep_hours', 'recovery_quality', 'mental_state']) expect(FILTRO_CHECKIN_FATTO).toContain(`${col}.not.is.null`);
  });
});
