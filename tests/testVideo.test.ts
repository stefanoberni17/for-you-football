import { describe, expect, it } from 'vitest';
import type { Fotogramma, Punto, Salto } from '@/lib/analisiSalti';
import { analizzaEquilibrio, righeEquilibrio } from '@/lib/equilibrioVideo';
import { analizzaCaviglia } from '@/lib/cavigliaVideo';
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

describe('mobilità della caviglia al muro, di lato', () => {
  /** Di lato: spalle sovrapposte. La gamba destra davanti, tibia di 150 px inclinata di `ang` gradi */
  function lato(ang: number, talloneSu = 0): Punto[] {
    const p = vuoti();
    const set = (i: number, x: number, y: number) => { p[i] = { x, y, v: 1 }; };
    set(0, 220, 40); set(11, 200, 100); set(12, 202, 100);
    set(23, 200, 300); set(24, 202, 300);
    const r = (ang * Math.PI) / 180;
    set(28, 300, 600); set(26, 300 + 150 * Math.sin(r), 600 - 150 * Math.cos(r)); set(30, 285, 610 - talloneSu * 300); set(32, 345, 612);
    // la gamba sinistra dietro, tibia inclinata indietro di 15°
    set(27, 120, 600); set(25, 120 + 150 * Math.sin(0.26), 600 - 150 * Math.cos(0.26)); set(29, 105, 605); set(31, 165, 607);
    return p;
  }
  it('trova le ripetizioni e il migliore con il tallone giù', () => {
    const fps = 30, picchi = [{ t: 3, a: 40 }, { t: 6, a: 42 }, { t: 9, a: 50, su: 0.1 }, { t: 12, a: 38 }];
    const f: Fotogramma[] = Array.from({ length: 15 * fps }, (_, i) => {
      const t = i / fps;
      const p = picchi.find((x) => Math.abs(t - x.t) < 1);
      const a = p ? 20 + (p.a - 20) * Math.max(0, 1 - Math.abs(t - p.t)) : 20;
      return { t, punti: lato(a, p?.su && Math.abs(t - p.t) < 0.3 ? p.su : 0) };
    });
    const r = analizzaCaviglia(f);
    expect(r.gamba).toBe('dx');
    expect(r.ripetizioni).toHaveLength(4);
    expect(r.ripetizioni[2].talloneSu).toBe(true);
    expect(r.angolo).toBeGreaterThan(41);
    expect(r.angolo).toBeLessThan(43);
    expect(r.avvisi).toHaveLength(0);
  });

  it('MediaPipe scambia destra e sinistra, la gamba dietro inclinata indietro: conta sempre la tibia davanti', () => {
    const fps = 30;
    const f: Fotogramma[] = Array.from({ length: 12 * fps }, (_, i) => {
      const t = i / fps;
      const a = 15 + 25 * Math.abs(Math.sin((t / 3) * Math.PI)); // 4 ripetizioni fino a 40°
      const p = lato(a);
      // la gamba dietro con la tibia indietro (ginocchio dietro la caviglia), e destra/sinistra scambiate un fotogramma su due
      p[25] = { x: 120 - 150 * Math.sin(0.4), y: 600 - 150 * Math.cos(0.4), v: 1 };
      if (i % 2) for (const [x, y] of [[25, 26], [27, 28], [29, 30], [31, 32]]) [p[x], p[y]] = [p[y], p[x]];
      return { t, punti: p };
    });
    const r = analizzaCaviglia(f);
    expect(r.ripetizioni.length).toBeGreaterThanOrEqual(3);
    expect(Math.abs((r.angolo as number) - 40)).toBeLessThan(1.5);
  });
});

describe('inquadratura della caviglia: solo gambe e piedi', () => {
  it('basta vedere le gambe; di fronte o troppo lontano no', async () => {
    const { controlloInquadratura } = await import('@/lib/testVideo');
    const p = vuoti();
    const set = (i: number, x: number, y: number) => { p[i] = { x, y, v: 1 }; };
    set(0, 200, -400); // la testa fuori, sopra
    set(25, 300, 300); set(27, 300, 500); set(29, 280, 515); set(31, 380, 520);
    set(26, 150, 300); set(28, 150, 500); set(30, 130, 515); set(32, 230, 520);
    expect(controlloInquadratura(p, 600, 800, 'lato', undefined, true).ok).toBe(true);
    // la stessa posa con tutto il corpo richiesto: no
    expect(controlloInquadratura(p, 600, 800, 'lato').ok).toBe(false);
    // piedi di punta (di fronte)
    const fronte = p.map((q, i) => (i === 31 ? { ...q, x: 290 } : i === 32 ? { ...q, x: 140 } : q));
    expect(controlloInquadratura(fronte, 600, 800, 'lato', undefined, true).voce).toContain('di lato');
    // lontano: tibia piccola
    expect(controlloInquadratura(p, 600, 3000, 'lato', undefined, true).voce).toContain('Avvicina');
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
