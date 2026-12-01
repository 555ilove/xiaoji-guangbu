const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = __dirname;
const output = path.join(root, '参考截图');
const entry = pathToFileURL(path.join(root, 'index.html')).href;
const executablePath = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

fs.mkdirSync(output, { recursive: true });

async function openPage(browser, viewport, name) {
  const context = await browser.newContext({
    viewport,
    reducedMotion: 'reduce',
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(entry, { waitUntil: 'load' });
  await page.locator('#welcomeGate').waitFor({ state: 'visible' });
  await page.locator('#planetCanvas').waitFor({ state: 'visible' });
  const canvasPixels = await page.locator('#planetCanvas').evaluate(canvas => {
    const context = canvas.getContext('2d');
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let visible = 0;
    for (let index = 3; index < data.length; index += 4) {
      if (data[index] > 0) visible += 1;
    }
    return visible;
  });
  assert.ok(canvasPixels > 100, `${name}: planet canvas is blank`);
  await page.locator('#welcomeNameInput').fill('林深');
  await page.screenshot({ path: path.join(output, `welcome-${name}.png`) });
  await page.locator('#welcomeEnterBtn').click();
  await page.waitForFunction(() => document.querySelector('#welcomeGate')?.classList.contains('is-hidden'));
  await page.locator('#home').waitFor({ state: 'visible' });
  assert.ok(await page.locator('#shelf .tile').count() > 0, `${name}: image shelf is empty`);
  await page.locator('#featureTitle').waitFor({ state: 'visible' });
  await page.waitForTimeout(900);
  await page.locator('#toast').waitFor({ state: 'hidden', timeout: 4000 });
  await page.waitForFunction(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyScrollWidth: document.body.scrollWidth
  }));
  assert.ok(layout.scrollWidth <= layout.clientWidth, `${name}: horizontal overflow ${JSON.stringify(layout)}`);
  const brokenImages = await page.evaluate(() => [...document.images].filter(image => image.src && !image.complete).length);
  assert.equal(brokenImages, 0, `${name}: unresolved images`);
  await page.screenshot({ path: path.join(output, `home-${name}.png`) });

  await page.locator('[data-page="library"]').evaluateAll(elements => {
    const visible = elements.find(element => element.offsetParent !== null);
    visible?.click();
  });
  await page.locator('#library').waitFor({ state: 'visible' });
  await page.screenshot({ path: path.join(output, `library-${name}.png`) });

  await page.locator('#results .timerow').first().click();
  await page.locator('#sheet[open]').waitFor({ state: 'visible' });
  await page.screenshot({ path: path.join(output, `detail-${name}.png`) });
  await page.keyboard.press('Escape');
  await page.locator('#sheet').waitFor({ state: 'hidden' });
  assert.deepEqual(errors, [], `${name}: page errors`);
  await context.close();
}

(async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    await openPage(browser, { width: 1440, height: 900 }, 'desktop');
    await openPage(browser, { width: 390, height: 844 }, 'mobile');
    console.log('WEB BASELINE VERIFY PASS');
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
