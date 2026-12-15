import { describe, expect, it } from 'vitest';
import type { Fotogramma, Punto } from '@/lib/analisiSalti';
import { analizzaCorsa, coniValidi, curvaPartenza, finestraCorsa, metriDaX, passaggio, righeCorsa, type Cono } from '@/lib/corsaVideo';

// Cinesini a 0, 5, 10 m: 80 pixel al metro, con un po' di distorsione ai lati (il tratto 5-10 è più stretto)
const CONI: Cono[] = [{ x: 100, y: 500, m: 0 }, { x: 500, y: 505, m: 5 }, { x: 880, y: 500, m: 10 }];
const xDaMetri = (s: number) => (s <= 5 ? 100 + s * 80 : 500 + (s - 5) * 76);

function posa(x: number, rumore: number): Punto[] {
  const p: Punto[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
  p[23] = { x: x + rumore, y: 300, v: 0.9 }; p[24] = { x: x - rumore, y: 302, v: 0.9 };
  return p;
}
/** Un video: fermo sul primo cinesino fino a t0 (bacino 0,3 m dietro), poi la curva della partenza */
function accelerazione(fps: number, t0 = 1.0, vmax = 8.5, tau = 1.1, durata = 4): Fotogramma[] {
  const out: Fotogramma[] = [];
  for (let i = 0; i * (1 / fps) <= durata; i++) {
    const t = i / fps;
    const s = -0.3 + curvaPartenza(t - t0, vmax, tau);
    out.push({ t, punti: s > 11.5 ? null : posa(xDaMetri(s), Math.sin(i * 1.7) * 1.5) });
  }
  return out;
}
/** La lanciata: entra già a velocità costante */
function lanciata(fps: number, v = 8.2): Fotogramma[] {
  const out: Fotogramma[] = [];
  for (let i = 0; i / fps <= 3; i++) {
    const t = i / fps, s = -2 + v * t;
    out.push({ t, punti: s < -1.2 || s > 11.2 ? null : posa(xDaMetri(s), Math.cos(i) * 1.5) });
  }
  return out;
}
const veri = (t0: number, vmax: number, tau: number, m: number) => {
  // tempo per arrivare a m+0,3 m dal fermo (il bacino parte 0,3 m dietro il primo cinesino)
  let t = 0; while (curvaPartenza(t, vmax, tau) < m + 0.3) t += 0.0005;
  return t;
};

describe('corsa dal video', () => {
  it('cinesini e metri', () => {
    expect(coniValidi(CONI, 1000)).toBe(true);
    expect(coniValidi([CONI[0], { ...CONI[1], x: 110 }, CONI[2]], 1000)).toBe(false);
    const m = metriDaX(CONI);
    expect(m(300)).toBeCloseTo(2.5, 5);
    expect(m(690)).toBeCloseTo(7.5, 5);
    expect(m(50)).toBeCloseTo(-0.625, 5);
    expect(passaggio([{ t: 0, s: 4 }, { t: 0.1, s: 4.8 }, { t: 0.2, s: 5.6 }], 5)).toBeCloseTo(0.125, 5);
  });

  it('accelerazione: primo movimento dalla curva, tempi a 5 e 10 m', () => {
    for (const fps of [30, 60]) {
      const r = analizzaCorsa('accelerazione', accelerazione(fps), CONI);
      expect(r.partenza).not.toBeNull();
      expect(Math.abs(r.partenza!.t0 - 1.0)).toBeLessThan(0.04);
      const t5 = r.passaggi.find((p) => p.m === 5)!.t, t10 = r.tempo!;
      expect(Math.abs(t5 - veri(1, 8.5, 1.1, 5))).toBeLessThan(0.04);
      expect(Math.abs(t10 - veri(1, 8.5, 1.1, 10))).toBeLessThan(0.04);
      expect(r.profilo).toBeNull();
      if (fps === 30) expect(r.avvisi.some((a) => a.includes('indicativi'))).toBe(true);
    }
  });

  it('caricare all\'indietro prima di partire: avviso', () => {
    // 0,4 m indietro tra 0,4 e 0,9 s, poi la partenza a 1 s
    const v = accelerazione(60).map((f) => {
      if (!f.punti || f.t < 0.4 || f.t >= 1) return f;
      const k = Math.sin(((f.t - 0.4) / 0.6) * Math.PI);
      return { ...f, punti: f.punti.map((q) => (q.v ? { ...q, x: q.x - 32 * k } : q)) };
    });
    const r = analizzaCorsa('accelerazione', v, CONI);
    expect(r.avvisi.some((a) => a.includes('ti sei mosso'))).toBe(true);
    expect(analizzaCorsa('accelerazione', accelerazione(60), CONI).avvisi.some((a) => a.includes('ti sei mosso'))).toBe(false);
  });

  it('accelerazione con la lanciata: il profilo forza-velocità', () => {
    const r = analizzaCorsa('accelerazione', accelerazione(60), CONI, { vLanciata: 8.5 });
    expect(r.profilo).not.toBeNull();
    expect(r.profilo!.tau).toBeGreaterThan(1.0);
    expect(r.profilo!.tau).toBeLessThan(1.2);
    expect(r.profilo!.forzaKg).toBeCloseTo(8.5 / r.profilo!.tau, 5);
    expect(righeCorsa(r).some((x) => x.includes('N per kg'))).toBe(true);
  });

  it('lanciata: tempo e velocità nei 10 m', () => {
    const r = analizzaCorsa('lanciata', lanciata(60), CONI);
    expect(r.tempo!).toBeCloseTo(10 / 8.2, 1);
    expect(Math.abs(r.velocitaMedia! - 8.2)).toBeLessThan(0.15);
    expect(righeCorsa(r)[0]).toContain('10 m lanciati');
  });

  it('corsa al contrario: si gira da sola', () => {
    const al = lanciata(60).map((f) => ({ ...f, punti: f.punti ? f.punti.map((q) => ({ ...q, x: q.v ? 980 - q.x : 0 })) : null }));
    const r = analizzaCorsa('lanciata', al, CONI.map((c) => ({ ...c, x: 980 - c.x })).map((c, i, a) => ({ ...c, m: a[2 - i].m })));
    expect(r.girata).toBe(true);
    expect(Math.abs(r.velocitaMedia! - 8.2)).toBeLessThan(0.2);
  });

  it('nessuno tra i cinesini: avviso', () => {
    const r = analizzaCorsa('lanciata', Array.from({ length: 60 }, (_, i) => ({ t: i / 30, punti: null })), CONI);
    expect(r.tempo).toBeNull();
    expect(r.avvisi[0]).toContain('Non ti vedo');
  });

  it('la finestra da rileggere in un video lungo', () => {
    // la lettura veloce: 8 al secondo; la corsa parte a 20 s in un video di 40
    const lento = accelerazione(8, 20, 8.5, 1.1, 40);
    const f = finestraCorsa('accelerazione', lento, CONI, 40)!;
    expect(f[0]).toBeLessThan(20);
    expect(f[0]).toBeGreaterThan(18);
    expect(f[1]).toBeGreaterThan(20 + veri(20, 8.5, 1.1, 10));
    expect(f[1]).toBeLessThan(24);
  });
});
