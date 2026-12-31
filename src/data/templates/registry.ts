// ============================================================================
// THE TEMPLATE CATALOGUE
//
// Every drill the product ships with. Templates are IMMUTABLE: using one
// creates a user-owned copy with fresh ids, so a coach editing "Gates Passing
// Game" cannot change what the next coach sees.
//
// The library used to be four examples hiding in the menu sheet, with metadata
// consisting of an id, a name and a modification time - not something a coach
// could search, filter, or decide from. Every template here carries the
// metadata a library needs and the coaching content that makes it usable at a
// rink: setup, coaching points, progressions and variations.
//
// All content is FIRST-PARTY. The market review lists drill names as a
// starting point; none of the diagrams or descriptions here are copied from a
// third-party source, and `metadata.source` records that on each one.
// ============================================================================

import type { DrillTemplate } from './builder';
import { PASSING_TEMPLATES } from './passing';
import { PLAY_TEMPLATES } from './plays';
import { SMALL_AREA_TEMPLATES } from './smallArea';
import { TRANSITION_TEMPLATES } from './transition';
import { TOP_TEN_TEMPLATES } from './topTen';
import { SYSTEM_TEMPLATES } from './systems';
import { CYCLE_TEMPLATES } from './cycle';
import { FUNDAMENTAL_TEMPLATES } from './fundamentals';
import { PRO_DRILL_TEMPLATES } from './proDrills';
import { SKILLS_LIBRARY_TEMPLATES } from './libSkills';
import { FLOW_LIBRARY_TEMPLATES } from './libFlow';
import { SYSTEMS_LIBRARY_TEMPLATES } from './libSystems';
import { GAMES_LIBRARY_TEMPLATES } from './libGames';

export const DRILL_TEMPLATES: DrillTemplate[] = [
  ...PRO_DRILL_TEMPLATES,
  ...TOP_TEN_TEMPLATES,
  ...PLAY_TEMPLATES,
  ...PASSING_TEMPLATES,
  ...SMALL_AREA_TEMPLATES,
  ...TRANSITION_TEMPLATES,
  ...SYSTEM_TEMPLATES,
  ...CYCLE_TEMPLATES,
  ...FUNDAMENTAL_TEMPLATES,
  ...SKILLS_LIBRARY_TEMPLATES,
  ...FLOW_LIBRARY_TEMPLATES,
  ...GAMES_LIBRARY_TEMPLATES,
  ...SYSTEMS_LIBRARY_TEMPLATES,
];

const BY_ID = new Map(DRILL_TEMPLATES.map(item => [item.id, item]));

export function findTemplate(id: string): DrillTemplate | null {
  return BY_ID.get(id) ?? null;
}
