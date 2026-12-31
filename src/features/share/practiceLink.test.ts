import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findTemplate } from '@/data/templates/registry';
import { createBlockFromDrill, createBlockFromTemplate, createBlankPracticeSession } from '@/domain/practice/practiceStore';
import { setDrillVideo } from '@/domain/practice/drillVideos';
import { buildPracticeUrl, readPracticeCode, takeSharedPracticeFromLocation } from './practiceLink';
import { MAX_SHARE_URL_LENGTH } from './shareLink';

const template = findTemplate('tpl-puck-race')!;
const codeOf = (url: string) => new URL(url).hash.replace('#practice=', '');

// Node has the real compression streams a browser has; the simulated DOM does
// not. So this runs in Node, with just enough browser added.
beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('practice links', () => {
  it('carries a full practice, with diagrams and videos, in a short link', async () => {
    setDrillVideo(template.id, 'https://youtu.be/race');
    const session = {
      ...createBlankPracticeSession(60, 'Tuesday'),
      startTime: '18:30',
      blocks: Array.from({ length: 8 }, () => createBlockFromTemplate(template)),
    };
    const url = await buildPracticeUrl(session, 'https://example.test/');
    expect(url.length).toBeLessThan(MAX_SHARE_URL_LENGTH);
    const back = await readPracticeCode(codeOf(url));
    expect(back).toMatchObject({ title: 'Tuesday', startTime: '18:30' });
    expect(back!.blocks[0].videoUrl).toBe('https://youtu.be/race');
    expect(back!.blocks[0].pinnedRevision).toEqual(template.document);
  });

  it("sends a coach's own drill in full, and leaves private notes behind", async () => {
    const own = { ...structuredClone(template.document), id: 'my-own-drill' };
    const session = {
      ...createBlankPracticeSession(),
      notes: 'private',
      blocks: [{ ...createBlockFromDrill(own), notes: 'also private' }],
    };
    const back = await readPracticeCode(codeOf(await buildPracticeUrl(session, 'https://example.test/')));
    expect(back!.blocks[0].pinnedRevision?.actors).toEqual(own.actors);
    expect(JSON.stringify(back)).not.toContain('private');
  });

  it('refuses a broken link and clears the address bar', async () => {
    const replaceState = vi.fn();
    vi.stubGlobal('window', {
      location: { hash: '#practice=zBROKEN', pathname: '/', search: '' },
      history: { replaceState },
    });
    expect(await takeSharedPracticeFromLocation()).toBeNull();
    expect(replaceState).toHaveBeenCalledWith(null, '', '/');
  });
});
