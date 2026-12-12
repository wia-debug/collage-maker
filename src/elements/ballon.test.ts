import { describe, it, expect } from 'vitest';
import { staartBollen, staartVoet } from './ballon';

describe('ballon-geometrie', () => {
  it('voet van de staart ligt op de rand waar de punt naartoe wijst', () => {
    const v = staartVoet(200, 100, { x: 50, y: 250 })!;
    expect(v.a.y).toBe(100);
    expect(v.c.y).toBe(100);
    expect(Math.abs(v.c.x - v.a.x)).toBeCloseTo(30);
  });
  it('punt binnen het vak: geen staart', () => {
    expect(staartVoet(200, 100, { x: 50, y: 50 })).toBeNull();
  });
  it('punt rechts: voet op de rechterrand, binnen de rand geklemd', () => {
    const v = staartVoet(200, 100, { x: 400, y: 0 })!;
    expect(v.a.x).toBe(200);
    expect(v.c.x).toBe(200);
    for (const p of [v.a, v.c]) { expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(100); }
  });
  it('denkballon: drie bolletjes die kleiner worden', () => {
    const b = staartBollen(200, 100, { x: 50, y: 300 }, 40);
    expect(b).toHaveLength(3);
    expect(b[0].r).toBeGreaterThan(b[1].r);
    expect(b[1].r).toBeGreaterThan(b[2].r);
    expect(b[2].y).toBeGreaterThan(b[0].y);
    expect(staartBollen(200, 100, { x: 50, y: 50 }, 40)).toHaveLength(0);
  });
});
