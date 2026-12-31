// ============================================================================
// FINDING A DRILL
//
// Search, filter and sort over the catalogue. Pure functions on plain data, so
// the rules about what matches what are testable without rendering anything.
//
// The library this replaces was four names in a menu sheet. A coach standing
// on the ice with ten minutes left does not want a list; they want "u11,
// half ice, no goalie, eight minutes" and three cards.
//
// Filters are AND across categories and OR within one: choosing two age bands
// widens the result, choosing an age band AND a rink area narrows it. That is
// what people expect from filter chips, and getting it backwards makes a
// library feel broken in a way that is hard to articulate.
// ============================================================================

import type { DrillTemplate } from '@/data/templates/builder';
import type {
  AgeBand,
  DrillCategory,
  DrillDocumentV3,
  RinkArea,
  SkillLevel,
} from '@/domain/v3/types';
import { TOP_TEN_TEMPLATES } from '@/data/templates/topTen';
import { PRO_DRILL_TEMPLATES } from '@/data/templates/proDrills';

export type LibrarySort = 'featured' | 'newest' | 'shortest' | 'title';

/**
 * A shelf in the library.
 *
 * Sixteen category chips answer "show me everything tagged forecheck". They do
 * not answer the question a coach actually arrives with - "what do I run for
 * special teams tonight?" - without knowing which three chips add up to it.
 * A collection is that answer, one tap.
 */
export type CollectionId =
  | 'top-ten'
  | 'special-teams'
  | 'cycle'
  | 'team-systems'
  | 'small-games'
  | 'skills'
  | 'goalies';

export interface LibraryCollection {
  id: CollectionId;
  label: string;
  matches: (entry: LibraryEntry) => boolean;
}

const inAny = (entry: LibraryEntry, categories: DrillCategory[]) =>
  categories.some(category => entry.categories.includes(category));

export const COLLECTIONS: LibraryCollection[] = [
  { id: 'top-ten', label: 'Top Ten', matches: entry => entry.tags.includes('top 10') },
  // Cycling and the power plays built on it: offensive-zone possession.
  { id: 'cycle', label: 'Cycle & Power Play', matches: entry => entry.tags.includes('cycle') },
  {
    id: 'special-teams',
    label: 'Special Teams',
    matches: entry => inAny(entry, ['power-play', 'penalty-kill']),
  },
  {
    id: 'team-systems',
    label: 'Team Systems',
    matches: entry => inAny(entry, ['forecheck', 'defensive-zone', 'breakout']),
  },
  {
    id: 'small-games',
    label: 'Small-Area Games',
    matches: entry => inAny(entry, ['small-area-game', 'battle']),
  },
  {
    id: 'skills',
    label: 'Skills & Warm-Ups',
    matches: entry => inAny(entry, ['warm-up', 'puck-handling', 'skating']),
  },
  { id: 'goalies', label: 'Goalies', matches: entry => inAny(entry, ['goalie']) },
];

export interface LibraryFilters {
  /** Free text, matched against title, summary and tags. */
  query: string;
  /** One shelf of the library, or null for all of it. */
  collection: CollectionId | null;
  categories: DrillCategory[];
  ageBands: AgeBand[];
  skillLevels: SkillLevel[];
  rinkAreas: RinkArea[];
  /** Only drills that need no goalie. */
  noGoalie: boolean;
  /** Only drills using no equipment beyond pucks. */
  noEquipment: boolean;
  /** Only drills the coach has starred. */
  favouritesOnly: boolean;
  /** Fits in this many minutes. 0 means no limit. */
  maxMinutes: number;
}

export const EMPTY_FILTERS: LibraryFilters = {
  query: '',
  collection: null,
  categories: [],
  ageBands: [],
  skillLevels: [],
  rinkAreas: [],
  noGoalie: false,
  noEquipment: false,
  favouritesOnly: false,
  maxMinutes: 0,
};

/** What a card needs, without the whole document. */
export interface LibraryEntry {
  id: string;
  title: string;
  summary: string;
  categories: DrillCategory[];
  tags: string[];
  ageBands: AgeBand[];
  skillLevel: SkillLevel;
  rinkArea: RinkArea;
  durationMinutes: number;
  skaterCount: number;
  goalieCount: number;
  equipmentCount: number;
  isFavourite: boolean;
}

export function toEntry(template: DrillTemplate, favourites: ReadonlySet<string>): LibraryEntry {
  const meta: DrillDocumentV3['metadata'] = template.document.metadata;
  return {
    id: template.id,
    title: meta.title,
    summary: meta.summary,
    categories: meta.categories,
    tags: meta.tags,
    ageBands: meta.ageBands,
    skillLevel: meta.skillLevel,
    rinkArea: meta.rinkArea,
    durationMinutes: meta.durationMinutes,
    skaterCount: meta.skaterCount.max,
    goalieCount: meta.goalieCount,
    equipmentCount: template.document.equipment.length,
    isFavourite: favourites.has(template.id),
  };
}

/**
 * Does this entry match the text?
 *
 * Every word has to appear SOMEWHERE - title, summary, tags, categories or age
 * band. Requiring all the words rather than any of them is what lets "u11
 * passing" mean what it looks like it means.
 */
const searchText = new WeakMap<LibraryEntry, string>();

function textOf(entry: LibraryEntry): string {
  let text = searchText.get(entry);
  if (text === undefined) {
    text = [
      entry.title,
      entry.summary,
      ...entry.tags,
      ...entry.categories,
      ...entry.ageBands,
      entry.skillLevel,
      entry.rinkArea,
    ]
      .join(' ')
      .toLowerCase();
    searchText.set(entry, text);
  }
  return text;
}

function matchesQuery(entry: LibraryEntry, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;

  const haystack = textOf(entry);
  return words.every(word => haystack.includes(word));
}

function overlaps<T>(chosen: T[], has: T[]): boolean {
  if (chosen.length === 0) return true;
  return chosen.some(item => has.includes(item));
}

export function matchesFilters(entry: LibraryEntry, filters: LibraryFilters): boolean {
  if (!matchesQuery(entry, filters.query)) return false;
  if (filters.collection) {
    const collection = COLLECTIONS.find(item => item.id === filters.collection);
    if (collection && !collection.matches(entry)) return false;
  }
  if (!overlaps(filters.categories, entry.categories)) return false;
  if (!overlaps(filters.ageBands, entry.ageBands)) return false;
  if (!overlaps(filters.skillLevels, [entry.skillLevel])) return false;
  if (!overlaps(filters.rinkAreas, [entry.rinkArea])) return false;
  if (filters.noGoalie && entry.goalieCount > 0) return false;
  if (filters.noEquipment && entry.equipmentCount > 0) return false;
  if (filters.favouritesOnly && !entry.isFavourite) return false;
  if (filters.maxMinutes > 0 && entry.durationMinutes > filters.maxMinutes) return false;
  return true;
}

/**
 * Featured order.
 *
 * Not random and not alphabetical: a coach opening the library for the first
 * time should land on drills that are easy to run and need little setup, so
 * the order is by how much a session has to be built around them - beginner
 * before elite, less equipment before more, shorter before longer.
 */
const PRO_ORDER = new Map(PRO_DRILL_TEMPLATES.map((item, index) => [item.id, index]));
const TOP_TEN_ORDER = new Map(TOP_TEN_TEMPLATES.map((item, index) => [item.id, index]));

function featuredRank(entry: LibraryEntry): number {
  // Lead with the beginner-friendly 3v3 mini-net game, followed by the full
  // Pro Drills pack and the Top Ten scoring pack so coaches immediately see
  // high-tempo, game-realistic animated hockey drills on the first screen.
  if (entry.id === 'tpl-pro-3v3-mininet-compete') return 0;
  const proIndex = PRO_ORDER.get(entry.id);
  if (proIndex !== undefined) return 10 + proIndex;
  const topTenIndex = TOP_TEN_ORDER.get(entry.id);
  if (topTenIndex !== undefined) return 20 + topTenIndex;
  const skill = { beginner: 0, developing: 1, advanced: 2, elite: 3 }[entry.skillLevel];
  return 100 + skill * 100 + Math.min(entry.equipmentCount, 9) * 10 + Math.min(entry.durationMinutes, 9);
}

export function sortEntries(entries: LibraryEntry[], sort: LibrarySort): LibraryEntry[] {
  const sorted = [...entries];
  switch (sort) {
    case 'featured':
      return sorted.sort(
        (a, b) => featuredRank(a) - featuredRank(b) || a.title.localeCompare(b.title)
      );
    case 'newest':
      // The catalogue is ordered oldest-first, so newest is its reverse. There
      // are no authored timestamps to sort by, and inventing them would make
      // this look more meaningful than it is.
      return sorted.reverse();
    case 'shortest':
      return sorted.sort(
        (a, b) => a.durationMinutes - b.durationMinutes || a.title.localeCompare(b.title)
      );
    case 'title':
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
  }
}

const entryCache = new WeakMap<DrillTemplate, LibraryEntry>();

/** The same object until its star changes, so an unchanged card is not redrawn. */
function entryFor(template: DrillTemplate, favourites: ReadonlySet<string>): LibraryEntry {
  const known = entryCache.get(template);
  if (known && known.isFavourite === favourites.has(template.id)) return known;
  const entry = toEntry(template, favourites);
  entryCache.set(template, entry);
  return entry;
}

export interface LibraryQuery {
  templates: DrillTemplate[];
  favourites: ReadonlySet<string>;
  filters: LibraryFilters;
  sort: LibrarySort;
}

export function queryLibrary({ templates, favourites, filters, sort }: LibraryQuery): LibraryEntry[] {
  const entries = templates
    .map(template => entryFor(template, favourites))
    .filter(entry => matchesFilters(entry, filters));

  return sortEntries(entries, sort);
}

/** Every value that actually appears, so a filter never offers an empty result. */
export function availableFacets(templates: DrillTemplate[]) {
  const categories = new Set<DrillCategory>();
  const ageBands = new Set<AgeBand>();
  const rinkAreas = new Set<RinkArea>();
  const skillLevels = new Set<SkillLevel>();

  for (const template of templates) {
    const meta = template.document.metadata;
    meta.categories.forEach(item => categories.add(item));
    meta.ageBands.forEach(item => ageBands.add(item));
    rinkAreas.add(meta.rinkArea);
    skillLevels.add(meta.skillLevel);
  }

  const AGE_ORDER: AgeBand[] = ['u7', 'u9', 'u11', 'u13', 'u15', 'u18', 'adult'];
  const AREA_ORDER: RinkArea[] = ['full', 'half', 'third', 'quarter', 'station'];
  const SKILL_ORDER: SkillLevel[] = ['beginner', 'developing', 'advanced', 'elite'];

  return {
    categories: [...categories].sort(),
    ageBands: AGE_ORDER.filter(item => ageBands.has(item)),
    rinkAreas: AREA_ORDER.filter(item => rinkAreas.has(item)),
    skillLevels: SKILL_ORDER.filter(item => skillLevels.has(item)),
  };
}

/** How many filters are on, for a "clear filters" affordance. */
export function activeFilterCount(filters: LibraryFilters): number {
  return (
    (filters.query.trim() ? 1 : 0) +
    (filters.collection ? 1 : 0) +
    filters.categories.length +
    filters.ageBands.length +
    filters.skillLevels.length +
    filters.rinkAreas.length +
    (filters.noGoalie ? 1 : 0) +
    (filters.noEquipment ? 1 : 0) +
    (filters.favouritesOnly ? 1 : 0) +
    (filters.maxMinutes > 0 ? 1 : 0)
  );
}

/** Add or remove one value from a multi-select filter. */
export function toggleFilterValue<T>(current: T[], value: T): T[] {
  return current.includes(value) ? current.filter(item => item !== value) : [...current, value];
}
