import { describe, expect, it } from 'vitest';
import {
  daProporre, DURATE_MATTINO, fraseAl, frasiPratica, mattinoPerCoach, MINUTO_RESPIRO, PRATICHE, praticaDiOggi,
  praticheAperte, ZONE_CORPO, type IdPraticaMattino,
} from '@/lib/praticaMattino';

describe('pratica del mattino', () => {
  it('la scaletta di Ste', () => {
    expect(praticaDiOggi(1).id).toBe('respiro');
    expect(praticaDiOggi(2).id).toBe('pensieri');
    expect(praticaDiOggi(3).id).toBe('corpo');
    expect(praticaDiOggi(4).id).toBe('corpo');
    expect(praticaDiOggi(9).id).toBe('respira-e-basta');
  });

  it('dalla 12 la sceglie lui, solo tra quelle fatte', () => {
    expect(praticaDiOggi(12, 'corpo').id).toBe('corpo');
    expect(praticaDiOggi(12, 'inventata').id).toBe('respira-e-basta');
    expect(praticheAperte(12)).toHaveLength(7);
    expect(praticheAperte(2)).toEqual(['respiro', 'pensieri']);
  });

  it('W3-W4: un minuto sul respiro, poi il corpo dai piedi alla testa', () => {
    for (const d of DURATE_MATTINO) {
      const f = frasiPratica('corpo', d);
      const prima = f.filter((x) => x.da < MINUTO_RESPIRO).map((x) => x.testo).join(' ');
      expect(prima).not.toMatch(/piedi|corpo/);
      expect(fraseAl(f, MINUTO_RESPIRO)?.testo).toMatch(/i piedi/);
      const zone = f.filter((x) => ZONE_CORPO.some((z) => x.testo.includes(z)));
      expect(zone).toHaveLength(ZONE_CORPO.length);
      expect(zone[zone.length - 1].testo).toMatch(/collo e il viso/);
    }
  });

  it('ogni pratica: frasi in ordine, dentro il tempo, la chiusura per ultima', () => {
    for (const id of Object.keys(PRATICHE) as IdPraticaMattino[]) {
      for (const d of DURATE_MATTINO) {
        const f = frasiPratica(id, d);
        expect(f[0].da).toBe(0);
        for (let i = 1; i < f.length; i++) expect(f[i].da).toBeGreaterThan(f[i - 1].da);
        expect(f[f.length - 1].testo).toMatch(/apri gli occhi/);
        expect(f.every((x) => x.da < d)).toBe(true);
        // niente trattini lunghi nei testi per il ragazzo
        expect(f.some((x) => x.testo.includes('—'))).toBe(false);
      }
    }
  });

  it('si propone al mattino, a chi fa il percorso, una volta al giorno', () => {
    const base = { mattino: true, percorso: true, fattaOggi: false, rifiutataOggi: false };
    expect(daProporre(base)).toBe(true);
    expect(daProporre({ ...base, mattino: false })).toBe(false);
    expect(daProporre({ ...base, percorso: false })).toBe(false);
    expect(daProporre({ ...base, fattaOggi: true })).toBe(false);
    expect(daProporre({ ...base, rifiutataOggi: true })).toBe(false);
  });

  it('al Coach solo quante mattine', () => {
    expect(mattinoPerCoach([])).toBeNull();
    expect(mattinoPerCoach(['2026-12-20', '2026-12-21', '2026-12-21'])).toMatch(/2 mattine su 7/);
  });
});

describe('La voce di Ste (23/12)', () => {
  it('ogni frase di ogni pratica ha il suo file registrato', async () => {
    const { existsSync } = await import('node:fs');
    const { createHash } = await import('node:crypto');
    const { AUDIO_FRASI_MATTINO, audioFraseMattino } = await import('@/lib/praticaMattinoAudio');
    const { frasiPratica, PRATICHE, DURATE_MATTINO } = await import('@/lib/praticaMattino');
    for (const id of Object.keys(PRATICHE) as (keyof typeof PRATICHE)[]) for (const d of DURATE_MATTINO) for (const f of frasiPratica(id, d)) {
      const src = audioFraseMattino(f.testo);
      expect(src, f.testo).not.toBeNull();
      expect(existsSync(`public${src}`), f.testo).toBe(true);
      expect(AUDIO_FRASI_MATTINO[f.testo]).toBe(createHash('sha1').update(`[meditative] ${f.testo}`).digest('hex').slice(0, 12));
    }
  });
});
