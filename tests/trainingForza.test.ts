import { describe, expect, it } from 'vitest';
import { costruisciForza, pesoPesante, doseDellaSeduta, faseDelGiro, unaMassimale, tagliaPerTempo, durataForza, alleggerisciForza, prontiPerLeMassimali, type FaseGiro, type OpzioniForza } from '@/lib/trainingForza';
import { aggiornaMassimale, pesiAttuali, massimaliAggiornati, massimoDallaSerie, pesoEsistente, pesoPerRipetizioni, scaleAggiornate } from '@/lib/massimaleStimato';
import { adattaItems } from '@/lib/trainingProgressione';
import { expandBlocco } from '@/lib/trainingBlocks';
import { accorciaSeduta } from '@/lib/sedutaCorta';
import { versioneLeggera } from '@/lib/letturaSedute';
import { expandPiano, generaPianoV2, forzaRegola, validateCtxFor } from '@/lib/trainingPlannerV2';
import { validatePlan, type TestResultRow } from '@/lib/trainingEngine';
import { contextFinto, LUCA, MARCO } from '@/lib/trainingSimulazione';

/** La seduta di forza a giri, il giro di 4 settimane e il massimale che si aggiorna da solo (Ste, 27-29/12). */
const R = (o: Record<string, number>): TestResultRow[] => Object.entries(o).map(([test_id, valore]) => ({ test_id, valore, livello_calcolato: 'pro', punteggio_calcolato: 80 }));
const base: Omit<OpzioniForza, 'fase'> = {
  results: R({ 'skill:push-8': 8, 'skill:push-7': 14, 'test-push': 70, 'skill:pull-8': 6, 'skill:pull-7': 10, 'test-pull': 12, 'test-squat': 40, 'skill:squat-5': 6, 'test-bridge': 30, 'skill:bridge-5': 10, 'test-rdl': 25, 'test-affondi': 20 }),
  massimali: { 'fpb-squat': 100, 'fpa-panca-piana-con-bilanciere': 70 }, pronti: new Set(['fpb-squat', 'fpa-panca-piana-con-bilanciere']), repsMax: {},
  attrezzatura: ['palestra', 'campo', 'sbarra'], hasSbarra: true, livelloAlta: 'PRO', livelloBassa: 'A', settimana: 0, ritestB: false, sporchi: new Set(),
};
const fo = (fase: FaseGiro, o: Partial<OpzioniForza> = {}, id = 'fo-a') => costruisciForza({ ...base, ...o, fase }).find((b) => b.id === id)!;
const di = (b: { items: { esercizio_id: string | null; ruolo?: string }[] }, id: string, ruolo: string) => b.items.filter((i) => i.esercizio_id === id && i.ruolo === ruolo) as unknown as { carico_kg?: number; quantita: number; serie: number; test?: { tipo: string } }[];

describe('il giro di 4 settimane', () => {
  it('spinta, spinta, scarico, ri-test: i numeri dell\'esempio con lo squat da 100 kg', () => {
    expect(di(fo('spinta1'), 'fpb-squat', 'massimale').map((i) => [i.quantita, i.carico_kg])).toEqual([[3, 90], [3, 90]]); // peso con cui ne farebbe 4: ne fa 3, una in tasca
    expect(di(fo('spinta2'), 'fpb-squat', 'massimale').map((i) => [i.quantita, i.carico_kg])).toEqual([[3, 90], [3, 90]]);
    expect(di(fo('scarico'), 'fpb-squat', 'massimale').map((i) => [i.quantita, i.carico_kg])).toEqual([[3, 80]]);
    expect(di(fo('scarico'), 'fpb-squat', 'tecnica').map((i) => [i.serie, i.quantita, i.carico_kg])).toEqual([[2, 5, 60]]);
    expect(di(fo('ritest'), 'fpb-squat', 'test')[0].test?.tipo).toBe('lift');
    for (const f of ['scarico', 'ritest'] as const) expect(fo(f).items.some((i) => i.ruolo === 'volume')).toBe(false);
  });
  it('nel ri-test metà dei core: con la seduta A in prova la B fa le massimali, e al giro dopo il contrario', () => {
    expect(fo('ritest').items.some((i) => i.ruolo === 'test')).toBe(true);
    expect(fo('ritest', { ritestB: true }).items.some((i) => i.ruolo === 'test')).toBe(false);
    expect(fo('ritest', { ritestB: true }).items.some((i) => i.ruolo === 'massimale')).toBe(true);
    const b = { massimali: { 'fpb-stacco-da-terra-con-bilanciere': 120 }, pronti: new Set(['fpb-stacco-da-terra-con-bilanciere']) };
    expect(fo('ritest', { ritestB: true, ...b }, 'fo-b').items.some((i) => i.ruolo === 'test')).toBe(true);
  });
  it('la settimana del giro: i dati decidono lo scarico, il ri-test è la prima dopo, chi è stanco niente massimali piene', () => {
    const f = (settimana: number, isDeload = false, s: number | null = null, stanco = false) => faseDelGiro({ settimana, isDeload, settimaneDalloScarico: s, stanco });
    expect([1, 2, 3].map((n) => f(n))).toEqual(['spinta1', 'spinta1', 'spinta2']);
    expect(f(4, true)).toBe('scarico');
    expect([5, 6, 7].map((n) => f(n, false, n - 4))).toEqual(['ritest', 'spinta1', 'spinta2']);
    expect(f(9)).toBe('ritest');
    expect(f(6, false, 2, true)).toBe('calma');
    expect(di(fo('calma'), 'fpb-squat', 'massimale')).toHaveLength(1);
  });
});

describe('chi e con cosa', () => {
  it('squat e stacco mai nella stessa seduta', () => {
    const ids = (b: { items: { esercizio_id: string | null }[] }) => b.items.map((i) => i.esercizio_id);
    expect(ids(fo('spinta1'))).toContain('fpb-squat'); expect(ids(fo('spinta1'))).not.toContain('fpb-stacco-da-terra-con-bilanciere');
    expect(ids(fo('spinta1', {}, 'fo-b'))).toContain('fpb-stacco-da-terra-con-bilanciere');
  });
  it('un esercizio che non conosce, o che non gli viene pulito: tre serie uguali, niente massimali', () => {
    const nuovo = fo('spinta2', { pronti: new Set() });
    expect(di(nuovo, 'fpb-squat', 'lavoro')).toHaveLength(3); expect(di(nuovo, 'fpb-squat', 'massimale')).toHaveLength(0);
    expect(di(fo('spinta2', { sporchi: new Set(['fpb-squat']) }), 'fpb-squat', 'tecnica')).toHaveLength(3);
    expect(prontiPerLeMassimali({ testFatti: ['a'], massimali: { b: 1, c: 1 }, esperienza: false, settimanePerEsercizio: new Map([['b', 4], ['c', 2]]) })).toEqual(new Set(['a', 'b']));
  });
  it('a corpo libero si muovono ripetizioni e gradino, non i chili (il caso di Ste: massimo 8 di One-Arm Decline)', () => {
    const b = fo('spinta2', { attrezzatura: ['sbarra'] });
    expect(di(b, 'push-8', 'massimale').map((i) => i.quantita)).toEqual([6, 6]);
    expect(di(b, 'push-7', 'volume').map((i) => [i.serie, i.quantita])).toEqual([[2, 10]]);
    // con 6 di massimo ne fa meno; con 12 di massimo sul gradino sotto e uno sopra ancora da provare, la massimale è quello sopra (stimato 7, come nel caso vero)
    expect(di(fo('spinta2', { attrezzatura: ['sbarra'], results: R({ 'test-push': 70, 'skill:push-8': 6, 'skill:push-7': 14, 'test-squat': 40, 'test-bridge': 30 }) }), 'push-8', 'massimale')[0].quantita).toBe(5);
    expect(di(fo('spinta2', { attrezzatura: ['sbarra'], results: R({ 'test-push': 70, 'skill:push-7': 14, 'test-squat': 40, 'test-bridge': 30 }) }), 'push-8', 'massimale')[0].quantita).toBe(6);
  });
  it('senza test né attrezzi: serie di lavoro, nessuna massimale', () => {
    const b = fo('spinta1', { results: R({ 'test-push': 12, 'test-squat': 18, 'test-bridge': 15 }), attrezzatura: [], hasSbarra: false, livelloAlta: 'B', livelloBassa: 'B', massimali: {}, pronti: new Set() });
    expect(b.items.some((i) => i.ruolo === 'massimale' || i.ruolo === 'test')).toBe(false);
    expect(b.items.some((i) => i.ruolo === 'potenza')).toBe(true);
  });
});

describe('cosa si toglie', () => {
  const items = fo('spinta2').items;
  it('con meno tempo: prima il giro leggero, poi un contorno e il volume; ripetizioni e chili non si toccano', () => {
    const c = tagliaPerTempo(items, 45);
    expect(durataForza(c)).toBeLessThanOrEqual(45);
    expect(c.some((i) => i.ruolo === 'leggera')).toBe(false);
    expect(c.filter((i) => i.ruolo === 'massimale').length).toBe(items.filter((i) => i.ruolo === 'massimale').length);
    for (const i of c) expect(items).toContain(i);
  });
  it('la seduta corta di oggi e la versione leggera usano i ruoli', () => {
    const plan = { durata_min: 56, blocchi: [{ id: 'fo-a', nome: 'x', qualita: 'forza-parte-bassa' as const, durataMin: 56 }], items: expandBlocco(fo('spinta2')) };
    const c = accorciaSeduta(plan, 30)!;
    expect(c.items.some((i) => i.ruolo === 'volume' || i.ruolo === 'leggera')).toBe(false);
    expect(c.items.some((i) => i.ruolo === 'massimale')).toBe(true);
    const l = versioneLeggera(plan.items);
    expect(l.filter((i) => i.esercizio_id === 'fpb-squat' && i.ruolo === 'massimale')).toHaveLength(1);
    expect(l.some((i) => i.ruolo === 'volume')).toBe(false);
  });
  it('una massimale sola, e con un dolore il test diventa una serie normale', () => {
    expect(unaMassimale(items).filter((i) => i.ruolo === 'massimale')).toHaveLength(3);
    const t = alleggerisciForza(expandBlocco(fo('ritest')));
    expect(t.some((i) => i.ruolo === 'test' || i.test_in_seduta)).toBe(false);
  });
  it('la dose dai log non cambia le serie della seduta', () => {
    const its = expandBlocco(fo('spinta2'));
    const out = adattaItems(its, { storico: [], squilibri: null, results: base.results });
    its.forEach((it, i) => { if (doseDellaSeduta(it)) expect(out[i]).toEqual(it); });
  });
});

describe('il massimale si aggiorna dalle sedute', () => {
  const log = (key: string, giorno: string, kg: number | null, reps: number, rpe: number | null, id = 'fpb-squat', esecuzione: 'ok' | 'non_riesco' = 'ok') =>
    ({ session_key: key, esercizio_id: id, unita: 'reps', quantita_prevista: reps, quantita_fatta: null, carico_previsto_kg: kg, carico_fatto_kg: null, rpe, esecuzione, created_at: `${giorno}T10:00:00Z` });
  const test = { valore: 100, data: '2026-12-01T10:00:00Z' };
  it('92,5 × 3 con voto 8 dopo un test da 100: 104 stimati, e la volta dopo il peso è già più alto', () => {
    const m = aggiornaMassimale(test, [log('a', '2026-12-10', 92.5, 3, 8)])!;
    expect(Math.round(m.valore)).toBe(104); expect(m.da).toBe('sedute');
    expect(pesoEsistente(pesoPerRipetizioni(m.valore, 3), 'bilanciere')).toBe(95);
  });
  it('sale al massimo del 10 % a seduta, scende solo con due sedute di fila più basse', () => {
    expect(aggiornaMassimale(test, [log('a', '2026-12-10', 150, 5, 5)])!.valore).toBeCloseTo(110);
    expect(aggiornaMassimale(test, [log('a', '2026-12-10', 70, 3, 9)])!.valore).toBe(100);
    expect(aggiornaMassimale(test, [log('a', '2026-12-10', 80, 3, 9), log('b', '2026-12-17', 82, 3, 9)])!.valore).toBeLessThan(92);
  });
  it('lo scarico e le serie comode non abbassano la stima', () => {
    expect(aggiornaMassimale(test, [log('a', '2026-12-10', 80, 3, 5), log('b', '2026-12-17', 80, 3, 6), log('c', '2026-12-24', 60, 5, null)])!.valore).toBe(100);
  });
  it('non contano le sedute prima del test, i «non riesco», le serie lunghe', () => {
    expect(aggiornaMassimale(test, [log('a', '2026-11-20', 120, 5, 5)])!.da).toBe('test');
    expect(massimoDallaSerie(log('a', '2026-12-10', 90, 3, 8, 'fpb-squat', 'non_riesco'))).toBeNull();
    expect(massimoDallaSerie(log('a', '2026-12-10', 40, 15, 8))).toBeNull();
    expect(massimaliAggiornati({}, [log('a', '2026-12-10', 60, 6, 7)])['fpb-squat'].da).toBe('sedute');
  });
  it('a corpo libero il massimo di ripetizioni: 5 con voto 7 dopo un test da 7 = 8, e il test vero resta', () => {
    const r = [{ ...R({ 'skill:push-8': 7 })[0], created_at: '2026-11-11T08:00:00Z' }];
    const agg = scaleAggiornate(r, [log('a', '2026-12-29', null, 5, 7, 'push-8')]);
    expect(agg[0]).toMatchObject({ test_id: 'skill:push-8', valore: 8 }); expect(r[0].valore).toBe(7);
  });
});

describe('nel piano', () => {
  const errori = (c: ReturnType<typeof contextFinto>, sedute: { giorno: number; blocchi: string[] }[]) => { const { plan, errors } = expandPiano({ sedute }, c); return [...errors, ...validatePlan(plan, validateCtxFor(c))]; };
  it('in stagione con più sedute parte alta e gambe si dividono; le gambe pesanti fino a 3 giorni prima, con una massimale sola', () => {
    const c = contextFinto(MARCO); // partita sabato
    expect(c.forza?.intera).toBe(false);
    expect(c.blocchi.find((b) => b.id === 'pb-serie')?.famiglia).toBe('Seduta di forza');
    const vicino = (g: number) => errori(c, [{ giorno: g, blocchi: ['pb-serie'] }]).filter((e) => /gambe pesanti|le gambe mai/.test(e)).length;
    expect(vicino(2)).toBe(0); expect(vicino(3)).toBe(0); expect(vicino(4)).toBeGreaterThan(0);
    const mass = (g: number) => expandPiano({ sedute: [{ giorno: g, blocchi: ['pb-serie'] }] }, c).plan.sedute[0].items.filter((i) => i.ruolo === 'massimale' || i.ruolo === 'volume').length;
    expect(mass(3)).toBeLessThanOrEqual(1);
  });
  it('fuori stagione tutto il corpo, A e B, mai in giorni attaccati', () => {
    const c = contextFinto({ ...LUCA, focusSetup: ['gambe', 'parte_alta'] });
    expect(c.forza?.intera).toBe(true);
    expect(c.blocchi.filter((b) => b.id.startsWith('fo-')).map((b) => b.id)).toEqual(['fo-a', 'fo-b']);
    expect(errori(c, [{ giorno: 1, blocchi: ['fo-a'] }, { giorno: 2, blocchi: ['fo-b'] }]).some((e) => /accanto/.test(e))).toBe(true);
    expect(errori(c, [{ giorno: 1, blocchi: ['fo-a'] }, { giorno: 3, blocchi: ['fo-b'] }]).some((e) => /accanto|già nella settimana/.test(e))).toBe(false);
    expect(errori(c, [{ giorno: 1, blocchi: ['fo-a'] }, { giorno: 4, blocchi: ['fo-a'] }]).some((e) => /già nella settimana/.test(e))).toBe(true);
  });
  it('il piano di riserva la usa, passa dal validatore e il prompt la spiega', async () => {
    const c = contextFinto({ ...LUCA, focusSetup: ['gambe', 'parte_alta'] });
    const e = await generaPianoV2(c, undefined, {}, { senzaClaude: true });
    expect(e.plan.violazioni ?? []).toEqual([]);
    const ids = e.plan.sedute.flatMap((s) => (s.blocchi ?? []).map((b) => b.id));
    expect(ids).toContain('fo-a'); expect(ids).toContain('fo-b');
    expect(forzaRegola(c)).toMatch(/LA SEDUTA DI FORZA/);
  });
});

describe('come si sale (Ste, 29/12): da 3-4 a 6-7 ripetizioni, poi peso nuovo', () => {
  const kgDa = (reps: number, kg: number) => kg / (1.0278 - 0.0278 * reps); // il massimale di chi ne fa `reps` con `kg`
  it('il peso resta finché non ne fa 7, poi sale e si riparte da 3-4', () => {
    for (const r of [3, 4, 5, 6]) expect(pesoPesante(kgDa(r, 90), 'bilanciere', { attuale: 90 }).kg).toBe(90);
    const su = pesoPesante(kgDa(7, 90), 'bilanciere', { attuale: 90 });
    expect(su.kg).toBeGreaterThan(90); expect(Math.floor(su.max)).toBeGreaterThanOrEqual(3); expect(Math.floor(su.max)).toBeLessThanOrEqual(4);
  });
  it('se con quel peso non ne fa più nemmeno 3 si scende', () => { expect(pesoPesante(kgDa(2, 90), 'bilanciere', { attuale: 90 }).kg).toBeLessThan(90); });
  it('con i kettlebell si passa al peso dopo appena ne regge 3, e su una gamba le ripetizioni sono le stesse (31/12)', () => {
    expect(pesoPesante(kgDa(9, 16), 'kettlebell', { attuale: 16 }).kg).toBe(16); // con 20 ne farebbe 2
    expect(pesoPesante(kgDa(10, 16), 'kettlebell', { attuale: 16 }).kg).toBe(20);
    expect(pesoPesante(kgDa(5, 20), 'manubrio', { attuale: 20, unLato: true }).kg).toBe(20);
    expect(pesoPesante(kgDa(7, 20), 'manubrio', { attuale: 20, unLato: true }).kg).toBeGreaterThan(20);
  });
  it('mai oltre il peso più alto che ha', () => { expect(pesoPesante(60, 'manubrio', { attuale: 20, alto: 22 }).kg).toBe(22); });
});

describe('a casa: manubri, kettlebell, palla medica (Ste, 29/12)', () => {
  const casa = (attrezzatura: string[], o: Partial<OpzioniForza> = {}) => ({ attrezzatura, hasSbarra: false, livelloAlta: 'A' as const, massimali: {}, pronti: new Set<string>(), ...o });
  const ids = (b: { items: { esercizio_id: string | null }[] }) => b.items.map((i) => i.esercizio_id);
  it('con i manubri: su una gamba, floor press, rematore a un braccio; niente bilanciere', () => {
    const a = fo('spinta1', casa(['manubri'])), b = fo('spinta1', casa(['manubri']), 'fo-b');
    expect(ids(a)).toEqual(expect.arrayContaining(['fpb-squat-bulgaro', 'fpa-floor-press-manubri', 'fpa-rematore-un-braccio-manubrio']));
    expect(ids(b)).toEqual(expect.arrayContaining(['fpb-rdl-una-gamba-manubri', 'fpa-overhead-press-con-manubri-in-piedi']));
    for (const x of [a, b]) expect(x.attrezzatura).not.toContain('palestra');
  });
  it('la palla medica dà slam e lanci; con il kettlebell la palla va sulla parte alta e lo squat jump resta sulle gambe', () => {
    const pot = (b: { items: { esercizio_id: string | null; ruolo?: string }[] }) => b.items.find((i) => i.ruolo === 'potenza')!.esercizio_id!;
    const giri = [0, 1, 2, 3, 4, 5].map((settimana) => ({ settimana }));
    expect(new Set(giri.map((g) => pot(fo('spinta1', { ...casa(['palla medica']), ...g })))).size).toBe(3);
    for (const g of giri) expect(pot(fo('spinta1', { ...casa(['kettlebell', 'palla medica']), ...g }, 'pa-serie'))).toContain('medicine-ball');
    expect(giri.map((g) => pot(fo('spinta1', { ...casa(['kettlebell']), ...g }, 'pb-serie')))).toContain('plioi-squat-jump-kettlebell');
    for (const g of giri) for (const f of ['scarico', 'calma'] as const) expect(pot(fo(f, { ...casa(['kettlebell']), ...g }, 'pb-serie'))).not.toBe('plioi-squat-jump-kettlebell');
  });
  it('se il suo peso più alto è troppo leggero passa al corpo libero, mai 15-20 ripetizioni', () => {
    const o = casa(['manubri'], { massimali: { 'fpb-squat-bulgaro': 40 }, pronti: new Set(['fpb-squat-bulgaro']), pesi: { manubrio: 10 } });
    expect(ids(fo('spinta2', o))).not.toContain('fpb-squat-bulgaro');
    const giusto = fo('spinta2', { ...o, pesi: { manubrio: 28 } });
    for (const i of di(giusto, 'fpb-squat-bulgaro', 'massimale')) { expect(i.carico_kg).toBe(28); expect(i.quantita).toBeLessThanOrEqual(8); }
  });
  it('senza sbarra il rematore non esce due volte nella stessa seduta di parte alta', () => {
    for (const settimana of [0, 1]) { const b = fo('spinta1', { ...casa(['kettlebell']), settimana }, 'pa-serie'); expect(b.items.filter((i) => i.esercizio_id === 'fpa-gorilla-row' && i.giro === 'Primo giro')).toHaveLength(1); }
  });
  it('prima il peso, poi le ripetizioni: sempre facile, in dieci settimane il kettlebell sale di almeno due pesi', () => {
    const logs: Parameters<typeof massimaliAggiornati>[1] = []; let kg = 0; const visti: number[] = [];
    for (let w = 1; w <= 10; w++) {
      const M = massimaliAggiornati({}, logs)['fpa-gorilla-row']?.valore;
      const b = fo(w % 2 ? 'spinta1' : 'spinta2', casa(['kettlebell'], { massimali: M ? { 'fpa-gorilla-row': M } : {}, pronti: new Set(w > 4 ? ['fpa-gorilla-row'] : []), pesoAttuale: pesiAttuali(logs) }));
      const mio = expandBlocco(b).filter((i) => i.esercizio_id === 'fpa-gorilla-row' && i.ruolo !== 'avvicinamento');
      kg = Math.max(...mio.map((i) => i.carico_kg ?? 0)); visti.push(kg);
      (logs as unknown[]).push(...mio.map((i) => ({ session_key: `w${w}`, esercizio_id: i.esercizio_id, unita: 'reps', quantita_prevista: i.quantita, quantita_fatta: null, carico_previsto_kg: i.carico_kg ?? null, carico_fatto_kg: null, rpe: 4, esecuzione: 'ok', created_at: `2026-0${w < 10 ? 1 : 2}-${String(10 + w)}T10:00:00Z` })));
    }
    expect(kg).toBeGreaterThanOrEqual(visti[0] + 8);
  });
});
