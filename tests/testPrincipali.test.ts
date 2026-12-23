import { describe, expect, it } from 'vitest';
import { altroDellaSettimana, IDS_PRINCIPALI, principaliPerSedute, statoPrincipali, TEST_PRINCIPALI } from '@/lib/testPrincipali';
import { candidatiPartenza, guardrailResistenzaVelocita } from '@/lib/trainingRitest';
import { progressoTest } from '@/lib/testProgressi';
import { idSalvataggio, testDaIdSalvato, TEST_VIDEO } from '@/lib/testVideo';
import { testById } from '@/lib/trainingCatalog';
import { testV2ById } from '@/lib/trainingTestsV2';

const oggi = '2026-12-22'; // martedì
const tutti = ['sbarra', 'muro', 'campo'];

describe('I test principali (22/12)', () => {
  it('la lista di Ste: 13 righe, ogni id esiste', () => {
    expect(TEST_PRINCIPALI).toHaveLength(13);
    for (const id of IDS_PRINCIPALI) {
      const ok = !!testById(id) || !!testV2ById(id) || !!testDaIdSalvato(id);
      expect(ok, id).toBe(true);
    }
  });

  it('senza sbarra, muro e campo restano i test a casa', () => {
    const s = statoPrincipali([], { oggi, attrezzatura: [] }).map((p) => p.test.chiave);
    expect(s).not.toContain('pull');
    expect(s).not.toContain('muro-2tocchi');
    expect(s).not.toContain('t-test');
    expect(s).toContain('cmj');
    expect(s).toContain('drop-jump');
  });

  it('mai, da rifare dopo 4 settimane, fatto', () => {
    const r = [
      { test_id: 'test-push', created_at: '2026-12-01T10:00:00Z' },
      { test_id: 'test-squat', created_at: '2026-11-20T10:00:00Z' },
      { test_id: 'test-fascia-eq-dx', created_at: '2026-12-10T10:00:00Z' }, // manca il sinistro
    ];
    const s = Object.fromEntries(statoPrincipali(r, { oggi, attrezzatura: tutti }).map((p) => [p.test.chiave, p.stato]));
    expect(s.push).toBe('fatto');
    expect(s.squat).toBe('da_rifare');
    expect(s.equilibrio).toBe('mai');
    expect(s.bridge).toBe('mai');
  });

  it('l\'accelerazione è fatta anche senza i 20 m', () => {
    const s = statoPrincipali([{ test_id: 'video:accelerazione', created_at: '2026-12-20T10:00:00Z' }], { oggi, attrezzatura: tutti });
    expect(s.find((p) => p.test.chiave === 'accelerazione')?.stato).toBe('fatto');
  });

  it('nelle sedute: forza, salto in lungo e T-test mai fatti', () => {
    const ids = principaliPerSedute([{ test_id: 'test-push', created_at: '2026-12-01' }], { oggi, attrezzatura: tutti });
    expect(ids).toEqual(['test-pull', 'test-squat', 'test-bridge', 't2-broad-jump', 't2-t-sprint']);
  });

  it('il T-test entra nelle sedute anche in season, il 50 m no', () => {
    const c = candidatiPartenza([], ['t2-t-sprint', 't2-50m'], { campo: true, fase: 'in_season' });
    expect(c.campo.map((x) => x.id)).toEqual(['t2-t-sprint']);
  });

  it('wall sit e ankle jump entrano anche senza il campo', () => {
    const c = candidatiPartenza([], ['t2-wall-sit', 't2-ankle-jump', 't2-broad-jump'], { campo: false, fase: 'off_season' });
    expect(c.campo.map((x) => x.id)).toEqual(['t2-wall-sit', 't2-ankle-jump']);
  });

  it('l\'altro test della settimana entra anche se fatto tempo fa', () => {
    const r = [{ test_id: 'test-core', valore: 30, livello_calcolato: 'base', punteggio_calcolato: 0, created_at: '2026-10-01' }];
    expect(candidatiPartenza(r, ['test-core'], { campo: false }).forza).toHaveLength(0);
    expect(candidatiPartenza(r, ['test-core'], { campo: false, ancheFatti: new Set(['test-core']) }).forza).toHaveLength(1);
  });
});

describe('Gli altri test, uno a settimana', () => {
  it('il primo mai fatto, poi quello fatto da più tempo', () => {
    expect(altroDellaSettimana([], { oggi, attrezzatura: [] })?.id).toBe('test-core');
    const r = ['test-core', 'test-affondi', 'test-rdl', 'test-lombari', 'test-pall-testa', 'test-piramide', 'test-fascia-towel-fatica', 't2-wall-sit', 't2-ankle-jump', 'video:pogo', 'video:salto_una_gamba-dx', 'video:atterraggio_una_gamba-dx', 'video:caviglia-dx']
      .map((test_id, i) => ({ test_id, created_at: `2026-11-${String(10 + i).padStart(2, '0')}` }));
    r[2].created_at = '2026-09-01'; // test-rdl il più vecchio
    expect(altroDellaSettimana(r, { oggi, attrezzatura: [] })?.id).toBe('test-rdl');
  });

  it('uno solo a settimana', () => {
    expect(altroDellaSettimana([{ test_id: 'test-core', created_at: '2026-12-21T09:00:00Z' }], { oggi, attrezzatura: [] })).toBeNull();
    // un principale questa settimana non conta
    expect(altroDellaSettimana([{ test_id: 'test-push', created_at: '2026-12-21' }], { oggi, attrezzatura: [] })).not.toBeNull();
  });

  it('a casa: fino a 10 minuti, niente campo; in season niente resistenza', () => {
    const casa = altroDellaSettimana([], { oggi, attrezzatura: tutti, dove: 'casa' });
    expect(casa?.dove).toBe('casa');
    const fatti = ['test-core', 'test-affondi', 'test-rdl', 'test-lombari', 'test-pall-testa', 'test-piramide', 'test-muro', 'test-fascia-towel-fatica', 't2-wall-sit', 't2-ankle-jump', 'video:pogo', 'video:salto_una_gamba-dx', 'video:atterraggio_una_gamba-dx', 'video:caviglia-dx', 't2-broad-jump-dx', 't2-tiri-traversa-forte', 't2-passaggi-palo-forte']
      .map((test_id) => ({ test_id, created_at: '2026-12-01' }));
    expect(altroDellaSettimana(fatti, { oggi, attrezzatura: tutti, fase: 'in_season' })).toBeNull();
    expect(altroDellaSettimana(fatti, { oggi, attrezzatura: tutti, fase: 'off_season' })?.id).toBe('video:lanciata');
  });

  it('nella seduta solo quelli che ci stanno', () => {
    const r = ['test-core', 'test-affondi', 'test-rdl', 'test-lombari'].map((test_id) => ({ test_id, created_at: '2026-12-01' }));
    expect(altroDellaSettimana(r, { oggi, attrezzatura: [], dove: 'seduta' })?.id).toBe('t2-wall-sit');
  });
});

describe('Velocità corta e test nuovi dal video', () => {
  const base = { gruppo: 'velocita' as const, obiettivi: ['gambe'], fase: 'in_season' as const, checkin: { fisico: 8, recupero: 8 }, giorniSquadra: 4, giorniAllaPartita: 4, giorniDallaPartita: 3, isDeload: false, painHold: false };
  it('il T-test in season senza l\'obiettivo velocità e con 4 allenamenti di squadra', () => {
    expect(guardrailResistenzaVelocita(base).ok).toBe(false);
    expect(guardrailResistenzaVelocita({ ...base, corto: true }).ok).toBe(true);
    expect(guardrailResistenzaVelocita({ ...base, corto: true, checkin: { fisico: 5, recupero: 8 } }).ok).toBe(false);
  });

  it('CMJ nell\'elenco, i 20 m nascosti', () => {
    expect(TEST_VIDEO.find((t) => t.id === 'cmj')?.salto).toBe('salto_fermo');
    expect(TEST_VIDEO.find((t) => t.id === 'sprint_20')?.nascosto).toBe(true);
    expect(testDaIdSalvato(idSalvataggio('sprint_20', null))?.test.id).toBe('sprint_20');
  });

  it('livelli del CMJ e dei 20 m', () => {
    const cmj = progressoTest('video:cmj', [{ test_id: 'video:cmj', valore: 37 }], { sesso: 'M' });
    expect(cmj?.livello).toBe('avanzato');
    const v20 = progressoTest('video:sprint_20', [{ test_id: 'video:sprint_20', valore: 3.4 }], { sesso: 'M' });
    expect(v20?.livello).toBe('intermedio');
    expect(progressoTest('video:sprint_20', [{ test_id: 'video:sprint_20', valore: 3.4 }], { sesso: 'F' })?.livello).toBe('pro');
  });
});
