import { describe, expect, it } from 'vitest';
import { blocchiDisponibili, bloccoById } from '@/lib/trainingBlocks';
import { calcolaMemoriaBlocchi, GIUDIZI, GIUDIZIO_LABEL, type FeedbackPerMemoria, type Giudizio } from '@/lib/trainingMemoriaBlocchi';
import { calcolaMemoriaTecnica, SCALE_TECNICA } from '@/lib/trainingTecnica';
import { tettoTiri } from '@/lib/trainingTecnicaComposta';
import { famiglieDureDiFila } from '@/lib/trainingCondizione';
import { ESERCIZI_V2 } from '@/lib/trainingCatalogV2';
import { riepilogoEsercizi, riepilogoTesto, type SetLogRow } from '@/lib/trainingAdapt';

/** Ste, 29/12: quattro voti sui blocchi, e «coscia» e «gluteo» in «Dove l'hai sentito?». */
const seduta = (id: string, giudizio: Giudizio, data = '2026-12-22'): FeedbackPerMemoria => ({ completed_at: `${data}T08:00:00Z`, rpe: 7, feedback_blocchi: [{ id, giudizio }] });
const LUNEDI = '2026-12-28';

describe('quattro voti di fine seduta', () => {
  it('le parole che vede il ragazzo', () => {
    expect(GIUDIZI.map((g) => GIUDIZIO_LABEL[g])).toEqual(['facile', 'giusto', 'impegnativo', 'molto duro']);
  });
  it('sui blocchi: impegnativo tiene lo stesso codice, molto duro torna indietro', () => {
    const disponibili = blocchiDisponibili({ livello: 'B', attrezzatura: ['palestra', 'campo', 'piccoli attrezzi', 'sbarra', 'muro', 'kettlebell'], inCoppia: true } as never);
    const id = 'forza-parte-bassa-b2';
    expect(bloccoById(id)).toBeTruthy();
    const passo = (g: Giudizio) => Object.values(calcolaMemoriaBlocchi([seduta(id, g)], { disponibili, lunediCorrente: LUNEDI, livello: 'B' } as never))[0];
    expect(passo('impegnativo')).toMatchObject({ passo: 'stesso' });
    expect(passo('impegnativo').motivo).toMatch(/impegnativo/);
    expect(['indietro', 'short']).toContain(passo('duro').passo);
  });
  it('sulla tecnica: giusto sale, impegnativo ripete', () => {
    const ids = Object.values(SCALE_TECNICA)[0];
    const disponibili = ids.map((i) => bloccoById(i)!).filter(Boolean);
    const passo = (g: Giudizio) => Object.values(calcolaMemoriaTecnica([seduta(ids[0], g)], disponibili, LUNEDI).scale)[0]!.passo;
    expect(passo('ok')).toBe('avanti');
    expect(passo('impegnativo')).toBe('stesso');
  });
  it('sui tiri: due impegnative non alzano il tetto e non lo abbassano', () => {
    const due = (g: Giudizio) => tettoTiri([seduta('te-tiro', g, '2026-12-08'), seduta('te-tiro', g, '2026-12-15')]).tetto;
    expect(due('ok')).toBeGreaterThan(due('impegnativo'));
  });
  it('due impegnative di fila non chiedono lo scarico, due molto dure sì', () => {
    const s = (g: Giudizio) => ['2026-12-15', '2026-12-22'].map((d) => ({ completed_at: `${d}T08:00:00Z`, rpe: 7, feedback_blocchi: [{ id: 'forza-parte-bassa-b2', giudizio: g }] }));
    expect(famiglieDureDiFila(s('impegnativo') as never, () => 'Gambe')).toEqual([]);
    expect(famiglieDureDiFila(s('duro') as never, () => 'Gambe')).toEqual(['Gambe']);
  });
});

describe('dove l\'hai sentito: coscia e gluteo negli esercizi di piede e caviglia', () => {
  it('ci sono, prima di «Poco o niente»', () => {
    const lista = ESERCIZI_V2.filter((e) => e.sensazioni?.includes('Polpaccio'));
    expect(lista.length).toBeGreaterThanOrEqual(8);
    for (const e of lista) { expect(e.sensazioni).toEqual(expect.arrayContaining(['Coscia', 'Gluteo'])); expect(e.sensazioni!.at(-1)).toBe('Poco o niente'); }
  });
  it('il preparatore lo legge come un buon segno', () => {
    const log = (sensazione: string): SetLogRow[] => [{ session_key: 's', esercizio_id: 'plioe-pogo-jumps', serie: 1, lato: '', unita: 'reps', quantita_prevista: 20, quantita_fatta: 20, carico_previsto_kg: null, carico_fatto_kg: null, rpe: 6, sensazione, created_at: '2026-12-22T08:00:00Z' }];
    expect(riepilogoTesto(riepilogoEsercizi(log('Gluteo'))[0], 'Pogo Jumps', 'reps')).toMatch(/buon segno/);
    expect(riepilogoTesto(riepilogoEsercizi(log('Polpaccio'))[0], 'Pogo Jumps', 'reps')).not.toMatch(/buon segno/);
  });
});
