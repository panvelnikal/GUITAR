import { expect, test } from '@playwright/test';

// Exercises the core "first launch" journey from spec section 3, against
// a real production build with a synthetic (fake) camera and microphone —
// so actual getUserMedia permission handling, device readiness UI, and
// hand-tracking model loading are all exercised, not mocked away.

test('welcome screen loads fast and shows the single primary action', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /let's make some music/i })).toBeVisible();
  await expect(page.getByRole('button', { name: "Let's start!" })).toBeVisible();
});

test('camera check reaches "ready" with a synthetic camera and no console errors', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await page.goto('/');
  await page.getByRole('button', { name: "Let's start!" }).click();

  await expect(page.getByText('Great! I can see you!')).toBeVisible({ timeout: 15_000 });
  expect(consoleErrors).toEqual([]);
});

test('full onboarding golden path: camera -> mic -> instrument -> gesture tutorial', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: "Let's start!" }).click();

  await expect(page.getByText('Great! I can see you!')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Continue' }).click();

  // Fake audio devices in Chromium emit a steady synthetic tone, so the
  // mic level meter should cross the "heard" threshold on its own.
  await expect(page.getByText('Great! I can hear you!')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Pick an instrument.' })).toBeVisible();
  await page.getByRole('button', { name: /Guitar/ }).click();

  await expect(page.getByRole('button', { name: 'Tap to start sound' })).toBeVisible();
  await page.getByRole('button', { name: 'Tap to start sound' }).click();

  // Hand tracking either becomes ready (model loaded) or fails with a
  // friendly, actionable message — never a blank screen or a crash.
  const ready = page.getByText('Hold your hand up where I can see it.');
  const trouble = page.getByText("Your hand-tracking system couldn't start.");
  await expect(ready.or(trouble)).toBeVisible({ timeout: 20_000 });
});
