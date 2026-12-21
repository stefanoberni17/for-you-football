import { describe, expect, it } from 'vitest';
import { curvaPartenza, type RisultatoCorsa } from '@/lib/corsaVideo';
import {
  aggiornaSfondo, Cronometro, lineeIniziali, lineeValide, metriDaLinee, migliore, nomeObiettivo, sfondoDa, trovaSagoma,
  valoreCorsa, type EventoCrono,
} from '@/lib/cronometroCorsa';

const W = 320, H = 180;
/** Un fondo con un po' di disegno e di rumore, e un ragazzo (un rettangolo più scuro) al centro `x` */
function immagine(seme: number, ragazzo: number | null, luce = 0): Uint8Array {
  const img = new Uint8Array(W * H);
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const rumore = ((Math.sin((i + seme * 7919) * 12.9898) * 43758.5453) % 1) * 6;
      img[i] = Math.max(0, Math.min(255, 120 + ((x >> 4) % 2) * 30 + (y > 120 ? 40 : 0) + rumore + luce));
    }
  }
  if (ragazzo != null) {
    for (let y = 70; y < 130; y++) for (let x = Math.round(ragazzo - 5); x < Math.round(ragazzo + 5); x++) if (x >= 0 && x < W) img[y * W + x] = 30;
  }
  return img;
}

describe('cronometro dal vivo: la sagoma', () => {
  const { sfondo, mosso } = sfondoDa([1, 2, 3, 4, 5].map((k) => immagine(k, null)), W, H);
  it('lo sfondo fermo', () => expect(mosso).toBeLessThan(0.01));
  it('nessuno: niente sagoma', () => {
    const r = trovaSagoma(immagine(9, null), sfondo);
    expect(r.sagoma).toBeNull();
    expect(r.disturbo).toBe(false);
  });
  it('il ragazzo: il centro dove sta', () => {
    const r = trovaSagoma(immagine(9, 100), sfondo);
    expect(r.sagoma).not.toBeNull();
    expect(Math.abs((r.sagoma?.x ?? 0) - 100)).toBeLessThan(1);
  });
  it('con la luce cambiata di poco lo trova lo stesso', () => {
    const r = trovaSagoma(immagine(9, 200, 15), sfondo);
    expect(Math.abs((r.sagoma?.x ?? 0) - 200)).toBeLessThan(1);
  });
  it('il telefono si è mosso: disturbo', () => {
    const img = immagine(9, null);
    for (let i = 0; i < img.length; i++) img[i] = 255 - img[i];
    expect(trovaSagoma(img, sfondo).disturbo).toBe(true);
  });
  it('lo sfondo si aggiorna fuori dalla sagoma', () => {
    const sf = sfondoDa([immagine(1, null)], W, H).sfondo;
    const img = immagine(2, 100);
    const r = trovaSagoma(img, sf);
    aggiornaSfondo(sf, img, r.sagoma, 1);
    expect(sf.media[100 * W + 100]).toBeGreaterThan(100); // il ragazzo non entra nello sfondo
  });
});

describe('cronometro dal vivo: le linee', () => {
  it('in proporzione e valide', () => {
    const l = lineeIniziali([0, 5, 10, 20]);
    expect(lineeValide(l)).toBe(true);
    expect(l[3].x).toBeCloseTo(0.9);
    expect(lineeValide([{ x: 0.5, m: 0 }, { x: 0.51, m: 5 }, { x: 0.8, m: 10 }])).toBe(false);
    expect(lineeValide([{ x: 0.9, m: 0 }, { x: 0.5, m: 5 }, { x: 0.1, m: 10 }])).toBe(true); // da destra a sinistra
    const m = metriDaLinee([{ x: 0.1, m: 0 }, { x: 0.5, m: 10 }, { x: 0.9, m: 20 }], 320);
    expect(m(32)).toBeCloseTo(0);
    expect(m(96)).toBeCloseTo(5);
  });
  it('i nomi degli obiettivi', () => {
    expect(nomeObiettivo('Back Ultra Wide Camera')).toBe('0,5×');
    expect(nomeObiettivo('Back Camera')).toBe('1×');
    expect(nomeObiettivo('Back Telephoto Camera')).toBe('Tele');
  });
});

/** Fa girare il cronometro su una corsa: `posizione(t)` in metri o null (fuori), a `fps` fotogrammi al secondo */
function gira(c: Cronometro, fps: number, durata: number, posizione: (t: number, i: number) => number | null, inizio = 10): { eventi: EventoCrono[]; quando: number[] } {
  const eventi: EventoCrono[] = [], quando: number[] = [];
  for (let i = 0; i / fps <= durata; i++) {
    const t = inizio + i / fps; // il tempo dell'orologio non parte da zero
    for (const e of c.passo(t, posizione(t - inizio, i))) { eventi.push(e); quando.push(t - inizio); }
  }
  return { eventi, quando };
}
const rumore = (i: number) => Math.sin(i * 1.7) * 0.04;
const veri = (vmax: number, tau: number, m: number, dietro: number) => {
  let t = 0; while (curvaPartenza(t, vmax, tau) < m + dietro) t += 0.0005;
  return t;
};

describe('cronometro dal vivo: la corsa da fermo', () => {
  for (const fps of [30, 60]) {
    it(`20 metri con i passaggi, a ${fps} fotogrammi al secondo`, () => {
      const t0 = 3, vmax = 8.5, tau = 1.1, dietro = 0.4;
      const c = new Cronometro('accelerazione', [0, 5, 10, 20]);
      // prima cammina verso la linea, poi sta fermo, poi parte; dopo i 21 m esce dall'inquadratura
      const { eventi, quando } = gira(c, fps, 8, (t, i) => {
        if (t < 1) return -4 + 3.6 * t;
        const s = -dietro + curvaPartenza(t - t0, vmax, tau);
        return s > 21 ? null : s + rumore(i);
      });
      expect(eventi.map((e) => e.tipo)).toEqual(['pronto', 'via', 'arrivo']);
      expect(quando[0]).toBeLessThan(t0);
      const r = (eventi[2] as { risultato: RisultatoCorsa }).risultato;
      for (const m of [5, 10, 20]) {
        const p = r.passaggi.find((x) => x.m === m);
        expect(Math.abs((p?.t ?? 0) - veri(vmax, tau, m, dietro))).toBeLessThan(0.03);
      }
      expect(valoreCorsa(r)).toBeCloseTo(veri(vmax, tau, 10, dietro), 1);
      expect(r.velocitaMax ?? 0).toBeGreaterThan(7.5);
      expect(r.curva.length).toBeGreaterThan(20);
    });
  }

  it('più corse di fila: torna a cercarlo e la migliore è la più veloce', () => {
    const c = new Cronometro('accelerazione', [0, 5, 10]);
    const corse: RisultatoCorsa[] = [];
    for (const [k, vmax] of [8, 8.8].entries()) {
      const { eventi } = gira(c, 30, 7, (t, i) => {
        if (t < 0.6) return null; // torna in corsia
        const s = -0.3 + curvaPartenza(t - 2.5, vmax, 1.1);
        return s > 11 ? null : s + rumore(i);
      }, 10 + k * 10);
      for (const e of eventi) if (e.tipo === 'arrivo') corse.push(e.risultato);
    }
    expect(corse.length).toBe(2);
    expect(migliore(corse)).toBe(1);
  });

  it('perso di vista a lungo: la corsa non vale', () => {
    const c = new Cronometro('accelerazione', [0, 5, 10]);
    const { eventi } = gira(c, 30, 6, (t, i) => {
      const s = -0.3 + curvaPartenza(t - 2, 8.5, 1.1);
      return s > 3 && s < 9 ? null : s > 11 ? null : s + rumore(i);
    });
    expect(eventi.map((e) => e.tipo)).toEqual(['pronto', 'via', 'annullato']);
  });

  it('perso per un attimo vicino ai 5 m: vale, con l\'avviso', () => {
    const c = new Cronometro('accelerazione', [0, 5, 10]);
    const { eventi } = gira(c, 30, 6, (t, i) => {
      const s = -0.3 + curvaPartenza(t - 2, 8.5, 1.1);
      return s > 4.2 && s < 6 ? null : s > 11 ? null : s + rumore(i);
    });
    const arrivo = eventi.find((e) => e.tipo === 'arrivo') as { risultato: RisultatoCorsa } | undefined;
    expect(arrivo?.risultato.avvisi.some((a) => a.includes('5 m'))).toBe(true);
  });

  it('fermo lontano dalla linea dello 0: non è pronto', () => {
    const c = new Cronometro('accelerazione', [0, 5, 10]);
    const { eventi } = gira(c, 30, 3, (_t, i) => 6 + rumore(i));
    expect(eventi).toEqual([]);
  });
});

describe('cronometro dal vivo: la lanciata', () => {
  it('arriva lanciato: tempo e velocità nei 10 m', () => {
    const c = new Cronometro('lanciata', [0, 5, 10]);
    const v = 9;
    const { eventi } = gira(c, 30, 5, (t, i) => {
      const s = -6 + v * (t - 2);
      return s < -3 || s > 11 ? null : s + rumore(i); // entra 3 m prima della linea dello 0
    });
    // dopo l'arrivo, con la corsia di nuovo vuota, è pronto per la prossima
    expect(eventi.map((e) => e.tipo)).toEqual(['pronto', 'via', 'arrivo', 'pronto']);
    const r = (eventi[2] as { risultato: RisultatoCorsa }).risultato;
    expect(Math.abs((r.tempo ?? 0) - 10 / v)).toBeLessThan(0.03);
    expect(valoreCorsa(r)).toBeCloseTo(32.4, 0);
  });
  it('entra già oltre lo 0: annullata', () => {
    const c = new Cronometro('lanciata', [0, 5, 10]);
    const { eventi } = gira(c, 30, 3, (t) => (t < 1 ? null : 2 + 9 * (t - 1)));
    expect(eventi[1]).toMatchObject({ tipo: 'annullato' });
  });
});
