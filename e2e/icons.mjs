// Draws public/icon/*.png. Run by hand only when the icon changes: node e2e/icons.mjs
import puppeteer from 'puppeteer';

const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 16 16" style="display:block">
  <rect width="16" height="16" rx="3.5" fill="#15803d"/><rect x="3" y="3.6" width="10" height="3.2" rx="1" fill="#fff"/>
  <path d="M4 11l2.6 2.4L12.4 8.6" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const browser = await puppeteer.launch();
const page = await browser.newPage();
for (const size of [16, 32, 48, 128]) {
  await page.setViewport({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:transparent">${svg(size)}`);
  await page.screenshot({ path: `public/icon/${size}.png`, omitBackground: true });
}
await browser.close();
