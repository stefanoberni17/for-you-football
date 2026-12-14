import { describe, expect, it } from 'vitest';
import type { Fotogramma, Punto, RisultatoTest } from '@/lib/analisiSalti';
import { analizzaMovimento, angolo, righeMovimento, valgoGamba, vistaDi } from '@/lib/movimentoSalti';

const P = (x: number, y: number, v = 1): Punto => ({ x, y, v });

/**
 * Una posa finta: 33 punti. `larghezza` = distanza tra le spalle e tra le anche (piccola = di lato), `piega` = angolo
 * del ginocchio (gradi di piegamento, il bacino scende di conseguenza), `polso` = altezza dei polsi rispetto alle
 * spalle (pixel, + = sopra), `davanti` = polsi davanti (+) o dietro (−) le spalle, `cavDx` = caviglia destra alzata.
 */
function posa(o: { larghezza: number; piega?: number; polso?: number; davanti?: number; cavDx?: number; ginDentro?: number; scendi?: number }): Punto[] {
  const p: Punto[] = Array.from({ length: 33 }, () => P(0, 0));
  const coscia = 100, tibia = 100, piega = ((o.piega ?? 0) * Math.PI) / 180;
  const cx = 300, piedeY = 900;
  // tibia verticale, coscia inclinata in avanti (verso +x) del piegamento: il bacino scende
  const ginY = piedeY - tibia;
  const ancaY = ginY - coscia * Math.cos(piega) + (o.scendi ?? 0), ancaDx = -coscia * Math.sin(piega);
  const spallaY = ancaY - 200;
  const w = o.larghezza / 2;
  // destra della persona = sinistra nell'immagine (guarda il telefono)
  p[11] = P(cx + w, spallaY); p[12] = P(cx - w, spallaY);
  p[23] = P(cx + w + ancaDx, ancaY); p[24] = P(cx - w + ancaDx, ancaY);
  const gd = o.ginDentro ?? 0;
  p[25] = P(cx + w - gd, ginY); p[26] = P(cx - w + gd, ginY);
  p[27] = P(cx + w, piedeY); p[28] = P(cx - w, piedeY - (o.cavDx ?? 0));
  p[29] = P(cx + w, piedeY); p[30] = P(cx - w, piedeY - (o.cavDx ?? 0));
  p[31] = P(cx + w + 20, piedeY); p[32] = P(cx - w + 20, piedeY - (o.cavDx ?? 0));
  const py = spallaY - (o.polso ?? -150), px = cx + (o.davanti ?? 30);
  p[15] = P(px + w, py); p[16] = P(px - w, py);
  p[0] = P(cx + 15, spallaY - 60); p[7] = P(cx - 5, spallaY - 65); p[8] = P(cx - 5, spallaY - 65);
  return p;
}

const risultato = (salti: RisultatoTest['salti'], test: RisultatoTest['test'] = 'drop_jump'): RisultatoTest => ({ test, salti, stabilita: [], avvisi: [], L: 200, fps: 100 });
const salto = (arrivo: number | null, stacco: number, atterraggio: number) => ({ arrivo, stacco, atterraggio, volo: atterraggio - stacco, contatto: arrivo == null ? null : stacco - arrivo, altezza: 0.3, rsi: null, dubbio: null });

describe('movimento nei salti', () => {
  it('angolo e ginocchio verso l\'interno', () => {
    expect(angolo(P(0, 0), P(0, 100), P(0, 200))).toBeCloseTo(180);
    expect(angolo(P(0, 0), P(0, 100), P(100, 100))).toBeCloseTo(90);
    // gamba a sinistra nell'immagine, centro del corpo a destra: ginocchio spostato verso il centro = +
    expect(valgoGamba(P(100, 0), P(120, 100), P(100, 200), 200)).toBeGreaterThan(0);
    expect(valgoGamba(P(100, 0), P(80, 100), P(100, 200), 200)).toBeLessThan(0);
    // gamba a destra nell'immagine: verso il centro è verso sinistra
    expect(valgoGamba(P(300, 0), P(280, 100), P(300, 200), 200)).toBeGreaterThan(0);
  });

  it('riconosce di lato e di fronte', () => {
    const f = (larghezza: number): Fotogramma[] => [0, 0.1, 0.2].map((t) => ({ t, punti: posa({ larghezza }) }));
    expect(vistaDi(f(20)).vista).toBe('lato');
    expect(vistaDi(f(140)).vista).toBe('fronte');
    expect(vistaDi(f(80)).vista).toBe('tre_quarti');
  });

  it('di lato: piega del ginocchio nel contatto, braccia che passano le spalle prima dello stacco', () => {
    // contatto da 1,0 a 1,2: il ginocchio piega fino a 40° a 1,1; i polsi passano le spalle a 1,15
    const fr: Fotogramma[] = [];
    for (let i = 0; i <= 200; i++) {
      const t = i / 100;
      const piega = t >= 1.0 && t <= 1.2 ? 40 - Math.abs(t - 1.1) * 300 : 0;
      const polso = t < 1.0 ? -150 : t < 1.15 ? -150 + (t - 1.0) * 1000 : 100;
      fr.push({ t, punti: posa({ larghezza: 10, piega: Math.max(0, piega), polso, davanti: 40 }) });
    }
    const m = analizzaMovimento(fr, risultato([salto(1.0, 1.2, 1.6)]));
    expect(m.vista).toBe('lato');
    const s = m.salti[0];
    expect(180 - (s.ginocchio?.minimo ?? 180)).toBeGreaterThanOrEqual(33); // il filtro smussa un po' la punta
    expect(s.ginocchio?.quando).toBeCloseTo(0.1, 1);
    expect(s.braccia?.spalle).toBeLessThan(0);
    expect(s.braccia?.spalle).toBeGreaterThan(-0.1);
    expect(s.bacino?.contatto).toBeGreaterThan(0.05);
    expect(righeMovimento(m).join('\n')).toContain('prima dello stacco');
  });

  it('di lato: un braccio teso indietro non conta come braccia in alto', () => {
    const fr: Fotogramma[] = [];
    for (let i = 0; i <= 200; i++) {
      const t = i / 100;
      // le braccia vanno indietro e alte (sopra la spalla) e poi restano lì: non passano mai le spalle davanti
      fr.push({ t, punti: posa({ larghezza: 10, polso: t < 1.0 ? -150 : 20, davanti: t < 1.0 ? 30 : -120 }) });
    }
    const s = analizzaMovimento(fr, risultato([salto(1.0, 1.2, 1.6)])).salti[0];
    expect(s.braccia?.spalle).toBeNull();
    expect(s.braccia?.dietro).toBeGreaterThan(0.4);
  });

  it('di fronte: la gamba d\'appoggio da sola, destra e sinistra dalla posizione nell\'immagine', () => {
    const fr: Fotogramma[] = [];
    for (let i = 0; i <= 200; i++) {
      const t = i / 100;
      const p = posa({ larghezza: 120, cavDx: 80, ginDentro: t >= 1.0 && t <= 1.2 ? 25 : 0 });
      // etichette scambiate da MediaPipe: non cambia niente
      if (i % 2) for (const [a, b] of [[11, 12], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32], [15, 16]]) [p[a], p[b]] = [p[b], p[a]];
      fr.push({ t, punti: p });
    }
    const s = analizzaMovimento(fr, risultato([salto(1.0, 1.2, 1.6)])).salti[0];
    // la destra è alzata: si misura solo la sinistra, che va verso l'interno
    expect(s.valgo?.contatto?.dx).toBeNull();
    expect(s.valgo?.contatto?.sx).toBeGreaterThan(5);
  });

  it('di fronte a due gambe: rapporto ginocchia/caviglie e quanto va dentro dal tocco', () => {
    const fr: Fotogramma[] = [];
    for (let i = 0; i <= 200; i++) {
      const t = i / 100;
      // dal tocco (1,0) il ginocchio va dentro fino a 1,1 e torna allo stacco (1,2)
      const dentro = t >= 1.0 && t <= 1.2 ? 30 - Math.abs(t - 1.1) * 300 : 0;
      fr.push({ t, punti: posa({ larghezza: 120, ginDentro: Math.max(0, dentro), scendi: Math.max(0, dentro) }) });
    }
    const s = analizzaMovimento(fr, risultato([salto(1.0, 1.2, 1.6)])).salti[0];
    expect(s.rapporto?.contatto).toBeLessThan(0.7);
    expect(s.valgoDalTocco?.contatto?.dx).toBeGreaterThan(10);
    expect(s.valgoDalTocco?.contatto?.sx).toBeGreaterThan(10);
    expect(righeMovimento(analizzaMovimento(fr, risultato([salto(1.0, 1.2, 1.6)]))).join('\n')).toContain('ginocchia/caviglie');
  });
});
