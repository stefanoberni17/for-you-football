import { describe, expect, it } from 'vitest';
import { riepilogoEsercizi, type SetLogRow } from '@/lib/trainingAdapt';
import { adattaItems, GRADINO_RECUPERO_MIN_SEC, GRADINO_SERIE_MAX } from '@/lib/trainingProgressione';
import { prossimaDose } from '@/lib/trainingDose';
import { preparaContextV2, recuperoFattoSuiGradini } from '@/lib/trainingPlannerV2';
import { contextFinto, SCENARI } from '@/lib/trainingSimulazione';
import type { PlanItem, PlanSession, TestResultRow } from '@/lib/trainingEngine';

/** Ste, 29/12: «mi mette 5 × 5 decline push-up con un massimale di 7 reps». */
const test = (test_id: string, valore: number): TestResultRow => ({ test_id, valore, created_at: '2026-11-11T08:00:00Z' } as unknown as TestResultRow);
const RISULTATI = [test('skill:push-8', 7), test('skill:push-7', 14), test('test-push', 70), test('skill:pull-8', 6), test('test-pull', 12)];
const item = (esercizio_id: string, serie: number, quantita: number, extra: Partial<PlanItem> = {}): PlanItem => ({ esercizio_id, serie, quantita, recupero_sec: 60, schema: 'fisso', blocco_id: 'forza-parte-alta-b1', ...extra });

describe('al gradino cambiano anche serie e recupero', () => {
  it('Push-Up 5 × 20 con 1\' → One-Arm Decline 4 × 5 con almeno 1\'30"', () => {
    const [push, pull] = adattaItems([item('push-2', 5, 20), item('pull-5', 3, 5)], { storico: [], squilibri: null, results: RISULTATI });
    expect(push).toMatchObject({ esercizio_id: 'push-8', serie: GRADINO_SERIE_MAX, quantita: 5, recupero_sec: GRADINO_RECUPERO_MIN_SEC });
    expect(pull).toMatchObject({ esercizio_id: 'pull-8', serie: 3, quantita: 4, recupero_sec: GRADINO_RECUPERO_MIN_SEC });
  });
  it('il blocco resta com\'è quando l\'esercizio e la dose sono quelli del blocco, e nelle sedute già sui gradini', () => {
    const base = item('push-2', 5, 20);
    expect(adattaItems([base], { storico: [], squilibri: null, results: [test('test-push', 35)] })[0]).toMatchObject({ esercizio_id: 'push-2', serie: 5, recupero_sec: 60 });
    const pa = item('push-8', 5, 5, { adattamento: 'gradino' });
    expect(adattaItems([pa], { storico: [], squilibri: null, results: RISULTATI })[0]).toMatchObject({ serie: 5, recupero_sec: 60 });
  });
});

describe('i chili usati in più restano', () => {
  const log = (previsti: number, usati: number, reps: number, fatte: number, rpe: number): SetLogRow[] => [1, 2, 3].map((serie) => ({
    session_key: 's1', esercizio_id: 'fpb-romanian-deadlift', serie, lato: '', unita: 'reps', quantita_prevista: reps, quantita_fatta: fatte,
    carico_previsto_kg: previsti, carico_fatto_kg: usati, rpe, created_at: '2026-12-20T08:00:00Z' }));
  const dose = (l: SetLogRow[]) => prossimaDose({ esercizio_id: 'fpb-romanian-deadlift', quantita: 8, carico_kg: 20, unita: 'reps', schema: 'fisso' }, riepilogoEsercizi(l)[0]);
  it('20 previsti, 40 usati con voto 6 → si riparte da 40', () => {
    const l = log(20, 40, 8, 8, 6);
    expect(riepilogoEsercizi(l)[0].suggerimento).toBe('tieni');
    expect(dose(l).caricoKg).toBe(40);
  });
  it('più pesante ma con meno ripetizioni (lo scambio del peso che manca): si torna al programma', () => {
    // il player segna come previsti il peso e le ripetizioni già rifatti
    expect(dose(log(24, 24, 5, 5, 6)).caricoKg).toBe(20);
  });
});

describe('recupero di una seduta di forza saltata', () => {
  it('il blocco Everfit di parte alta lascia il posto alla seduta sui gradini, gli altri blocchi restano', () => {
    const sc = SCENARI.find((s) => s.id === 'marco')!;
    const ctx = contextFinto({ ...sc.atleta, daRecuperare: [{ titolo: 'Parte alta', blocchi: ['apertura-breve', 'forza-parte-alta-b1'], giorno: 1 }] });
    preparaContextV2(ctx, undefined, {});
    const [r] = ctx.daRecuperare;
    expect(r.blocchi).toContain('apertura-breve');
    expect(r.blocchi).not.toContain('forza-parte-alta-b1');
    expect(r.blocchi.some((id) => id.startsWith('pa-'))).toBe(true);
  });
  it('una volta fatto così non viene riproposto', () => {
    const fatta = (recupero: boolean, id: string) => ({ giorno: 1, recupero, blocchi: [{ id, nome: '' }] }) as unknown as PlanSession;
    expect(recuperoFattoSuiGradini(['forza-parte-alta-b1'], fatta(true, 'pa-serie'))).toBe(true);
    expect(recuperoFattoSuiGradini(['forza-parte-alta-b1'], fatta(false, 'pa-serie'))).toBe(false);
    expect(recuperoFattoSuiGradini(['forza-parte-alta-b1'], fatta(true, 'pb-serie'))).toBe(false);
  });
});
