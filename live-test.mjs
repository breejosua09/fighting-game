// Live gameplay smoke test: open the game with no ?shot, press Enter to start,
// fight with scripted keys for a few seconds, and screenshot the result.
// Prints page errors (failing the run) and the match state read from the page.
import { chromium } from 'playwright-core';

const base = 'http://localhost:8093';
const browser = await chromium.launch({
  executablePath: '/home/hatch/workspace/projek-airdrop/makefun/pw-tools/hs/chrome-headless-shell-linux64/chrome-headless-shell',
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: '/tmp/shots-fighting/live-title.png' });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2000);
  // P1 walks in and throws punches/kicks; P2 walks in too.
  await page.keyboard.down('KeyD');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyD');
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyG');
  await page.waitForTimeout(300);
  await page.keyboard.press('KeyH');
  await page.waitForTimeout(600);
  await page.keyboard.press('Comma');
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/shots-fighting/live-fight.png' });
  const state = await page.evaluate(() => {
    const c = document.getElementById('game');
    return { canvas: !!c, w: c.width, h: c.height, status: document.getElementById('status').textContent };
  });
  console.log('page state:', JSON.stringify(state));
  console.log('js errors:', errors.length ? errors.join(' | ') : 'none');
} finally {
  await browser.close();
}
if (errors.length) process.exit(1);
console.log('live smoke test passed');
