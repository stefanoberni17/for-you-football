import { describe, expect, it } from 'vitest';
import { applicaPesiMax, itemConPesoMax, parsePesiMax, ricalcolaRipetizioni } from '@/lib/pesoDisponibile';
import type { WeekPlan } from '@/lib/trainingEngine';

describe('Non hai questo peso? (Ste, 11/11)', () => {
  it('più leggero: stesso lavoro in chili', () => {
    const r = ricalcolaRipetizioni(16, 10, 12)!;
    expect(r.verso).toBe('piu-leggero');
    expect(r.ripetizioni).toBe(13);
    expect(r.consigliaLeggero).toBe(false);
  });
  it('più pesante: la formula del massimale', () => {
    const r = ricalcolaRipetizioni(16, 10, 20)!;
    expect(r.verso).toBe('piu-pesante');
    expect(r.ripetizioni).toBe(3);
    expect(r.consigliaLeggero).toBe(true); // sotto 5: meglio il più leggero
  });
  it('un po’ più pesante: niente consiglio', () => {
    const r = ricalcolaRipetizioni(16, 10, 18)!;
    expect(r.ripetizioni).toBeGreaterThanOrEqual(5);
    expect(r.consigliaLeggero).toBe(false);
  });
  it('troppo pesante: una ripetizione e il consiglio', () => {
    const r = ricalcolaRipetizioni(16, 10, 40)!;
    expect(r.consigliaLeggero).toBe(true);
  });
  it('molto più leggero: tetto a 30', () => {
    const r = ricalcolaRipetizioni(24, 10, 4)!;
    expect(r.ripetizioni).toBe(30);
    expect(r.troppoLeggero).toBe(true);
  });
  it('valori non validi', () => {
    expect(ricalcolaRipetizioni(16, 10, 0)).toBeNull();
    expect(ricalcolaRipetizioni(0, 10, 12)).toBeNull();
  });
});

describe('i pesi più pesanti del setup', () => {
  it('parse', () => {
    expect(parsePesiMax({ manubrio: '12.3', kettlebell: 16, bilanciere: -1, altro: 5 })).toEqual({ manubrio: 12.5, kettlebell: 16 });
    expect(parsePesiMax(null)).toEqual({});
  });
  it('un esercizio a manubri oltre il massimo scende con le ripetizioni rifatte', () => {
    const it0 = { esercizio_id: 'fpb-farmers-walk', serie: 3, quantita: 10, recupero_sec: 90, carico_kg: 16 };
    const n = itemConPesoMax(it0, { manubrio: 12 })!;
    expect(n.carico_kg).toBe(12);
    expect(n.quantita).toBe(13);
    expect(n.peso_max).toEqual({ da: 16 });
    expect(itemConPesoMax(it0, { manubrio: 20 })).toBeNull();
    expect(itemConPesoMax(it0, { bilanciere: 10 })).toBeNull();
  });
  it('le sedute fatte non cambiano', () => {
    const plan = { sedute: [
      { giorno: 1, titolo: 'a', durata_min: 40, tipo: 'fisica', items: [{ esercizio_id: 'fpb-farmers-walk', serie: 3, quantita: 10, recupero_sec: 90, carico_kg: 16 }] },
      { giorno: 3, titolo: 'b', durata_min: 40, tipo: 'fisica', items: [{ esercizio_id: 'fpb-farmers-walk', serie: 3, quantita: 10, recupero_sec: 90, carico_kg: 16 }] },
    ] } as unknown as WeekPlan;
    const r = applicaPesiMax(plan, { manubrio: 12 }, new Set([1]));
    expect(r.cambiati).toBe(1);
    expect(r.plan.sedute[0].items[0].carico_kg).toBe(16);
    expect(r.plan.sedute[1].items[0].carico_kg).toBe(12);
  });
});
