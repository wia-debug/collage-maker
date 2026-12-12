import { test, expect, openNieuweCollage, tikOpCanvas } from './helpers';

test('de rondleiding start niet vanzelf', async ({ page }) => {
  // Overschrijft de "alles gezien"-instelling uit helpers: geen enkele tour gezien.
  await page.addInitScript(() => { try { localStorage.setItem('collage-tours-gezien', '[]'); } catch { /* geblokkeerd */ } });
  await openNieuweCollage(page);
  await page.waitForTimeout(1000);
  await expect(page.locator('.driver-popover')).toHaveCount(0);
  await page.click('#knop-help');
  await expect(page.locator('.driver-popover')).toBeVisible();
});

test('portret: een paneel openen laat het werkveld niet verspringen', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await openNieuweCollage(page);
  const voor = await page.evaluate(() => {
    const s = window.__collage.controller.stage;
    return { schaal: s.scaleX(), x: s.x(), y: s.y(), h: s.height() };
  });
  await page.click('#tool-foto');
  await expect(page.locator('#paneel-foto')).toBeVisible();
  await page.waitForTimeout(300);
  const na = await page.evaluate(() => {
    const s = window.__collage.controller.stage;
    return { schaal: s.scaleX(), x: s.x(), y: s.y(), h: s.height() };
  });
  expect(na).toEqual(voor);
});

test.describe('portret: lade klapt dicht bij aanraken van het werkveld', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 820, height: 1180 }); });

  test('lege plek en al gekozen element sluiten de lade', async ({ page }) => {
    await openNieuweCollage(page);
    await page.click('#tool-foto');
    await expect(page.locator('#paneel-foto')).toBeVisible();
    await tikOpCanvas(page, 100, 100);
    await expect(page.locator('#paneel-foto')).toHaveCount(0);

    await page.click('#tool-vormen');
    await expect(page.locator('#paneel-vormen')).toBeVisible();
    await page.evaluate(() => {
      const { editor, maakVorm } = window.__collage;
      editor.add(maakVorm({ x: 600, y: 300, vorm: 'ster', breedte: 200, hoogte: 200 }));
    });
    await tikOpCanvas(page, 600, 300);
    await expect(page.locator('#paneel-vormen')).toHaveCount(0);
  });

  test('een ander element kiezen opent geen paneel (alleen dubbeltik doet dat)', async ({ page }) => {
    await openNieuweCollage(page);
    await page.evaluate(() => {
      const { editor, maakVorm } = window.__collage;
      editor.add(maakVorm({ x: 600, y: 300, vorm: 'ster', breedte: 200, hoogte: 200 }));
      editor.select(null);
    });
    await expect(page.locator('aside')).toHaveCount(0);
    await tikOpCanvas(page, 600, 300);
    await page.waitForTimeout(300);
    await expect(page.locator('aside')).toHaveCount(0);
    expect(await page.evaluate(() => window.__collage.editor.get().selectedIds.length)).toBe(1);
  });

  test('tijdens tekenen blijft de lade open', async ({ page }) => {
    await openNieuweCollage(page);
    await page.click('#tool-tekenen');
    await tikOpCanvas(page, 300, 300);
    await expect(page.locator('#paneel-tekenen')).toBeVisible();
  });
});

test('portret: dubbeltikken op een element opent zijn paneel weer', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await openNieuweCollage(page);
  await page.evaluate(() => {
    const { editor, maakVorm } = window.__collage;
    editor.add(maakVorm({ x: 600, y: 300, vorm: 'ster', breedte: 200, hoogte: 200 }));
  });
  await tikOpCanvas(page, 600, 300);
  await expect(page.locator('#paneel-vormen')).toHaveCount(0);
  await page.waitForTimeout(600); // los van de vorige tik, anders telt die mee als dubbelklik
  const p = await page.evaluate(() => window.__collage.controller.naarScherm(600, 300));
  await page.mouse.dblclick(p.x, p.y);
  await expect(page.locator('#paneel-vormen')).toBeVisible();
});
