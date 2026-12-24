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
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${server.address().port}/form.html`;

const profile = {
  id: 'test', name: 'Test',
  data: { givenName: 'Ana', middleName: 'María', paternalSurname: 'López', maternalSurname: 'Ruiz', email: 'ana@example.test', phone: '9990000000', birthDate: '1990-04-15', gender: 'female', curp: 'XEXX900415MNEXXXA0', rfc: 'XAXX010101000' },
  home: { street: 'Calle 1', exterior: '10', neighborhood: 'Centro', postalCode: '97000', city: 'Mérida', state: 'Yucatán', country: 'MX', references: 'Portón azul' },
  fiscal: { postalCode: '06000' },
};

// Chrome takes its language from --lang on Windows, and from LANGUAGE on Linux.
const browser = await puppeteer.launch({ enableExtensions: [extensionPath], args: ['--lang=es'], env: { ...process.env, LANGUAGE: 'es' }, defaultViewport: { width: 900, height: 800 } });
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
  await options.select('#regime', '__other');
  await options.type('#regime + input', '699');
  // Address: control(part) is what is showing, a list or a box.
  const home = (label) => `::-p-xpath(//*[@id="home"]//label[span[text()="${label}"]]/*[not(@hidden)][last()])`;
  const text = (label) => options.$eval(home(label), (e) => (e.tagName === 'SELECT' ? (e.selectedOptions[0]?.text ?? '') : e.value));
  const pick = (label, option) =>
    options.$eval(home(label), (e, wanted) => {
      e.selectedIndex = [...e.options].findIndex((o) => o.text === wanted || o.text.startsWith(`${wanted} (`) || o.text.startsWith(`${wanted}: `));
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }, option);
  const shows = async (label, expected) => {
    for (let tries = 0; (await text(label)) !== expected && tries < 50; tries += 1) await new Promise((r) => setTimeout(r, 50));
    assert.equal(await text(label), expected, label);
  };
  const listed = (label) => options.$eval(home(label), (e) => (e.tagName === 'SELECT' ? e.options.length - 2 : 0));
  const groups = await options.$$eval('#home optgroup, #person optgroup', (all) => all.map((g) => [...g.children].filter((o) => o.value === 'MX').length));
  assert.deepEqual(groups, [1, 1, 1, 1]);
  await pick('País', 'México');
  await options.waitForSelector(home('Estado'));
  await options.type(home('Código postal'), '97000');
  await shows('Municipio o ciudad', 'Mérida');
  await shows('Estado', 'Yucatán');
  const few = await listed('Colonia');
  await pick('Municipio o ciudad', 'Progreso');
  await shows('Código postal', '');
  await pick('Municipio o ciudad', 'Mérida');
  await shows('Municipio o ciudad', 'Mérida');
  const many = await listed('Colonia');
  assert.ok(few > 0 && many > few, `${few} of ${many}`);
  await pick('Colonia', 'Los Cocos');
  await shows('Código postal', '97000');
  await pick('Colonia', 'Otro');
  await options.type(home('Colonia'), 'Mi colonia');
  await options.type(home('Referencias del domicilio'), 'Portón azul');
  console.log(`ok  the code gives state and city, narrows ${many} neighborhoods to ${few}, and any other can be typed`);
  await options.click('.save .primary');
  await until(options, 'status', '^(Guardado|Saved)');
  const saved = await options.evaluate(async () => (await chrome.storage.local.get('store')).store);
  assert.deepEqual(saved.profiles[0].data, { givenName: 'Escrito', phoneCountry: 'MX', phone: '9991234567', taxRegime: '699' });
  assert.deepEqual(saved.profiles[0].home, {
    country: 'MX', postalCode: '97000', state: 'Yucatán', city: 'Mérida', neighborhood: 'Mi colonia', references: 'Portón azul',
  });
  await shows('Colonia', 'Mi colonia');
  await options.screenshot({ path: path.join(shots, 'options.png'), fullPage: true });
  // Deleting: "No" and the close button keep the profile, "Yes" removes it.
  const names = () => options.$$eval('#profile option', (all) => all.map((option) => option.text));
  const open = () => options.$eval('#confirm', (element) => element.matches(':popover-open'));
  await options.click('#new');
  await options.waitForFunction(() => document.querySelectorAll('#profile option').length === 2);
  for (const button of ['.answers button:last-child', '#confirm-close']) {
    await options.click('#delete');
    assert.equal(await open(), true);
    assert.match(await options.$eval('#confirm-text', (element) => element.textContent), /«Nuevo perfil»/);
    if (button === '#confirm-close') await options.screenshot({ path: path.join(shots, 'delete.png') });
    await options.click(button);
    assert.equal(await open(), false);
    assert.equal((await names()).length, 2);
  }
  await options.click('#delete');
  await options.click('#confirm-yes');
  await options.waitForFunction(() => document.querySelectorAll('#profile option').length === 1);
  assert.deepEqual(await names(), ['Personal 1']);
  console.log('ok  deleting asks first and removes only that profile');
  await options.evaluate((p) => chrome.storage.local.set({ store: { profiles: [p, { ...p, id: 'b', name: 'Work', data: {} }], defaultId: 'test' } }), profile);
  await pick('País', 'Estados Unidos');
  await shows('Municipio o ciudad', '');
  assert.equal(await listed('Estado'), 51);
  await options.type(home('Código postal'), '90210');
  await shows('Municipio o ciudad', 'Beverly Hills');
  await shows('Estado', 'California');
  assert.equal(await listed('Colonia'), 0);
  await pick('País', 'Canadá');
  await shows('Código postal', '');
  await options.type(home('Código postal'), 'm5v3l9');
  await shows('Municipio o ciudad', 'Toronto');
  await shows('Estado', 'Ontario');
  await shows('Código postal', 'M5V 3L9');
  await pick('País', 'Argentina');
  await shows('Municipio o ciudad', '');
  assert.equal(await listed('Estado'), 0);
  console.log('ok  the United States and Canada have lists too, and other countries have boxes');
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
  const willFill = () => popup.$$eval('#names li', (all) => all.map((item) => item.textContent).join(', '));
  const hosts = () => page.evaluate(() => [...document.querySelectorAll('html > [popover]')].map((e) => [e.shadowRoot, e.textContent]));
  console.log('    popup:', await read('count'), '|', await read('hidden'), '|', await willFill(), '|', await read('skipped'), '|', await read('frames'));

  assert.deepEqual(await values(), before);
  console.log('ok  opening it writes nothing');
  assert.match(await read('hidden'), /: 7$/);
  assert.match(await read('frames'), /: 1$/);
  assert.equal(await popup.$eval('#address', (element) => element.hidden), false);
  assert.equal(await popup.$eval('#fill', (element) => element.disabled), true);
  console.log('ok  counts 7 hidden and asks which address');
  assert.match(await page.$eval('#n', (element) => element.style.outline), /rgb\(22, 163, 74\)/);
  assert.match(await page.$eval('#card', (element) => element.style.outline), /rgb\(234, 179, 8\)/);
  assert.match(await page.$eval('#card', (element) => element.style.boxShadow), /inset/);
  assert.match(await page.$eval('#n', (element) => element.style.boxShadow), /22 163 74|22, 163, 74/);
  assert.deepEqual(await hosts(), [[null, '']]);
  console.log('ok  previews are shown, and the page cannot read them');
  assert.match(await read('skipped'), /Número de tarjeta/);
  assert.equal(await page.$eval('#search', (element) => element.style.outline), '');
  assert.match(await read('count'), / 20 /);
  assert.equal(await page.evaluate(() => scrollY), 0);

  assert.match(await willFill(), /^Nombre, Apellido, Apellido materno, Celular, CURP/);
  const tip = () => popup.$eval('#why-text', (element) => getComputedStyle(element).visibility);
  assert.equal(await tip(), 'hidden');
  await popup.hover('#why');
  assert.equal(await tip(), 'visible');
  assert.ok(await popup.$eval('#why-text', (element) => element.getBoundingClientRect().top >= 0));
  await popup.screenshot({ path: path.join(shots, 'popup-why.png') });
  await popup.click('input[value=fiscal]');
  await popup.waitForFunction(() => !document.getElementById('fill').disabled);
  const promised = Number(/\d+/.exec(await read('count'))[0]);
  await page.screenshot({ path: path.join(shots, 'marked.png') });
  await popup.screenshot({ path: path.join(shots, 'popup.png') });
  await page.evaluate(() => document.querySelector('#tax').scrollIntoView());
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.screenshot({ path: path.join(shots, 'marked-dark.png') });
  await page.evaluate(() => scrollTo(0, 0));
  const box = (id) => popup.$eval(id, (element) => { const { top, bottom, left, right } = element.getBoundingClientRect(); return { top, bottom, left, right }; });
  const clicked = await box('#fill');
  await popup.click('#fill');
  await until(popup, 'count', '^(Filled|Se llenaron)');
  // Wherever Fill was clicked, a second click must not undo.
  assert.ok((await box('#undo')).bottom <= clicked.top);
  assert.equal(await popup.evaluate(() => document.activeElement?.id), '');
  const after = await values();
  assert.deepEqual(after, {
    ...before,
    n: 'Ana María', ap: 'López', am: 'Ruiz', cel: '9990000000', curp: profile.data.curp, born: '1990-04-15', sx: 'M',
    st: 'Calle 1', ext: '10', state: '31', country: 'MEX', refs: 'Portón azul', rfc: profile.data.rfc, cp: '06000', city: 'Mérida', col: 'Centro',
  });
  // One field empties itself on every change, so it is left out of the count.
  assert.equal(Number(/\d+/.exec(await read('count'))[0]), promised - 1);
  assert.match(await read('skipped'), /Colonia/);
  await popup.screenshot({ path: path.join(shots, 'popup-filled.png') });
  assert.equal(await page.evaluate(() => document.querySelectorAll('[style*="outline"]').length), 0);
  assert.doesNotMatch(await read('skipped'), /Nombre/);
  assert.deepEqual(await hosts(), []);
  console.log('ok  fills exactly the promised fields; hidden, card, comments and typed email untouched');
  assert.equal(await page.evaluate(() => window.submitted), 0);
  assert.ok((await page.evaluate(() => window.events)).includes('n'));
  console.log('ok  the page hears the changes and nothing is submitted');

  const width = () => popup.$eval('#fill', (element) => element.getBoundingClientRect().width);
  await popup.waitForFunction(() => document.getAnimations().length === 0, { timeout: 5000 });
  assert.equal(await width(), 40);
  await popup.screenshot({ path: path.join(shots, 'popup-done.png') });
  await popup.evaluate(() => (navigator.clipboard.writeText = async (text) => void (window.copied = text)));
  await popup.click('#report');
  await until(popup, 'report', '^(Copied|Copiado)');
  const copied = await popup.evaluate(() => window.copied);
  assert.match(copied, /^Form Filler [\d.]+ · 127\.0\.0\.1:\d+\n/);
  assert.match(copied, /"Nombre" · "firstname" · "n" · text → filled as givenName/);
  assert.match(copied, /"Número de tarjeta" · "card" · text → not recognized/);
  for (const value of ['Ana', 'López', '9990000000', profile.data.curp, 'Portón', 'ya@escrito']) assert.ok(!copied.includes(value), value);
  console.log('ok  the report names the fields and has no data');
  await popup.click('#undo');
  await until(popup, 'count', '^(Will fill|Se llenarán)');
  assert.deepEqual(await values(), before);
  assert.equal(await popup.$eval('#undo', (element) => element.hidden), true);
  assert.match(await page.$eval('#n', (element) => element.style.outline), /rgb\(22, 163, 74\)/);
  await popup.waitForFunction(() => document.getAnimations().length === 0, { timeout: 5000 });
  assert.ok((await width()) > 250);
  await popup.click('#fill');
  await until(popup, 'count', '^(Filled|Se llenaron)');
  assert.deepEqual(await values(), after);
  console.log('ok  Fill becomes a round check, and Undo leaves the page as it was');

  await popup.close();
  await page.waitForFunction(() => !document.querySelector('#n').style.outline, { timeout: 5000 });
  assert.equal(await page.evaluate(() => document.querySelector('#n').hasAttribute('style')), false);
  assert.deepEqual(await hosts(), []);
  console.log('ok  closing it removes every mark');

  // A sign-up like the one of AWS: lists drawn by the page, with another country already chosen.
  await page.goto(url.replace('form.html', 'lists.html'), { waitUntil: 'networkidle0' });
  await options.evaluate((p) => chrome.storage.local.set({ store: { profiles: [p], defaultId: 'test' } }), {
    ...profile, data: { ...profile.data, phoneCountry: 'MX' }, home: { ...profile.home, interior: '4' },
  });
  const lists = () =>
    page.evaluate(() => Object.fromEntries([...document.querySelectorAll('input, [aria-haspopup]')].map((e) => [e.id, e.value || e.textContent.trim()])));
  const start = await lists();
  await page.triggerExtensionAction(extension);
  const popup2 = await (await popupTarget()).asPage();
  await until(popup2, 'count', '\\d');
  assert.match(await popup2.$eval('#count', (e) => e.textContent), / 8 .* 9 /);
  assert.deepEqual(await lists(), start);
  await page.screenshot({ path: path.join(shots, 'lists-marked.png') });
  await popup2.click('#fill');
  const locked = () => popup2.$eval('#profile', (e) => e.disabled);
  assert.equal(await locked(), true);
  await until(popup2, 'count', '^(Filled|Se llenaron)');
  assert.deepEqual(await lists(), {
    ...start, code: '+52', phone: '9990000000', country: 'México', line1: 'Calle 1 10', line2: 'Int. 4, Centro', city: 'Mérida', state: 'Yucatán', zip: '97000',
  });
  assert.equal(await page.$$eval('[role=listbox]', (all) => all.length), 0);
  await page.screenshot({ path: path.join(shots, 'lists-filled.png') });
  console.log('ok  picks from lists drawn by the page, changes the default country first and leaves the site menu alone');
  await popup2.click('#undo');
  await until(popup2, 'count', '^(Will fill|Se llenarán)');
  assert.deepEqual(await lists(), start);
  assert.equal(await locked(), false);
  console.log('ok  Undo brings back the default country and phone code');

  // The page goes away under an open popup.
  await popup2.click('#fill');
  await until(popup2, 'count', '^(Filled|Se llenaron)');
  await page.reload({ waitUntil: 'networkidle0' });
  await popup2.click('#undo');
  await until(popup2, 'count', '^(The page changed|La página cambió)');
  assert.equal(await popup2.$eval('#fill', (e) => e.disabled), true);
  assert.equal(await popup2.$eval('#action', (e) => e.classList.contains('done')), false);
  assert.equal(await locked(), true);
  assert.deepEqual(await lists(), start);
  await popup2.close();
  console.log('ok  says so when the page stops answering');
} finally {
  await browser.close();
  server.close();
}
