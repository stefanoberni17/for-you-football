import { describe, expect, it } from 'vitest';
import type { Fotogramma, Punto, Salto } from '@/lib/analisiSalti';
import { analizzaEquilibrio, righeEquilibrio } from '@/lib/equilibrioVideo';
import { analizzaCaviglia, angoloDaPunti, righeAutomatiche, righeCaviglia } from '@/lib/cavigliaVideo';
import { elasticitaPogo, righePogo, rigiditaDalleau } from '@/lib/pogoVideo';
import { idSalvataggio, testDaIdSalvato, TEST_VIDEO, valoreTesto } from '@/lib/testVideo';

const vuoti = (): Punto[] => Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 1 }));

/** Di fronte: la destra della persona a sinistra nell'immagine. Gamba = 300 px (anca 300, caviglia 600) */
function fronte(o: { liberoSu?: number; bacinoX?: number; polsoDxFuori?: number; busto?: number } = {}): Punto[] {
  const p = vuoti();
  const bx = o.bacinoX ?? 0;
  const set = (i: number, x: number, y: number) => { p[i] = { x, y, v: 1 }; };
  const inclina = Math.tan(((o.busto ?? 0) * Math.PI) / 180) * 200;
  set(0, 200 + bx + inclina, 40);
  set(11, 250 + bx + inclina, 100); set(12, 150 + bx + inclina, 100);
  set(23, 215 + bx, 300); set(24, 185 + bx, 300);
  set(25, 215 + bx, 450); set(26, 185 + bx, 450);
  // appoggio sulla destra; la sinistra (libera) sale di `liberoSu` gambe
  const su = (o.liberoSu ?? 0) * 300;
  set(27, 215 + bx, 600 - su); set(28, 185 + bx, 600);
  set(29, 215 + bx, 610 - su); set(30, 185 + bx, 610);
  set(31, 220 + bx, 612 - su); set(32, 180 + bx, 612);
  set(15, 240 + bx, 300); set(16, 160 + bx - (o.polsoDxFuori ?? 0) * 300, 300 - (o.polsoDxFuori ?? 0) * 150);
  return p;
}

describe('equilibrio a occhi chiusi dal video', () => {
  const fps = 30;
  const video = (fine: number, opz: (t: number) => Parameters<typeof fronte>[0]): Fotogramma[] =>
    Array.from({ length: Math.round(fine * fps) }, (_, i) => { const t = i / fps; return { t, punti: fronte(opz(t)) }; });

  it('trova inizio, primo appoggio, appoggi, braccia e busto', () => {
    const f = video(70, (t) => ({
      liberoSu: t < 2 ? 0 : (t >= 40 && t < 41) || (t >= 55 && t < 55.6) ? 0 : 0.3,
      bacinoX: Math.sin(t * 3) * 6,
      polsoDxFuori: t >= 20 && t < 21 ? 0.5 : 0,
      busto: t >= 30 && t < 31 ? 15 : 0,
    }));
    const r = analizzaEquilibrio(f);
    expect(r.gamba).toBe('dx');
    expect(r.inizio).toBeCloseTo(2, 1);
    expect(r.secondi).toBeCloseTo(38, 0);
    expect(r.completo).toBe(false);
    expect(r.appoggi).toBe(2);
    expect(r.braccia).toBe(1);
    expect(r.busto.volte).toBe(1);
    expect(r.busto.massimo).toBeGreaterThanOrEqual(12);
    expect(r.oscillazione).toBeGreaterThan(0.5);
    expect(righeEquilibrio(r)[0]).toContain('38 secondi');
  });

  it('60 secondi senza appoggiare: completo; video corto: lo dice', () => {
    const r = analizzaEquilibrio(video(64, (t) => ({ liberoSu: t < 1 ? 0 : 0.3 })));
    expect(r.completo).toBe(true);
    expect(r.secondi).toBe(60);
    expect(r.appoggi).toBe(0);
    const c = analizzaEquilibrio(video(30, (t) => ({ liberoSu: t < 1 ? 0 : 0.3 })));
    expect(c.videoCorto).toBe(true);
    expect(c.avvisi.join(' ')).toContain('servono 60');
  });

  it('senza il piede che si alza non inventa niente', () => {
    const r = analizzaEquilibrio(video(10, () => ({})));
    expect(r.inizio).toBeNull();
    expect(r.avvisi.length).toBeGreaterThan(0);
  });
});

describe('mobilità della caviglia al muro: i punti toccati', () => {
  it('l\'angolo della tibia dal pavimento, anche con il telefono storto', () => {
    // tibia di 300 px inclinata di 35° verso la punta (la punta a sinistra), pavimento dritto
    const r = (35 * Math.PI) / 180;
    const cav = { x: 400, y: 800 }, gin = { x: 400 - 300 * Math.sin(r), y: 800 - 300 * Math.cos(r) };
    const m = angoloDaPunti({ x: 430, y: 840 }, { x: 250, y: 840 }, cav, gin)!;
    expect(m.angolo).toBeCloseTo(35, 5);
    expect(Math.abs(m.pavimento)).toBeLessThan(0.01);
    // tutto ruotato di 8°: l'angolo resta 35, il pavimento dice 8
    const ruota = (q: { x: number; y: number }) => {
      const a = (8 * Math.PI) / 180, c = { x: 400, y: 800 };
      return { x: c.x + (q.x - c.x) * Math.cos(a) - (q.y - c.y) * Math.sin(a), y: c.y + (q.x - c.x) * Math.sin(a) + (q.y - c.y) * Math.cos(a) };
    };
    const m2 = angoloDaPunti(ruota({ x: 430, y: 840 }), ruota({ x: 250, y: 840 }), ruota(cav), ruota(gin))!;
    expect(m2.angolo).toBeCloseTo(35, 5);
    expect(Math.abs(m2.pavimento)).toBeCloseTo(8, 5);
    expect(righeCaviglia(m2).join(' ')).toContain('storto di 8°');
    // il ginocchio dietro la caviglia: angolo negativo; il ginocchio sotto la caviglia: niente
    expect(angoloDaPunti({ x: 430, y: 840 }, { x: 250, y: 840 }, cav, { x: 450, y: 520 })!.angolo).toBeLessThan(0);
    expect(angoloDaPunti({ x: 430, y: 840 }, { x: 250, y: 840 }, cav, { x: 380, y: 900 })).toBeNull();
    expect(angoloDaPunti({ x: 430, y: 840 }, { x: 430, y: 840 }, cav, gin)).toBeNull();
  });
});

describe('mobilità della caviglia al muro: automatica', () => {
  /** Di lato, le punte a sinistra. La gamba davanti (sx) va al muro e torna: tre volte, 2" ferma al muro a 38°, 37°,
   *  36°; la gamba dietro ha la tibia indietro. `sbaglio` mette un fotogramma assurdo a 70°. Tibia 300 px */
  function video(o: { sbaglio?: boolean; fermo?: number; rampa?: number } = {}): Fotogramma[] {
    const fps = 10, fr: Fotogramma[] = [];
    const muro = [38, 37, 36];
    for (let i = 0; i < 16 * fps; i++) {
      const t = i / fps;
      // ogni volta 5": 1,5" avanti, fermo al muro, 1,5" indietro
      const k = Math.floor(t / 5), u = t - k * 5, sosta = o.fermo ?? 2, ra = o.rampa ?? 1.5;
      const f = k >= 3 ? 0 : u < ra ? u / ra : u < ra + sosta ? 1 : u < 2 * ra + sosta ? (2 * ra + sosta - u) / ra : 0;
      let gradi = 10 + ((muro[k] ?? 38) - 10) * f;
      if (o.sbaglio && i === 120) gradi = 70;
      const ang = (gradi * Math.PI) / 180;
      const p = vuoti().map(() => ({ x: 0, y: 0, v: 0 }));
      p[27] = { x: 400, y: 800, v: 1 }; p[25] = { x: 400 - 300 * Math.sin(ang), y: 800 - 300 * Math.cos(ang), v: 1 };
      p[29] = { x: 430, y: 812, v: 1 }; p[31] = { x: 300, y: 812, v: 1 };
      p[28] = { x: 650, y: 790, v: 1 }; p[26] = { x: 650 + 300 * Math.sin(0.5), y: 790 - 300 * Math.cos(0.5), v: 1 };
      p[30] = { x: 680, y: 800, v: 1 }; p[32] = { x: 560, y: 812, v: 1 };
      fr.push({ t, punti: p });
    }
    return fr;
  }

  it('misura la tibia quando il ginocchio è fermo al muro, la volta migliore', () => {
    const r = analizzaCaviglia(video());
    expect(r.momenti.map((m) => Math.round(m.angolo))).toEqual([38, 37, 36]);
    expect(r.angolo).toBeCloseTo(38, 0);
    expect(r.migliore?.punti.caviglia.x).toBeCloseTo(400, 0);
    expect(r.migliore?.daControllare).toBe(false);
    const p = r.migliore!.punti;
    expect(angoloDaPunti(p.tallone, p.punta, p.caviglia, p.ginocchio)!.angolo).toBeCloseTo(38, 0);
    expect(righeAutomatiche(r)[0]).toContain('38°');
  });

  it('un fotogramma sbagliato non fa il record', () => {
    const r = analizzaCaviglia(video({ sbaglio: true }));
    expect(r.angolo).toBeCloseTo(38, 0);
  });

  it('toccando il muro di corsa, senza fermarsi, lo dice e propone il fotogramma più avanti da controllare', () => {
    const r = analizzaCaviglia(video({ fermo: 0, rampa: 0.4 }));
    expect(r.angolo).toBeNull();
    expect(r.avvisi.join(' ')).toContain('fermo 2 secondi');
    expect(r.migliore?.daControllare).toBe(true);
  });

  it('senza persona dice dove mettere il telefono', () => {
    const r = analizzaCaviglia([{ t: 0, punti: null }]);
    expect(r.angolo).toBeNull();
    expect(r.avvisi[0]).toContain('telefono di lato');
  });
});

describe('pogo: rigidità ed elasticità', () => {
  const s = (contatto: number, volo: number): Salto => {
    const altezza = (9.81 * volo * volo) / 8;
    return { arrivo: 0, stacco: 0, atterraggio: 0, volo, contatto, altezza, rsi: altezza / contatto, dubbio: null };
  };
  it('Dalleau: 0,18 s a terra e 0,30 in volo, 70 kg → circa 30 kN/m', () => {
    expect((rigiditaDalleau(0.18, 0.3) * 70) / 1000).toBeCloseTo(30.2, 0);
  });
  it('elasticità, contatti veloci e tenuta', () => {
    const salti = [s(0.18, 0.32), s(0.18, 0.32), s(0.19, 0.31), s(0.2, 0.3), s(0.22, 0.28), s(0.24, 0.26), s(0.26, 0.24)];
    const e = elasticitaPogo(salti, { pesoKg: 70, piegheGinocchio: [20, 24] });
    expect(e.contatti).toBe(7);
    expect(e.veloci).toBe(86);
    expect(e.tenuta).toBeLessThan(80);
    // i primi saltelli prendono il ritmo: la tenuta si misura dal meglio, non dai primi (15/12)
    const rampa = [s(0.26, 0.24), s(0.22, 0.28), s(0.18, 0.32), s(0.18, 0.32), s(0.18, 0.32), s(0.18, 0.32), s(0.18, 0.32)];
    expect(elasticitaPogo(rampa).tenuta).toBe(100);
    expect(righePogo(elasticitaPogo(rampa)).join(' ')).toContain('tieni fino in fondo');
    expect(righePogo(e)[1]).toContain('0,21 s');
    expect(e.rigidita).toBeGreaterThan(20);
    expect(e.ginocchio).toBe(22);
    expect(elasticitaPogo(salti).rigidita).toBeNull();
  });
});

describe('dove si salvano i test dal video', () => {
  it('equilibrio nel test del Campo, gli altri in video:…', () => {
    expect(idSalvataggio('equilibrio', 'sx')).toBe('test-fascia-eq-sx');
    expect(idSalvataggio('caviglia', 'dx')).toBe('video:caviglia-dx');
    expect(idSalvataggio('drop_jump', null)).toBe('video:drop_jump');
    expect(testDaIdSalvato('video:salto_una_gamba-sx')).toMatchObject({ test: { id: 'salto_una_gamba' }, lato: 'sx' });
    expect(testDaIdSalvato('video:pogo')?.lato).toBeNull();
    expect(testDaIdSalvato('t2-broad-jump')).toBeNull();
    expect(TEST_VIDEO.every((t) => t.passi.length > 0)).toBe(true);
    expect(valoreTesto(TEST_VIDEO.find((t) => t.id === 'caviglia')!, 41.6)).toBe('42°');
  });
});

describe('controllo dell\'inquadratura prima di registrare', () => {
  it('dice cosa sistemare', async () => {
    const { controlloInquadratura } = await import('@/lib/testVideo');
    const p = fronte();
    expect(controlloInquadratura(p, 400, 700, 'fronte').ok).toBe(true);
    expect(controlloInquadratura(p, 400, 700, 'lato').frase).toContain('di lato');
    expect(controlloInquadratura(p, 400, 600, 'fronte').frase).toContain('piedi escono');
    expect(controlloInquadratura(p.map((q) => ({ ...q, y: q.y + 1000 })), 400, 3000, 'fronte').frase).toContain('lontano');
    expect(controlloInquadratura(null, 400, 700, 'fronte').ok).toBe(false);
    // la voce parla dal punto di vista di chi è lontano: si sposta lui
    expect(controlloInquadratura(p, 400, 600, 'fronte').voce).toContain('passo indietro');
    expect(controlloInquadratura(p.map((q) => ({ ...q, x: q.x - 145 })), 400, 700, 'fronte').voce).toContain('alla tua sinistra');
  });

  it('nei salti chiede spazio sopra la testa e sotto i piedi (si viene avanti e si sale)', async () => {
    const { controlloInquadratura, testVideoById } = await import('@/lib/testVideo');
    const drop = testVideoById('drop_jump')!.spazio!;
    // corpo di 572 su 700: ci sta, ma per il drop jump non c'è spazio
    expect(controlloInquadratura(fronte(), 400, 700, 'fronte').ok).toBe(true);
    const stretto = controlloInquadratura(fronte(), 400, 700, 'fronte', drop);
    expect(stretto.ok).toBe(false);
    expect(stretto.voce).toContain('passo indietro');
    // più lontano (corpo più piccolo, spazio sopra e sotto): va
    const lontano = fronte().map((q) => ({ ...q, y: q.y + 200 }));
    expect(controlloInquadratura(lontano, 400, 1100, 'fronte', drop).ok).toBe(true);
    // equilibrio e caviglia non ne hanno bisogno
    expect(testVideoById('equilibrio')!.spazio).toBeUndefined();
  });
});
