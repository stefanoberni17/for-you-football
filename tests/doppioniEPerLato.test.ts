import { describe, expect, it } from 'vitest';
import { adattaItems } from '@/lib/trainingProgressione';
import { riepilogoEsercizi, type SetLogRow } from '@/lib/trainingAdapt';
import { bloccoById, expandBlocco } from '@/lib/trainingBlocks';
import { costruisciParteAlta } from '@/lib/trainingParteAlta';
import { RISULTATI_TEST_MAX } from '@/lib/trainingPlanner';
import type { TestResultRow } from '@/lib/trainingEngine';

// Il caso vero di Ste del 24/12: trazioni doppie, piegamenti a un braccio a 4 per lato invece di 7
const riga = (es: string, serie: number, p: number, f: number | null, rpe: number, lato = ''): SetLogRow => ({
  session_key: 'x#5', esercizio_id: es, serie, lato, unita: 'reps', quantita_prevista: p, quantita_fatta: f, carico_previsto_kg: null, carico_fatto_kg: null, rpe, created_at: `2026-12-19T09:${10 + serie}:00Z`,
});
const logs: SetLogRow[] = [
  ...[7, 8, 8, 9].flatMap((r, i) => [riga('push-8', i + 1, 5, null, r, 'dx'), riga('push-8', i + 1, 5, null, r, 'sx')]),
  ...[8, 7, 8].flatMap((f, i) => [riga('push-7', i + 1, 9, f, 9, 'dx'), riga('push-7', i + 1, 9, f, 9, 'sx')]),
  ...[4, 6, 6, 6].map((f, i) => riga('pull-8', i + 1, 4, f === 4 ? null : f, 7)),
];
const t = (test_id: string, valore: number): TestResultRow => ({ test_id, valore, livello_calcolato: 'PRO', punteggio_calcolato: 0 });
const results = [t('test-push', 70), t('test-pull', 12), t('skill:push-7', 14), t('skill:push-8', 7), t('skill:pull-6', 10), t('skill:pull-7', 10), t('skill:pull-8', 6)];
const f1 = () => expandBlocco(bloccoById('f1-forza-parte-alta-completa')!);

describe('la seduta di Ste del 24/12', () => {
  it('una seduta a serie si riconosce anche se ha fatto proprio quanto previsto; l\'EMOM no', () => {
    const r = new Map(riepilogoEsercizi(logs).map((x) => [x.esercizioId, x]));
    expect(r.get('push-8')!.ultimaSeduta.daSerie).toBe(true);
    expect(riepilogoEsercizi([riga('push-8', 5, 2, null, 6)])[0].ultimaSeduta.daSerie).toBe(false);
  });
  it('anche senza test: gradino vero (il più alto), ripetizioni per lato, niente doppioni', () => {
    const out = adattaItems(f1(), { storico: riepilogoEsercizi(logs), squilibri: null });
    const push = out.filter((x) => x.esercizio_id.startsWith('push-'));
    expect(push.map((x) => x.esercizio_id)).toEqual(['push-8']);
    expect(push[0].per_lato).toBe(true);
    expect(push[0].quantita).toBe(5);
    expect(out.filter((x) => x.esercizio_id === 'pull-8')).toHaveLength(1);
  });
  it('con i test il secondo esercizio della catena è il gradino sotto, mai lo stesso due volte', () => {
    const out = adattaItems(f1(), { storico: riepilogoEsercizi(logs), squilibri: null, results });
    const id = out.map((x) => x.esercizio_id).filter((x) => /^(push|pull)-/.test(x));
    expect(new Set(id).size).toBe(id.length);
    expect(id).toEqual(['pull-8', 'pull-7', 'push-8', 'push-7']);
    expect(out.filter((x) => x.esercizio_id.startsWith('push-')).every((x) => x.per_lato)).toBe(true);
  });
  it('nelle sedute sui gradini la variante sotto resta sotto', () => {
    const push = costruisciParteAlta(results, { livello: 'PRO', attrezzatura: ['sbarra', 'kettlebell'], hasSbarra: true, parteBassa: false, settimana: 1 }).find((b) => b.id === 'pa-serie-push')!;
    const items = expandBlocco(push).map((x) => ({ ...x, adattamento: 'gradino' as const }));
    const out = adattaItems(items, { storico: riepilogoEsercizi(logs), squilibri: null, results });
    expect(out.map((x) => x.esercizio_id).filter((x) => x.startsWith('push-'))).toEqual(['push-8', 'push-7']);
  });
  it('i test base non spariscono quando i risultati sono tanti', () => {
    const lavoro = (rs: TestResultRow[]) => costruisciParteAlta(rs, { livello: 'PRO', attrezzatura: ['sbarra'], hasSbarra: true, parteBassa: false, settimana: 1 }).length;
    expect(lavoro(results)).toBeGreaterThan(0);
    expect(lavoro(results.filter((x) => !x.test_id.startsWith('test-')))).toBe(0); // quello che succedeva dal 61° risultato
    expect(RISULTATI_TEST_MAX).toBeGreaterThanOrEqual(1000);
  });
});
