import { describe, expect, it } from 'vitest';
import { passoBase } from '@/lib/tracciamentoVideo';

describe('il passo tra i fotogrammi', () => {
  it('a 60 al secondo con tanti fotogrammi persi resta 1/60, non 1/30', () => {
    // come il primo drop jump registrato in app sull'iPhone (13/12): buchi da 1, 2 e 3 fotogrammi
    const salti = [1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 2, 2, 1, 2, 3, 1, 1, 2];
    const tempi = [0];
    for (const s of salti) tempi.push(tempi[tempi.length - 1] + s / 60 + (Math.random() - 0.5) * 0.002);
    expect(Math.abs(1 / passoBase(tempi) - 60)).toBeLessThan(4);
  });
  it('a 30 al secondo senza persi resta 1/30', () => {
    const tempi = Array.from({ length: 60 }, (_, i) => i / 30);
    expect(Math.abs(1 / passoBase(tempi) - 30)).toBeLessThan(0.5);
  });
});
