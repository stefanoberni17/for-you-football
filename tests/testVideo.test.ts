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
  /** Di lato, le punte a sinistra. La gamba davanti (sx) va avanti e indietro: tre ripetizioni da 38° con 2" fermo
   *  in fondo; la gamba dietro ha la tibia indietro. `taloneSu` alza il tallone nella ripetizione indicata,
   *  `ruota` storce il telefono (gradi). Tibia 300 px */
  function video(o: { talloneSu?: number; ruota?: number } = {}): Fotogramma[] {
    const fps = 10, fr: Fotogramma[] = [];
    const a = ((o.ruota ?? 0) * Math.PI) / 180, c = { x: 400, y: 800 };
    const R = (x: number, y: number, v = 1): Punto => ({ x: c.x + (x - c.x) * Math.cos(a) - (y - c.y) * Math.sin(a), y: c.y + (x - c.x) * Math.sin(a) + (y - c.y) * Math.cos(a), v });
    for (let i = 0; i < 16 * fps; i++) {
      const t = i / fps;
      // ogni ripetizione 5": 1,5" avanti, 2" fermo, 1,5" indietro
      const k = Math.floor(t / 5), u = t - k * 5;
      const f = k >= 3 ? 0 : u < 1.5 ? u / 1.5 : u < 3.5 ? 1 : u < 5 ? (5 - u) / 1.5 : 0;
      const ang = ((10 + 28 * f) * Math.PI) / 180;
      const su = o.talloneSu === k && f > 0.9 ? 48 : 0;
      const p = vuoti().map(() => R(0, 0, 0));
      p[0] = R(430, 200); p[11] = R(450, 300); p[12] = R(450, 300);
      p[23] = R(500, 520); p[24] = R(500, 520);
      p[27] = R(400, 800); p[25] = R(400 - 300 * Math.sin(ang), 800 - 300 * Math.cos(ang));
      p[29] = R(430, 812 - su); p[31] = R(300, 812);
      p[28] = R(650, 790); p[26] = R(650 - 300 * Math.sin(-0.5), 790 - 300 * Math.cos(-0.5));
      p[30] = R(680, 800); p[32] = R(560, 812);
      fr.push({ t, punti: p });
    }
    return fr;
  }

  it('trova tre ripetizioni, la tibia a 38° e i punti del momento misurato', () => {
    const r = analizzaCaviglia(video());
    expect(r.ripetizioni).toHaveLength(3);
    expect(r.angolo).toBeCloseTo(38, 0);
    expect(r.migliore?.punti.caviglia.x).toBeCloseTo(400, 0);
    expect(r.migliore?.talloneSu).toBe(false);
    // i punti trovati, ripassati da angoloDaPunti, danno lo stesso angolo
    const p = r.migliore!.punti;
    expect(angoloDaPunti(p.tallone, p.punta, p.caviglia, p.ginocchio)!.angolo).toBeCloseTo(38, 0);
    expect(righeAutomatiche(r)[0]).toContain('38°');
  });

  it('con il telefono storto l\'angolo resta quello dal pavimento', () => {
    const r = analizzaCaviglia(video({ ruota: 7 }));
    expect(r.angolo).toBeCloseTo(38, 0);
    expect(Math.abs(r.pavimento)).toBeCloseTo(7, 0);
  });

  it('una ripetizione con il tallone su non conta', () => {
    const r = analizzaCaviglia(video({ talloneSu: 1 }));
    expect(r.ripetizioni.filter((x) => x.talloneSu)).toHaveLength(1);
    expect(r.angolo).toBeCloseTo(38, 0);
  });

  it('senza persona dice dove mettere il telefono', () => {
    const r = analizzaCaviglia([{ t: 0, punti: null }]);
    expect(r.angolo).toBeNull();
    expect(r.avvisi[0]).toContain('1,5-2 metri');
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
