import { byId, kindLabel, t, translatePage } from '../../lib/i18n';
import type { FieldReport, FillReport, PageRequest, ScanReport } from '../../lib/messages';
import { planFill, type Plan } from '../../lib/plan';
import { defaultProfile, type Profile } from '../../lib/profile';
import { buildReport } from '../../lib/report';
import { loadStore } from '../../lib/store';

/** The page and each frame of the same site answer on their own. */
interface Frame {
  frameId: number;
  report: ScanReport;
}

const count = byId('count', HTMLParagraphElement);
const hidden = byId('hidden', HTMLSpanElement);
const hiddenRow = byId('hidden-row', HTMLDivElement);
const detail = byId('detail', HTMLParagraphElement);
const list = byId('names', HTMLUListElement);
const address = byId('address', HTMLFieldSetElement);
const framesNote = byId('frames', HTMLParagraphElement);
const chooser = byId('chooser', HTMLLabelElement);
const select = byId('profile', HTMLSelectElement);
const action = byId('action', HTMLDivElement);
const fillButton = byId('fill', HTMLButtonElement);
const undoButton = byId('undo', HTMLButtonElement);
const reportButton = byId('report', HTMLButtonElement);
const skipped = byId('skipped', HTMLParagraphElement);

let tabId = -1;
let site = '';
let frames: Frame[] = [];
let plans: Array<{ frameId: number; plan: Plan }> = [];
let ready = new Set<FieldReport>();
let profile: Profile | undefined;
let unclearAs: 'home' | 'fiscal' | null = null;
/** Something was filled since the popup opened, so it can be undone. */
let canUndo = false;

const send = <T>(frameId: number, request: PageRequest): Promise<T> => browser.tabs.sendMessage(tabId, request, { frameId });
const sum = (numbers: number[]) => numbers.reduce((total, value) => total + value, 0);
const visibleTotal = () => sum(frames.map(({ report }) => report.fields.length));

/** Fields as the page calls them. One without a readable label gets the name of its data. */
function fieldNames(fields: FieldReport[]): string[] {
  const names = fields.map(({ label, kind }) => label || (kind ? kindLabel(kind) : '')).filter(Boolean);
  // Two fields can share a name, like the postal code of each address.
  return [...Map.groupBy(names, (name) => name)].map(([name, { length }]) => (length > 1 ? `${name} (${length})` : name));
}

/** One name per line, in more columns the more there are, so the popup stays short. */
function listNames(names: string[]) {
  list.replaceChildren(
    ...names.map((name) => {
      const item = document.createElement('li');
      item.textContent = name;
      return item;
    }),
  );
  list.hidden = names.length === 0;
  document.body.dataset.columns = String(names.length > 12 ? 3 : names.length > 4 ? 2 : 1);
}

async function scan() {
  const injected = await browser.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['/page.js'] });
  frames = await Promise.all(
    injected.map(async ({ frameId }) => ({ frameId, report: await send<ScanReport>(frameId, { type: 'scan' }) })),
  );
}

async function show() {
  const total = visibleTotal();
  const hiddenTotal = sum(frames.map(({ report }) => report.hidden));
  const blocked = sum(frames.map(({ report }) => report.blockedFrames));
  plans = frames.map(({ frameId, report }) => ({
    frameId,
    plan: profile ? planFill(report.fields, profile, unclearAs, report.language) : { ready: [], unclear: 0 },
  }));
  const filled = frames.flatMap(({ report }) => report.fields.filter(({ status }) => status === 'filled'));
  const willFill: FieldReport[] = [];
  const left: FieldReport[] = [];
  plans.forEach(({ plan }, index) => {
    const ids = new Set(plan.ready.map(({ value }) => value.id));
    for (const field of frames[index]!.report.fields) {
      if (ids.has(field.id)) willFill.push(field);
      else if (field.status !== 'filled') left.push(field);
    }
  });
  ready = new Set(willFill);
  const done = ready.size === 0 && filled.length > 0;

  count.textContent = total === 0 ? t('noFields') : done ? t('filled', filled.length, total) : t('willFill', ready.size, total);
  hidden.textContent = t('hidden', hiddenTotal);
  hiddenRow.hidden = hiddenTotal === 0;
  detail.textContent = profile ? '' : t('noProfile');
  listNames(profile ? fieldNames(done ? filled : willFill) : []);
  const names = fieldNames(left).join(', ');
  skipped.textContent = left.length === 0 ? '' : names ? t('skippedNames', left.length, names) : t('skipped', left.length);
  address.hidden = sum(plans.map(({ plan }) => plan.unclear)) === 0;
  framesNote.hidden = blocked === 0;
  framesNote.textContent = t('blockedFrames', blocked);
  reportButton.hidden = total === 0;
  reportButton.textContent = t('copyReport');
  fillButton.disabled = ready.size === 0 || (!address.hidden && unclearAs === null);

  // Fill becomes a check, with Undo next to it, once there is nothing else to fill.
  const finished = done && canUndo;
  action.classList.toggle('done', finished);
  undoButton.hidden = !finished;
  if (finished) {
    await Promise.all(frames.map(({ frameId }) => send(frameId, { type: 'clear' })));
    return;
  }

  await Promise.all(
    plans.map(({ frameId, plan }) => send(frameId, { type: 'mark', values: plan.ready.map(({ value }) => value) })),
  );
}

async function fill() {
  fillButton.disabled = true;
  const reports = await Promise.all(
    plans.map(({ frameId, plan }) => send<FillReport>(frameId, { type: 'fill', values: plan.ready.map(({ value }) => value) })),
  );
  if (reports.some(({ filled }) => filled.length > 0)) canUndo = true;
  // Some lists load after others are filled (state, then city), so look again.
  await scan();
  await show();
  if (canUndo && !undoButton.hidden) undoButton.focus();
}

async function undo() {
  undoButton.disabled = true;
  await Promise.all(frames.map(({ frameId }) => send(frameId, { type: 'undo' })));
  canUndo = false;
  await scan();
  await show();
  undoButton.disabled = false;
  fillButton.focus();
}

async function copyReport() {
  const report = buildReport(
    {
      site,
      version: browser.runtime.getManifest().version,
      fields: frames.flatMap(({ report }) => report.fields),
      hidden: sum(frames.map(({ report }) => report.hidden)),
      blockedFrames: sum(frames.map(({ report }) => report.blockedFrames)),
      ready,
    },
    profile,
  );
  await navigator.clipboard.writeText(report);
  reportButton.textContent = t('copied');
}

async function start() {
  translatePage();
  byId('edit', HTMLButtonElement).addEventListener('click', () => {
    void browser.runtime.openOptionsPage();
    window.close();
  });

  const store = await loadStore();
  profile = defaultProfile(store);
  for (const { id, name } of store.profiles) select.add(new Option(name, id, false, id === profile?.id));
  chooser.hidden = store.profiles.length < 2;

  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id ?? -1;
  site = tab?.url ? new URL(tab.url).host : '';
  try {
    await scan();
  } catch {
    count.textContent = t('noAccess');
    return;
  }
  browser.tabs.connect(tabId);
  await show();

  select.addEventListener('change', () => {
    profile = store.profiles.find(({ id }) => id === select.value);
    void show();
  });
  address.addEventListener('change', () => {
    const picked = address.querySelector<HTMLInputElement>('input:checked')?.value;
    unclearAs = picked === 'home' || picked === 'fiscal' ? picked : null;
    void show();
  });
  fillButton.addEventListener('click', () => void fill());
  reportButton.addEventListener('click', () => void copyReport());
  undoButton.addEventListener('click', () => void undo());
}

void start();
