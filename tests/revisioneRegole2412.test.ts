import { describe, expect, it } from 'vitest';
import { contextFinto, MARCO, SCENARI, SCENARI_DIFFICILI } from '@/lib/trainingSimulazione';
import { expandPiano, fallbackPianoBlocchi, squadraFaVelocita, type ContextV2 } from '@/lib/trainingPlannerV2';
import { giorniGambeDiTroppo, qualitaTettoDelBlocco, sprintMaxSettimana } from '@/lib/trainingTetti';
import { bloccoById } from '@/lib/trainingBlocks';
import { contaContatti, limaContatti } from '@/lib/trainingVelocita';
import { alleggerisciVicinoPartita, costruisciParteBassa, PB_SERIE_ID, PB_SERIE_SHORT_ID } from '@/lib/trainingParteBassa';
import { isFaticaAlta, type PlanItem, type WeekPlan } from '@/lib/trainingEngine';
import { coinvolge } from '@/lib/doloreFasi';

/** Revisione delle regole prima della prova con i ragazzi (24/12, Ste: «sistema tutto quello che hai trovato»). */
const scenario = (id: string) => [...SCENARI, ...SCENARI_DIFFICILI].find((s) => s.id === id)!.atleta;
const filaMax = (p: WeekPlan) => giorniGambeDiTroppo(p.sedute);

describe('A. mai più di due giorni di fila con le gambe intense', () => {
  it('conta gambe, esplosiva, salti e velocità; richiamo e pre partita no', () => {
    const s = (giorno: number, id: string, qualita: string) => ({ giorno, blocchi: [{ id, qualita }] });
    expect(giorniGambeDiTroppo([s(1, 'a', 'velocita'), s(2, 'b', 'pliometria-intensiva'), s(3, 'c', 'forza-parte-bassa'), s(4, 'd', 'forza-esplosiva')])).toEqual([3, 4]);
    expect(giorniGambeDiTroppo([s(1, 'a', 'velocita'), s(2, 'b', 'forza-parte-alta'), s(3, 'c', 'forza-parte-bassa'), s(4, 'd', 'forza-esplosiva')])).toEqual([]);
    expect(giorniGambeDiTroppo([s(1, 'pb-richiamo', 'forza-parte-bassa'), s(2, 'b', 'forza-parte-bassa'), s(3, 'c', 'forza-esplosiva')])).toEqual([]);
  });
  it('la forza esplosiva entra nel tetto delle gambe, il kettlebell no', () => {
    expect(qualitaTettoDelBlocco(bloccoById('forza-esplosiva-a1')!)).toBe('gambe');
    expect(qualitaTettoDelBlocco({ ...bloccoById('forza-esplosiva-a1')!, id: 'kb-base' })).toBeNull();
  });
  it('il validatore rifiuta la terza giornata di fila', () => {
    const c = contextFinto(scenario('luca'));
    const { errors } = expandPiano({ sedute: [{ giorno: 1, blocchi: ['velocita-a1'] }, { giorno: 2, blocchi: ['pb-serie'] }, { giorno: 3, blocchi: ['pliometria-b1-short'] }] }, c);
    expect(errors.join(' ')).toMatch(/seduta del giorno 3: terzo giorno di fila/);
  });
  it('la settimana di riserva la rispetta in tutti gli scenari, e il ginocchio dolorante non fa quattro giorni di gambe', () => {
    for (const sc of [...SCENARI, ...SCENARI_DIFFICILI]) {
      const { plan } = fallbackPianoBlocchi(contextFinto(sc.atleta));
      expect(filaMax(plan), sc.id).toEqual([]);
    }
  }, 30_000);
});

describe('B. Copenhagen e Nordic nelle sedute di gambe', () => {
  const serieDi = (id: string, sedute = PB_SERIE_ID) => contextFinto(scenario(id)).blocchi.find((b) => b.id === sedute)!.items.map((it) => it.esercizio_id);
  it('Base: Copenhagen con il ginocchio appoggiato, niente Nordic; Avanzato: gamba tesa e Nordic in discesa', () => {
    expect(serieDi('marco')).toContain('lat-4');
    expect(serieDi('marco')).not.toContain('fpb-nordic');
    expect(serieDi('luca')).toEqual(expect.arrayContaining(['lat-5', 'fpb-nordic']));
    expect(serieDi('luca', PB_SERIE_SHORT_ID)).toContain('lat-5');
  });
  it('nello scarico niente Nordic', () => {
    const l = scenario('luca');
    const pb = costruisciParteBassa(l.results, { livello: 'A', attrezzatura: [], settimana: 4, pliometria: false, massimali: {}, maxPct: 70, isDeload: true });
    const ids = pb.find((b) => b.id === PB_SERIE_ID)!.items.map((it) => it.esercizio_id);
    expect(ids).toContain('lat-5'); expect(ids).not.toContain('fpb-nordic');
  });
  it('il Nordic esce a meno di 3 giorni dalla partita e il giorno dopo, anche dai blocchi di Ste', () => {
    const it0 = [{ esercizio_id: 'fpb-nordic' }, { esercizio_id: 'squat-1' }];
    expect(alleggerisciVicinoPartita(it0, 2).items).toHaveLength(1);
    expect(alleggerisciVicinoPartita(it0, 3).items).toHaveLength(2);
    expect(alleggerisciVicinoPartita(it0, 6, true).items).toHaveLength(1);
    expect(alleggerisciVicinoPartita(it0, null).items).toHaveLength(2);
  });
  it('un dolore agli adduttori ferma il Copenhagen, uno alle cosce il Nordic', () => {
    expect(coinvolge('lat-4', 'adduttori')).toBe(true);
    expect(coinvolge('fpb-nordic', 'cosce dietro')).toBe(true);
  });
});

describe('C. contatti della pliometria intensiva', () => {
  it('toglie serie dalla coda, poi ripetizioni, e si ferma al massimo', () => {
    const it0 = (serie: number, quantita: number): PlanItem => ({ esercizio_id: 'x', serie, quantita, recupero_sec: 60, schema: 'fisso' });
    const id = bloccoById('pliometria-a1')?.items.map((i) => i.esercizio_id!).find((e) => contaContatti([{ ...it0(1, 1), esercizio_id: e }]) > 0) as string;
    const items = [{ ...it0(4, 10), esercizio_id: id }, { ...it0(4, 10), esercizio_id: id }, { ...it0(4, 10), esercizio_id: id }];
    const r = limaContatti(items, 100);
    expect(contaContatti(r.items)).toBeLessThanOrEqual(100);
    expect(r.items.every((x) => x.serie >= 1)).toBe(true);
    expect(limaContatti(items, 200).tolti).toBe(0);
  });
});

describe('D. gli sprint della squadra', () => {
  it('se la squadra fa già velocità il tetto della settimana si dimezza', () => {
    expect(sprintMaxSettimana('in_season')).toBe(12);
    expect(sprintMaxSettimana('in_season', true)).toBe(6);
    const c: ContextV2 = contextFinto(MARCO);
    expect(squadraFaVelocita(c)).toBe(false);
    expect(squadraFaVelocita(contextFinto({ ...MARCO, squadra: { 2: { rpe: 7, qualita: ['velocita'] } } }))).toBe(true);
    // descritta in un giorno in cui questa settimana non ci si allena: non conta
    expect(squadraFaVelocita(contextFinto({ ...MARCO, squadra: { 5: { rpe: 7, qualita: ['velocita'] } } }))).toBe(false);
  });
});

describe('E. sonno e gambe indolenzite nel check-in', () => {
  const c = (sonno: number, gambe?: number) => ({ fisico: 7, sonno, recupero: 7, mentale: 7, gambe });
  it('una notte storta in una settimana buona non cambia la seduta; due ore di meno del solito sì', () => {
    expect(isFaticaAlta(c(5.5), { sonno: 7.5, giorni: 7 })).toBe(false);
    expect(isFaticaAlta(c(5.5), { sonno: 6.5, giorni: 7 })).toBe(true);
    expect(isFaticaAlta(c(5.5))).toBe(true);
    expect(isFaticaAlta(c(4.5), { sonno: 8, giorni: 7 })).toBe(true);
  });
  it('gambe molto indolenzite: seduta più leggera; senza il voto come prima', () => {
    expect(isFaticaAlta(c(8, 7))).toBe(true);
    expect(isFaticaAlta(c(8, 6))).toBe(false);
    expect(isFaticaAlta(c(8))).toBe(false);
  });
});
