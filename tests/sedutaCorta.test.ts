import { describe, expect, it } from 'vitest';
import { accorciaSeduta, minutiPossibili } from '@/lib/sedutaCorta';
import { BLOCCHI, bloccoById, expandBlocco } from '@/lib/trainingBlocks';
import { costruisciTecnica } from '@/lib/trainingTecnicaComposta';
import type { PlanItem, PlanSession } from '@/lib/trainingEngine';

const it_ = (esercizio_id: string, blocco_id: string, extra: Partial<PlanItem> = {}): PlanItem => ({ esercizio_id, serie: 4, quantita: 10, recupero_sec: 90, schema: 'fisso', blocco_id, ...extra });
const seduta = (): Pick<PlanSession, 'durata_min' | 'items' | 'blocchi'> => ({
  durata_min: 85,
  blocchi: [
    { id: 'apertura-breve', nome: 'Apertura', qualita: 'fascia-prevenzione', durataMin: 9 },
    { id: 'pa-serie', nome: 'Parte alta', qualita: 'forza-parte-alta', durataMin: 55 },
    { id: 'core-b1', nome: 'Core B1', qualita: 'core', durataMin: 15 },
    { id: 'fascia-b1', nome: 'Fascia B1', qualita: 'fascia-prevenzione', durataMin: 15 },
  ],
  items: [
    it_('risc-calves-foam-roll', 'apertura-breve', { serie: 1 }),
    it_('push-3', 'pa-serie'), it_('pull-3', 'pa-serie'), it_('dips', 'pa-serie', { facoltativo: 'togli' }),
    it_('core-2', 'core-b1'), it_('fascia-1', 'fascia-b1'),
  ],
});

describe('Ho meno tempo (Ste, 9/11)', () => {
  it('le durate proposte sono solo quelle sotto la seduta', () => {
    expect(minutiPossibili({ durata_min: 85 })).toEqual([30, 45, 60]);
    expect(minutiPossibili({ durata_min: 40 })).toEqual([30]);
    expect(minutiPossibili({ durata_min: 30 })).toEqual([]);
  });
  it('60\': via i facoltativi e il contorno, il lavoro pesante resta pieno', () => {
    const r = accorciaSeduta(seduta(), 60)!;
    expect(r.items.some((x) => x.esercizio_id === 'dips')).toBe(false);
    expect(r.blocchiTolti).toContain('fascia-b1');
    expect(r.items.filter((x) => x.blocco_id === 'pa-serie').map((x) => x.serie)).toEqual([4, 4]);
    expect(r.durataMin).toBeLessThanOrEqual(60);
  });
  it('30\': via il contorno, poi al massimo qualche serie; ripetizioni, kg e apertura non si toccano', () => {
    const r = accorciaSeduta(seduta(), 30)!;
    expect(r.blocchiTolti).toEqual(['core-b1', 'fascia-b1']);
    const pesanti = r.items.filter((x) => x.blocco_id === 'pa-serie');
    expect(pesanti.map((x) => x.esercizio_id)).toEqual(['push-3', 'pull-3']);
    expect(pesanti.every((x) => x.serie >= 2 && x.quantita === 10 && x.recupero_sec === 90)).toBe(true);
    expect(r.items.find((x) => x.blocco_id === 'apertura-breve')!.serie).toBe(1);
    expect(r.durataMin).toBeLessThanOrEqual(31);
  });
  it('la seduta di Ste del 24/12 in 30\': spinta e tirata con le serie piene, escono gli addominali', () => {
    const f1 = expandBlocco(bloccoById('f1-forza-parte-alta-completa')!);
    const core = expandBlocco(bloccoById('circuito-addominali-b1')!);
    const s = { durata_min: 56, items: [...f1, ...core], blocchi: [
      { id: 'f1-forza-parte-alta-completa', nome: 'F1', qualita: 'forza-parte-alta', durataMin: 37 }, { id: 'circuito-addominali-b1', nome: 'Circuito addominali', qualita: 'core', durataMin: 19 }] };
    const r = accorciaSeduta(s, 30)!;
    const forza = f1.filter((x) => /^(push|pull)-/.test(x.esercizio_id));
    expect(r.items.filter((x) => /^(push|pull)-/.test(x.esercizio_id))).toEqual(forza);
    expect(r.blocchiTolti).toEqual(['circuito-addominali-b1']);
    expect(r.durataMin).toBeLessThanOrEqual(31);
  });
  it('la seduta «Fascia e palla» di Ste del 26/12 in 30\': la palla resta, escono i doppioni e il massaggio', () => {
    const blocchi = ['fascia-foundations-1b', 'fascia-foundation-tecnica-a2-short'].map((id) => bloccoById(id)!);
    const s = { durata_min: 47, items: blocchi.flatMap((b) => expandBlocco(b)), blocchi: blocchi.map((b) => ({ id: b.id, nome: b.nome, qualita: b.qualita, durataMin: b.durataMin })) };
    s.items = s.items.map((x, i) => (i === 1 ? { ...x, lato_extra: 'dx' as const, adattamento: 'lato' as const, nota: 'Una serie in più a destra' } : x));
    const r = accorciaSeduta(s, 30)!;
    const ids = r.items.map((x) => x.esercizio_id);
    expect(r.blocchiTolti).toEqual([]);
    expect(ids).toEqual(['fasc-toes-up-down', 'fasc-towel-curls', 'fasc-fy-towe-slrdl', 'fasc-equilibrio-1-pallina-tennis-fascia-tecnica', 'fasc-equilibrio-2-pallina-da-tennis-fascia-tecnica', 'fasc-palleggi-con-pallina-da-tennis']);
    expect(r.items[0].lato_extra).toBeUndefined();
    expect(r.items[0].nota).toBeUndefined();
    // i minuti veri del cronometro, destra e sinistra comprese
    const veri = r.items.reduce((a, x) => a + x.serie * (x.quantita * (x.per_lato ? 2 : 1) + x.recupero_sec), 0) / 60;
    expect(veri).toBeLessThanOrEqual(31);
    expect(Math.abs(r.durataMin - veri)).toBeLessThanOrEqual(1);
  });
  it('tecnica: tutto con la palla, resta ogni tema; nella seduta di tiri escono prima passaggi e dribbling', () => {
    for (const livello of ['B', 'A', 'PRO'] as const) for (const b of costruisciTecnica({ livello, attrezzatura: ['campo', 'muro'], inCoppia: false, minuti: 60 })) {
      const s = { durata_min: b.durataMin, items: expandBlocco(b), blocchi: [{ id: b.id, nome: b.nome, qualita: b.qualita, durataMin: b.durataMin }] };
      const r = accorciaSeduta(s, 30);
      if (!r) continue;
      expect(r.items.length, `${livello} ${b.id}`).toBeGreaterThanOrEqual(2);
      if (b.id === 'te-tiro') {
        const tiri = (l: PlanItem[]) => l.filter((x) => x.esercizio_id.startsWith('ttir-')).map((x) => x.esercizio_id);
        expect(tiri(r.items), livello).toEqual(tiri(s.items));
      }
    }
  });
  it('su tutti i blocchi della libreria le ripetizioni non cambiano mai e resta sempre qualcosa da fare', () => {
    for (const b of BLOCCHI.filter((x) => x.completo && x.durataMin > 35)) {
      const s = { durata_min: b.durataMin, items: expandBlocco(b), blocchi: [{ id: b.id, nome: b.nome, qualita: b.qualita, durataMin: b.durataMin }] };
      const r = accorciaSeduta(s, 30)!;
      expect(r.items.length, b.id).toBeGreaterThan(0);
      expect(r.items.length, b.id).toBeGreaterThanOrEqual(Math.min(2, s.items.length));
      const dosi = new Set(s.items.map((x) => `${x.esercizio_id}|${x.quantita}|${x.recupero_sec}|${x.carico_kg ?? ''}`));
      expect(r.items.every((x) => x.serie >= 1 && dosi.has(`${x.esercizio_id}|${x.quantita}|${x.recupero_sec}|${x.carico_kg ?? ''}`)), b.id).toBe(true);
    }
  });
  it('niente da fare se la seduta sta già nel tempo', () => {
    expect(accorciaSeduta(seduta(), 90)).toBeNull();
  });
});
