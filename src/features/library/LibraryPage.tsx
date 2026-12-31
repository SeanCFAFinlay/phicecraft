// ============================================================================
// THE DRILL LIBRARY
//
// A full-screen surface, because finding a drill is a task in its own right
// rather than a menu item. It used to be four names in the menu sheet.
//
// The layout is one column on a phone, two on a tablet, three on a desktop -
// the coach on the ice gets big cards they can hit with a glove on, and the
// coach at a laptop gets the overview.
// ============================================================================

import { startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Sheet } from '@/components/a11y/Sheet';
import { useAppState, useCommands } from '@/hooks/useAppState';
import { DRILL_TEMPLATES, findTemplate } from '@/data/templates/registry';
import {
  COLLECTIONS,
  EMPTY_FILTERS,
  activeFilterCount,
  availableFacets,
  queryLibrary,
  toggleFilterValue,
  type LibraryFilters,
  type LibrarySort,
} from './libraryStore';
import { useFavourites } from './useFavourites';
import { DrillCard } from './DrillCard';
import { scrollPanel } from './scrollPanel';
import { useResponsive } from '@/ui/useResponsive';
import { DrillDetails } from './DrillDetails';
import {
  createBlankPracticeSession,
  createBlockFromTemplate,
  loadPracticeSessions,
  upsertPracticeSession,
} from '@/domain/practice/practiceStore';

const SORTS: { value: LibrarySort; label: string }[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'shortest', label: 'Shortest' },
  { value: 'title', label: 'A–Z' },
];

const AREA_LABELS: Record<string, string> = {
  full: 'Full ice',
  half: 'Half ice',
  third: 'Third',
  quarter: 'Quarter',
  station: 'Station',
};

const CATEGORY_LABELS: Record<string, string> = {
  'power-play': 'Power Play',
  'penalty-kill': 'Penalty Kill',
  'breakout': 'Breakout',
  'rush': 'Rush',
  'forecheck': 'Forecheck',
  'defensive-zone': 'D-Zone',
  'passing': 'Passing',
  'shooting': 'Shooting',
  'small-area-game': 'Small Area',
  'transition': 'Transition',
  'skating': 'Skating',
  'puck-handling': 'Puck Handling',
  'warm-up': 'Warm-Up',
  'goalie': 'Goalie',
  'battle': 'Battle',
  'conditioning': 'Conditioning',
};

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="ui-chip touch-target shrink-0"
    >
      {children}
    </button>
  );
}

/** Cards added at a time. The list grows as the coach nears its end. */
const CARD_STEP = 24;
/** Enough to fill a tablet, so the first screen is not kept waiting. */
const FIRST_CARDS = 12;

export function LibraryPage() {
  const { state, dispatch } = useAppState();
  const commands = useCommands();
  const { favourites, toggle } = useFavourites();

  const { isPhone } = useResponsive();
  const [filters, setFilters] = useState<LibraryFilters>(EMPTY_FILTERS);
  // The search box keeps up with typing; the list catches up behind it.
  const listFilters = useDeferredValue(filters);
  const [sort, setSort] = useState<LibrarySort>('featured');
  const [openId, setOpenId] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const open = state.ui.openSheet === 'library';
  const close = () => {
    dispatch({ type: 'CLOSE_SHEET' });
    setOpenId(null);
  };

  const facets = useMemo(() => availableFacets(DRILL_TEMPLATES), []);
  const entries = useMemo(
    () => queryLibrary({ templates: DRILL_TEMPLATES, favourites, filters: listFilters, sort }),
    [favourites, listFilters, sort]
  );

  // Changing what is listed starts again from the top of the list.
  const list = `${JSON.stringify(listFilters)}|${sort}`;
  const [grown, setGrown] = useState({ list, count: FIRST_CARDS });
  const count = grown.list === list ? grown.count : FIRST_CARDS;
  const visibleEntries = entries.slice(0, count);

  const listEnd = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const end = listEnd.current;
    if (!end) return;
    const grow = () => startTransition(() => setGrown({ list, count: count + CARD_STEP }));
    if (typeof IntersectionObserver === 'undefined') {
      grow();
      return;
    }
    const observer = new IntersectionObserver(
      seen => {
        if (seen.some(item => item.isIntersecting)) grow();
      },
      { root: scrollPanel(end), rootMargin: '1200px 0px' }
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [list, count, entries.length, open, openId]);

  const openCard = useCallback((id: string) => setOpenId(id), []);
  const takeCard = useCallback((id: string) => void commands.useTemplate(id), [commands]);

  const activeCount = activeFilterCount(filters);
  // What the "Filters" button is hiding: everything except the search box,
  // the shelf and the star, which stay on screen and show their own state.
  const hiddenCount =
    filters.categories.length +
    filters.ageBands.length +
    filters.rinkAreas.length +
    (filters.noGoalie ? 1 : 0) +
    (filters.noEquipment ? 1 : 0) +
    (filters.maxMinutes > 0 ? 1 : 0);
  const openTemplate = openId ? findTemplate(openId) : null;

  const patch = (changes: Partial<LibraryFilters>) =>
    setFilters(current => ({ ...current, ...changes }));

  return (
    <>
      <Sheet
        open={open && !openTemplate}
        title="Playbook"
        description={`${entries.length} of ${DRILL_TEMPLATES.length} drills`}
        onClose={close}
        size="full"
      >
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-3 pb-16 safe-bottom">
          <label className="block">
            <span className="sr-only">Search drills</span>
            <input
              type="search"
              value={filters.query}
              onChange={event => patch({ query: event.target.value })}
              placeholder="Search drills, tags or age groups"
              className="ui-input touch-target"
            />
          </label>

          {/* The shelves: what a coach came for, one tap, no filter arithmetic. */}
          <div
            className="-mx-3 flex items-center gap-1.5 overflow-x-auto px-3 pb-1"
            role="group"
            aria-label="Collections"
          >
            <Chip active={filters.collection === null} onClick={() => patch({ collection: null })}>
              All drills
            </Chip>
            {COLLECTIONS.map(collection => (
              <Chip
                key={collection.id}
                active={filters.collection === collection.id}
                onClick={() =>
                  patch({ collection: filters.collection === collection.id ? null : collection.id })
                }
              >
                {collection.label}
              </Chip>
            ))}
            <Chip
              active={filters.favouritesOnly}
              onClick={() => patch({ favouritesOnly: !filters.favouritesOnly })}
            >
              Starred
            </Chip>
          </div>

          <div className="-mx-3 flex items-center gap-1.5 overflow-x-auto px-3 pb-1">
            <button
              type="button"
              onClick={() => setShowFilters(current => !current)}
              aria-expanded={showFilters}
              aria-controls="library-filters"
              className={`ui-chip touch-target shrink-0 ${showFilters || hiddenCount > 0 ? 'is-on' : ''}`}
            >
              {hiddenCount > 0 ? `Filters · ${hiddenCount}` : 'Filters'}
              <span aria-hidden="true" className="ml-1.5">
                {showFilters ? '▴' : '▾'}
              </span>
            </button>
            {activeCount > 0 && (
              <Chip active={false} onClick={() => setFilters(EMPTY_FILTERS)}>
                Clear {activeCount}
              </Chip>
            )}
            <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-white/15" />
            <div className="flex items-center gap-1.5" role="group" aria-label="Sort drills">
              {SORTS.map(option => (
                <Chip key={option.value} active={sort === option.value} onClick={() => setSort(option.value)}>
                  {option.label}
                </Chip>
              ))}
            </div>
          </div>

          <div
            id="library-filters"
            hidden={!showFilters}
            className={`ui-card flex-col gap-3 p-3 ${
              showFilters ? 'flex' : ''
            }`}
          >
          {facets.categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
              {facets.categories.map(cat => (
                <Chip
                  key={cat}
                  active={filters.categories.includes(cat)}
                  onClick={() => patch({ categories: toggleFilterValue(filters.categories, cat) })}
                >
                  {CATEGORY_LABELS[cat] ?? cat}
                </Chip>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by age group">
            {facets.ageBands.map(band => (
              <Chip
                key={band}
                active={filters.ageBands.includes(band)}
                onClick={() => patch({ ageBands: toggleFilterValue(filters.ageBands, band) })}
              >
                {band.toUpperCase()}
              </Chip>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by rink area">
            {facets.rinkAreas.map(area => (
              <Chip
                key={area}
                active={filters.rinkAreas.includes(area)}
                onClick={() => patch({ rinkAreas: toggleFilterValue(filters.rinkAreas, area) })}
              >
                {AREA_LABELS[area] ?? area}
              </Chip>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by requirements">
            <Chip active={filters.noGoalie} onClick={() => patch({ noGoalie: !filters.noGoalie })}>
              No goalie
            </Chip>
            <Chip
              active={filters.noEquipment}
              onClick={() => patch({ noEquipment: !filters.noEquipment })}
            >
              No equipment
            </Chip>
            <Chip
              active={filters.maxMinutes === 8}
              onClick={() => patch({ maxMinutes: filters.maxMinutes === 8 ? 0 : 8 })}
            >
              8 min or less
            </Chip>
          </div>
          </div>

          {entries.length === 0 ? (
            <div className="mx-auto flex max-w-sm flex-col items-center gap-3 px-4 py-10 text-center">
              <p className="ui-title">No drills match</p>
              <p className="ui-hint">
                {filters.query
                  ? `Nothing matches “${filters.query}” with these filters.`
                  : 'Nothing matches those filters. Try clearing one.'}
              </p>
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="ui-btn ui-btn-primary touch-target"
              >
                Show all drills
              </button>
            </div>
          ) : (
            <ul className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {visibleEntries.map(entry => (
                <li key={entry.id}>
                  <DrillCard
                    entry={entry}
                    isPhone={isPhone}
                    onOpen={openCard}
                    onToggleFavourite={toggle}
                    onUse={takeCard}
                  />
                </li>
              ))}
            </ul>
          )}
          {count < entries.length && <div ref={listEnd} aria-hidden="true" className="h-px" />}
        </div>
      </Sheet>

      {openTemplate && (
        <DrillDetails
          template={openTemplate}
          isFavourite={favourites.has(openTemplate.id)}
          onToggleFavourite={() => toggle(openTemplate.id)}
          onUse={() => {
            void commands.useTemplate(openTemplate.id);
            setOpenId(null);
          }}
          onLoopAndPlay={() => {
            const tplId = openTemplate.id;
            setOpenId(null);
            dispatch({ type: 'CLOSE_SHEET' });
            void commands.useTemplate(tplId).then(() => {
              commands.setPlaybackLoop(true);
              commands.requestPlaybackStart();
            });
          }}
          onAddToPractice={() => {
            const existing = loadPracticeSessions();
            const target = existing[0] ?? createBlankPracticeSession(60, 'Practice Plan (60 min)');
            const block = createBlockFromTemplate(openTemplate);
            upsertPracticeSession({
              ...target,
              blocks: [...target.blocks, block],
            });
            commands.guide(`Added "${openTemplate.document.metadata.title}" to ${target.title}`);
            return target.title;
          }}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}
