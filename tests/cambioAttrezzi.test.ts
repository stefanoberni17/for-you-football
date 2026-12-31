import { describe, expect, it } from 'vitest';
import { cambiaAttrezzi, CASA_LEGGERA_ID, siFaCon } from '@/lib/cambioAttrezzi';
import { attrezziValidi, fraseAttrezzi, sedutaOriginale } from '@/lib/attrezziOggi';
import { contextFinto, DAVIDE, SCENARI, type Atleta } from '@/lib/trainingSimulazione';
import { generaPianoV2 } from '@/lib/trainingPlannerV2';
import { pianoSettimanaBlocco } from '@/lib/trainingBlocco';
import type { WeekPlan } from '@/lib/trainingEngine';

// Il lettore vero (`loadContextV2`) fa lo stesso: gli attrezzi di oggi al posto del setup, e la sbarra solo se c'è
const conAttrezzi = (a: Atleta, attrezzatura: string[]) => { const c = contextFinto({ ...a, attrezzatura }); c.base.hasSbarra = attrezzatura.includes('sbarra'); return c; };
const piano = async (id: string) => { const sc = SCENARI.find((x) => x.id === id)!; return { sc, plan: (await generaPianoV2(contextFinto(sc.atleta), undefined, {}, { senzaClaude: true })).plan }; };

describe('una seduta con gli attrezzi di oggi (Ste, 31/12)', () => {
  it('ogni seduta di ogni ragazzo finto trova una versione, e nessun esercizio chiede quello che non ha', async () => {
    for (const sc of SCENARI) {
      const { plan } = await generaPianoV2(contextFinto(sc.atleta), undefined, {}, { senzaClaude: true });
      for (const s of plan.sedute) for (const att of [[], ['manubri'], ['kettlebell', 'sbarra']]) {
        const e = cambiaAttrezzi(conAttrezzi(sc.atleta, att), plan, s.giorno, sc.atleta.attrezzatura);
        expect(e.seduta, `${sc.id} ${s.giorno} [${att}] ${e.violazioni}`).not.toBeNull();
        expect(e.seduta!.items.filter((it) => !siFaCon(it, att)).map((it) => it.esercizio_id)).toEqual([]);
        expect(e.seduta!.giorno).toBe(s.giorno);
        expect(e.seduta!.durata_min).toBeLessThanOrEqual(Math.max(30, s.durata_min + 5));
      }
    }
  }, 30_000);

  it('dalla palestra a casa: le gambe restano gambe, con i manubri o senza niente', async () => {
    const { plan } = await piano('davide');
    const s = plan.sedute.find((x) => x.items.some((it) => ['fpb-squat', 'fpb-stacco-rumeno', 'fpb-stacco-da-terra-con-bilanciere'].includes(it.esercizio_id)))!;
    expect(s).toBeTruthy();
    for (const att of [['manubri'], []]) {
      const e = cambiaAttrezzi(conAttrezzi(DAVIDE, att), plan, s.giorno, DAVIDE.attrezzatura);
      expect(e.seduta!.blocchi!.some((b) => b.qualita === 'forza-parte-bassa')).toBe(true);
      expect(e.righe.length).toBeGreaterThan(0);
      expect(e.seduta!.items.some((it) => (it.carico_kg ?? 0) > 0)).toBe(att.length > 0);
    }
  });

  it('se con quello che ha si fa già, non cambia niente', async () => {
    const { plan } = await piano('davide');
    const s = plan.sedute[0];
    const e = cambiaAttrezzi(conAttrezzi(DAVIDE, DAVIDE.attrezzatura), plan, s.giorno, DAVIDE.attrezzatura);
    expect(e.invariata).toBe(true); expect(e.seduta).toEqual(s);
  });

  it('il giorno prima della partita senza campo: una leggera a casa, mai forza', async () => {
    const { sc, plan } = await piano('marco');
    const e = cambiaAttrezzi(conAttrezzi(sc.atleta, []), plan, 5, sc.atleta.attrezzatura);
    expect(e.seduta!.blocchi!.map((b) => b.id)).toEqual([CASA_LEGGERA_ID]);
    expect(e.seduta!.tipo).toBe('fascia');
  });

  it('si torna indietro, e la settimana dopo riparte dalla seduta di prima', async () => {
    const { plan } = await piano('davide');
    const s = plan.sedute.find((x) => x.tipo === 'fisica')!;
    const a = cambiaAttrezzi(conAttrezzi(DAVIDE, []), plan, s.giorno, DAVIDE.attrezzatura).seduta!;
    const cambiato: WeekPlan = { ...plan, sedute: plan.sedute.map((x) => (x.giorno === s.giorno ? a : x)) };
    expect(sedutaOriginale(a).items).toEqual(s.items);
    // un secondo cambio riparte dall'originale, non dalla versione di casa
    const b = cambiaAttrezzi(conAttrezzi(DAVIDE, DAVIDE.attrezzatura), cambiato, s.giorno, DAVIDE.attrezzatura);
    expect(b.invariata).toBe(true); expect(b.seduta!.items).toEqual(s.items);
    expect(pianoSettimanaBlocco(cambiato, 2, '2026-01-05').sedute.find((x) => x.giorno === s.giorno)!.items.map((i) => i.esercizio_id)).toEqual(s.items.map((i) => i.esercizio_id));
    // spostata al giorno dopo: l'originale segue il giorno nuovo
    expect(sedutaOriginale({ ...a, giorno: 6 }).giorno).toBe(6);
  });

  it('i testi', () => {
    expect(attrezziValidi(['manubri', 'razzo'])).toEqual(['manubri']);
    expect(attrezziValidi('manubri')).toBeNull();
    expect(fraseAttrezzi([])).toBe('solo corpo libero');
    expect(fraseAttrezzi(['manubri', 'sbarra'])).toBe('manubri e sbarra');
  });
});
