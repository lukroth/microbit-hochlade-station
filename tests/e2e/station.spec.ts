import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';

/**
 * Der ganze Weg mit echtem Server und echtem WebTigerPython der ETH. Nur der
 * micro:bit ist eine Attrappe (`src/station/device.fake.ts`).
 */
type Fake = { plug(s: string): void; unplug(s: string): void; fail: boolean; delay: number; loaded: { serial: string; bytes: number }[] };
const usb = (page: Page, run: string) => page.evaluate(code => new Function('fake', code)((window as unknown as { fake: Fake }).fake), run);

async function openStation(browser: Browser): Promise<{ page: Page; code: string }> {
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  await page.goto('/station');
  const code = (await page.locator('#code').textContent())!;
  expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}$/);
  return { page, code };
}

const TABLET = { viewport: { width: 1180, height: 820 }, hasTouch: true };
const PHONE = { viewport: { width: 393, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

async function openClient(browser: Browser, code: string, name: string, device: BrowserContextOptions = TABLET): Promise<Page> {
  const page = await (await browser.newContext(device)).newPage();
  await page.goto(`/?s=${code}`);
  await page.locator('#name').fill(name);
  await expect(page.locator('#veil')).toBeHidden({ timeout: 60_000 });
  await expect(page.frameLocator('#ide').locator('.cm-content').first()).toContainText('button_a');
  return page;
}

test('Tablet und Telefon laden nacheinander, jedes auf seinen micro:bit', async ({ browser }) => {
  const { page: pc, code } = await openStation(browser);
  const mia = await openClient(browser, code, 'Mia');
  const noah = await openClient(browser, code, 'Noah', PHONE);
  const send = (p: Page) => p.locator('#send');

  await expect(mia.locator('#status')).toHaveText('micro:bit am PC einstecken');
  await expect(send(mia)).toBeDisabled();

  await usb(pc, "fake.plug('a')");
  await expect(pc.locator('#title')).toHaveText('Bereit');
  await expect(send(noah)).toBeEnabled();
  await usb(pc, 'fake.delay = 1500');
  await send(mia).click();
  await expect(pc.locator('#title')).toHaveText('Mia');
  await expect(noah.locator('#status')).toHaveText('Lädt gerade für Mia');
  await expect(send(noah)).toBeDisabled();
  await expect(mia.locator('#toast')).toHaveText('Geladen! Jetzt den micro:bit ausstecken.');
  await expect(pc.locator('#title')).toHaveText('Mia ✓');
  await expect(noah.locator('#status')).toHaveText('Mia muss noch ausstecken');
  await pc.screenshot({ path: 'test-results/pc-fertig.png' });
  await mia.screenshot({ path: 'test-results/geraet-fertig.png' });

  await usb(pc, "fake.unplug('a'); fake.plug('b'); fake.fail = true");
  await expect(send(noah)).toBeEnabled();
  await send(noah).click();
  await expect(noah.locator('#toast')).toContainText('nicht geklappt');
  await expect(send(mia)).toBeDisabled();
  await usb(pc, 'fake.fail = false');
  await expect(send(noah)).toBeEnabled();
  await send(noah).click();
  await expect(noah.locator('#toast')).toContainText('Geladen');

  await noah.screenshot({ path: 'test-results/telefon-fertig.png' });

  expect(await usb(pc, 'return fake.loaded.map(l => l.serial)')).toEqual(['a', 'b']);
});

test('das Gerät behält das Programm, merkt den Ausfall des PCs und findet ihn wieder', async ({ browser }) => {
  const { page: pc, code } = await openStation(browser);
  const device = await openClient(browser, code, 'Lea');
  const editor = () => device.frameLocator('#ide').locator('.cm-content').first();
  await editor().click();
  await device.keyboard.press('ControlOrMeta+End');
  await device.keyboard.type('# mein Zusatz');
  await expect.poll(() => device.evaluate(() => localStorage.getItem('files')), { timeout: 30_000 }).toContain('# mein Zusatz');
  await device.reload();
  await expect(editor()).toContainText('# mein Zusatz', { timeout: 60_000 });

  await expect(device.locator('#status')).toHaveText('micro:bit am PC einstecken');
  await pc.goto('about:blank');
  await expect(device.locator('#status')).toHaveText('PC nicht verbunden');
  await pc.goto('/station');
  await expect(pc.locator('#code')).toHaveText(code);
  await expect(device.locator('#status')).toHaveText('micro:bit am PC einstecken');
});

test('ein zweites Fenster übernimmt die Station', async ({ browser }) => {
  const { page: pc } = await openStation(browser);
  const second = await pc.context().newPage();
  await second.goto('/station');
  await second.locator('summary').click();
  await expect(second.locator('#allowCommands pre')).toContainText('http://localhost:8787');
  await second.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await second.locator('#revokeCommands button').click();
  await expect(second.locator('#revokeCommands button')).toHaveText('Kopiert ✓');
  expect(await second.evaluate(() => navigator.clipboard.readText())).toContain('reg delete');
  await second.screenshot({ path: 'test-results/pc-einrichten.png', fullPage: true });
  await expect(pc.locator('#overlay')).toContainText('anderen Fenster');
  await expect(second.locator('#overlay')).toBeHidden();
});

test('der Code lässt sich von Hand eintippen, und Fremde kommen nicht als Station hinein', async ({ browser, page }) => {
  const { code } = await openStation(browser);
  await page.goto('/');
  await page.locator('#stationCode').fill('falsch');
  await page.getByRole('button', { name: 'Verbinden' }).click();
  await expect(page.locator('#joinError')).toBeVisible();
  await page.locator('#stationCode').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Verbinden' }).click();
  await expect(page.locator('#status')).toHaveText('micro:bit am PC einstecken');

  const opened = await page.evaluate(
    id =>
      new Promise(resolve => {
        const ws = new WebSocket(`/ws?station=${id}`, ['station', '0'.repeat(32)]);
        ws.onopen = () => resolve(true);
        ws.onerror = () => resolve(false);
      }),
    code.replace('-', '').toLowerCase(),
  );
  expect(opened).toBe(false);
});
