import { describe, expect, it } from 'vitest';
import { giornoOkPerTestCampo, velocitaVicinoPartita } from '@/lib/trainingRitest';

// Ste, 21/12: «non far fare i test velocità il giorno prima o nei 2 giorni dopo partita se ha giocato il ragazzo,
// al massimo quelli fino a 30 mt va bene prima». Partita la domenica (7).
const DOMENICA = [7];

describe('test di velocità vicino alla partita (21/12)', () => {
  it('il giorno della partita e quello prima niente, anche i corti', () => {
    for (const id of ['t2-50m', 't2-t-sprint', 'video:accelerazione', 'video:lanciata']) {
      expect(velocitaVicinoPartita(id, 7, DOMENICA)).toMatch(/oggi c'è la partita/);
      expect(velocitaVicinoPartita(id, 6, DOMENICA)).toMatch(/domani/);
    }
  });
  it('due giorni prima solo fino a 30 m: accelerazione e T-sprint sì, 50 m e lanciata no', () => {
    expect(velocitaVicinoPartita('video:accelerazione', 5, DOMENICA)).toBeNull();
    expect(velocitaVicinoPartita('t2-t-sprint', 5, DOMENICA)).toBeNull();
    expect(velocitaVicinoPartita('t2-50m', 5, DOMENICA)).toMatch(/fino a 30 metri/);
    expect(velocitaVicinoPartita('video:lanciata', 5, DOMENICA)).toMatch(/fino a 30 metri/);
    expect(velocitaVicinoPartita('t2-50m', 4, DOMENICA)).toBeNull(); // giovedì, −3
  });
  it('nei 2 giorni dopo niente se ha giocato; senza resoconto si conta che abbia giocato', () => {
    expect(velocitaVicinoPartita('video:accelerazione', 1, DOMENICA)).toMatch(/ieri/);
    expect(velocitaVicinoPartita('video:accelerazione', 2, DOMENICA)).toMatch(/due giorni fa/);
    expect(velocitaVicinoPartita('video:accelerazione', 3, DOMENICA)).toBeNull();
    expect(velocitaVicinoPartita('t2-50m', 1, DOMENICA, { giocata: () => false })).toBeNull();
    expect(velocitaVicinoPartita('t2-50m', 2, DOMENICA, { giocata: (fa) => fa !== 2 })).toBeNull();
  });
  it('senza partita e per gli altri test nessun lucchetto', () => {
    expect(velocitaVicinoPartita('t2-50m', 6, [])).toBeNull();
    expect(velocitaVicinoPartita('t2-broad-jump', 6, DOMENICA)).toBeNull();
    expect(velocitaVicinoPartita('video:drop_jump', 6, DOMENICA)).toBeNull();
  });
  it('nelle sedute vale la stessa regola', () => {
    expect(giornoOkPerTestCampo('t2-t-sprint', 5, DOMENICA)).toBe(true);
    expect(giornoOkPerTestCampo('t2-50m', 5, DOMENICA)).toBe(false);
    expect(giornoOkPerTestCampo('t2-50m', 1, DOMENICA, { giocata: () => false })).toBe(true);
  });
});
