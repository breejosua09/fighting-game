// Take the entry's screenshots with Playwright's stock Chromium (headless shell),
// per shots.json, then convert each PNG to a JPEG under the 256 KiB dossier cap.
// Usage: node serve.ts --port 8093 (in another shell) && node shots-take.mjs
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const repo = '/home/hatch/workspace/projek-airdrop/makefun/build-fighting-game';
const base = 'http://localhost:8093';
const shots = JSON.parse(readFileSync(`${repo}/shots.json`, 'utf8'));

mkdirSync('/tmp/shots-fighting', { recursive: true });

const browser = await chromium.launch({
  executablePath: '/home/hatch/workspace/projek-airdrop/makefun/pw-tools/hs/chrome-headless-shell-linux64/chrome-headless-shell',
});
try {
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: shot.viewport });
    const errors = [];
    page.on('pageerror', (err) => errors.push(String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    await page.goto(base + '/' + shot.query, { waitUntil: 'load' });
    try {
      await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
    } catch {
      await page.waitForTimeout(2000);
    }
    const png = `/tmp/shots-fighting/${shot.name.replace(/\.jpg$/, '')}.png`;
    await page.screenshot({ path: png });
    console.log('shot', shot.name, shot.query, `${shot.viewport.width}x${shot.viewport.height}`, errors.length ? `ERRORS: ${errors.join(' | ')}` : 'no js errors');
    await page.close();
  }
} finally {
  await browser.close();
}

// Convert to JPEG under 262144 bytes each.
const py = `
import sys
from PIL import Image
src, dest, cap = sys.argv[1], sys.argv[2], int(sys.argv[3])
im = Image.open(src).convert('RGB')
for q in (88, 82, 76, 70, 64, 58, 52):
    im.save(dest, 'JPEG', quality=q)
    import os
    if os.path.getsize(dest) <= cap:
        print(dest, os.path.getsize(dest), 'q', q)
        break
else:
    raise SystemExit('still over cap: ' + dest)
`;
for (const shot of shots) {
  const png = `/tmp/shots-fighting/${shot.name.replace(/\.jpg$/, '')}.png`;
  const dest = `${repo}/screenshots/${shot.name}`;
  execFileSync('python3', ['-c', py, png, dest, '262144'], { stdio: 'inherit' });
}
console.log('done');
