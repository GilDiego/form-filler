// Drives the built extension in a real browser with made-up data. Run: npm run e2e
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer';

const root = path.resolve(import.meta.dirname, '..');
const extensionPath = path.join(root, '.output/chrome-mv3');
const shots = path.join(root, 'test-results');
await mkdir(shots, { recursive: true });

const server = createServer(async (request, response) => {
  try {
    const name = path.basename(new URL(request.url, 'http://x').pathname);
    const body = await readFile(path.join(root, 'e2e/fixtures', name));
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, done));
const url = `http://127.0.0.1:${server.address().port}/form.html`;

const profile = {
  id: 'test', name: 'Test',
  data: { givenName: 'Ana', middleName: 'María', paternalSurname: 'López', maternalSurname: 'Ruiz', email: 'ana@example.test', phone: '9990000000', birthDate: '1990-04-15', gender: 'female', curp: 'XEXX900415MNEXXXA0', rfc: 'XAXX010101000' },
  home: { street: 'Calle 1', exterior: '10', neighborhood: 'Centro', postalCode: '97000', city: 'Mérida', state: 'Yucatán' },
  fiscal: { postalCode: '06000' },
};

const browser = await puppeteer.launch({ enableExtensions: [extensionPath], args: ['--lang=es'], defaultViewport: { width: 900, height: 800 } });
const popupTarget = () => browser.waitForTarget((target) => target.url().endsWith('/popup.html'), { timeout: 10000 });
const until = (page, id, pattern) =>
  page.waitForFunction((i, p) => new RegExp(p).test(document.getElementById(i).textContent), { timeout: 5000 }, id, pattern);
try {
  // The data form opens by itself after installing.
  const welcome = await browser.waitForTarget((target) => target.url().endsWith('/options.html'), { timeout: 10000 });
  const options = await welcome.asPage();
  await options.waitForSelector('#person input');
  await options.type('#name', ' 1');
  await options.type('#person input', 'Escrito');
  const field = (label) => `::-p-xpath(//label[span[starts-with(., "${label}")]]/*[self::input or self::select])`;
  await options.select(await options.$(field('Lada')).then((e) => e.evaluate((n) => (n.id = 'lada', '#lada'))), 'MX');
  await options.type(field('Tel'), '9991234567');
  assert.equal(await options.$eval(field('Tel'), (element) => element.value), '999 123 4567');
  await options.click('summary');
  await options.$eval(field('Régimen'), (element) => (element.id = 'regime'));
  await options.select('#regime', 'other');
  await options.type('#regime + input', '699');
  await options.click('.save .primary');
  await until(options, 'status', '.+');
  const saved = await options.evaluate(async () => (await chrome.storage.local.get('store')).store);
  assert.deepEqual(saved.profiles[0].data, { givenName: 'Escrito', phoneCountry: 'MX', phone: '9991234567', taxRegime: '699' });
  await options.screenshot({ path: path.join(shots, 'options.png'), fullPage: true });
  await options.evaluate((p) => chrome.storage.local.set({ store: { profiles: [p, { ...p, id: 'b', name: 'Work', data: {} }], defaultId: 'test' } }), profile);
  console.log('ok  data form opens on install and saves');

  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle0' });
  const [extension] = [...(await browser.extensions()).values()];
  const values = () =>
    page.evaluate(() => {
      const all = [...document.querySelectorAll('input:not([type=hidden]):not([type=radio]), select, textarea')].map((e) => [e.id, e.value]);
      return {
        ...Object.fromEntries(all),
        city: document.querySelector('#shadow').shadowRoot.querySelector('#city').value,
        col: document.querySelector('iframe').contentDocument.querySelector('#col').value,
        sx: document.querySelector('[name=sx]:checked')?.value ?? '',
      };
    });
  const before = await values();
  await page.triggerExtensionAction(extension);
  const popup = await (await popupTarget()).asPage();
  await until(popup, 'count', '\\d');
  const read = (id) => popup.$eval(`#${id}`, (element) => element.textContent);
  console.log('    popup:', await read('count'), '|', await read('hidden'), '|', await read('detail'), '|', await read('frames'));

  assert.deepEqual(await values(), before);
  console.log('ok  opening it writes nothing');
  assert.match(await read('hidden'), /: 7$/);
  assert.match(await read('frames'), /: 1$/);
  assert.equal(await popup.$eval('#address', (element) => element.hidden), false);
  assert.equal(await popup.$eval('#fill', (element) => element.disabled), true);
  console.log('ok  counts 7 hidden and asks which address');
  assert.match(await page.$eval('#n', (element) => element.style.outline), /rgb\(22, 163, 74\)/);
  assert.match(await page.$eval('#card', (element) => element.style.outline), /rgb\(234, 179, 8\)/);
  assert.equal(await page.evaluate(() => scrollY), 0);

  await popup.click('input[value=fiscal]');
  await popup.waitForFunction(() => !document.getElementById('fill').disabled);
  const promised = Number(/\d+/.exec(await read('count'))[0]);
  await page.screenshot({ path: path.join(shots, 'marked.png') });
  await popup.screenshot({ path: path.join(shots, 'popup.png') });
  await popup.click('#fill');
  await until(popup, 'count', '^(Filled|Llenados)');
  const after = await values();
  assert.deepEqual(after, {
    ...before,
    n: 'Ana María', ap: 'López', am: 'Ruiz', cel: '9990000000', curp: profile.data.curp, born: '1990-04-15', sx: 'M',
    st: 'Calle 1', ext: '10', state: '31', rfc: profile.data.rfc, cp: '06000', city: 'Mérida', col: 'Centro',
  });
  assert.equal(Number(/\d+/.exec(await read('count'))[0]), promised);
  console.log('ok  fills exactly the promised fields; hidden, card, comments and typed email untouched');
  assert.equal(await page.evaluate(() => window.submitted), 0);
  assert.ok((await page.evaluate(() => window.events)).includes('n'));
  console.log('ok  the page hears the changes and nothing is submitted');

  await popup.close();
  await page.waitForFunction(() => !document.querySelector('#n').style.outline, { timeout: 5000 });
  assert.equal(await page.evaluate(() => document.querySelector('#n').hasAttribute('style')), false);
  console.log('ok  closing it removes every mark');
} finally {
  await browser.close();
  server.close();
}
