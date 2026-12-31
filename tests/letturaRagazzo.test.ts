import { describe, expect, it } from 'vitest';
import { addDays } from '@/lib/carta';
import { CORE_V2_IDS, isCore, parteCore } from '@/lib/coreForza';
import { ESERCIZI_V2 } from '@/lib/trainingCatalogV2';
import type { SetLogRow } from '@/lib/trainingAdapt';
import {
  andamentoCore, andamentoStanchezza, avvisoDiOggi, battitoFuoriDalSolito, cercaCausa, confronta, domandaStanchezza, dopoIlPrimoCore, dopoLaRisposta,
  letturaSettimana, provaSeduta, quantoRegge, sensazioniDiFila, solitoPrima, type CheckinGiorno, type SettimanaRetta,
} from '@/lib/letturaRagazzo';
import { isSedutaPesante, versioneLeggera } from '@/lib/letturaSedute';
import { RAGAZZI, simula } from '@/lib/letturaSimulazione';

const OGGI = '2026-03-02'; // lunedì
/** `n` giorni prima di oggi con i voti dati a rotazione, poi gli ultimi giorni come li scrivo (l'ultimo è oggi). */
function storia(base: number[], ultimi: number[], extra: Partial<CheckinGiorno> = {}): CheckinGiorno[] {
  const tot = 28 + ultimi.length;
  return Array.from({ length: tot }, (_, i) => {
    const v = i < 28 ? base[i % base.length] : ultimi[i - 28];
    return { date: addDays(OGGI, i - tot + 1), fisico: v, recupero: v, sonno: 7.5, mentale: 7, gambe: 2, ...extra };
  });
}
const PIATTO = [6, 7, 6, 7]; const BALLA = [4, 9, 5, 8, 3, 9];
let n = 0;
const log = (id: string, data: string, reps: number, voto: number | null, o: Partial<SetLogRow> = {}): SetLogRow[] => [1, 2, 3].map((serie) => ({
  session_key: `s-${data}`, esercizio_id: id, serie, lato: '', unita: 'reps', quantita_prevista: reps, quantita_fatta: null, carico_previsto_kg: null, carico_fatto_kg: null, rpe: voto, created_at: `${data}T18:00:0${n++ % 10}Z`, ...o,
}));
const sett = (lavori: number[], o: Record<number, Partial<SettimanaRetta>> = {}): SettimanaRetta[] => lavori.map((lavoro, i) => ({ lunedi: addDays('2026-01-05', i * 7), lavoro, scarico: false, coreScesi: false, frescoAllaPartita: true, campanello: false, ...o[i] }));

describe('esercizi core', () => {
  it('ogni id dell\'elenco esiste nel catalogo', () => { for (const id of CORE_V2_IDS) expect(ESERCIZI_V2.some((e) => e.id === id), id).toBe(true); });
  it('scale di gambe, spinta e tirata sì; plank e lombari no', () => {
    expect(parteCore('push-7')).toBe('alta'); expect(parteCore('squat-3')).toBe('gambe'); expect(parteCore('fpb-squat')).toBe('gambe');
    expect(isCore('core-6')).toBe(false); expect(isCore('fesp-kettlebell-swing')).toBe(false);
  });
});

describe('il suo solito', () => {
  it('sotto 10 check-in non c\'è ancora', () => { expect(solitoPrima(storia(PIATTO, []).slice(-9), OGGI)).toBeNull(); });
  it('un punto e mezzo in meno pesa per chi vota sempre uguale, non per chi oscilla', () => {
    expect(confronta(storia(PIATTO, [5]), OGGI)?.quanto).toBe('molto');
    expect(confronta(storia(BALLA, [5]), OGGI)?.quanto).toBe('no');
  });
  it('il giorno dopo la partita si confronta con gli altri dopo partita', () => {
    const partite = [1, 8, 15, 22, 29].map((g) => addDays(OGGI, -g));
    const s = storia([7], [5]).map((c) => (partite.includes(addDays(c.date, -1)) ? { ...c, fisico: 5, recupero: 5 } : c));
    expect(confronta(s, OGGI)?.quanto).not.toBe('no');
    expect(confronta(s, OGGI, partite)?.quanto).toBe('no');
  });
});

describe('oggi', () => {
  it('gambe pesanti e poco sonno con una seduta pesante: propone, e solo allora', () => {
    const s = storia(PIATTO, [6]); s[s.length - 1] = { ...s[s.length - 1], gambe: 8, sonno: 4.5 };
    expect(avvisoDiOggi({ storico: s, oggi: OGGI, sedutaPesante: true })?.motivi).toEqual(['hai le gambe pesanti', 'hai dormito poco']);
    expect(avvisoDiOggi({ storico: s, oggi: OGGI, sedutaPesante: false })).toBeNull();
  });
  it('chi vota sempre 4 non riceve l\'avviso ogni giorno', () => { expect(avvisoDiOggi({ storico: storia([4, 4, 5], [4]), oggi: OGGI, sedutaPesante: true })).toBeNull(); });
});

describe('la domanda sulla stanchezza', () => {
  it('due giorni un po\' stanchi: niente', () => { expect(domandaStanchezza({ storico: storia([6, 7, 8, 7], [6, 6]), oggi: OGGI })).toBeNull(); });
  it('due giorni molto sotto, o quattro su cinque chiaramente sotto', () => {
    expect(domandaStanchezza({ storico: storia(PIATTO, [4, 4]), oggi: OGGI })).toBe('due_giorni_molto');
    expect(domandaStanchezza({ storico: storia([7, 7, 7, 8], [6, 7, 6, 6, 6]), oggi: OGGI })).toBe('quattro_su_cinque');
  });
  it('una volta a settimana, e anche se dice di stare bene quando i core scendono', () => {
    expect(domandaStanchezza({ storico: storia(PIATTO, [4, 4]), oggi: OGGI, ultimaDomanda: addDays(OGGI, -5) })).toBeNull();
    expect(domandaStanchezza({ storico: storia(PIATTO, [7]), oggi: OGGI, coreScendono: true })).toBe('core_scendono');
  });
  it('muscoli in spinta: avanti; nello scarico, o spossato: decide la seduta; malato: riposo', () => {
    expect(dopoLaRisposta({ tipo: 'muscoli', cambiato: 'niente', spinta: true, settimanaDiSpinta: 3 }).azione).toBe('avanti');
    expect(dopoLaRisposta({ tipo: 'muscoli', cambiato: 'niente', spinta: false }).azione).toBe('prova');
    expect(dopoLaRisposta({ tipo: 'spossato', cambiato: 'niente', spinta: true }).azione).toBe('prova');
    expect(dopoLaRisposta({ tipo: 'muscoli', cambiato: 'malato', spinta: true }).azione).toBe('riposo');
    expect(dopoLaRisposta({ motivo: 'core_scendono', tipo: 'muscoli', cambiato: 'niente', spinta: true }).azione).toBe('prova');
  });
  it('dopo tre volte che si diceva spossato e ha spinto, pesa meno', () => {
    expect(sensazioniDiFila(['vera', 'sensazione', 'sensazione', 'sensazione'])).toBe(3);
    expect(dopoLaRisposta({ tipo: 'spossato', cambiato: 'niente', spinta: true, sensazioni: 3 }).azione).toBe('avanti');
  });
});

describe('la prova della seduta', () => {
  const prima = [...log('push-7', '2026-02-10', 9, 7), ...log('push-7', '2026-02-17', 9, 7), ...log('pull-8', '2026-02-10', 4, 6), ...log('pull-8', '2026-02-17', 4, 6)];
  const key = `s-${OGGI}`;
  it('spinge come al solito: era una sensazione', () => { expect(provaSeduta({ logs: [...prima, ...log('push-7', OGGI, 9, 7), ...log('pull-8', OGGI, 4, 6)], sessionKey: key }).esito).toBe('sensazione'); });
  it('due core più duri a parità di lavoro: è vera; uno solo: si riguarda', () => {
    expect(provaSeduta({ logs: [...prima, ...log('push-7', OGGI, 9, 8), ...log('pull-8', OGGI, 4, 8)], sessionKey: key }).esito).toBe('vera');
    // caso vero: 7-8 ripetizioni su 9 a voto 9 in un esercizio, l'altro meglio del solito
    const p = provaSeduta({ logs: [...prima, ...log('push-7', OGGI, 9, 9, { quantita_fatta: 8 }), ...log('pull-8', OGGI, 4, 7, { quantita_fatta: 5.5 })], sessionKey: key });
    expect(p.esito).toBe('da_rivedere');
  });
  it('se il programma chiede meno e fa tutto non è un calo', () => { expect(provaSeduta({ logs: [...prima, ...log('push-7', OGGI, 7, 6)], sessionKey: key }).esito).toBe('sensazione'); });
  it('un formato diverso o un numero impossibile non si confrontano', () => {
    expect(provaSeduta({ logs: [...prima, ...log('push-7', OGGI, 2, 5)], sessionKey: key }).esito).toBe('non_si_vede');
    expect(provaSeduta({ logs: [...prima, ...log('push-7', OGGI, 9, 7, { quantita_fatta: 61 })], sessionKey: key }).esito).toBe('non_si_vede');
  });
  it('più chili con lo stesso voto è meglio, e dopo il primo core si decide lì', () => {
    const sq = (d: string, kg: number, voto: number) => log('fpb-squat', d, 4, voto, { carico_previsto_kg: kg });
    const p = [...sq('2026-02-11', 80, 7), ...sq('2026-02-18', 80, 7)];
    expect(provaSeduta({ logs: [...p, ...sq(OGGI, 82.5, 8)], sessionKey: key }).core[0].esito).toBe('solito');
    expect(provaSeduta({ logs: [...p, ...sq(OGGI, 85, 7)], sessionKey: key }).core[0].esito).toBe('meglio');
    expect(dopoIlPrimoCore([...p, ...sq(OGGI, 80, 9)], key, 'fpb-squat')).toBe('proponi_leggera');
    expect(dopoIlPrimoCore([...p, ...sq(OGGI, 80, 7)], key, 'fpb-squat')).toBe('continua');
  });
});

describe('l\'andamento del lunedì', () => {
  const corso = (voti: number[], id: string) => voti.flatMap((v, i) => log(id, addDays(OGGI, -4 - 7 * (voti.length - 1 - i)), 6, v));
  const giu = [...corso([6, 6, 6, 8, 8], 'push-5'), ...corso([6, 6, 6, 8, 8], 'pull-6')];
  const su = [...corso([8, 8, 8, 7, 6], 'push-5'), ...corso([8, 8, 8, 7, 6], 'pull-6')];
  it('core giù con più stanchezza → scarica; core su con un po\' di stanchezza → si aumenta', () => {
    expect(andamentoCore(giu, OGGI).stato).toBe('scendono'); expect(andamentoCore(su, OGGI).stato).toBe('salgono');
    const cotto = storia(PIATTO, [5, 4, 5, 4, 5, 4, 5]); const unPo = storia(PIATTO, [6, 6, 6, 6, 6, 5, 6]);
    expect(andamentoStanchezza(cotto, OGGI)).toBe('molto'); expect(andamentoStanchezza(unPo, OGGI)).toBe('un_po');
    expect(letturaSettimana({ logs: giu, storico: cotto, oggi: OGGI }).decisione).toBe('scarica');
    expect(letturaSettimana({ logs: su, storico: unPo, oggi: OGGI })).toMatchObject({ decisione: 'aumenta', volume: 'fermo' });
    expect(letturaSettimana({ logs: giu, storico: storia(PIATTO, [7]), oggi: OGGI, dopoScarico: true }).decisione).toBe('torna_al_retto');
  });
  it('dorme poco: sale con i chili ma non aggiunge lavoro, e la causa è il sonno', () => {
    const s = storia(PIATTO, [6, 7, 6, 7, 6, 7, 6]).map((c, i) => (i >= 28 ? { ...c, sonno: 6 } : c));
    expect(cercaCausa({ storico: s, oggi: OGGI })).toEqual(['sonno']);
    expect(letturaSettimana({ logs: su, storico: s, oggi: OGGI })).toMatchObject({ decisione: 'aumenta', volume: 'fermo' });
  });
});

describe('quanto regge', () => {
  it('le serie non salgono da sole, anche se sta bene: si cresce di peso e di gradino', () => {
    expect(quantoRegge(sett([10])).tetto).toBe(10); expect(quantoRegge(sett([10, 10])).tetto).toBe(10); expect(quantoRegge(sett([10, 10, 10, 10])).tetto).toBe(10); expect(quantoRegge(sett([10, 10, 11])).tetto).toBe(11);
  });
  it('dopo il campanello torna sotto il giro che l\'ha fatto suonare, e ricorda dove si è fermato', () => {
    const s = sett([10, 10, 11, 6, 12, 12, 13], { 3: { scarico: true }, 6: { campanello: true } });
    expect(quantoRegge(s).tetto).toBe(11);
    const poi = quantoRegge([...s, ...sett([11.9, 11.9]).map((x, i) => ({ ...x, lunedi: addDays('2026-01-05', (7 + i) * 7) }))]);
    expect(poi.tetto!).toBeLessThanOrEqual(13 * 0.95 + 0.01);
  });
  it('si ferma per fatica in due giri: meno lavoro ma più pesante; fermo ma fresco no', () => {
    const giri = (o: Partial<SettimanaRetta>) => sett([10, 10, 11, 6, 11, 11, 12, 6], { 2: { senzaFrutti: true, ...o }, 3: { scarico: true }, 6: { senzaFrutti: true, ...o }, 7: { scarico: true } });
    const stanco = quantoRegge(giri({ piuStanco: true }));
    expect(stanco.modo).toBe('ridotto'); expect(stanco.tetto!).toBeLessThan(10);
    expect(quantoRegge(giri({ piuStanco: false })).modo).toBe('normale');
  });
  it('più lavoro senza frutti non conta come retto', () => { expect(quantoRegge(sett([10, 10, 12], { 2: { senzaFrutti: true } })).retta).toBe(10); });
});

it('il battito vale come media della settimana, in su e in giù', () => {
  const m = (v: number, g: number) => ({ date: addDays(OGGI, -g), rmssd: v });
  const prima = Array.from({ length: 14 }, (_, i) => m(i % 2 ? 60 : 64, 7 + i));
  expect(battitoFuoriDalSolito([...prima, m(80, 0), m(82, 1), m(81, 2)], OGGI)).toBe('su');
  expect(battitoFuoriDalSolito([...prima, m(45, 0), m(46, 1), m(44, 2)], OGGI)).toBe('giu');
  expect(battitoFuoriDalSolito([...prima, m(40, 0)], OGGI)).toBeNull();
});

describe('cinque ragazzi finti, 16 settimane', () => {
  const media = (id: string, f: (e: ReturnType<typeof simula>) => number, adatta = true) => { const r = RAGAZZI.find((x) => x.id === id)!; return Array.from({ length: 8 }, (_, i) => f(simula(r, 16, adatta, i + 1))).reduce((a, b) => a + b, 0) / 8; };
  it('a nessuno le serie salgono da sole, e chi regge tanto non ne perde', () => { for (const r of RAGAZZI) expect(media(r.id, (e) => e.lavoroFinale)).toBeLessThanOrEqual(1); expect(media('leo', (e) => e.lavoroFinale)).toBeGreaterThan(0.95); }, 30_000);
  it('chi si dice sempre stanco ma spinge non viene frenato', () => { expect(media('ale', (e) => (e.decisioni.scarica ?? 0) + (e.decisioni.torna_al_retto ?? 0))).toBeLessThan(0.3); });
  it('chi si affatica presto resta molto più fresco che con lo stesso aumento per tutti', () => {
    for (const id of ['tom', 'max']) expect(media(id, (e) => e.piccoDebito)).toBeLessThan(media(id, (e) => e.piccoDebito, false) * 0.35);
  }, 30_000);
});

describe('la seduta più leggera', () => {
  const it4 = (id: string, serie = 4, schema?: string) => ({ esercizio_id: id, serie, schema });
  it('i core restano con meno serie, sprint e salti intensi escono, l\'EMOM non si tocca', () => {
    const l = versioneLeggera([it4('vel-giro-180-piegamento-e-sprint'), it4('plioi-squat-jump', 3), it4('fpb-squat'), it4('push-7', 3), it4('core-6', 3), it4('pull-5', 3, 'emom')]);
    expect(l.map((x) => [x.esercizio_id, x.serie])).toEqual([['fpb-squat', 3], ['push-7', 2], ['core-6', 2], ['pull-5', 3]]);
  });
  it('una seduta solo di sprint resta, con meno serie; fascia e tecnica non sono pesanti', () => {
    expect(versioneLeggera([it4('plioi-squat-jump', 4)])).toEqual([it4('plioi-squat-jump', 2)]);
    expect(isSedutaPesante({ tipo: 'fisica', items: [it4('fpb-squat')] })).toBe(true);
    expect(isSedutaPesante({ tipo: 'tecnica', items: [it4('fpb-squat')] })).toBe(false);
    expect(isSedutaPesante({ tipo: 'fisica', items: [it4('core-6')] })).toBe(false);
    expect(isSedutaPesante(null)).toBe(false);
  });
});
