import { describe, expect, it } from 'vitest';
import { fpsDaMoov, fpsDalFile } from '@/lib/fpsDalFile';

/** Un box: 4 byte di dimensione, 4 di tipo, poi il contenuto */
function box(tipo: string, ...parti: Uint8Array[]): Uint8Array {
  const dim = 8 + parti.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(dim);
  new DataView(out.buffer).setUint32(0, dim);
  for (let i = 0; i < 4; i++) out[4 + i] = tipo.charCodeAt(i);
  let o = 8;
  for (const p of parti) { out.set(p, o); o += p.length; }
  return out;
}
const u32 = (...xs: number[]) => { const b = new Uint8Array(xs.length * 4); const v = new DataView(b.buffer); xs.forEach((x, i) => v.setUint32(i * 4, x)); return b; };
const testo = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

function traccia(gestore: string, scala: number, stts: [number, number][]): Uint8Array {
  const hdlr = box('hdlr', u32(0, 0), testo(gestore), u32(0, 0, 0));
  const mdhd = box('mdhd', u32(0, 0, 0, scala, 1000, 0));
  const sttsBox = box('stts', u32(0, stts.length), ...stts.map(([c, d]) => u32(c, d)));
  return box('trak', box('mdia', mdhd, hdlr, box('minf', box('stbl', sttsBox))));
}

describe('i fotogrammi al secondo dal file', () => {
  it('un video dell\'iPhone a 120: la durata più frequente (qualche fotogramma doppio non conta)', () => {
    const moov = box('moov', traccia('soun', 44100, [[208, 1024]]), traccia('vide', 600, [[525, 5], [39, 10], [5, 6]]));
    expect(fpsDaMoov(moov.slice().buffer)).toBe(120);
  });
  it('30 al secondo; senza traccia video null', () => {
    expect(fpsDaMoov(box('moov', traccia('vide', 30000, [[300, 1000]])).slice().buffer)).toBe(30);
    expect(fpsDaMoov(box('moov', traccia('soun', 44100, [[10, 1024]])).slice().buffer)).toBeNull();
  });
  it('dal file intero, con il moov in fondo dopo i dati', async () => {
    const parti = [box("ftyp", testo("qt  ")), box("mdat", new Uint8Array(5000)), box("moov", traccia("vide", 600, [[100, 5]]))];
    const file = new Blob(parti.map((p) => p.slice().buffer as ArrayBuffer));
    expect(await fpsDalFile(file)).toBe(120);
    expect(await fpsDalFile(new Blob([new Uint8Array([1, 2, 3]).buffer as ArrayBuffer]))).toBeNull();
  });
});
