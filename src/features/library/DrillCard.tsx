// ============================================================================
// A DRILL CARD
//
// What a coach decides from at a glance: what it is, who it suits, how long it
// takes, and what it needs on the ice. The two things they will actually do -
// read more, or use it - are separate, full-size targets rather than one
// ambiguous tap on the card.
// ============================================================================

import { memo } from 'react';
import { DrillDiagram } from './DrillDiagram';
import type { LibraryEntry } from './libraryStore';

const AREA_LABELS: Record<string, string> = {
  full: 'Full ice',
  half: 'Half ice',
  third: 'Third',
  quarter: 'Quarter',
  station: 'Station',
};

function Star({ filled }: { filled: boolean }) {
  return (
    <svg
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3.6l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.8 1-5.9L3.5 9.8l5.9-.8z" />
    </svg>
  );
}

export interface DrillCardProps {
  entry: LibraryEntry;
  /** Worked out once by the list rather than by every card in it. */
  isPhone: boolean;
  onOpen: (id: string) => void;
  onToggleFavourite: (id: string) => void;
  onUse: (id: string) => void;
}

/** One tag style for every card, phone or desktop. */
const TAG = 'rounded-full border border-slate-400/15 bg-slate-800/70 px-2.5 py-0.5 text-[11px] font-semibold text-slate-300';
const TAG_ACCENT = 'rounded-full border border-sky-400/25 bg-sky-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300';

/** Redrawn only when its own drill changes, not whenever the list does. */
export const DrillCard = memo(function DrillCard({ entry, isPhone, onOpen, onToggleFavourite, onUse }: DrillCardProps) {
  const needs = [
    `${entry.skaterCount} skater${entry.skaterCount === 1 ? '' : 's'}`,
    entry.goalieCount > 0 ? `${entry.goalieCount} goalie` : 'no goalie',
    entry.equipmentCount > 0 ? `${entry.equipmentCount} pieces` : 'pucks only',
  ].join(' · ');

  const starButton = (
    <button
      type="button"
      onClick={() => onToggleFavourite(entry.id)}
      aria-pressed={entry.isFavourite}
      aria-label={entry.isFavourite ? `Unstar ${entry.title}` : `Star ${entry.title}`}
      className={`touch-target -mr-1 -mt-1 flex shrink-0 items-center justify-center rounded-xl ${
        entry.isFavourite ? 'text-app-gold' : 'text-white/35 hover:text-white/60'
      }`}
    >
      <Star filled={entry.isFavourite} />
    </button>
  );

  const actions = (
    <div className={`flex gap-1.5 ${isPhone ? 'mt-2' : 'mt-3 pt-1'}`}>
      <button
        type="button"
        onClick={() => onOpen(entry.id)}
        className="ui-btn touch-target flex-1"
      >
        Details
      </button>
      <button
        type="button"
        onClick={() => onUse(entry.id)}
        className="ui-btn ui-btn-primary touch-target flex-1"
      >
        Use drill
      </button>
    </div>
  );

  // A phone shows one card per row; full-width diagrams made each card a
  // whole screen tall, so a coach scrolled past three drills a swipe. The
  // compact card puts a small diagram beside the title instead.
  if (isPhone) {
    return (
      <article className="ui-card flex flex-col p-2.5">
        <div className="flex gap-2.5">
          <DrillDiagram
            id={entry.id}
            className="w-[124px] shrink-0 self-start rounded-lg border border-app-border bg-white"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1">
              <h3 className="ui-title line-clamp-2 min-w-0 flex-1 text-[14px]">
                {entry.title}
              </h3>
              {starButton}
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              <span className={TAG_ACCENT}>
                {AREA_LABELS[entry.rinkArea] ?? entry.rinkArea}
              </span>
              <span className={TAG}>
                {entry.durationMinutes} min
              </span>
              {entry.ageBands.slice(0, 2).map(band => (
                <span key={band} className={TAG}>
                  {band.toUpperCase()}
                </span>
              ))}
            </div>
          </div>
        </div>
        <p className="ui-hint mt-1.5 line-clamp-2">{entry.summary}</p>
        {actions}
      </article>
    );
  }

  return (
    <article className="ui-card flex h-full flex-col p-3.5 transition-all duration-150 hover:border-sky-400/25 hover:shadow-[0_12px_32px_rgba(0,0,0,0.48)]">
      <div className="flex items-start gap-2">
        <h3 className="ui-title min-w-0 flex-1">
          {entry.title}
        </h3>
        {starButton}
      </div>

      <DrillDiagram
        id={entry.id}
        className="mt-2.5 w-full rounded-xl border border-slate-400/20 bg-slate-100 shadow-[0_6px_18px_rgba(0,0,0,0.35)]"
      />

      <p className="ui-hint mt-2.5 line-clamp-3">{entry.summary}</p>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {entry.tags.includes('top 10') && (
          <span className={`${TAG} border-amber-400/30 bg-amber-400/15 text-amber-300`}>
            Top 10 scoring pack
          </span>
        )}
        <span className={TAG_ACCENT}>
          {AREA_LABELS[entry.rinkArea] ?? entry.rinkArea}
        </span>
        <span className={TAG}>
          {entry.durationMinutes} min
        </span>
        {entry.ageBands.slice(0, 3).map(band => (
          <span
            key={band}
            className={TAG}
          >
            {band.toUpperCase()}
          </span>
        ))}
      </div>

      <p className="mt-2 text-[11px] text-slate-400">{needs}</p>

      {actions}
    </article>
  );
});
