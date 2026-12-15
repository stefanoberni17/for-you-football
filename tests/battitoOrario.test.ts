import { describe, expect, it } from 'vitest';
import {
  andamentoMattini, battitoPerCoach, fraseMattiniCorpo, fraseMisura, fuoriOrario, MATTINI_RECENTI_GIORNI, minutiItalia, misureDaRighe,
  momentoDi, oraTesto, orarioSolito, VARIABILITA_MISURE_MIN, type MisuraDelGiorno,
} from '@/lib/battito';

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

describe('andamento dei mattini per il Coach e per il Corpo', () => {
  const giorno = (i: number) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
  const serie = (valori: number[], minuti = 7 * 60) => valori.map((rmssd, i) => ({ date: giorno(i), bpm: 55, rmssd, minuti }));

  it('niente se non misura o se l\'ultima misura è vecchia', () => {
    expect(andamentoMattini([], giorno(0))).toBeNull();
    const s = serie([80, 82]);
    expect(andamentoMattini(s, giorno(1 + MATTINI_RECENTI_GIORNI + 1))).toBeNull();
    expect(battitoPerCoach(null)).toBeNull();
    expect(fraseMattiniCorpo(null)).toBeNull();
  });

  it('in costruzione nei primi giorni', () => {
    const a = andamentoMattini(serie([80, 82, 78]), giorno(2))!;
    expect(a.stato).toBe('in_costruzione');
    expect(a.mancano).toBe(VARIABILITA_MISURE_MIN - 2);
    expect(fraseMattiniCorpo(a)).toMatch(/ancora \d misure/);
  });

  it('conta le mattine di fila sotto il solito, senza numeri per il Coach', () => {
    const base = [80, 84, 78, 82, 79, 81, 83, 80, 82, 79];
    const a = andamentoMattini(serie([...base, 50, 48, 52]), giorno(12))!;
    expect(a.stato).toBe('sotto');
    expect(a.sottoDiFila).toBe(3);
    const coach = battitoPerCoach(a)!;
    expect(coach).toMatch(/da 3 mattine di fila/);
    expect(coach).not.toMatch(/\b(50|48|52|80)\b/);
    expect(fraseMattiniCorpo(a)).toMatch(/da 3 mattine/);
    // Una sola mattina bassa: detta come «un giorno solo»
    const uno = andamentoMattini(serie([...base, 50]), giorno(10))!;
    expect(uno.sottoDiFila).toBe(1);
    expect(battitoPerCoach(uno)).toMatch(/un giorno solo/);
    // Nel solito
    const ok = andamentoMattini(serie([...base, 81]), giorno(10))!;
    expect(ok.stato).toBe('nella');
    expect(fraseMattiniCorpo(ok)).toMatch(/nel tuo solito/);
  });

  it('una mattina fuori orario non spezza la fila e lo dice', () => {
    const base = serie([80, 84, 78, 82, 79, 81, 83, 80, 82, 79]);
    const s = [...base, { date: giorno(10), bpm: 55, rmssd: 50, minuti: 7 * 60 },
      { date: giorno(11), bpm: 55, rmssd: 80, minuti: 11 * 60 }, { date: giorno(12), bpm: 55, rmssd: 49, minuti: 7 * 60 }];
    const a = andamentoMattini(s, giorno(12))!;
    expect(a.sottoDiFila).toBe(2);
    const tardi = andamentoMattini(s.slice(0, 12), giorno(11))!;
    expect(tardi.fuoriOrario).toBe(true);
    expect(battitoPerCoach(tardi)).toMatch(/orario solito/);
  });

  it('dalle righe: il mattino, senza le misure scarse, in ordine', () => {
    const m = misureDaRighe([
      { date: '2026-11-02', battito_bpm: 56, battito_rmssd: 70, battito_qualita: 'buona', battito_ora: '2026-11-02T06:30:00Z' },
      { date: '2026-11-01', battito_bpm: 55, battito_rmssd: 72, battito_qualita: 'scarsa', battito_ora: null },
      { date: '2026-11-03', battito_sera_bpm: 60, battito_sera_rmssd: 50, battito_sera_qualita: 'buona' },
    ]);
    expect(m).toEqual([{ date: '2026-11-02', bpm: 56, rmssd: 70, minuti: 7 * 60 + 30 }]);
  });
});
