import { describe, expect, it } from 'vitest';
import { frequenza } from '@/lib/tracciamentoVideo';

describe('i fotogrammi al secondo', () => {
  it('30 regolari', () => {
    const f = frequenza(Array.from({ length: 60 }, (_, i) => i / 30));
    expect(f).toEqual({ fps: 30, picco: 30, variabile: false });
  });
  it("come l'iPhone che registra dal browser: 30 con tratti a 60 → 30, variabile, picco 60", () => {
    const tempi = [0];
    for (let i = 0; i < 200; i++) tempi.push(tempi[tempi.length - 1] + (i % 50 < 12 ? 1 / 60 : 1 / 30));
    expect(frequenza(tempi)).toEqual({ fps: 30, picco: 60, variabile: true });
  });
  it('60 regolari', () => {
    expect(frequenza(Array.from({ length: 120 }, (_, i) => i / 60)).fps).toBe(60);
  });
});
