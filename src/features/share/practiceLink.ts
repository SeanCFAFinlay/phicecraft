// ============================================================================
// PRACTICE BY LINK
//
// The same idea as a play link: the whole practice travels after the `#`, so
// nothing is uploaded. Drills from the built-in library are sent by name only
// and looked up again on arrival; a coach's own drills travel in full.
// ============================================================================

import { findTemplate } from '@/data/templates/registry';
import { videoForBlock } from '@/domain/practice/drillVideos';
import { validateBundlePayload } from '@/domain/practice/practiceBundle';
import type { PracticeSession } from '@/domain/practice/types';
import { decodeShareCode, encodeShareCode } from './shareLink';

export const PRACTICE_PARAM = 'practice';

/** Private coach notes stay behind: a link is meant for other people. */
export function practiceForLink(session: PracticeSession): PracticeSession {
  return {
    ...session,
    notes: undefined,
    blocks: session.blocks.map(block => {
      const fromLibrary = block.drillId ? findTemplate(block.drillId) !== null : false;
      return {
        ...block,
        notes: undefined,
        videoUrl: videoForBlock(block) ?? undefined,
        pinnedRevision: fromLibrary ? undefined : block.pinnedRevision,
      };
    }),
  };
}

export async function buildPracticeUrl(session: PracticeSession, base: string): Promise<string> {
  const url = new URL(base);
  url.hash = `${PRACTICE_PARAM}=${await encodeShareCode(JSON.stringify(practiceForLink(session)))}`;
  return url.toString();
}

/** Reads a practice link's code. The result is validated like any imported file. */
export async function readPracticeCode(code: string): Promise<PracticeSession | null> {
  const text = await decodeShareCode(code);
  if (!text) return null;
  const checked = validateBundlePayload(text);
  if (!checked.ok) return null;
  const practice = checked.bundle.practice;
  return {
    ...practice,
    blocks: practice.blocks.map(block => {
      const template = !block.pinnedRevision && block.drillId ? findTemplate(block.drillId) : null;
      return template ? { ...block, pinnedRevision: structuredClone(template.document) } : block;
    }),
  };
}

/** Takes a practice out of the address bar, so a refresh does not reopen it. */
export async function takeSharedPracticeFromLocation(): Promise<PracticeSession | null> {
  if (typeof window === 'undefined') return null;
  const code = new URLSearchParams(window.location.hash.replace(/^#/, '')).get(PRACTICE_PARAM);
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  } catch {
    // Some embedded browsers refuse; the practice still opens.
  }
  return code && /^[zj][A-Za-z0-9_-]+$/.test(code) ? readPracticeCode(code) : null;
}

let received: PracticeSession | null = null;
/** The practice a link just delivered, held only until its sheet is closed. */
export const receivedPractice = {
  get: () => received,
  set: (session: PracticeSession | null) => {
    received = session;
  },
};
