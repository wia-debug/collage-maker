import { describe, it, expect } from 'vitest';
import { get } from 'svelte/store';
import { maakUpdates } from './update';

describe('updates', () => {
  it('meldt een nieuwe versie en vernieuwen activeert ze', async () => {
    let opties: { onNeedRefresh?: () => void } = {};
    const geroepen: (boolean | undefined)[] = [];
    const u = maakUpdates((o) => { opties = o; return async (herlaad?: boolean) => { geroepen.push(herlaad); }; });
    expect(get(u.nieuweVersie)).toBe(false);
    opties.onNeedRefresh?.();
    expect(get(u.nieuweVersie)).toBe(true);
    await u.vernieuw();
    expect(geroepen).toEqual([true]);
  });
});
