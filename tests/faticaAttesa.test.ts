import { describe, expect, it } from 'vitest';
import { profiloFatica, serieDopo, votoAtteso } from '@/lib/faticaAttesa';
import { riepilogoEsercizi, riepilogoUi, type SetLogRow } from '@/lib/trainingAdapt';
import { prossimaDose } from '@/lib/trainingDose';
import { costruisciForza, type OpzioniForza } from '@/lib/trainingForza';
import { expandBlocco } from '@/lib/trainingBlocks';
import type { TestResultRow } from '@/lib/trainingEngine';

/** La fatica attesa (Ste, 2/1). */
const squat = { reps: 4, kg: 90, atteso: { voto: 9, peso: 'bilanciere' as const, sale: true } };
const giorniFa = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
const log = (key: string, giorni: number, ex: string, reps: number, fatte: number[], rpe: number | null, kg?: number): SetLogRow[] =>
  fatte.map((q, i) => ({ session_key: key, esercizio_id: ex, serie: i + 1, lato: '', unita: 'reps', quantita_prevista: reps, quantita_fatta: q === reps ? null : q, carico_previsto_kg: kg ?? null, carico_fatto_kg: null, rpe, created_at: giorniFa(giorni) }));

describe('la serie dopo, nella stessa seduta', () => {
  it('il voto previsto viene da quante ne farebbe', () => { expect(votoAtteso(4.3, 3)).toBe(9); expect(votoAtteso(7, 4)).toBe(7); expect(votoAtteso(3, 3)).toBe(10); });
  it('come previsto, o un punto sopra o sotto: non cambia niente', () => {
    for (const voto of [8, 9, 10, null]) expect(serieDopo(squat, { reps: 4, voto })).toBeNull();
  });
  it('molto più facile: sale di peso, mai più del 10 %', () => {
    const d = serieDopo(squat, { reps: 4, voto: 5 })!;
    expect(d.verso).toBe('sale'); expect(d.kg).toBeGreaterThan(90); expect(d.kg).toBeLessThanOrEqual(99);
    expect(serieDopo(squat, { reps: 4, voto: 1 })!.kg).toBeLessThanOrEqual(99);
  });
  it('90 kg per 3: con 5 («ne restavano 5») sale il peso, con 7 prima le ripetizioni', () => {
    expect(serieDopo({ ...squat, reps: 3 }, { reps: 3, voto: 5 })).toMatchObject({ kg: 97.5, reps: 3 });
    expect(serieDopo({ ...squat, reps: 3 }, { reps: 3, voto: 7 })).toMatchObject({ kg: 90, reps: 5 });
  });
  it('ne ha fatte di più senza votare: conta lo stesso', () => { expect(serieDopo(squat, { reps: 7, voto: null })!.kg).toBeGreaterThan(90); });
  it('non chiusa: 5 % in meno; con il kettlebell stesso peso e una ripetizione in meno', () => {
    expect(serieDopo(squat, { reps: 3, voto: 10 })).toMatchObject({ kg: 85, reps: 4, verso: 'scende' });
    expect(serieDopo({ ...squat, kg: 20, atteso: { voto: 9, peso: 'kettlebell', sale: true } }, { reps: 3, voto: 10 })).toMatchObject({ kg: 20, reps: 3, verso: 'scende' });
  });
  it('ha scelto lui più chili e ne ha fatte meno: non è un passo indietro', () => { expect(serieDopo(squat, { reps: 3, kg: 95, voto: 9 })).toBeNull(); });
  it('non oltre il suo peso più alto: salgono le ripetizioni', () => {
    const d = serieDopo({ reps: 4, kg: 20, atteso: { voto: 9, peso: 'manubrio', alto: 20, sale: true } }, { reps: 4, voto: 4 })!;
    expect(d.kg).toBe(20); expect(d.reps).toBeGreaterThan(4);
  });
  it('a corpo libero si muovono le ripetizioni', () => {
    expect(serieDopo({ reps: 4, atteso: { voto: 9, sale: true } }, { reps: 4, voto: 7 })).toMatchObject({ reps: 6, verso: 'sale' });
    expect(serieDopo({ reps: 4, atteso: { voto: 9, sale: true } }, { reps: 2, voto: 10 })).toMatchObject({ reps: 2, verso: 'scende' });
  });
  it('stanco, scarico, gesto sporco: non si sale', () => {
    expect(serieDopo({ ...squat, atteso: { ...squat.atteso, sale: false } }, { reps: 4, voto: 3 })).toBeNull();
    expect(serieDopo(squat, { reps: 4, voto: 4, esecuzione: 'fatica' })).toBeNull();
    expect(serieDopo(squat, { reps: 4, voto: 4, esecuzione: 'non_riesco' })!.verso).toBe('scende');
  });
  it('le massimali della seduta portano la fatica prevista fino al player, e dicono «almeno»', () => {
    const o: OpzioniForza = { results: [{ test_id: 'test-push', valore: 30 }] as TestResultRow[], massimali: { 'fpb-squat': 100 }, pronti: new Set(['fpb-squat']), repsMax: {}, attrezzatura: ['palestra'], hasSbarra: true, livelloAlta: 'A', livelloBassa: 'A', fase: 'spinta2', settimana: 0, ritestB: false, sporchi: new Set() };
    const di = (fase: OpzioniForza['fase']) => expandBlocco(costruisciForza({ ...o, fase }).find((b) => b.id === 'fo-a')!).filter((i) => i.esercizio_id === 'fpb-squat' && i.ruolo === 'massimale');
    for (const i of di('spinta2')) { expect(i.atteso).toMatchObject({ voto: 9, peso: 'bilanciere', sale: true }); expect(i.nota).toMatch(/Fanne almeno 3/); }
    for (const i of di('scarico')) expect(i.atteso?.sale ?? false).toBe(false);
  });
});

describe('il contorno resta leggero', () => {
  const CURL = 'fpa-dumbbell-lateral-raise';
  const P = (quantita: number, carico_kg: number) => ({ esercizio_id: CURL, quantita, carico_kg, unita: 'reps', schema: 'fisso' });
  it('chi è contorno, chi è principale, chi è esplosivo, chi ha il suo percorso', () => {
    expect(profiloFatica('fpb-squat')).toBe('principale'); expect(profiloFatica(CURL)).toBe('contorno');
    expect(profiloFatica('fesp-salto-in-lungo-da-fermo')).toBe('esplosivo'); expect(profiloFatica('ttir-tiri-rigore-al-palo')).toBe('percorso');
  });
  const dopo = (reps: number, fatte: number[], rpe: number | null, kg: number, prog = 8, progKg = 10) => prossimaDose(P(prog, progKg), riepilogoEsercizi(log('a', 3, CURL, reps, fatte, rpe, kg))[0]);
  it('facile: una ripetizione in più; a 12 peso nuovo e si riparte da 8', () => {
    expect(dopo(8, [8, 8], 4, 10)).toMatchObject({ caricoKg: 10, quantita: 9 });
    expect(dopo(12, [12, 12], 4, 10)).toMatchObject({ caricoKg: 11, quantita: 8 });
  });
  it('voto 5-7: resta dov\'è, con il peso e le ripetizioni dell\'ultima volta', () => { expect(dopo(10, [10, 10], 6, 14)).toMatchObject({ caricoKg: 14, quantita: 10 }); });
  it('pesa troppo o non chiude: si toglie già dalla volta dopo', () => {
    expect(dopo(11, [11, 11], 8, 14)).toMatchObject({ caricoKg: 14, quantita: 9, verso: 'scendi' });
    expect(dopo(8, [8, 8], 8, 14)).toMatchObject({ caricoKg: 13, quantita: 8, verso: 'scendi' });
    expect(dopo(8, [6, 6], null, 14).verso).toBe('scendi');
  });
  it('un anno di sedute: il voto non scappa, resta nella fascia leggera', () => {
    let kg = 10, reps = 8; const M = 30; const voti: number[] = [];
    for (let i = 0; i < 52; i++) {
      const max = (1.0278 - kg / M) / 0.0278, voto = Math.max(1, Math.min(10, Math.round(10 - (max - reps))));
      voti.push(voto);
      const d = dopo(reps, [reps, reps], voto, kg); kg = d.caricoKg!; reps = d.quantita;
    }
    expect(Math.max(...voti)).toBeLessThanOrEqual(8);
  });
  it('salti e gesti esplosivi non salgono di ripetizioni', () => {
    const r = riepilogoEsercizi([...log('b', 3, 'fesp-salto-in-lungo-da-fermo', 3, [3, 3], 3), ...log('a', 10, 'fesp-salto-in-lungo-da-fermo', 3, [3, 3], 3)])[0];
    expect(prossimaDose({ esercizio_id: 'fesp-salto-in-lungo-da-fermo', quantita: 3, unita: 'reps' }, r).quantita).toBe(3);
  });
  it('quello che legge il ragazzo dice la stessa dose', () => { expect(riepilogoUi(riepilogoEsercizi(log('a', 3, CURL, 8, [8, 8], 4, 10))[0], 'reps').testo).toMatch(/oggi 9 ripetizioni/); });
});
