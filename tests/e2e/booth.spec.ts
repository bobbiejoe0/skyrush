import { expect, test, type Browser, type Page } from '@playwright/test';

// End-to-end booth scenario: a fresh event, three phone players play full 60 second runs in parallel,
// the big screen shows them live, then the operator closes the event and reveals the winner.
// Screenshots are written to docs/screenshots for the README and the Devpost gallery.

const SHOTS = 'docs/screenshots';
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const KIOSK = { viewport: { width: 1920, height: 1080 } };

interface Bot {
  name: string;
  aimSkill: number; // 0..1 chance to tap a real target instead of empty sky
  triviaSkill: number; // 0..1 chance to pick the right answer
}

async function playFullRun(page: Page, bot: Bot, shots = false) {
  await page.getByRole('button', { name: /^(PLAY|PRACTICE)$/ }).click();
  await expect(page.locator('.hud')).toBeVisible();
  let shotAim = !shots;
  // Aim phase: tap targets via the scene's botPick hook (the same hook the kiosk attract demo uses).
  while (await page.locator('.hud-phase', { hasText: 'AIM' }).isVisible()) {
    const p = await page.evaluate(() => {
      const w = window as unknown as { skyrush: { stage: { scene: { botPick?: () => { x: number; y: number } | null } | null } } };
      return w.skyrush.stage.scene?.botPick?.() ?? null;
    });
    if (p) {
      const miss = Math.random() > bot.aimSkill;
      await page.mouse.click(miss ? 30 : p.x, miss ? 400 : p.y);
      if (!shotAim) {
        const elapsed = await page.locator('.hud-time').textContent();
        if (Number(elapsed) <= 26) {
          await page.screenshot({ path: `${SHOTS}/phone-aim.png` });
          shotAim = true;
        }
      }
    }
    await page.waitForTimeout(180);
    if (await page.locator('.trivia, .phase-card').count()) break;
  }
  // Trivia phase
  await expect(page.locator('.trivia-q')).toBeVisible({ timeout: 10_000 });
  let shotTrivia = !shots;
  while (await page.locator('.trivia').count()) {
    const buttons = page.locator('.trivia-opt:not([disabled])');
    if ((await buttons.count()) === 4) {
      if (!shotTrivia) {
        await page.screenshot({ path: `${SHOTS}/phone-trivia.png` });
        shotTrivia = true;
      }
      const right = Math.random() < bot.triviaSkill;
      const target = right ? page.locator('.trivia-opt[data-ok="1"]:not([disabled])') : page.locator('.trivia-opt[data-ok="0"]:not([disabled])').first();
      await target.click({ timeout: 2000 }).catch(() => undefined);
    }
    await page.waitForTimeout(350);
  }
  await expect(page.locator('.results')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(1600); // let the score count-up finish
}

async function postName(page: Page, name: string) {
  const input = page.getByLabel('Name for the leaderboard');
  await input.fill('sh1thead');
  await page.getByRole('button', { name: 'Post my score' }).click();
  await expect(page.locator('.name-err')).toContainText('booth-friendly');
  await input.fill(name);
  await page.getByRole('button', { name: 'Post my score' }).click();
  await expect(page.locator('.res-rank')).toBeVisible();
}

async function phone(browser: Browser) {
  const ctx = await browser.newContext(PHONE);
  return ctx.newPage();
}

test('full booth flow: phones play, big screen updates, operator reveals the winner', async ({ browser, request }) => {
  const created = await (await request.post('/api/events', { data: { name: 'Playwright Fan Fest' } })).json();
  const code: string = created.code;
  const opKey: string = created.opKey;
  expect(code).toMatch(/^[A-Z0-9]{5}$/);

  // Big screen first, so it sees the scores arrive.
  const kioskCtx = await browser.newContext(KIOSK);
  const kiosk = await kioskCtx.newPage();
  await kiosk.goto(`/?e=${code}&kiosk`);
  await expect(kiosk.getByText('Scan to play on your phone')).toBeVisible();
  await kiosk.waitForTimeout(2500);
  await kiosk.screenshot({ path: `${SHOTS}/kiosk-attract.png` });

  const bots: Bot[] = [
    { name: 'NOVA', aimSkill: 0.95, triviaSkill: 0.9 },
    { name: 'Gale Force', aimSkill: 0.8, triviaSkill: 0.7 },
    { name: 'drift', aimSkill: 0.6, triviaSkill: 0.5 },
  ];
  const pages = await Promise.all(bots.map(() => phone(browser)));
  await Promise.all(pages.map((p) => p.goto(`/?e=${code}`)));
  await expect(pages[0].getByRole('button', { name: 'PLAY' })).toBeVisible();
  await pages[0].screenshot({ path: `${SHOTS}/phone-home.png` });

  await Promise.all(pages.map((p, i) => playFullRun(p, bots[i], i === 0)));
  await pages[0].screenshot({ path: `${SHOTS}/phone-results.png` });
  for (let i = 0; i < pages.length; i++) await postName(pages[i], bots[i].name);
  await pages[0].screenshot({ path: `${SHOTS}/phone-ranked.png`, fullPage: true });

  // Big screen shows all three within a couple of polls.
  await expect(kiosk.locator('.k-board .board-row')).toHaveCount(3, { timeout: 10_000 });
  await kiosk.waitForTimeout(600);
  await kiosk.screenshot({ path: `${SHOTS}/kiosk-leaderboard.png` });

  // Operator console: close, reveal.
  const opCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const op = await opCtx.newPage();
  await op.goto(`/?e=${code}&op#k=${opKey}`);
  await expect(op.getByRole('heading', { name: 'Event controls' })).toBeVisible();
  await op.getByRole('button', { name: 'Close event' }).click();
  await expect(op.locator('.chip.status')).toHaveText('CLOSED');
  await op.screenshot({ path: `${SHOTS}/operator.png` });
  await op.getByRole('button', { name: 'Reveal winner' }).click();

  await expect(kiosk.locator('.reveal-name')).toBeVisible({ timeout: 15_000 });
  await kiosk.waitForTimeout(1500);
  await kiosk.screenshot({ path: `${SHOTS}/kiosk-reveal.png` });

  // Closed event: phones fall back to practice mode.
  await pages[1].goto(`/?e=${code}`);
  await expect(pages[1].getByRole('button', { name: 'PRACTICE' })).toBeVisible();
  // Close everything so later tests (frame-rate check) do not compete with idle animated pages.
  await Promise.all([kioskCtx.close(), opCtx.close(), ...pages.map((p) => p.context().close())]);
});

test('host flow creates an event and unlocks the operator console', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?host');
  await page.getByLabel('Event name').fill('Judge Test Booth');
  await page.getByRole('button', { name: 'Create event' }).click();
  await expect(page.getByText(/Event [A-Z0-9]{5} is live/)).toBeVisible();
  await page.getByRole('link', { name: 'Open operator console' }).click();
  await expect(page.getByRole('heading', { name: 'Event controls' })).toBeVisible();
});

test('reduced motion and sound toggles persist', async ({ page }) => {
  await page.goto('/');
  const motion = page.getByRole('button', { name: 'Reduced motion' });
  const before = await motion.getAttribute('aria-pressed');
  await motion.click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Reduced motion' })).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true');
});

test('holds a smooth frame rate on a throttled phone during the attract demo', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); // roughly a mid-range phone
  await page.goto('/?kiosk');
  await page.waitForTimeout(6000);
  const fps = await page.evaluate(() => (window as unknown as { skyrush: { fps: number } }).skyrush.fps);
  console.log(`attract demo fps with 4x CPU throttle: ${fps}`);
  expect(fps).toBeGreaterThanOrEqual(50);
});

test('rehearsal tie: sudden death is played on the big screen and decides the winner', async ({ browser, request }) => {
  const { code, opKey } = await (await request.post('/api/events', { data: { name: 'Rehearsal Booth' } })).json();
  const op = (action: string) => request.post(`/api/events/${code}/op`, { data: { action }, headers: { 'x-op-key': opKey } });
  expect((await op('rehearse-tie')).ok()).toBe(true);
  // The reveal is refused while first place is tied.
  const refused = await op('reveal');
  expect(refused.status()).toBe(409);
  expect((await op('sudden-death')).ok()).toBe(true);

  const kioskCtx = await browser.newContext(KIOSK);
  const kiosk = await kioskCtx.newPage();
  await kiosk.goto(`/?e=${code}&kiosk`);
  await expect(kiosk.locator('.duel-panel')).toBeVisible({ timeout: 10_000 });
  await kiosk.screenshot({ path: `${SHOTS}/kiosk-sudden-death.png` });

  for (const name of ['Rehearsal A', 'Rehearsal B']) {
    await kiosk.getByRole('button', { name: `${name}: play duel` }).click();
    await expect(kiosk.locator('.duel-hud')).toBeVisible({ timeout: 10_000 });
    while (await kiosk.locator('.duel-hud').count()) {
      const p = await kiosk.evaluate(() => {
        const w = window as unknown as { skyrush: { stage: { scene: { botPick?: () => { x: number; y: number } | null } | null } } };
        return w.skyrush.stage.scene?.botPick?.() ?? null;
      });
      if (p) {
        await kiosk.waitForTimeout(name === 'Rehearsal A' ? 420 : 260); // B reacts faster and should win
        await kiosk.mouse.click(p.x, p.y);
      }
      await kiosk.waitForTimeout(60);
    }
    await expect(kiosk.locator('.phase-title')).toContainText('s', { timeout: 10_000 });
  }
  const state = await (await request.get(`/api/events/${code}`)).json();
  expect(state.status).toBe('closed');
  expect(state.board[0].name).toBe('Rehearsal B');
  expect((await op('reveal')).ok()).toBe(true);
  await expect(kiosk.locator('.reveal-name')).toHaveText('Rehearsal B', { timeout: 15_000 });
  await kioskCtx.close();
});
