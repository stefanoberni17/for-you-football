import { describe, expect, it } from 'vitest';
import type { Campione } from '@/lib/battito';
import { analizzaRespiroCuore, analizzaTratto, battitiIstantanei, faseGuida, frasiRisultato, frasiTratto, NORMALE_S, GUIDATO_S, type RisultatoRespiroCuore } from '@/lib/respiroCuore';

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

const FINE_N = ASS + NORMALE_S;
const FINE_G = ASS + GUIDATO_S;

/** Due misure staccate. Respiro normale: battito quasi fermo (piccola onda veloce); col 4-6 un'onda di ±7 ogni 10". */
const hrNormale = (t: number) => 72 + 1.5 * Math.sin((2 * Math.PI * t) / 3.8);
const hrGuidato = (t: number) => 68 + 7 * Math.sin((2 * Math.PI * (t - ASS)) / 10 - Math.PI / 2 + 0.6);
const misure = () => ({
  normale: segnale(battitiDa(hrNormale, FINE_N), FINE_N),
  guidato: segnale(battitiDa(hrGuidato, FINE_G, 23), FINE_G, { seme: 31 }),
});

describe('respiro e cuore', () => {
  it('la guida: due misure a parte, nel 4-6 il primo inspiro al primo secondo che conta', () => {
    expect(faseGuida(2, ASS, 'normale').fase).toBe('assestamento');
    expect(faseGuida(ASS + 10, ASS, 'normale')).toMatchObject({ fase: 'normale', restano: 50 });
    expect(faseGuida(FINE_N + 1, ASS, 'normale').fase).toBe('fine');
    expect(faseGuida(2, ASS, 'guidato')).toMatchObject({ fase: 'assestamento', restano: 3 });
    expect(faseGuida(ASS + 1, ASS, 'guidato')).toMatchObject({ fase: 'inspira', restano: 3 });
    expect(faseGuida(ASS + 2, ASS, 'guidato').progresso).toBeCloseTo(0.5);
    expect(faseGuida(ASS + 7, ASS, 'guidato')).toMatchObject({ fase: 'espira', restano: 3 });
    expect(faseGuida(ASS + 14, ASS, 'guidato').fase).toBe('espira');
    expect(faseGuida(ASS + 21, ASS, 'guidato').fase).toBe('inspira');
    expect(faseGuida(FINE_G + 1, ASS, 'guidato').fase).toBe('fine');
  });

  it('battito per battito: segue l\'onda del respiro', () => {
    const c = misure().guidato;
    const punti = battitiIstantanei(c.filter((x) => x.t >= ASS + 10));
    expect(punti.length).toBeGreaterThan(80);
    expect(Math.max(...punti.map((p) => p.bpm))).toBeGreaterThan(72);
    expect(Math.min(...punti.map((p) => p.bpm))).toBeLessThan(64);
  });

  it('ogni misura si legge anche da sola', () => {
    const m = misure();
    const n = analizzaTratto(m.normale, ASS, 'normale');
    expect(n.buona).toBe(true);
    expect(Math.abs((n.battito.bpm as number) - 72)).toBeLessThanOrEqual(2);
    expect(frasiTratto(n).titolo).toBe('Respiro normale');
    const g = analizzaTratto(m.guidato, ASS, 'guidato');
    expect(g.onda as number).toBeGreaterThanOrEqual(10);
    expect(frasiTratto(g).righe.join(' ')).toMatch(/saliva e scendeva di \d+ a ogni respiro: inspirando/);
    const piatto: Campione[] = Array.from({ length: FINE_N * 30 }, (_, i) => ({ t: i / 30, v: 200 }));
    expect(frasiTratto(analizzaTratto(piatto, ASS, 'normale')).titolo).toBe('Il segnale non era abbastanza pulito');
  });

  it('il 4-6 fa crescere onda e variabilità, e le frasi lo dicono', () => {
    const m = misure();
    const r = analizzaRespiroCuore(m.normale, m.guidato, ASS);
    expect(r.confrontabile).toBe(true);
    expect(Math.abs((r.normale.bpm as number) - 72)).toBeLessThanOrEqual(2);
    expect(Math.abs((r.guidato.bpm as number) - 68)).toBeLessThanOrEqual(3);
    expect(r.guidato.rmssd as number).toBeGreaterThan(r.normale.rmssd as number);
    expect(r.onda.guidato as number).toBeGreaterThanOrEqual(10);
    expect(r.onda.guidato as number).toBeGreaterThan(r.onda.normale as number);
    expect(r.punti.normale[0].t).toBeLessThan(2);
    expect(r.punti.guidato[0].t).toBeLessThan(2);
    expect(Math.max(...r.punti.guidato.map((p) => p.t))).toBeLessThanOrEqual(GUIDATO_S);
    const f = frasiRisultato(r);
    expect(f.titolo).toBe('Il respiro ha mosso il cuore');
    expect(f.righe.join(' ')).toMatch(/inspirando il cuore accelera/);
    expect(f.righe.join(' ')).toMatch(/battito medio è un po' diverso .*non è questo il punto/);
  });

  it('senza il dito (segnale piatto) non confronta e chiede di riprovare', () => {
    const piatto: Campione[] = Array.from({ length: FINE_G * 30 }, (_, i) => ({ t: i / 30, v: 200 }));
    const r = analizzaRespiroCuore(misure().normale, piatto, ASS);
    expect(r.confrontabile).toBe(false);
    expect(frasiRisultato(r).titolo).toBe('Il segnale non era abbastanza pulito');
  });

  it('se la variabilità non sale lo dice, senza dare la colpa a nessuno', () => {
    const m = misure();
    const base = analizzaRespiroCuore(m.normale, m.guidato, ASS);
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
