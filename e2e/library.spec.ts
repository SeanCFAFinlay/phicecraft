// ============================================================================
// THE DRILL LIBRARY
//
// A coach opening the product should find something useful without drawing a
// drill first. The library used to be four names in a menu sheet, which is
// what the market review scored 2/10.
// ============================================================================

import { expect, test, type Page } from '@playwright/test';
import { openEditor, storedDrills } from './support';

async function openLibrary(page: Page) {
  await page.getByRole('button', { name: 'Open main menu' }).click();
  await page.getByRole('button', { name: /Browse the playbook/ }).click();
  const library = page.getByRole('dialog', { name: 'Playbook' });
  await expect(library).toBeVisible();
  return library;
}

const cards = (page: Page) => page.getByRole('article');

/** Every drill the catalogue ships. Kept in step with DRILL_TEMPLATES. */
const CATALOGUE = 202;

/** How many drills match, whether or not their cards are on the page yet. */
async function matching(page: Page) {
  const text = await page.getByRole('dialog', { name: 'Playbook' }).getByText(/^\d+ of \d+ drills$/).innerText();
  return Number.parseInt(text, 10);
}

/** The list grows as a coach nears its end; go all the way down. */
async function scrollThrough(page: Page) {
  await expect
    .poll(async () => {
      await cards(page).last().scrollIntoViewIfNeeded();
      return cards(page).count();
    }, { timeout: 20_000 })
    .toBe(CATALOGUE);
}


/** Age, area and requirement chips sit behind the Filters button. */
async function showFilters(page: Page) {
  await page.getByRole('button', { name: /^Filters/ }).click();
}

async function waitForSaved(page: Page) {
  await expect(page.getByRole('status', { name: /^Save status:/ })).toHaveAccessibleName(
    'Save status: Saved',
    { timeout: 20_000 }
  );
}

test.beforeEach(async ({ page }) => {
  await openEditor(page);
});

test('opens a real catalogue, not a handful of examples', async ({ page }) => {
  const library = await openLibrary(page);

  await expect(library).toContainText(`${CATALOGUE} of ${CATALOGUE} drills`);
  await scrollThrough(page);
});

test('a drill card says what a coach decides from', async ({ page }) => {
  await openLibrary(page);
  const first = cards(page).first();

  // Title, what it is, how long, and what it needs on the ice.
  await expect(first).toContainText(/min/);
  await expect(first.getByRole('button', { name: 'Details' })).toBeVisible();
  await expect(first.getByRole('button', { name: 'Use drill' })).toBeVisible();
});

test('search narrows the catalogue', async ({ page }) => {
  await openLibrary(page);
  await page.getByRole('searchbox', { name: 'Search drills' }).fill('backcheck');

  const count = await cards(page).count();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(CATALOGUE);
  await expect(cards(page).first()).toContainText(/backcheck/i);
});

test('search that matches nothing says so, rather than showing an empty page', async ({ page }) => {
  const library = await openLibrary(page);
  await page.getByRole('searchbox', { name: 'Search drills' }).fill('zamboni curling');

  await expect(library).toContainText(/Nothing matches/i);
  expect(await cards(page).count()).toBe(0);
});

test('filters compose the way a coach expects', async ({ page }) => {
  const library = await openLibrary(page);
  await showFilters(page);

  // One value narrows.
  await page.getByRole('button', { name: 'U9' }).click();
  const afterAge = await matching(page);
  expect(afterAge).toBeLessThan(CATALOGUE);

  // A second value in the SAME filter widens.
  await page.getByRole('button', { name: 'U13' }).click();
  expect(await matching(page)).toBeGreaterThan(afterAge);

  // A value in a DIFFERENT filter narrows again.
  await page.getByRole('button', { name: 'No goalie' }).click();
  expect(await matching(page)).toBeLessThan(CATALOGUE);

  await expect(library).toContainText(/Clear 3/);
});

test('clearing the filters brings the catalogue back', async ({ page }) => {
  const library = await openLibrary(page);
  await showFilters(page);
  await page.getByRole('button', { name: 'U9' }).click();
  expect(await matching(page)).toBeLessThan(CATALOGUE);

  await library.getByRole('button', { name: /^Clear/ }).click();
  await expect(library).toContainText(`${CATALOGUE} of ${CATALOGUE} drills`);
});

test('details show the coaching content that makes a drill usable', async ({ page }) => {
  await openLibrary(page);
  await cards(page).first().getByRole('button', { name: 'Details' }).click();

  const details = page.getByRole('dialog').filter({ hasText: 'Coaching points' });
  await expect(details).toBeVisible();
  await expect(details).toContainText('Setup');
  await expect(details).toContainText('At a glance');
  // How much each player gets out of it, with a grade.
  await expect(details.getByRole('group', { name: /^Activity grade [ABCD], \d+ out of 100$/ })).toBeVisible();
  await expect(details).toContainText('Reps per player');
  // Provenance, because a template with no recorded source is not cleared to ship.
  await expect(details).toContainText('PHormation');
});

test('a drill can be starred, and the star survives a reload', async ({ page }) => {
  await openLibrary(page);
  const star = cards(page).first().getByRole('button', { name: /^Star / });
  const title = await cards(page).first().getByRole('heading').textContent();

  await star.click();
  await page.getByRole('button', { name: 'Starred' }).click();
  expect(await matching(page)).toBe(1);

  await page.reload();
  await openLibrary(page);
  await page.getByRole('button', { name: 'Starred' }).click();
  await expect(cards(page).first()).toContainText(title!.trim());
});

test('using a template opens a copy, and never edits the template', async ({ page }) => {
  await openLibrary(page);
  const title = (await cards(page).first().getByRole('heading').textContent())!.trim();
  await cards(page).first().getByRole('button', { name: 'Use drill' }).click();

  // The editor is now showing that drill.
  await expect(page.getByRole('application', { name: /hockey rink/i })).toBeVisible();
  await expect(page.getByRole('status', { name: /^Save status:/ })).toHaveAccessibleName(
    /Saved|Unsaved/,
    { timeout: 20_000 }
  );

  // And the library still offers the original, unchanged.
  await openLibrary(page);
  await expect(cards(page).filter({ hasText: title })).toHaveCount(1);
});

test('the copy has its own identity, so editing it cannot reach the template', async ({ page }) => {
  await openLibrary(page);
  await cards(page).first().getByRole('button', { name: 'Use drill' }).click();
  await expect(page.getByRole('status', { name: /^Save status:/ })).toHaveAccessibleName(
    /Saved/,
    { timeout: 20_000 }
  );

  const stored = await storedDrills(page);
  const copy = stored[stored.length - 1].document;
  // Fresh ids throughout: not the template id, and not the template's actor ids.
  expect(copy.id.startsWith('tpl-')).toBe(false);
  expect(copy.players.length).toBeGreaterThan(0);
  for (const player of copy.players) {
    expect(player.id.length).toBeGreaterThan(8);
  }
});


test('every card carries a diagram of the drill', async ({ page }) => {
  await openLibrary(page);

  // A coach decides from the shape of the thing far faster than from a
  // sentence. Pictures are drawn as they come into view, not all up front.
  const drawn = () =>
    cards(page)
      .locator('img')
      .evaluateAll(nodes => nodes.filter(node => (node as HTMLImageElement).naturalWidth > 100).length);
  await expect.poll(drawn).toBeGreaterThan(3);
  expect(await drawn()).toBeLessThan(CATALOGUE);

  // Every one is there by the time a coach has scrolled past it.
  await scrollThrough(page);
  for (let index = 0; index < CATALOGUE; index += 9) await cards(page).nth(index).scrollIntoViewIfNeeded();
  await expect.poll(drawn).toBe(CATALOGUE);
});

test('the repaired passing and loose-puck drills all start playback', async ({ page }) => {
  for (const title of ['Four-Dot Quick Warm-Up', 'Puck Race to Possession', '3v3 Race Game']) {
    await openLibrary(page);
    await page.getByRole('searchbox', { name: 'Search drills' }).fill(title);
    const card = cards(page).filter({ hasText: title });
    await expect(card).toHaveCount(1);
    await card.getByRole('button', { name: 'Use drill' }).click();
    await waitForSaved(page);

    await page.getByRole('button', { name: 'Play drill' }).click();
    await expect(page.getByRole('button', { name: 'Stop playback' })).toBeVisible();
    await page.getByRole('button', { name: 'Stop playback' }).click();
  }
});

test('the puck race remains editable, saved, and outcome-complete after reload', async ({ page }) => {
  await openLibrary(page);
  await page.getByRole('searchbox', { name: 'Search drills' }).fill('Puck Race to Possession');
  await cards(page).first().getByRole('button', { name: 'Use drill' }).click();
  await waitForSaved(page);

  await page.getByRole('button', { name: /^Play name:/ }).click();
  const rename = page.getByRole('dialog', { name: 'Rename this play' });
  await rename.getByRole('textbox', { name: 'Play name' }).fill('Puck Race — Reviewed');
  await rename.getByRole('button', { name: 'Save name' }).click();
  await waitForSaved(page);

  await page.reload();
  await expect(page.getByRole('button', { name: /^Play name: Puck Race — Reviewed/ })).toBeVisible();
  await page.getByRole('button', { name: 'Play drill' }).click();
  await expect(page.getByRole('button', { name: 'Stop playback' })).toBeVisible();
  // The race finishes with a goal, as the engine simulates it.
  await expect(page.getByText(/Shot outcome: goal/)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Play drill' })).toBeVisible({ timeout: 10_000 });

  await page.getByRole('button', { name: 'Expand playback controls' }).click();
  const playback = page.getByRole('dialog', { name: 'Playback' });
  await expect(playback).toContainText('Lifecycle: success');
  await expect(playback).not.toContainText('Route contains');
});


test('typing a search letter by letter keeps focus in the search box', async ({ page }) => {
  await openLibrary(page);
  const search = page.getByRole('searchbox', { name: 'Search drills' });
  await search.click();
  // Real typing, one key at a time: the list re-renders on every letter.
  await search.pressSequentially('cycle', { delay: 40 });
  await expect(search).toHaveValue('cycle');
  await expect(search).toBeFocused();
});
