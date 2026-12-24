import { describe, expect, it } from 'vitest';
import { fraseDopoIlTest, fraseMiglioramento, fraseProssimo, progressiTest, progressoTest, recordRecenti, type RigaTest } from '@/lib/testProgressi';

// test-push: soglie 15 / 30 / 40 (ripetizioni) · t2-50m: 9 / 8 / 7 secondi, meno è meglio · t2-lift-squat: 1,0 / 1,3 / 1,6 × peso
const r = (test_id: string, valore: number, created_at: string, dettaglio?: Record<string, unknown>): RigaTest => ({ test_id, valore, created_at, dettaglio });

describe('progressoTest', () => {
  it('livello, quanto manca e la barra', () => {
    const p = progressoTest('test-push', [r('test-push', 22, '2026-12-10')])!;
    expect(p.livello).toBe('intermedio');
    expect(p.prossimo).toEqual({ livello: 'avanzato', soglia: 30, manca: 8 });
    expect(p.barra).toBeGreaterThan(0.4);
    expect(p.barra).toBeLessThan(0.5);
    expect(p.nuovoRecord).toBe(false); // la prima volta non è un record
    expect(p.miglioramento).toBeNull();
    expect(fraseProssimo(p, 'reps')).toBe('Ti mancano 8 ripetizioni per Avanzato');
  });

  it('nuovo record, livello salito e miglioramento', () => {
    const righe = [r('test-push', 31, '2026-12-15'), r('test-push', 26, '2026-11-20'), r('test-push', 18, '2026-10-01')];
    const p = progressoTest('test-push', righe)!;
    expect(p.nuovoRecord).toBe(true);
    expect(p.livelloSalito).toBe(true);
    expect(p.livello).toBe('avanzato');
    expect(p.miglioramento).toBe(5);
    expect(p.miglioramentoPct).toBe(19);
    expect(p.record).toBe(31);
    expect(fraseDopoIlTest(p, 'reps')).toBe('Livello Avanzato raggiunto. Nuovo record (+5 ripetizioni). Ti mancano 9 ripetizioni per PRO.');
  });

  it('nei tempi meno è meglio', () => {
    const p = progressoTest('t2-50m', [r('t2-50m', 7.9, '2026-12-15'), r('t2-50m', 8.4, '2026-11-15')])!;
    expect(p.livello).toBe('avanzato');
    expect(p.nuovoRecord).toBe(true);
    expect(p.miglioramento).toBe(0.5);
    expect(p.prossimo).toEqual({ livello: 'pro', soglia: 7, manca: 0.9 });
    expect(fraseProssimo(p, 'secondi')).toBe('0,9 s in meno per PRO');
    expect(fraseMiglioramento(p, 'secondi')).toBe("0,5 s in meno dall'ultima volta");
  });

  it('dentro l\'errore di misura non è un progresso (24/12): né record né «in meno», ma il record scritto si aggiorna', () => {
    const p = progressoTest('t2-50m', [r('t2-50m', 7.9, '2026-12-15'), r('t2-50m', 8.1, '2026-11-15')])!;
    expect(p).toMatchObject({ dentroErrore: true, nuovoRecord: false, record: 7.9 });
    expect(fraseMiglioramento(p, 'secondi')).toMatch(/Come l'ultima volta/);
    const salto = (v: number) => progressoTest('t2-broad-jump-dx', [r('t2-broad-jump-dx', v, '2026-12-15'), r('t2-broad-jump-dx', 200, '2026-11-15')])!;
    expect(salto(210).nuovoRecord).toBe(false);
    expect(salto(222).nuovoRecord).toBe(true);
    // i piegamenti non hanno un errore di misura: ogni ripetizione in più conta
    expect(progressoTest('test-push', [r('test-push', 21, '2026-12-15'), r('test-push', 20, '2026-11-15')])!.nuovoRecord).toBe(true);
  });

  it('un risultato peggiore non toglie il record e si dice piano', () => {
    const p = progressoTest('test-push', [r('test-push', 20, '2026-12-15'), r('test-push', 24, '2026-11-15')])!;
    expect(p.nuovoRecord).toBe(false);
    expect(p.record).toBe(24);
    expect(fraseMiglioramento(p, 'reps')).toBe("L'ultima volta 24 ripetizioni: conta come va nel tempo");
  });

  it('i massimali: soglia in kg dal rapporto col peso corporeo', () => {
    const p = progressoTest('t2-lift-squat', [r('t2-lift-squat', 84, '2026-12-15', { rapporto: 1.2, peso_corporeo: 70 })])!;
    expect(p.livello).toBe('intermedio');
    expect(p.prossimo?.soglia).toBe(91);
    expect(p.prossimo?.manca).toBe(7);
    // senza peso corporeo niente livello, ma il record c'è
    const q = progressoTest('t2-lift-squat', [r('t2-lift-squat', 84, '2026-12-15', { senza_peso_corporeo: true })])!;
    expect(q.livello).toBeNull();
    expect(q.record).toBe(84);
    // con il peso di adesso sì
    expect(progressoTest('t2-lift-squat', [r('t2-lift-squat', 84, '2026-12-15')], { pesoCorporeo: 70 })!.livello).toBe('intermedio');
  });

  it('i test dal video: soglie per ragazzi e ragazze, caviglia senza PRO, atterraggio senza livelli', () => {
    const dj = progressoTest('video:drop_jump', [r('video:drop_jump', 1.8, '2026-12-15')])!;
    expect(dj.livello).toBe('avanzato');
    expect(dj.dalVideo).toBe(true);
    expect(dj.prossimo).toEqual({ livello: 'pro', soglia: 2, manca: 0.2 });
    // le ragazze hanno le loro soglie
    expect(progressoTest('video:drop_jump', [r('video:drop_jump', 1.8, '2026-12-15')], { sesso: 'F' })!.livello).toBe('pro');
    const pogo = progressoTest('video:pogo', [r('video:pogo', 1.3, '2026-12-15'), r('video:pogo', 1.1, '2026-12-01')])!;
    expect(pogo.livello).toBe('avanzato');
    expect(pogo.livelloSalito).toBe(true);
    expect(fraseDopoIlTest(pogo, '')).toBe('Livello Avanzato raggiunto. Nuovo record (+0,2). Ti mancano 0,2 per PRO.');
    // caviglia: al massimo Avanzato, la scala si ferma lì
    const cav = progressoTest('video:caviglia-dx', [r('video:caviglia-dx', 48, '2026-12-15')])!;
    expect(cav.livello).toBe('avanzato');
    expect(cav.livelloMax).toBe('avanzato');
    expect(cav.prossimo).toBeNull();
    expect(cav.barra).toBe(1);
    expect(progressoTest('video:caviglia-sx', [r('video:caviglia-sx', 36, '2026-12-15')])!.prossimo).toEqual({ livello: 'avanzato', soglia: 40, manca: 4 });
    // 10 m: meno è meglio, dal primo movimento
    const acc = progressoTest('video:accelerazione', [r('video:accelerazione', 2.1, '2026-12-15'), r('video:accelerazione', 2.2, '2026-12-01')])!;
    expect(acc.livello).toBe('avanzato');
    expect(acc.miglioramento).toBe(0.1);
    expect(fraseProssimo(acc, 'secondi')).toBe('0,05 s in meno per PRO');
    expect(progressoTest('video:lanciata', [r('video:lanciata', 31, '2026-12-15')])!.livello).toBe('avanzato');
    expect(progressoTest('video:salto_una_gamba-dx', [r('video:salto_una_gamba-dx', 19, '2026-12-15')])!.livello).toBe('intermedio');
    const att = progressoTest('video:atterraggio_una_gamba-dx', [r('video:atterraggio_una_gamba-dx', 3.1, '2026-12-15'), r('video:atterraggio_una_gamba-dx', 3.6, '2026-12-01')])!;
    expect(att.livello).toBeNull();
    expect(att.nuovoRecord).toBe(true);
  });

  it('PRO è il livello più alto, i test sconosciuti non si classificano', () => {
    const p = progressoTest('test-push', [r('test-push', 45, '2026-12-15')])!;
    expect(p.livello).toBe('pro');
    expect(p.prossimo).toBeNull();
    expect(fraseProssimo(p, 'reps')).toBe('Sei al livello più alto');
    expect(progressoTest('nessuno', [r('nessuno', 3, '2026-12-15')])).toBeNull();
  });

  it('progressiTest e i record recenti', () => {
    const righe = [r('test-push', 31, '2026-12-15'), r('t2-50m', 8.0, '2026-11-01'), r('test-push', 26, '2026-11-20'), r('t2-50m', 8.2, '2026-10-01')];
    const tutti = progressiTest(righe);
    expect(Object.keys(tutti).sort()).toEqual(['t2-50m', 'test-push']);
    const recenti = recordRecenti(tutti, new Date('2026-12-17'));
    expect(recenti.map((p) => p.testId)).toEqual(['test-push']); // il 50 m è di più di 4 settimane fa
  });
});
