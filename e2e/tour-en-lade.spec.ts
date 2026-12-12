import { test, expect, openNieuweCollage } from './helpers';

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
