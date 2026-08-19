import { expect, test } from '@playwright/test';

// Verifies the CORE DEBUG page (CORE_AUDIT.md, spec Phase 5/30) against a
// real production build with Chromium's synthetic camera/microphone: real
// getUserMedia, real MediaPipe model load, real gesture engine wiring, and
// that every not-yet-implemented field says so instead of showing a fake
// number.

test('debug page connects real camera/mic and never shows a fake value for missing features', async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(err.message));

  await page.goto('/?debug=1');

  await expect(page.getByRole('heading', { name: 'CORE DEBUG' })).toBeVisible();

  // Camera is real: with the synthetic device it must reach CONNECTED, not stay stuck.
  await expect(page.getByText('CONNECTED').first()).toBeVisible({ timeout: 15_000 });

  // Every field that has no real implementation must say so — never a fabricated number.
  for (const label of ['Vocal activity', 'Pitch', 'Key', 'BPM', 'Chord (AI-inferred)', 'Next chord (AI-predicted)']) {
    const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const row = page.locator('dt', { hasText: new RegExp(`^${escaped}$`) }).locator('xpath=following-sibling::dd[1]');
    await expect(row).toHaveText('Not implemented');
  }

  // Before audio is unlocked, the page must not claim the guitar is playing.
  await expect(
    page.locator('dt', { hasText: /^Guitar$/ }).locator('xpath=following-sibling::dd[1]'),
  ).toHaveText('NOT LOADED');

  expect(consoleErrors).toEqual([]);
});

test('unlocking audio on the debug page loads a real Tone.js engine and reports real latency', async ({ page }) => {
  await page.goto('/?debug=1');
  await page.getByRole('button', { name: /Unlock audio/ }).click();

  await expect(
    page.locator('dt', { hasText: /^Guitar$/ }).locator('xpath=following-sibling::dd[1]'),
  ).toHaveText('IDLE', { timeout: 10_000 });

  const latencyRow = page.locator('dt', { hasText: /^Audio latency$/ }).locator('xpath=following-sibling::dd[1]');
  await expect(latencyRow).not.toHaveText('—');
  await expect(latencyRow).toContainText('base');
});
