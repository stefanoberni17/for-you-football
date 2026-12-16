import { describe, expect, it } from 'vitest';
import { accorciaSeduta, minutiPossibili } from '@/lib/sedutaCorta';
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
  it('60\': via i facoltativi e l\'ultimo blocco, il principale resta', () => {
    const r = accorciaSeduta(seduta(), 60)!;
    expect(r.items.some((x) => x.esercizio_id === 'dips')).toBe(false);
    expect(r.blocchiTolti).toEqual(['fascia-b1']);
    expect(r.items.some((x) => x.blocco_id === 'pa-serie')).toBe(true);
    expect(r.durataMin).toBeLessThanOrEqual(60);
  });
  it('30\': tolti gli altri blocchi e serie ridotte sul principale, mai sotto 1; l\'apertura non si tocca', () => {
    const r = accorciaSeduta(seduta(), 30)!;
    expect(r.blocchiTolti).toEqual(['fascia-b1', 'core-b1']);
    const push = r.items.find((x) => x.esercizio_id === 'push-3')!;
    expect(push.serie).toBeLessThan(4);
    expect(push.serie).toBeGreaterThanOrEqual(1);
    expect(r.items.find((x) => x.blocco_id === 'apertura-breve')!.serie).toBe(1);
    expect(r.durataMin).toBe(30);
  });
  it('niente da fare se la seduta sta già nel tempo', () => {
    expect(accorciaSeduta(seduta(), 90)).toBeNull();
  });
});
