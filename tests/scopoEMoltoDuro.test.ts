import { describe, expect, it } from 'vitest';
import { blocchiDisponibili } from '@/lib/trainingBlocks';
import { calcolaMemoriaBlocchi, giudizioEffettivo, segnaDuriRetti, type FeedbackPerMemoria } from '@/lib/trainingMemoriaBlocchi';
import { riepilogoEsercizi, type SetLogRow } from '@/lib/trainingAdapt';
import { prossimaDose } from '@/lib/trainingDose';
import { scopoItem } from '@/lib/scopoEsercizio';
import { esercizioById } from '@/lib/trainingCatalog';
import { esercizioV2ById } from '@/lib/trainingCatalogV2';
import type { PlanItem } from '@/lib/trainingEngine';

/** Ste, 29/12: molto duro ma portato a termine ci sta; lo stesso esercizio in quattro modi; incline e decline. */
const ID = 'forza-parte-bassa-b2';
const disponibili = blocchiDisponibili({ livello: 'B', attrezzatura: ['palestra', 'campo', 'piccoli attrezzi', 'sbarra', 'muro', 'kettlebell'], inCoppia: true } as never);
const fb = (key: string, data: string, extra = {}): FeedbackPerMemoria => ({ session_key: key, completed_at: `${data}T08:00:00Z`, rpe: 8, feedback_blocchi: [{ id: ID, giudizio: 'duro', ...extra }] });
const righe = (key: string, fatte: (number | null)[], esecuzione = 'ok') => fatte.map((q) => ({ session_key: key, esercizio_id: 'squat-1', quantita_prevista: 10, quantita_fatta: q, esecuzione }));
const passo = (f: FeedbackPerMemoria[]) => Object.values(calcolaMemoriaBlocchi(f, { disponibili, lunediCorrente: '2026-12-28', livello: 'B' } as never))[0].passo;

describe('molto duro: conta se l\'ha portato a termine', () => {
  it('chiuso tutto → stesso codice, anche con voto 9 alla seduta', () => {
    const f = segnaDuriRetti([{ ...fb('a', '2026-12-22'), rpe: 9 }], righe('a', [null, 10, 10]));
    expect(giudizioEffettivo(f[0], f[0].feedback_blocchi![0])).toBe('impegnativo');
    expect(passo(f)).toBe('stesso');
  });
  it('serie mancate, «non riesco» o esercizi saltati → un passo indietro', () => {
    for (const f of [
      segnaDuriRetti([fb('a', '2026-12-22')], righe('a', [6, 7, 10])),
      segnaDuriRetti([fb('a', '2026-12-22')], righe('a', [10, 10, 10], 'non_riesco')),
      segnaDuriRetti([fb('a', '2026-12-22', { fatti: 3, totali: 5 })], righe('a', [10, 10, 10])),
    ]) expect(['indietro', 'short']).toContain(passo(f));
  });
  it('due molto duri di fila sullo stesso blocco → un passo indietro anche se chiusi', () => {
    const f = segnaDuriRetti([fb('b', '2026-12-22'), fb('a', '2026-12-15')], [...righe('a', [10, 10]), ...righe('b', [10, 10])]);
    expect(['indietro', 'short']).toContain(passo(f));
  });
  it('senza log né conteggi vale il giudizio', () => {
    expect(['indietro', 'short']).toContain(passo(segnaDuriRetti([fb('a', '2026-12-22')], [])));
  });
});

describe('un esercizio chiuso al limite', () => {
  const log = (key: string, data: string, rpe: number, q = 14): SetLogRow[] => [1, 2, 3].map((serie) => ({ session_key: key, esercizio_id: 'push-2', serie, lato: '', unita: 'reps', quantita_prevista: q, quantita_fatta: null, carico_previsto_kg: null, carico_fatto_kg: null, rpe, created_at: `${data}T08:00:00Z` }));
  const dose = (l: SetLogRow[], prog = 14) => prossimaDose({ esercizio_id: 'push-2', quantita: prog, unita: 'reps', schema: 'fisso' }, riepilogoEsercizi(l)[0]);
  it('una volta: stessa dose, senza risalire verso il programma; due di fila: scende', () => {
    expect(dose(log('a', '2026-12-22', 10)).quantita).toBe(14);
    expect(dose(log('a', '2026-12-22', 10, 12)).quantita).toBe(12);
    expect(dose([...log('b', '2026-12-22', 10), ...log('a', '2026-12-15', 10)]).quantita).toBeLessThan(14);
  });
});

describe('a cosa serve oggi l\'esercizio', () => {
  const it_ = (esercizio_id: string, quantita: number, recupero_sec: number, extra: Partial<PlanItem> = {}): PlanItem => ({ esercizio_id, serie: 4, quantita, recupero_sec, schema: 'fisso', ...extra });
  it('lo stesso esercizio cambia scopo con ripetizioni e recupero', () => {
    expect(scopoItem(it_('push-8', 5, 90))).toBe('forza');
    expect(scopoItem(it_('push-7', 10, 60))).toBe('volume');
    expect(scopoItem(it_('push-7', 8, 90, { adattamento: 'esecuzione' }))).toBe('tecnica');
    expect(scopoItem(it_('fpb-squat', 5, 120, { regime: 'esplosiva' }))).toBe('esplosiva');
    expect(scopoItem(it_('fesp-kettlebell-swing', 12, 60))).toBe('esplosiva');
  });
  it('niente scopo su contorno, circuiti al minuto e serie test', () => {
    expect(scopoItem(it_('core2-sit-up', 20, 60))).toBeNull();
    expect(scopoItem(it_('push-8', 2, 0, { schema: 'emom' }))).toBeNull();
    expect(scopoItem(it_('push-8', 5, 90, { test_in_seduta: {} as never }))).toBeNull();
  });
});

describe('incline facile, decline duro', () => {
  it('stesso nome, stesso esercizio nelle scale e nel catalogo', () => {
    const piedi = esercizioV2ById('fpa-one-arm-push-up-incline')!, mano = esercizioV2ById('fpa-one-arm-push-up-decline')!; // gli id restano quelli di prima
    expect(piedi.nome).toBe('One-Arm Decline Push-Up'); expect(piedi.scheda!.esecuzione[0]).toMatch(/^Piedi su un rialzo/);
    expect(mano.nome).toBe('One-Arm Incline Push-Up'); expect(mano.scheda!.esecuzione[0]).toMatch(/^Mano d'appoggio su un rialzo/);
    expect(esercizioById('push-8')!.nome).toBe(piedi.nome); expect(esercizioById('push-6')!.nome).toBe(mano.nome);
  });
});
