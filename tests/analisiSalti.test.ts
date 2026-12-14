import { describe, expect, it } from 'vitest';
import { alTempoVero, analizzaTest, trattiDaRileggere, unisciFotogrammi, avvisoRallentatore, differenzaLati, fattoreRallentatore, letturaLati, stimaRallentamento, type Fotogramma, type Punto } from '@/lib/analisiSalti';

/**
 * Salti finti con i tempi noti: una persona vista di fronte, la gamba (anca-caviglia) di 400 pixel ≈ 0,9 m.
 * `piede(t)` = quanto il piede più basso sta sopra il pavimento in metri, `anca(t)` = quanto il bacino scende in più
 * (piegamento) in metri. Si campiona a 30 o 60 fotogrammi al secondo con una fase qualsiasi, come un telefono vero.
 */
const PX_M = 400 / 0.9;
const PAVIMENTO = 1000;
const G = 9.81;

function persona(piedeM: number, piegaM = 0): Punto[] {
  const yPiede = PAVIMENTO - piedeM * PX_M;
  const yCav = yPiede - 20;
  const yAnca = yCav - 400 + piegaM * PX_M;
  const p: Punto[] = Array.from({ length: 33 }, () => ({ x: 500, y: yAnca - 300, v: 1 }));
  const metti = (i: number, x: number, y: number) => { p[i] = { x, y, v: 1 }; };
  metti(11, 450, yAnca - 300); metti(12, 550, yAnca - 300);
  metti(23, 470, yAnca); metti(24, 530, yAnca);
  metti(25, 470, (yAnca + yCav) / 2); metti(26, 530, (yAnca + yCav) / 2);
  metti(27, 470, yCav); metti(28, 530, yCav);
  metti(29, 465, yPiede); metti(30, 535, yPiede);
  metti(31, 480, yPiede); metti(32, 520, yPiede);
  return p;
}

function campiona(durata: number, fps: number, fase: number, piede: (t: number) => number, piega: (t: number) => number = () => 0): Fotogramma[] {
  const out: Fotogramma[] = [];
  for (let t = fase; t < durata; t += 1 / fps) out.push({ t, punti: persona(piede(t), piega(t)) });
  return out;
}

/** un volo che parte da terra a `da` e dura `T` secondi: altezza del piede nel tempo */
const volo = (t: number, da: number, T: number) => {
  const x = t - da;
  if (x <= 0 || x >= T) return 0;
  const v0 = (G * T) / 2;
  return v0 * x - 0.5 * G * x * x;
};

describe('analisi dei salti dal video', () => {
  // drop jump: box da 40 cm, discesa in caduta libera, 0,25 s a terra, 0,5 s in volo
  const BOX = 0.4, CADUTA = Math.sqrt((2 * BOX) / G), INIZIO = 1.2;
  const ARRIVO = INIZIO + CADUTA, STACCO = ARRIVO + 0.25, T = 0.5;
  const dj = (t: number) => {
    if (t < INIZIO) return BOX;
    if (t < ARRIVO) return BOX - 0.5 * G * (t - INIZIO) ** 2;
    return volo(t, STACCO, T);
  };
  const piegaDj = (t: number) => (t > ARRIVO && t < STACCO ? 0.15 * Math.sin((Math.PI * (t - ARRIVO)) / 0.25) : 0);

  for (const [fps, tolleranza] of [[30, 0.04], [60, 0.025]] as const) {
    for (const fase of [0, 0.011, 0.023]) {
      it(`drop jump a ${fps} fps (fase ${fase}): contatto, volo e altezza vicini al vero`, () => {
        const r = analizzaTest('drop_jump', campiona(3.5, fps, fase, dj, piegaDj));
        expect(r.salti).toHaveLength(1);
        const s = r.salti[0];
        expect(Math.abs((s.contatto ?? 0) - 0.25)).toBeLessThan(tolleranza);
        expect(Math.abs(s.volo - T)).toBeLessThan(tolleranza);
        expect(Math.abs(s.altezza - (G * T * T) / 8)).toBeLessThan(0.05);
        expect(s.rsi).not.toBeNull();
        expect(s.dubbio).toBeNull();
      });
    }
  }

  it('salto da fermo: tre salti, niente contatto', () => {
    const piede = (t: number) => volo(t, 1, 0.45) + volo(t, 2.5, 0.5) + volo(t, 4, 0.48);
    const r = analizzaTest('salto_fermo', campiona(5.2, 30, 0.007, piede));
    expect(r.salti.map((s) => Math.round(s.volo * 100) / 100)).toHaveLength(3);
    r.salti.forEach((s, i) => expect(Math.abs(s.volo - [0.45, 0.5, 0.48][i])).toBeLessThan(0.04));
    expect(r.salti.every((s) => s.contatto == null)).toBe(true);
  });

  it('pogo: il contatto tra un salto e l\'altro', () => {
    // 6 saltelli da 0,3 s in volo con 0,2 s a terra
    const piede = (t: number) => { let h = 0; for (let k = 0; k < 6; k++) h += volo(t, 1 + k * 0.5, 0.3); return h; };
    const r = analizzaTest('pogo', campiona(5, 60, 0.004, piede));
    expect(r.salti.length).toBeGreaterThanOrEqual(5);
    const contatti = r.salti.map((s) => s.contatto).filter((c): c is number => c != null);
    expect(contatti.length).toBeGreaterThanOrEqual(4);
    contatti.forEach((c) => expect(Math.abs(c - 0.2)).toBeLessThan(0.03));
  });

  it('chi cammina verso il telefono a terra non salta', () => {
    // i piedi «scendono» nell'immagine e la gamba si allunga: nessun volo
    const f: Fotogramma[] = [];
    for (let t = 0; t < 4; t += 1 / 30) {
      const p = persona(0);
      const s = 1 + 0.15 * Math.max(0, t - 1);
      f.push({ t, punti: p.map((q) => ({ x: 500 + (q.x - 500) * s, y: PAVIMENTO + (q.y - PAVIMENTO) * s + 60 * Math.max(0, t - 1), v: 1 })) });
    }
    expect(analizzaTest('salto_fermo', f).salti).toHaveLength(0);
  });

  it('un «volo» con il bacino fermo non è un salto (piedi sbagliati dal tracciamento)', () => {
    // i piedi «salgono» per 0,6 s ma il bacino resta dov'è: 44 cm dal tempo di volo, bacino fermo
    const piede = (t: number) => volo(t, 1, 0.6);
    const r = analizzaTest('salto_fermo', campiona(2.5, 30, 0, piede, piede));
    expect(r.salti).toHaveLength(0);
  });

  it('un passetto non è un salto, fuori dal pogo', () => {
    const r = analizzaTest('salto_fermo', campiona(3, 30, 0, (t) => volo(t, 1.2, 0.18)));
    expect(r.salti).toHaveLength(0);
  });

  it('un fotogramma sbagliato non fa un salto', () => {
    const f = campiona(3, 30, 0, () => 0);
    f[40] = { t: f[40].t, punti: persona(0.3) };
    expect(analizzaTest('salto_fermo', f).salti).toHaveLength(0);
  });

  it('pochi fotogrammi al secondo e persona che manca: lo dice', () => {
    const f = campiona(3, 15, 0, () => 0).map((x, i) => (i % 2 ? { ...x, punti: null } : x));
    const r = analizzaTest('salto_fermo', f);
    expect(r.avvisi.some((a) => a.includes('fotogrammi al secondo'))).toBe(true);
  });

  it('esce dall\'inquadratura: lo dice', () => {
    const piede = (t: number) => volo(t, 1, 0.5) * 6; // il bacino sale oltre il bordo alto
    const r = analizzaTest('salto_fermo', campiona(2.5, 30, 0, piede), { altezzaImmagine: 1080 });
    expect(r.avvisi.some((a) => a.includes('inquadratura'))).toBe(true);
  });

  it('atterraggio su una gamba: una stabilità per atterraggio', () => {
    const r = analizzaTest('atterraggio_una_gamba', campiona(4, 30, 0, (t) => (t < INIZIO ? BOX : t < ARRIVO ? BOX - 0.5 * G * (t - INIZIO) ** 2 : 0)));
    expect(r.stabilita).toHaveLength(1);
    expect(Math.abs(r.stabilita[0].atterraggio - ARRIVO)).toBeLessThan(0.04);
    expect(r.stabilita[0].oscillazione).toBeLessThan(1);
  });

  it('differenza tra i lati in % sul migliore', () => {
    expect(differenzaLati(30, 27)).toBe(10);
    expect(differenzaLati(0, 0)).toBe(0);
  });
});

describe('spinta e controllo insieme', () => {
  it('il caso di Ste: la destra spinge di più ma tiene peggio', () => {
    const r = letturaLati({ dx: 33, sx: 28 }, { dx: 3.9, sx: 0.2 });
    expect(r.dx).toBe('controllo');
    expect(r.sx).toBe('spinta');
  });
  it('tutti e due i problemi sullo stesso lato', () => {
    const r = letturaLati({ dx: 25, sx: 32 }, { dx: 4, sx: 1 });
    expect(r.dx).toBe('tutti_e_due');
    expect(r.sx).toBe('ok');
  });
  it('differenze piccole: niente', () => {
    const r = letturaLati({ dx: 30, sx: 29 }, { dx: 1.2, sx: 1.0 });
    expect([r.dx, r.sx]).toEqual(['ok', 'ok']);
    expect(r.frase).toContain('Nessuna differenza');
  });
  it('con un test solo lo dice', () => {
    expect(letturaLati({ dx: 30, sx: 25 }, {}).frase).toContain('Manca l\'atterraggio');
  });
});

describe('rallentatore', () => {
  // un salto da fermo vero a 240 fps, poi lo stesso «stirato» come lo rende l'iPhone (ogni fotogramma a 30 al secondo)
  const piede = (t: number) => volo(t, 0.6, 0.5);
  const vero = campiona(1.6, 240, 0.001, piede);
  const stirato = (k: number): Fotogramma[] => vero.map((f) => ({ t: f.t * k, punti: f.punti }));

  it('il fattore: rallentatore diviso i fotogrammi letti, 1 se il file ha già i fotogrammi veri', () => {
    expect(fattoreRallentatore(240, 30)).toBe(8);
    expect(fattoreRallentatore(120, 30)).toBe(4);
    expect(fattoreRallentatore(240, 240)).toBe(1);
    expect(fattoreRallentatore(null, 30)).toBe(1);
  });

  it('dalla caduta libera si capisce di quanto è rallentato', () => {
    for (const k of [1, 4, 8]) {
      const st = stimaRallentamento(stirato(k));
      expect(st).not.toBeNull();
      expect(Math.abs((st as { fattore: number }).fattore / k - 1)).toBeLessThan(0.15);
    }
  });

  it('rimesso al tempo vero, il salto torna quello vero', () => {
    const r = analizzaTest('salto_fermo', alTempoVero(stirato(8), 8));
    expect(r.salti).toHaveLength(1);
    expect(Math.abs(r.salti[0].volo - 0.5)).toBeLessThan(0.02);
  });

  it('avviso quando la scelta non torna', () => {
    expect(avvisoRallentatore(8, { fattore: 7.6 })).toBeNull();
    expect(avvisoRallentatore(1, { fattore: 8 })).toMatch(/rallentatore/);
    expect(avvisoRallentatore(8, { fattore: 1 })).toMatch(/velocità normale/i);
    expect(avvisoRallentatore(4, { fattore: 8 })).toMatch(/8 volte, non 4/);
    expect(avvisoRallentatore(8, null)).toBeNull();
  });
});

describe('rileggere solo attorno ai salti', () => {
  // drop jump a 120 al secondo «letto» a 30 (come Safari), poi riletto a 120 solo attorno ai tre momenti
  const BOX = 0.4, CADUTA = Math.sqrt((2 * BOX) / G), INIZIO = 1.2, ARRIVO = INIZIO + CADUTA, STACCO = ARRIVO + 0.23, T = 0.55;
  const piede = (t: number) => (t < INIZIO ? BOX : t < ARRIVO ? BOX - 0.5 * G * (t - INIZIO) ** 2 : volo(t, STACCO, T));
  const pieno = campiona(3.5, 120, 0, piede);
  const veloci = pieno.filter((_, i) => i % 4 === 1);

  it('un tratto solo attorno al salto, e i tempi tornano quelli a 120', () => {
    const prima = analizzaTest('drop_jump', veloci);
    const tratti = trattiDaRileggere(prima);
    expect(tratti).toHaveLength(1);
    const [da, a] = tratti[0];
    expect(da).toBeLessThan(ARRIVO);
    expect(a).toBeGreaterThan(STACCO + T);
    expect(a - da).toBeLessThan(1.6);
    expect(a).toBeGreaterThan(STACCO + T + 0.4); // anche l'atterraggio, per il movimento
    const precisi = pieno.filter((f) => f.t >= da && f.t <= a);
    const r = analizzaTest('drop_jump', unisciFotogrammi(veloci, precisi, 120));
    expect(Math.abs((r.salti[0].contatto ?? 0) - 0.23)).toBeLessThan(0.012);
    expect(Math.abs(r.salti[0].volo - T)).toBeLessThan(0.012);
  });

  it('i tratti vicini si uniscono, quelli lontani no', () => {
    const salto = (arrivo: number | null, stacco: number, atterraggio: number) => ({ arrivo, stacco, atterraggio });
    const r = { salti: [salto(null, 1, 1.5), salto(null, 1.6, 2.1), salto(null, 4, 4.5)] } as unknown as Parameters<typeof trattiDaRileggere>[0];
    const t = trattiDaRileggere(r);
    expect(t).toHaveLength(2);
    expect(t[0][0]).toBeCloseTo(0.85);
    expect(t[0][1]).toBeCloseTo(2.55);
    expect(t[1][0]).toBeCloseTo(3.85);
  });
});
