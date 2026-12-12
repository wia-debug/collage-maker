import { test, expect, openNieuweCollage, elementen } from './helpers';
import type { Page } from '@playwright/test';

async function nieuweBallon(page: Page, vorm: 'praat' | 'denk' | 'roep') {
  await page.click('#tool-tekst');
  await page.click(`#ballon-nieuw-${vorm}`);
  await expect(page.locator('#tekst-op-canvas')).toBeFocused();
}

async function middenVan(page: Page, id: string) {
  return page.evaluate((i) => {
    const g = window.__collage.controller.group(i);
    const r = g.getClientRect();
    const c = window.__collage.controller.stage.container().getBoundingClientRect();
    return { x: c.left + r.x + r.width / 2, y: c.top + r.y + r.height / 2 };
  }, id);
}

test('praatballon: rechtstreeks typen in de ballon', async ({ page }) => {
  await openNieuweCollage(page);
  await nieuweBallon(page, 'praat');
  await page.keyboard.type('Hoi');
  await page.click('#tekst-op-canvas-klaar');
  const [el] = await elementen(page);
  expect(el).toMatchObject({ type: 'tekst', tekst: 'Hoi', ballonVorm: 'praat', ballon: '#FFFFFF' });
  expect(el.staart).toBeTruthy();
  await expect(page.locator('#tekst-op-canvas')).not.toBeFocused();
});

test('staart slepen en ongedaan maken', async ({ page }) => {
  await openNieuweCollage(page);
  await nieuweBallon(page, 'praat');
  await page.click('#tekst-op-canvas-klaar');
  const voor = (await elementen(page))[0].staart;
  const p = await page.evaluate(() => {
    const h = window.__collage.controller.stage.findOne('.staart-handvat');
    const a = h.getAbsolutePosition();
    const c = window.__collage.controller.stage.container().getBoundingClientRect();
    return { x: c.left + a.x, y: c.top + a.y };
  });
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 60, p.y + 30, { steps: 5 });
  await page.mouse.move(p.x + 120, p.y + 60, { steps: 5 });
  await page.mouse.up();
  const na = (await elementen(page))[0].staart;
  expect(na.dx).toBeGreaterThan(voor.dx);
  expect(na.dy).toBeGreaterThan(voor.dy);
  await page.click('#knop-ongedaan');
  expect((await elementen(page))[0].staart).toEqual(voor);
});

test('dubbeltikken opent het veld; alles wissen wist het element', async ({ page }) => {
  await openNieuweCollage(page);
  await nieuweBallon(page, 'denk');
  await page.click('#tekst-op-canvas-klaar');
  const [el] = await elementen(page);
  expect(el.ballonVorm).toBe('denk');
  await page.waitForTimeout(500);
  const m = await middenVan(page, el.id);
  await page.mouse.dblclick(m.x, m.y);
  await expect(page.locator('#tekst-op-canvas')).toBeFocused();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Escape');
  expect(await elementen(page)).toHaveLength(0);
  await page.click('#knop-ongedaan');
  expect(await elementen(page)).toHaveLength(1);
});

test('roepballon en WordArt: dubbeltik opent de balk bovenaan', async ({ page }) => {
  await openNieuweCollage(page);
  await nieuweBallon(page, 'roep');
  await page.click('#tekst-op-canvas-klaar');
  expect((await elementen(page))[0].ballonVorm).toBe('roep');
  await page.click('#wordart-regenboog');
  await page.waitForTimeout(500);
  const [el] = await elementen(page);
  const m = await middenVan(page, el.id);
  await page.mouse.dblclick(m.x, m.y);
  await expect(page.locator('#tekst-veld')).toBeFocused();
  await expect(page.locator('#tekst-op-canvas')).not.toBeFocused();
});

test.describe('aanraakscherm', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'ipad', 'aanraken test ik op het iPad-project'));

  test('tikken naast het veld stopt het typen en bewaart de tekst', async ({ page }) => {
    await openNieuweCollage(page);
    await nieuweBallon(page, 'praat');
    await page.keyboard.type('Hoi');
    const leeg = await page.evaluate(() => {
      const c = window.__collage.controller.stage.container().getBoundingClientRect();
      const p = window.__collage.controller.naarScherm(80, 80);
      return { x: p.x, y: p.y, ok: p.x > c.left && p.y > c.top };
    });
    expect(leeg.ok).toBe(true);
    await page.touchscreen.tap(leeg.x, leeg.y);
    await expect(page.locator('#tekst-op-canvas')).not.toBeFocused();
    expect((await elementen(page))[0].tekst).toBe('Hoi');
  });
});

test('nog een ballon openen tijdens het typen bewaart de eerste tekst', async ({ page }) => {
  await openNieuweCollage(page);
  await nieuweBallon(page, 'praat');
  await page.keyboard.type('Eerste');
  await page.click('#ballon-nieuw-denk');
  await expect(page.locator('#tekst-op-canvas')).toBeFocused();
  await page.keyboard.type('Tweede');
  await page.click('#tekst-op-canvas-klaar');
  const els = await elementen(page);
  expect(els.map((e: any) => e.tekst)).toEqual(['Eerste', 'Tweede']);
});

test('het veld ligt over de tekst, ook als het paneel opengaat (liggend)', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromebook');
  await openNieuweCollage(page);
  await page.evaluate(() => {
    const { editor } = window.__collage;
    editor.add({ ...window.__collage.maakVorm({ x: 1, y: 1, vorm: 'ster', breedte: 10, hoogte: 10 }) });
  });
  await page.click('#tool-tekst');
  await page.click('#ballon-nieuw-praat');
  await page.click('#tekst-op-canvas-klaar');
  await page.click('#tool-tekst'); // paneel dicht
  await expect(page.locator('aside')).toHaveCount(0);
  const id = (await elementen(page))[1].id;
  await page.waitForTimeout(500);
  const m = await middenVan(page, id);
  await page.mouse.dblclick(m.x, m.y);
  await expect(page.locator('#paneel-tekst')).toBeVisible();
  await page.waitForTimeout(400);
  const verschil = await page.evaluate((i) => {
    const g = window.__collage.controller.group(i).findOne('Text');
    const r = g.getClientRect();
    const c = window.__collage.controller.stage.container().getBoundingClientRect();
    const v = document.querySelector('#tekst-op-canvas')!.getBoundingClientRect();
    return Math.abs(v.left - (c.left + r.x)) + Math.abs(v.top - (c.top + r.y));
  }, id);
  expect(verschil).toBeLessThan(4);
});
