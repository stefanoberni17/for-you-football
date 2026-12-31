import { describe, expect, it, vi } from 'vitest';
import { ageFromBirthDate, campiDalBody } from '@/lib/registrazione';

/** Age gate (lib/registrazione.ts, 20/10): la validazione che conta è server-side; le date inesistenti non passano (review 20/10). */
describe('ageFromBirthDate', () => {
  it('rifiuta le date malformate e quelle che JS normalizzerebbe', () => {
    expect(ageFromBirthDate('2010-02-31')).toBeNull();
    expect(ageFromBirthDate('2010-13-40')).toBeNull();
    expect(ageFromBirthDate('31/02/2010')).toBeNull();
    expect(ageFromBirthDate('')).toBeNull();
  });
  it('calcola l\'età compiuta', () => {
    // Giorno fisso: con la data vera il 31 dicembre il secondo caso compie gli anni (31/12/2026)
    vi.useFakeTimers({ now: new Date('2026-06-15T12:00:00Z') });
    try {
      expect(ageFromBirthDate('2006-01-01')).toBe(20);
      expect(ageFromBirthDate('2006-06-15')).toBe(20);
      expect(ageFromBirthDate('2006-06-16')).toBe(19);
      expect(ageFromBirthDate('2006-12-31')).toBe(19);
    } finally { vi.useRealTimers(); }
  });
});
describe('campiDalBody', () => {
  it('taglia e normalizza: vuoti → null, sport di default calcio, referral stringa vuota', () => {
    expect(campiDalBody({ name: '  Luca ', goals: '', sport: undefined })).toMatchObject({ name: 'Luca', goals: null, sport: 'calcio', referral_source: '' });
    expect(campiDalBody({ name: 'x'.repeat(100) }).name).toHaveLength(80);
  });
});
