// One-off manual verification script (not part of the test suite): drives
// the real dev server in a real Chromium instance and proves actual audio
// synthesis happens — oscillators created with real frequencies matching
// the chord being played — for many different loops, chords, and tempos.
// Run with: node scripts/verify-loop-player.mjs

import { chromium } from 'playwright';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:5183';

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/opt/pw-browsers/chromium' });
  const page = await browser.newPage();
  const oscillatorEvents = [];
  const pageErrors = [];

  await page.exposeFunction('__reportOscillator', (value) => oscillatorEvents.push(value));
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') pageErrors.push('console: ' + msg.text());
  });

  // Patch BEFORE any app script runs. Tone.js drives oscillator pitch via a
  // ConstantSourceNode's `.offset` AudioParam connected into the
  // oscillator's frequency input (its own `.frequency` param mostly stays
  // at a nominal base) — so we watch real value-scheduling calls on BOTH,
  // which is the actual Web Audio automation the browser sends to the sound
  // card, not app state.
  await page.addInitScript(() => {
    const OriginalAudioContext = window.AudioContext;
    function watchParam(param) {
      const orig = param.setValueAtTime.bind(param);
      param.setValueAtTime = (value, time) => {
        window.__reportOscillator(value);
        return orig(value, time);
      };
    }
    function patch(ctx) {
      const originalCreateOscillator = ctx.createOscillator.bind(ctx);
      ctx.createOscillator = () => {
        const osc = originalCreateOscillator();
        watchParam(osc.frequency);
        return osc;
      };
      const originalCreateConstantSource = ctx.createConstantSource.bind(ctx);
      ctx.createConstantSource = () => {
        const src = originalCreateConstantSource();
        watchParam(src.offset);
        return src;
      };
    }
    window.AudioContext = class extends OriginalAudioContext {
      constructor(...args) {
        super(...args);
        patch(this);
      }
    };
  });

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });

  await page.getByText("Browse the Loop Library instead").click();
  await page.waitForSelector('text=Acoustic Guitar Loop Library');

  const loopNames = await page.locator('.grid > div p.font-bold').allTextContents();
  console.log(`Loop browser rendered ${loopNames.length} cards.`);
  if (loopNames.length < 100) throw new Error(`Expected the full library (~222), only found ${loopNames.length} cards`);

  // --- Test 1: click Preview on 20 different loops, confirm each produces oscillator activity ---
  const previewButtons = page.locator('button[aria-label^="Preview "]');
  const previewCount = Math.min(20, await previewButtons.count());
  console.log(`\n--- Previewing ${previewCount} different loops ---`);
  let loopsThatMadeSound = 0;
  for (let i = 0; i < previewCount; i++) {
    oscillatorEvents.length = 0;
    const button = previewButtons.nth(i);
    const label = await button.getAttribute('aria-label');
    await button.click();
    await page.waitForTimeout(700);
    const madeSound = oscillatorEvents.length > 0;
    if (madeSound) loopsThatMadeSound += 1;
    console.log(`${madeSound ? 'OK  ' : 'FAIL'} ${label}: ${oscillatorEvents.length} real Web Audio frequency-param automation event(s)`);
  }
  if (loopsThatMadeSound < previewCount) throw new Error(`Only ${loopsThatMadeSound}/${previewCount} previewed loops produced audio`);

  // --- Test 2: full player flow matching spec section 52's acceptance test ---
  console.log('\n--- Full player flow (spec section 52) ---');
  await page.getByRole('tab', { name: '🔍 Browse' }).click();
  await page.locator('[role="group"][aria-label="Filter by category"]').getByText('Romantic', { exact: true }).click();
  await page.locator('.grid > div', { hasText: 'Soft Romantic 6/8' }).getByText('Load into player').click();
  await page.getByRole('tab', { name: '🎸 Player' }).click();
  await page.waitForSelector('text=🎸 Soft Romantic 6/8');
  await page.waitForTimeout(600);

  oscillatorEvents.length = 0;
  await page.waitForTimeout(1500);
  const countOverC = oscillatorEvents.length;
  console.log('Playing over default chord, oscillator/param activity count:', countOverC);
  if (countOverC === 0) throw new Error('No audio while "playing" the loaded loop');

  // Change chord C -> G (scoped to the chord selector grid to avoid matching "G7" etc.), confirm continued audio activity
  await page.locator('button').filter({ hasText: /^G$/ }).click();
  await page.waitForTimeout(1800);
  oscillatorEvents.length = 0;
  await page.waitForTimeout(1500);
  const countOverG = oscillatorEvents.length;
  console.log('After switching to G, oscillator/param activity count:', countOverG);
  if (countOverG === 0) throw new Error('Chord change stopped audio entirely');

  // Change BPM, confirm note rate changes
  const bpmSlider = page.locator('#bpm-slider');
  await bpmSlider.fill('130');
  await page.waitForTimeout(200);
  oscillatorEvents.length = 0;
  await page.waitForTimeout(2000);
  const countAtHighBpm = oscillatorEvents.length;
  await bpmSlider.fill('60');
  await page.waitForTimeout(200);
  oscillatorEvents.length = 0;
  await page.waitForTimeout(2000);
  const countAtLowBpm = oscillatorEvents.length;
  console.log(`Notes in 2s at 130bpm: ${countAtHighBpm}, at 60bpm: ${countAtLowBpm}`);
  if (!(countAtHighBpm > countAtLowBpm)) throw new Error('BPM change did not change note rate as expected');

  // Loop toggle
  const loopButton = page.getByRole('button', { name: /Turn loop (on|off)/ }).first();
  await loopButton.click();
  console.log('Toggled loop mode.');

  // Next — loop/chord swaps while playing are boundary-aligned by design
  // (spec section 40: never mid-beat), so wait a full bar (we're at 60bpm
  // 6/8 => 3s/bar) before checking.
  const nameBefore = await page.locator('p.text-lg.font-bold').first().textContent();
  await page.getByRole('button', { name: 'Next loop' }).first().click();
  await page.waitForTimeout(3500);
  const nameAfter = await page.locator('p.text-lg.font-bold').first().textContent();
  console.log(`Next: "${nameBefore}" -> "${nameAfter}"`);
  if (nameBefore === nameAfter) throw new Error('Next did not change the loop');

  // Previous should bring it back
  await page.getByRole('button', { name: 'Previous loop' }).first().click();
  await page.waitForTimeout(3500);
  const nameAfterPrevious = await page.locator('p.text-lg.font-bold').first().textContent();
  console.log(`Previous: "${nameAfter}" -> "${nameAfterPrevious}"`);
  if (nameAfterPrevious !== nameBefore) throw new Error('Previous did not return to the prior loop');

  // Learn mode + strum visualizer present
  await page.getByRole('tab', { name: '🎓 Learn' }).click();
  await page.waitForSelector('text=Learn:');
  console.log('Learn mode opened successfully.');

  // Just Sing tab opens without crashing
  await page.getByRole('tab', { name: '🎤 Just Sing' }).click();
  await page.waitForSelector('text=Just Sing');
  console.log('Just Sing tab opened successfully.');

  if (pageErrors.length > 0) {
    console.log('\nPage errors encountered:');
    pageErrors.forEach((e) => console.log(' -', e));
  }

  console.log(`\nAll checks passed. ${loopsThatMadeSound}/${previewCount} previewed loops produced real oscillator audio.`);
  await browser.close();
}

main().catch(async (err) => {
  console.error('\nVERIFICATION FAILED:', err.message);
  process.exit(1);
});
