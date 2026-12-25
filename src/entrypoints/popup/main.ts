import { byId, kindLabel, t, translatePage } from '../../lib/i18n';
import type { FieldReport, PageAnswer, PageReplies, PageRequest, ScanReport } from '../../lib/messages';
import { pickOption, planFill, type Plan, type PlannedField } from '../../lib/plan';
import { defaultProfile, type Profile } from '../../lib/profile';
import { buildReport } from '../../lib/report';
import { loadStore } from '../../lib/store';
import { valueFor } from '../../lib/values';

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

async function send<R extends PageRequest>(frameId: number, request: R): Promise<PageReplies[R['type']]> {
  const answer: PageAnswer<R['type']> = await browser.tabs.sendMessage(tabId, request, { frameId });
  if (!answer.ok) throw new Error(answer.message);
  return answer.value;
}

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

const planFor = (report: ScanReport): Plan =>
  profile ? planFill(report.fields, profile, unclearAs, report.language) : { ready: [], unclear: 0 };

async function scan() {
  const injected = await browser.scripting.executeScript({ target: { tabId, allFrames: true }, files: ['/page.js'] });
  frames = await Promise.all(
    injected.map(async ({ frameId }) => ({ frameId, report: await send(frameId, { type: 'scan' }) })),
  );
}

async function show() {
  const total = visibleTotal();
  const hiddenTotal = sum(frames.map(({ report }) => report.hidden));
  const blocked = sum(frames.map(({ report }) => report.blockedFrames));
  plans = frames.map(({ frameId, report }) => ({ frameId, plan: planFor(report) }));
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

  // Fill becomes a check, and Undo appears next to the title, once there is nothing else to fill.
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

/** Opens a list drawn by the page, finds the option for the profile and picks it. */
async function fillList(frameId: number, field: FieldReport, replace: boolean): Promise<number> {
  const { kind } = field;
  const scope = field.scope === 'unclear' ? unclearAs : field.scope;
  if (!profile || !kind || !scope) return 0;
  const { options } = await send(frameId, { type: 'open', id: field.id, replace });
  if (options.length === 0) return 0;
  const option = pickOption(options, kind, valueFor(kind, profile, scope), profile);
  return (await send(frameId, { type: 'choose', option })).filled.length;
}

/** Writes some fields of a frame, first the ones to type and then its lists, one at a time. */
async function write(frameId: number, report: ScanReport, planned: PlannedField[]): Promise<number> {
  const values = planned.map(({ value }) => value);
  const { filled } = await send(frameId, { type: 'fill', values });
  let total = filled.length;
  for (const value of values) if ('list' in value) total += await fillList(frameId, report.fields[value.id]!, value.replace === true);
  return total;
}

async function fillFrame(frameId: number, report: ScanReport, plan: Plan): Promise<number> {
  const countries = plan.ready.filter(({ kind }) => kind === 'country');
  const total = countries.length > 0 ? await write(frameId, report, countries) : 0;
  if (total === 0) return write(frameId, report, plan.ready.filter(({ kind }) => kind !== 'country'));
  // Another country can bring other states, or even other fields: look again before going on.
  await send(frameId, { type: 'settle' });
  const now = await send(frameId, { type: 'scan' });
  return total + (await write(frameId, now, planFor(now).ready));
}

async function fill() {
  fillButton.disabled = true;
  const filled = await Promise.all(plans.map(({ frameId, plan }, index) => fillFrame(frameId, frames[index]!.report, plan)));
  if (sum(filled) > 0) canUndo = true;
  // Some lists load after others are filled (state, then city), so look again.
  await scan();
  await show();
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

/**
 * The page went to another address or failed halfway: say so instead of waiting forever.
 * The choices stay locked, because another frame may still be filling.
 */
function stop(error: unknown) {
  console.error(error);
  count.textContent = t('pageStopped');
  listNames([]);
  skipped.textContent = '';
  action.classList.remove('done');
  fillButton.disabled = true;
  undoButton.hidden = true;
  select.disabled = true;
  address.disabled = true;
}

/** Nobody can change the profile or the address halfway, which would mix the data of two. */
async function withChoicesLocked(work: () => Promise<void>) {
  select.disabled = true;
  address.disabled = true;
  try {
    await work();
    select.disabled = false;
    address.disabled = false;
  } catch (error) {
    stop(error);
  }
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
  await show().catch(stop);

  select.addEventListener('change', () => {
    profile = store.profiles.find(({ id }) => id === select.value);
    void show().catch(stop);
  });
  address.addEventListener('change', () => {
    const picked = address.querySelector<HTMLInputElement>('input:checked')?.value;
    unclearAs = picked === 'home' || picked === 'fiscal' ? picked : null;
    void show().catch(stop);
  });
  fillButton.addEventListener('click', () => void withChoicesLocked(fill));
  reportButton.addEventListener('click', () => void copyReport());
  undoButton.addEventListener('click', () => void withChoicesLocked(undo));
}

void start();
