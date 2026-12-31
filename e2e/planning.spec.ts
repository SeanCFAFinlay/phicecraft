// ============================================================================
// PLANNING - calendar, practice links, drill videos, history and lineups.
// ============================================================================

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test, expect, type Page } from '@playwright/test';
import { openEditor } from './support';

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

async function openFromMore(page: Page, item: RegExp, dialog: string) {
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: item }).click();
  const sheet = page.getByRole('dialog', { name: dialog, exact: true });
  await expect(sheet).toBeVisible();
  return sheet;
}

/** No serious accessibility problems, and nothing wider than the screen. */
async function checkSurface(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => null))));
  await page.addScriptTag({ content: AXE });
  const problems = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (o: unknown) => Promise<{ violations: { id: string; impact: string; nodes: { html: string }[] }[] }> } }).axe;
    const { violations } = await axe.run({ resultTypes: ['violations'] });
    return violations
      .filter(v => v.impact === 'serious' || v.impact === 'critical')
      .map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.html.slice(0, 160)).join(' | ')}`);
  });
  expect(problems).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test('a practice is scheduled, copied weekly, and opened by someone else from its link', async ({ page, browser }, info) => {
  await openEditor(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => void ((window as unknown as { copied: string }).copied = text) },
      configurable: true,
    });
  });
  const planner = await openFromMore(page, /^Practice plans/, 'Practice plans');

  // A video on the first drill travels with the practice.
  await planner.getByRole('button', { name: /^Edit Four Dot/ }).click();
  await planner.getByLabel('Video link').fill('youtu.be/warmup');
  await planner.getByLabel('Video link').blur();
  await expect(planner.getByRole('link', { name: /^Video \(YouTube\): Four Dot/ })).toHaveAttribute('href', 'https://youtu.be/warmup');
  await planner.getByLabel('Start time').fill('18:30');

  await planner.getByRole('button', { name: 'Calendar', exact: true }).click();
  const calendar = planner.getByRole('region', { name: 'Practice calendar' });
  await calendar.getByLabel('Weeks in a row').fill('3');
  await calendar.getByRole('button', { name: /^Copy “/ }).click();
  await expect(calendar.getByRole('status')).toHaveText('Copied to this day for 3 weeks.');
  await expect(calendar.getByRole('button', { name: 'Save for my phone calendar (3)' })).toBeEnabled();
  await checkSurface(page);
  await page.screenshot({ path: info.outputPath('calendar.png') });
  const download = page.waitForEvent('download');
  await calendar.getByRole('button', { name: /^Save for my phone/ }).click();
  const ics = readFileSync(await (await download).path(), 'utf8');
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
  expect(ics).toContain('T183000');

  await planner.getByRole('button', { name: 'Share link', exact: true }).click();
  await expect(planner.getByText(/^Practice link copied/)).toBeVisible();
  const link = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  expect(link.length).toBeLessThan(12000);

  // Another person, on another device.
  const other = await browser.newContext({ viewport: page.viewportSize(), baseURL: info.project.use.baseURL });
  const visitor = await other.newPage();
  await visitor.goto(link);
  const shared = visitor.getByRole('dialog', { name: '60-min team pace, breakout and neutral-zone flow' });
  await expect(shared).toBeVisible();
  await expect(shared.getByRole('listitem').filter({ hasText: 'Four Dot Flow Warm-up' }).getByRole('img')).toBeVisible();
  await expect(shared.getByRole('link', { name: /YouTube/ })).toHaveAttribute('href', 'https://youtu.be/warmup');
  expect(visitor.url()).not.toContain('practice=');
  await checkSurface(visitor);
  await visitor.screenshot({ path: info.outputPath('shared.png') });
  await shared.getByRole('button', { name: 'Save to my plans' }).click();
  await expect(shared.getByText('Saved to your practice plans.')).toBeVisible();
  await shared.getByRole('button', { name: /^Watch on the ice: Four Dot/ }).click();
  await expect(shared).toBeHidden();
  await expect(visitor.getByRole('button', { name: /^(Pause|Stop) playback$/ }).first()).toBeVisible();
  await other.close();
});

test('running a drill puts it in the history', async ({ page }) => {
  await openEditor(page);
  const planner = await openFromMore(page, /^Practice plans/, 'Practice plans');
  await expect(planner.getByText('Not run yet').first()).toBeVisible();
  await planner.getByRole('button', { name: 'Run practice' }).click();
  await page.getByRole('button', { name: 'Done, next drill' }).click();
  await page.getByRole('button', { name: 'Exit', exact: true }).click();
  await expect(planner.getByText('Last run today · 1 time')).toHaveCount(1);
});

test('a lineup is filled, a player marked away, and it is still there after a reload', async ({ page }, info) => {
  await openEditor(page);
  const roster = [['9', 'Lee', 'LW'], ['19', 'Cam', 'C'], ['7', 'Rae', 'RW'], ['4', 'Dee', 'D'], ['5', 'Kit', 'D'], ['31', 'Gus', 'G']]
    .map(([number, name, role]) => ({ number, name, role }));
  await page.evaluate(players => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('phicecraft');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const store = db.transaction('meta', 'readwrite').objectStore('meta');
      const value = [{ id: 'hawks', name: 'Hawks', colour: '#0ea5e9', roster: players }];
      const put = store.put(store.keyPath ? { [String(store.keyPath)]: 'coaching.teams.v1', value } : value, ...(store.keyPath ? [] : ['coaching.teams.v1']));
      put.onerror = () => reject(put.error);
      put.onsuccess = () => { db.close(); resolve(); };
    };
  }), roster);

  let lineup = await openFromMore(page, /^Lineup/, 'Lineup');
  await lineup.getByRole('button', { name: 'Fill empty spots' }).click();
  await expect(lineup.getByLabel('Line 1 C', { exact: true })).toHaveValue('19|Cam');
  await lineup.getByRole('button', { name: '#19 Cam' }).click();
  await expect(lineup.getByLabel('Line 1 C', { exact: true })).toHaveValue('');
  await checkSurface(page);
  await page.screenshot({ path: info.outputPath('lineup.png') });

  await page.reload();
  lineup = await openFromMore(page, /^Lineup/, 'Lineup');
  await expect(lineup.getByLabel('Line 1 LW', { exact: true })).toHaveValue('9|Lee');
  await expect(lineup.getByRole('button', { name: '#19 Cam (away)' })).toBeVisible();
});
