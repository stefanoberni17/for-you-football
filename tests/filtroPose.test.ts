import { describe, expect, it } from 'vitest';
import type { Fotogramma, Punto } from '@/lib/analisiSalti';
import { filtraPunti, filtraSerie } from '@/lib/filtroPose';

// rumore ripetibile
let seme = 7;
const rumore = () => { seme = (seme * 16807) % 2147483647; return (seme / 2147483647 - 0.5) * 2; };

describe('il filtro dei punti', () => {
  it('toglie il tremolio senza spostare il punto più basso', () => {
    const fps = 120, n = 240;
    const pulito = Array.from({ length: n }, (_, i) => 100 + 30 * Math.sin((2 * Math.PI * 1.5 * i) / fps));
    const sporco = pulito.map((v) => v + 3 * rumore());
    const f = filtraSerie(sporco, fps);
    const err = (x: number[]) => Math.sqrt(x.reduce((s, v, i) => s + (v - pulito[i]) ** 2, 0) / n);
    expect(err(f)).toBeLessThan(err(sporco) / 2);
    // fase zero: il minimo resta allo stesso fotogramma (± 1)
    const minimo = (x: number[]) => x.slice(40, 200).indexOf(Math.min(...x.slice(40, 200)));
    expect(Math.abs(minimo(f) - minimo(pulito))).toBeLessThanOrEqual(1);
  });

  it('una serie ferma resta ferma, sotto i 26 fotogrammi non si filtra', () => {
    expect(filtraSerie([5, 5, 5, 5, 5, 5, 5, 5], 60).every((v) => Math.abs(v - 5) < 1e-9)).toBe(true);
    const x = [1, 9, 1, 9, 1, 9];
    expect(filtraSerie(x, 15)).toEqual(x);
  });

  it('riempie i buchi brevi, lascia quelli lunghi, e regge i passi irregolari', () => {
    const P = (x: number, y: number, v = 1): Punto => ({ x, y, v });
    const fr: Fotogramma[] = [];
    // 60 al secondo, poi un tratto a 120 (la rilettura attorno a un salto)
    for (let t = 0; t < 2; t += t < 1 ? 1 / 60 : 1 / 120) {
      const punti = Array.from({ length: 33 }, () => P(100 + 10 * t, 200));
      fr.push({ t, punti });
    }
    const corto = fr.findIndex((f) => f.t > 0.5);
    fr[corto].punti![5].v = 0.1;          // un fotogramma solo poco visibile: si riempie
    for (const f of fr) if (f.t > 1.4 && f.t < 1.7) f.punti![6].v = 0.1; // 0,3 s: resta un buco
    const out = filtraPunti(fr);
    expect(out).toHaveLength(fr.length);
    expect(out[corto].punti![5].x).toBeCloseTo(100 + 10 * fr[corto].t, 0);
    expect(out[corto].punti![5].v).toBeGreaterThanOrEqual(0.3);
    const dentroBuco = out.find((f) => f.t > 1.5 && f.t < 1.6)!;
    expect(dentroBuco.punti![6].v).toBe(0.1);
  });
});
