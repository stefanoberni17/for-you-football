import { describe, expect, it } from 'vitest';
import type { Fotogramma, Punto } from '@/lib/analisiSalti';
import { analizzaTenuta, letturaAffondo, letturaPlank, righeTenuta } from '@/lib/tenuteVideo';

const vuoti = (): Punto[] => Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0.2 }));
const set = (p: Punto[], i: number, x: number, y: number) => { p[i] = { x, y, v: 0.95 }; };

/** Di lato, il lato sinistro verso il telefono. Plank: spalla, anca, ginocchio, caviglia in fila; `giu` = bacino sotto (pixel) */
function plank(giu: number): Punto[] {
  const p = vuoti();
  set(p, 11, 100, 300); set(p, 23, 260, 300 + giu); set(p, 25, 340, 300); set(p, 27, 420, 300);
  return p;
}
function inPiedi(): Punto[] {
  const p = vuoti();
  set(p, 11, 200, 100); set(p, 23, 200, 260); set(p, 25, 202, 380); set(p, 27, 200, 500);
  return p;
}
/** Wall sit con l'angolo del ginocchio `g` (90 = coscia orizzontale): anca, ginocchio, caviglia */
function wallSit(g: number): Punto[] {
  const p = vuoti();
  const k = { x: 300, y: 400 }, coscia = 120, tibia = 120;
  const a = { x: k.x, y: k.y + tibia };
  // la coscia parte dal ginocchio verso sinistra, ruotata in modo che l'angolo anca-ginocchio-caviglia sia g
  const r = ((g - 90) * Math.PI) / 180;
  const h = { x: k.x - coscia * Math.cos(r), y: k.y - coscia * Math.sin(r) };
  set(p, 11, h.x, h.y - 150); set(p, 23, h.x, h.y); set(p, 25, k.x, k.y); set(p, 27, a.x, a.y);
  return p;
}
const video = (fps: number, durata: number, posa: (t: number) => Punto[] | null): Fotogramma[] =>
  Array.from({ length: Math.round(durata * fps) + 1 }, (_, i) => ({ t: i / fps, punti: posa(i / fps) }));

describe('tenute dal video', () => {
  it('plank: il segno del bacino', () => {
    expect(letturaPlank(plank(0), 'sx')!.misura).toBeCloseTo(0, 0);
    expect(letturaPlank(plank(30), 'sx')!.misura).toBeGreaterThan(10);
    expect(letturaPlank(plank(-30), 'sx')!.misura).toBeLessThan(-10);
    expect(letturaPlank(inPiedi(), 'sx')!.giusta).toBe(false);
  });

  it('plank: comincia quando sei giù, finisce quando il bacino cede', () => {
    // in piedi 3 s, plank pulito fino a 40 s, poi il bacino scende piano e cede a 45 s, poi in piedi
    const r = analizzaTenuta('plank', video(10, 50, (t) => (t < 3 || t > 47 ? inPiedi() : plank(t < 40 ? 2 : 2 + (t - 40) * 8))));
    expect(r.inizio).toBeCloseTo(3, 0);
    expect(r.ceduta).toBe(true);
    expect(r.motivo).toContain('bacino è sceso');
    // ±10° dalla partenza: con 8 px al secondo a 160 px di distanza, verso i 41-42 s
    expect(r.secondi).toBeGreaterThan(37);
    expect(r.secondi).toBeLessThan(40);
    expect(righeTenuta(r)[0]).toContain('Tenuta pulita');
  });

  it('wall sit: si scende, si tiene, ci si alza', () => {
    // scende da 170° a 90° tra 2 e 4 s, tiene fino a 64 s, poi si alza
    const r = analizzaTenuta('wall_sit', video(10, 70, (t) => wallSit(t < 2 ? 170 : t < 4 ? 170 - (t - 2) * 40 : t < 64 ? 90 + Math.sin(t) * 2 : 170)));
    expect(r.inizio!).toBeGreaterThan(3.7);
    expect(r.inizio!).toBeLessThan(4.6);
    expect(Math.abs(r.secondi - 60)).toBeLessThan(1);
    expect(r.motivo).toBe('ti sei alzato');
    expect(Math.abs(r.partenza! - 90)).toBeLessThan(3);
  });

  it('video finito mentre tieni ancora; nessuna tenuta', () => {
    const r = analizzaTenuta('wall_sit', video(10, 20, (t) => wallSit(t < 2 ? 170 : 90)));
    expect(r.ceduta).toBe(false);
    expect(r.avvisi[0]).toContain('finito mentre tenevi');
    expect(Math.abs(r.secondi - 18)).toBeLessThan(0.5);
    expect(analizzaTenuta('plank', video(10, 10, () => inPiedi())).inizio).toBeNull();
  });

  it('affondo: la gamba davanti è quella con la coscia orizzontale', () => {
    const p = vuoti();
    set(p, 11, 300, 100); set(p, 12, 300, 100);
    set(p, 23, 300, 260); set(p, 24, 300, 260);
    set(p, 25, 420, 265); set(p, 27, 420, 385); // davanti: coscia orizzontale, ginocchio a 90°
    set(p, 26, 260, 380); set(p, 28, 150, 390); // dietro: ginocchio basso
    const l = letturaAffondo(p)!;
    expect(l.giusta).toBe(true);
    expect(Math.abs(l.misura - 90)).toBeLessThan(5);
  });
});
