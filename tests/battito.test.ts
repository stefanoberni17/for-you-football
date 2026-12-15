import { describe, expect, it } from 'vitest';
import { analizzaBattito, andamentoVariabilita, battitoA, battitoNelTempo, ditoSullaCamera, intervalliBuoni, migliorCanale, misuraDaSalvare, recuperoBattito, type Campione } from '@/lib/battito';

/**
 * Un segnale finto come quello della fotocamera: a ogni battito il rosso cala con un'onda breve,
 * più una deriva lenta (il dito che si assesta), il respiro e un po' di rumore. Fotogrammi a passo irregolare
 * intorno ai 30 al secondo, come nel browser.
 */
function segnaleFinto(rrMs: number[], { fps = 30, rumore = 0.4, seme = 7 } = {}): Campione[] {
  let s = seme;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const battiti: number[] = [];
  let t = 0.5;
  for (const rr of rrMs) { battiti.push(t); t += rr / 1000; }
  const fine = t;
  const out: Campione[] = [];
  let tc = 0;
  while (tc < fine) {
    let v = 200 + 3 * Math.sin(2 * Math.PI * 0.05 * tc) + 0.8 * Math.sin(2 * Math.PI * 0.25 * tc);
    for (const b of battiti) {
      const d = tc - b;
      if (d > -0.05 && d < 0.6) v -= 2.5 * Math.exp(-((d - 0.08) ** 2) / (2 * 0.05 ** 2)) + 0.8 * Math.exp(-((d - 0.3) ** 2) / (2 * 0.08 ** 2));
    }
    out.push({ t: tc, v: v + (rand() - 0.5) * 2 * rumore });
    tc += 1 / fps + (rand() - 0.5) * 0.006;
  }
  return out;
}

const rmssdVero = (rr: number[]) => {
  const d = rr.slice(1).map((x, i) => x - rr[i]);
  return Math.sqrt(d.reduce((a, b) => a + b * b, 0) / d.length);
};

describe('battito dal dito sulla fotocamera', () => {
  it('trova il battito di un segnale regolare a 75 al minuto', () => {
    const rr = Array.from({ length: 75 }, () => 800);
    const r = analizzaBattito(segnaleFinto(rr));
    expect(r.bpm).toBeGreaterThanOrEqual(74);
    expect(r.bpm).toBeLessThanOrEqual(76);
    expect(r.qualita).toBe('buona');
  });

  it('stima la variabilità vicina a quella vera, anche a 30 fotogrammi', () => {
    // intervalli che cambiano con il respiro: 760-860 ms
    const rr = Array.from({ length: 80 }, (_, i) => Math.round(810 + 50 * Math.sin(i / 2.2)));
    const r = analizzaBattito(segnaleFinto(rr));
    const vero = rmssdVero(rr);
    expect(r.rmssd).not.toBeNull();
    expect(Math.abs((r.rmssd as number) - vero) / vero).toBeLessThan(0.3);
    expect(Math.abs((r.bpm as number) - 60000 / 810)).toBeLessThanOrEqual(2);
  });

  it('a 60 fotogrammi la variabilità è più precisa', () => {
    const rr = Array.from({ length: 80 }, (_, i) => Math.round(900 + 40 * Math.sin(i / 1.7)));
    const r = analizzaBattito(segnaleFinto(rr, { fps: 60 }));
    const vero = rmssdVero(rr);
    expect(Math.abs((r.rmssd as number) - vero) / vero).toBeLessThan(0.2);
  });

  it('scarta gli intervalli impossibili (dito che si muove)', () => {
    const { tenuti, scartati } = intervalliBuoni([0, 0.8, 1.6, 1.75, 2.4, 3.2, 4.0, 4.8]);
    expect(scartati).toBeGreaterThanOrEqual(2);
    expect(tenuti).toBeGreaterThanOrEqual(4);
  });

  it('con troppo pochi secondi non dà numeri', () => {
    const r = analizzaBattito(segnaleFinto(Array.from({ length: 6 }, () => 800)));
    expect(r.bpm).toBeNull();
    expect(r.qualita).toBe('scarsa');
  });

  it('riconosce il dito sulla fotocamera', () => {
    expect(ditoSullaCamera(220, 40, 30)).toBe(true);
    expect(ditoSullaCamera(255, 170, 90)).toBe(true);  // torcia forte: rosso saturo, verde alto
    expect(ditoSullaCamera(150, 140, 130)).toBe(false); // stanza illuminata, niente dito
    expect(ditoSullaCamera(20, 5, 5)).toBe(false);      // buio
  });
});

describe('migliorCanale', () => {
  it('con il rosso saturo dalla torcia trova il battito nel verde', () => {
    const verde = segnaleFinto(Array(60).fill(800), { seme: 3 });
    // rosso quasi saturo: lo stesso battito ma dieci volte più piccolo
    const rosso: Campione[] = verde.map((x) => ({ t: x.t, v: 250 + (x.v - 200) / 10 }));
    const blu: Campione[] = verde.map((x) => ({ t: x.t, v: 40 }));
    const { canale, risultato } = migliorCanale({ rosso, verde, blu });
    expect(canale).toBe('verde');
    expect(risultato.bpm).toBe(75);
  });
});

describe('andamento della variabilità', () => {
  it('i primi mattini costruiscono il solito', () => {
    expect(andamentoVariabilita(80, [70, 75, 72])).toEqual({ stato: 'in_costruzione', mancano: 4 });
  });
  it('sotto, nella e sopra il suo solito', () => {
    const prima = [80, 85, 78, 82, 90, 76, 84, 81];
    expect(andamentoVariabilita(55, prima).stato).toBe('sotto');
    expect(andamentoVariabilita(82, prima).stato).toBe('nella');
    expect(andamentoVariabilita(120, prima).stato).toBe('sopra');
  });
  it('una misura scarsa non si salva', () => {
    const base = { rmssd: 50, sdnn: 40, battiti: 60, rr: [], scartati: 0, fps: 30, durata: 60 };
    expect(misuraDaSalvare({ ...base, bpm: 60, qualita: 'scarsa' })).toBeNull();
    expect(misuraDaSalvare({ ...base, bpm: null, qualita: 'buona' })).toBeNull();
    expect(misuraDaSalvare({ ...base, bpm: 60, qualita: 'media' })).toEqual({ bpm: 60, rmssd: 50, qualita: 'media' });
  });
});

describe('battito nel recupero', () => {
  it('segue il battito che scende da 150 a 100', () => {
    // intervalli che crescono piano: da 400 ms (150 al minuto) a 600 ms (100) in circa 70 secondi
    const rr: number[] = [];
    let t = 0;
    while (t < 75000) { const v = 400 + Math.min(200, (t / 70000) * 200); rr.push(v); t += v; }
    const punti = battitoNelTempo(segnaleFinto(rr, { fps: 60, seme: 5 }));
    expect(punti.length).toBeGreaterThan(10);
    expect(punti[0].bpm).toBeGreaterThan(140);
    expect(punti[punti.length - 1].bpm).toBeLessThan(110);
    const r = recuperoBattito(punti)!;
    expect(r.calo30).toBeGreaterThan(10);
    expect(r.calo60).toBeGreaterThan(r.calo30!);
  });
});

describe('battito a un secondo preciso', () => {
  // la prova di Ste del 13/12: il punto a 68" mancava e il valore a 60" dal primo restava vuoto
  const punti = [[8, 149], [38, 121], [63, 111], [73, 111], [88, 106]].map(([t, bpm]) => ({ t, bpm }));
  it('usa il punto se c\'è, altrimenti la linea tra i vicini', () => {
    expect(battitoA(punti, 38)).toBe(121);
    expect(battitoA(punti, 68)).toBe(111);
    expect(recuperoBattito(punti)!.a60).toBe(111);
  });
  it('non inventa dove manca troppo', () => {
    expect(battitoA(punti, 20)).toBeNull(); // tra 8 e 38: 30 secondi di buco
    expect(battitoA(punti, 120)).toBeNull();
  });
});
