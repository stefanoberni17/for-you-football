import { describe, expect, it } from 'vitest';
import { candidatiPartenza, giornoOkPerTestCampo, inserisciSerieTest, PARTENZA_TEST_PER_SEDUTA } from '@/lib/trainingRitest';
import { bloccoFatto, conteggiPerBlocco, pulisciSaltati, quotaSeduta } from '@/lib/trainingSaltati';
import { durataSedutaMin } from '@/lib/trainingLoad';
import { puoPosticipare } from '@/lib/trainingRequest';
import { fraseDopoResoconto } from '@/lib/trainingResoconto';
import { basePrecompilata, haBattito, haCheckin } from '@/lib/checkinRighe';
import { cosaPortare, fraseCosaPortare } from '@/lib/sedutaAttrezzi';
import { nomeBloccoAtleta } from '@/lib/trainingLabels';
import type { PlanItem, PlanSession, WeekPlan } from '@/lib/trainingEngine';

// Il giro di prova del 19/12 (un ragazzo nuovo, in season, partita la domenica): le correzioni

const item = (id: string, x: Partial<PlanItem> = {}): PlanItem => ({ esercizio_id: id, serie: 3, quantita: 10, recupero_sec: 60, ...x });
const seduta = (giorno: number, items: PlanItem[]): PlanSession => ({ giorno, titolo: `S${giorno}`, tipo: 'fisica', durata_min: 40, items } as PlanSession);

describe('test di campo per partire', () => {
  it('in season velocità e resistenza non entrano da sole, il salto sì', () => {
    const ids = ['test-push', 't2-50m', 't2-navetta-30', 't2-broad-jump'];
    expect(candidatiPartenza([], ids, { campo: true, fase: 'in_season' }).campo.map((t) => t.id)).toEqual(['t2-broad-jump']);
    expect(candidatiPartenza([], ids, { campo: true, fase: 'off_season' }).campo.map((t) => t.id)).toEqual(['t2-50m', 't2-navetta-30', 't2-broad-jump']);
  });
  it('lo sprint lungo mai a 2 giorni dalla partita né nei 2 giorni dopo (21/12); la resistenza mai a 2 prima', () => {
    const domenica = [7];
    expect(giornoOkPerTestCampo('t2-50m', 5, domenica)).toBe(false); // venerdì, −2
    expect(giornoOkPerTestCampo('t2-50m', 2, domenica)).toBe(false); // martedì, +2 dalla domenica prima
    expect(giornoOkPerTestCampo('t2-50m', 3, domenica)).toBe(true);  // mercoledì, +3
    expect(giornoOkPerTestCampo('t2-50m', 4, domenica)).toBe(true);  // giovedì, −3 e +4
    expect(giornoOkPerTestCampo('t2-1km', 5, domenica)).toBe(false);
    expect(giornoOkPerTestCampo('t2-1km', 2, domenica)).toBe(true);
    expect(giornoOkPerTestCampo('t2-broad-jump', 5, domenica)).toBe(true);
    expect(giornoOkPerTestCampo('t2-50m', 5, [])).toBe(true);
  });
  it('nel piano il 50 m va nel primo giorno buono, non al venerdì prima della partita', () => {
    const plan: WeekPlan = { sedute: [seduta(1, [item('push-2')]), seduta(4, [item('squat-1')]), seduta(5, [item('rdl-1')])] };
    const c = candidatiPartenza([], ['t2-50m'], { campo: true, fase: 'off_season' });
    const r = inserisciSerieTest(plan, { weekStart: '2026-12-21', oggi: '2026-12-21', fatteGiorni: new Set(), matchDays: [7], candidati: { forza: [], palestra: [], campo: c.campo }, perSeduta: PARTENZA_TEST_PER_SEDUTA });
    expect(r.assegnate.map((a) => a.giorno)).toEqual([4]); // lunedì è +1 (nessun test), venerdì è −2
  });
});

describe('esercizi saltati', () => {
  it('conteggi per blocco dal player', () => {
    const items = [{ blocco_id: 'a' }, { blocco_id: 'a' }, { blocco_id: 'b' }, { blocco_id: 'b' }, { blocco_id: 'b' }];
    expect(conteggiPerBlocco(items, new Set([0, 2, 3]))).toEqual({ a: { fatti: 1, totali: 2 }, b: { fatti: 1, totali: 3 } });
    expect(conteggiPerBlocco(items, new Set(), ['a'])).toEqual({ a: { fatti: 0, totali: 2 }, b: { fatti: 3, totali: 3 } });
  });
  it('un blocco fatto per meno della metà non vale per la progressione; senza conteggi come prima', () => {
    expect(bloccoFatto({ id: 'x', giudizio: 'ok', fatti: 1, totali: 6 })).toBe(false);
    expect(bloccoFatto({ id: 'x', giudizio: 'ok', fatti: 3, totali: 6 })).toBe(true);
    expect(bloccoFatto({ id: 'x', saltato: true })).toBe(false);
    expect(bloccoFatto({ id: 'x', giudizio: 'ok' })).toBe(true);
    const righe = pulisciSaltati([{ feedback_blocchi: [{ id: 'x', giudizio: 'ok', fatti: 1, totali: 6 }, { id: 'y', giudizio: 'facile', fatti: 4, totali: 4 }] }]);
    expect(righe[0].feedback_blocchi!.map((b) => b.id)).toEqual(['y']);
    expect((righe[0] as { saltati?: number }).saltati).toBe(1);
  });
  it('nel carico la durata del piano si scala sulla parte fatta, quella vera vince se credibile', () => {
    const s = { durata_min: 60, apertura_min: 0 };
    expect(durataSedutaMin({ durata_reale_sec: 64, feedback_blocchi: [{ id: 'x', fatti: 1, totali: 6 }] }, s)).toBe(10);
    expect(durataSedutaMin({ durata_reale_sec: 64, feedback_blocchi: null }, s)).toBe(60);
    expect(durataSedutaMin({ durata_reale_sec: 1800, feedback_blocchi: [{ id: 'x', fatti: 1, totali: 6 }] }, s)).toBe(30);
    expect(quotaSeduta([{ id: 'a', fatti: 2, totali: 4 }, { id: 'b', saltato: true, totali: 4 }])).toBe(0.25);
  });
});

describe('sposta a domani', () => {
  it('mai sul giorno della partita, una fisica mai il giorno prima', () => {
    expect(puoPosticipare({ giorno: 6, tipo: 'tecnica' }, [{ giorno: 6 }], 6, false, [7]).ok).toBe(false);
    expect(puoPosticipare({ giorno: 4, tipo: 'fisica' }, [{ giorno: 4 }], 4, false, [6]).ok).toBe(false);
    expect(puoPosticipare({ giorno: 4, tipo: 'tecnica' }, [{ giorno: 4 }], 4, false, [6]).ok).toBe(true);
    expect(puoPosticipare({ giorno: 1, tipo: 'fisica' }, [{ giorno: 1 }], 1, false, [7])).toEqual({ ok: true, a: 2 });
  });
});

describe('dopo il resoconto', () => {
  it('dice cosa cambia', () => {
    expect(fraseDopoResoconto({ data: '2026-12-20', tipo: 'partita', rpe: 8, durata_min: 90, rpe_previsto: 9 })).toMatch(/gambe stanno al 40 %/);
    expect(fraseDopoResoconto({ data: '2026-12-20', tipo: 'partita', rpe: 2, durata_min: 0, rpe_previsto: 9 })).toMatch(/giocato poco/);
    expect(fraseDopoResoconto({ data: '2026-12-20', tipo: 'squadra', rpe: 6, durata_min: 90, rpe_previsto: 6 })).toMatch(/resta com'è/);
    expect(fraseDopoResoconto({ data: '2026-12-20', tipo: 'squadra', rpe: 9, durata_min: 90, rpe_previsto: 6 })).toMatch(/più leggeri/);
  });
});

describe('check-in con i voti dell\'ultima volta', () => {
  it('parte dall\'ultimo check-in prima di oggi; le righe del solo battito non contano', () => {
    const righe = [
      { date: '2026-12-17', physical_state: 4, sleep_hours: 6.5, recovery_quality: 5, mental_state: 6, presence_yesterday: 3 },
      { date: '2026-12-18', physical_state: 7, sleep_hours: '8.0', recovery_quality: 6, mental_state: 8, presence_yesterday: 7 },
      { date: '2026-12-19', physical_state: null, sleep_hours: null, recovery_quality: null, mental_state: null, battito_bpm: 52 },
    ];
    expect(basePrecompilata(righe, '2026-12-19')).toEqual({ date: '2026-12-18', physicalState: 7, sleepHours: 8, recoveryQuality: 6, mentalState: 8, presenceYesterday: 7, gambe: 2 });
    expect(basePrecompilata(righe.slice(2), '2026-12-19')).toBeNull();
    expect(haCheckin(righe.slice(2))).toBe(false);
    expect(haBattito(righe.slice(0, 2))).toBe(false);
    expect(haBattito(righe)).toBe(true);
  });
});

describe('cosa portare e nomi', () => {
  it('la seduta pre partita dice pallone e porta', () => {
    const c = cosaPortare([{ esercizio_id: 'vel-box-rapidita-e-tiro' }, { esercizio_id: 'ttir-tiri-in-porta-e-visione' }]);
    expect(c).toContain('un pallone');
    expect(c).toContain('una porta');
    expect(fraseCosaPortare([{ esercizio_id: 'push-2' }])).toBeNull();
  });
  it('niente «Tiro» maiuscolo a metà nome', () => {
    expect(nomeBloccoAtleta('rapidità, velocità e Tiro - pre partita')).toBe('Rapidità, velocità e tiro pre partita');
  });
});
