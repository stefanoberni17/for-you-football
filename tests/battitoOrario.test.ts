import { describe, expect, it } from 'vitest';
import { fraseMisura, fuoriOrario, minutiItalia, momentoDi, oraTesto, orarioSolito, type MisuraDelGiorno } from '@/lib/battito';

describe('il battito alla stessa ora', () => {
  it('mattino e sera in ora italiana', () => {
    // 15 dicembre: Roma = UTC+1
    expect(minutiItalia(new Date('2026-12-15T06:30:00Z'))).toBe(7 * 60 + 30);
    expect(momentoDi(new Date('2026-12-15T06:30:00Z'))).toBe('mattino');
    expect(momentoDi(new Date('2026-12-15T11:59:00Z'))).toBe('mattino');
    expect(momentoDi(new Date('2026-12-15T12:00:00Z'))).toBe('sera');
    // d'estate Roma = UTC+2
    expect(momentoDi(new Date('2026-07-15T10:30:00Z'))).toBe('mattino');
    expect(momentoDi(new Date('2026-07-15T11:00:00Z'))).toBe('sera');
    expect(oraTesto(7 * 60 + 5)).toBe('7:05');
  });

  it('l\'orario solito arriva dalla quinta mattina ed è la mediana', () => {
    expect(orarioSolito([450, 460, 440, 455])).toBeNull();
    expect(orarioSolito([450, 460, 440, 455, 600])).toBe(455);
    expect(fuoriOrario(455 + 91, 455)).toBe(true);
    expect(fuoriOrario(455 + 90, 455)).toBe(false);
  });

  it('le mattine fuori orario non entrano nella base e la frase lo dice', () => {
    const giorni = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;
    // sette mattine verso le 7:30 con variabilità 100, due a mezzogiorno con 40
    const storico: MisuraDelGiorno[] = [
      ...[1, 2, 3, 4, 5, 6, 7].map((d) => ({ date: giorni(d), bpm: 55, rmssd: 100, minuti: 450 })),
      { date: giorni(8), bpm: 70, rmssd: 40, minuti: 720 },
      { date: giorni(9), bpm: 70, rmssd: 40, minuti: 730 },
    ];
    const oggi: MisuraDelGiorno = { date: giorni(10), bpm: 55, rmssd: 100, minuti: 455 };
    expect(fraseMisura(oggi, storico)).toMatch(/nel tuo solito \(100\)/);
    const tardi: MisuraDelGiorno = { date: giorni(10), bpm: 60, rmssd: 100, minuti: 11 * 60 };
    expect(fraseMisura(tardi, storico)).toMatch(/Misurata alle 11:00, di solito verso le 7:30: oggi il confronto vale meno/);
  });
});
