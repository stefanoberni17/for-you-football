import { describe, expect, it } from 'vitest';
import type { Campione } from '@/lib/battito';
import { analizzaRespiroCuore, battitiIstantanei, faseGuida, frasiRisultato, NORMALE_S, GUIDATO_S, type RisultatoRespiroCuore } from '@/lib/respiroCuore';

const ASS = 5;

/** I battiti: `hr(t)` battiti al minuto al tempo t, più un po' di rumore sull'intervallo. */
function battitiDa(hr: (t: number) => number, fine: number, seme = 11): number[] {
  let s = seme;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const out: number[] = [];
  let t = 0.4;
  while (t < fine) { out.push(t); t += 60 / hr(t) + (rand() - 0.5) * 0.012; }
  return out;
}

/** Il segnale finto della fotocamera (come in tests/battito.test.ts): a ogni battito il rosso cala un poco. */
function segnale(battiti: number[], fine: number, { fps = 30, rumore = 0.3, seme = 7 } = {}): Campione[] {
  let s = seme;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const out: Campione[] = [];
  let tc = 0, j = 0;
  while (tc < fine) {
    let v = 200 + 3 * Math.sin(2 * Math.PI * 0.03 * tc);
    while (j < battiti.length && battiti[j] < tc - 0.6) j++;
    for (let k = j; k < battiti.length && battiti[k] < tc + 0.05; k++) {
      const d = tc - battiti[k];
      v -= 2.5 * Math.exp(-((d - 0.08) ** 2) / (2 * 0.05 ** 2)) + 0.8 * Math.exp(-((d - 0.3) ** 2) / (2 * 0.08 ** 2));
    }
    out.push({ t: tc, v: v + (rand() - 0.5) * 2 * rumore });
    tc += 1 / fps + (rand() - 0.5) * 0.006;
  }
  return out;
}

const FINE = ASS + NORMALE_S + GUIDATO_S;
const INIZIO_GUIDATO = ASS + NORMALE_S;

/** Respiro normale: battito quasi fermo (piccola onda veloce); col 4-6 un'onda di ±7 ogni 10 secondi. */
const hrTipico = (t: number) => (t < INIZIO_GUIDATO
  ? 72 + 1.5 * Math.sin((2 * Math.PI * t) / 3.8)
  : 68 + 7 * Math.sin((2 * Math.PI * (t - INIZIO_GUIDATO)) / 10 - Math.PI / 2 + 0.6));

describe('respiro e cuore', () => {
  it('la guida: assestamento, normale, avviso, poi 4" di inspiro e 6" di espiro', () => {
    expect(faseGuida(2, ASS).fase).toBe('assestamento');
    expect(faseGuida(ASS + 10, ASS)).toMatchObject({ fase: 'normale', restano: 50 });
    expect(faseGuida(INIZIO_GUIDATO - 3, ASS)).toMatchObject({ fase: 'avviso', restano: 3 });
    expect(faseGuida(INIZIO_GUIDATO + 1, ASS)).toMatchObject({ fase: 'inspira', restano: 3 });
    expect(faseGuida(INIZIO_GUIDATO + 2, ASS).progresso).toBeCloseTo(0.5);
    expect(faseGuida(INIZIO_GUIDATO + 7, ASS)).toMatchObject({ fase: 'espira', restano: 3 });
    expect(faseGuida(INIZIO_GUIDATO + 14, ASS).fase).toBe('espira');
    expect(faseGuida(INIZIO_GUIDATO + 21, ASS).fase).toBe('inspira');
    expect(faseGuida(FINE + 1, ASS).fase).toBe('fine');
  });

  it('battito per battito: segue l\'onda del respiro', () => {
    const c = segnale(battitiDa(hrTipico, FINE), FINE);
    const punti = battitiIstantanei(c.filter((x) => x.t >= INIZIO_GUIDATO + 10));
    expect(punti.length).toBeGreaterThan(80);
    expect(Math.max(...punti.map((p) => p.bpm))).toBeGreaterThan(72);
    expect(Math.min(...punti.map((p) => p.bpm))).toBeLessThan(64);
  });

  it('il 4-6 fa crescere onda e variabilità, e le frasi lo dicono', () => {
    const r = analizzaRespiroCuore(segnale(battitiDa(hrTipico, FINE), FINE), ASS);
    expect(r.confrontabile).toBe(true);
    expect(Math.abs((r.normale.bpm as number) - 72)).toBeLessThanOrEqual(2);
    expect(Math.abs((r.guidato.bpm as number) - 68)).toBeLessThanOrEqual(3);
    expect(r.guidato.rmssd as number).toBeGreaterThan(r.normale.rmssd as number);
    expect(r.onda.guidato as number).toBeGreaterThanOrEqual(10);
    expect(r.onda.guidato as number).toBeGreaterThan(r.onda.normale as number);
    const f = frasiRisultato(r);
    expect(f.titolo).toBe('Il respiro ha mosso il cuore');
    expect(f.righe.join(' ')).toMatch(/inspirando il cuore accelera/);
  });

  it('senza il dito (segnale piatto) non confronta e chiede di riprovare', () => {
    const piatto: Campione[] = Array.from({ length: FINE * 30 }, (_, i) => ({ t: i / 30, v: 200 }));
    const r = analizzaRespiroCuore(piatto, ASS);
    expect(r.confrontabile).toBe(false);
    expect(frasiRisultato(r).titolo).toBe('Il segnale non era abbastanza pulito');
  });

  it('se la variabilità non sale lo dice, senza dare la colpa a nessuno', () => {
    const base = analizzaRespiroCuore(segnale(battitiDa(hrTipico, FINE), FINE), ASS);
    const r: RisultatoRespiroCuore = {
      ...base,
      normale: { ...base.normale, rmssd: 60 },
      guidato: { ...base.guidato, rmssd: 55 },
      onda: { normale: 1, guidato: 0 },
    };
    const f = frasiRisultato(r);
    expect(f.titolo).toBe('Questa volta la differenza è piccola');
    expect(f.righe.join(' ')).toMatch(/riprova/);
    expect(f.righe.join(' ')).not.toMatch(/saliva e scendeva di/);
  });
});
