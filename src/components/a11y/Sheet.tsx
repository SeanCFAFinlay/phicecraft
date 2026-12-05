// ============================================================================
// SHEET
//
// The responsive disclosure surface: a bottom sheet on a portrait phone, a
// width-limited side sheet everywhere else. Used for the menu, the inspectors,
// expanded playback, help, and the import preview.
//
// It never covers the centre or lower-middle of the rink during normal
// editing, it scrolls internally, and it is dismissible by Escape, by a
// close button, and by dragging it down on touch.
// ============================================================================

import { useId, useRef, useState, type ReactNode } from 'react';
import { useFocusTrap } from './useFocusTrap';
import { useResponsive } from '@/ui/useResponsive';

export interface SheetProps {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  /** Left-hand side sheet, for the main menu. Default is right. */
  side?: 'left' | 'right';
  /**
   * `panel` is the narrow side sheet most surfaces want. `full` takes the
   * whole screen, for a surface that is a task in its own right rather than a
   * detail of the rink behind it - the drill library, where cards need room to
   * lay out in columns and squeezing them into 360px makes every title wrap.
   */
  size?: 'panel' | 'full';
  children: ReactNode;
  /** Rendered pinned at the bottom, outside the scrolling area. */
  footer?: ReactNode;
}

/** Vertical drag past this many pixels dismisses a bottom sheet. */
const DISMISS_DISTANCE = 80;

export function Sheet({
  open,
  title,
  description,
  onClose,
  side = 'right',
  size = 'panel',
  children,
  footer,
}: SheetProps) {
  const titleId = useId();
  const descriptionId = useId();
  const { isPhone, isLandscape } = useResponsive();
  const closeRef = useRef<HTMLButtonElement>(null);

  const containerRef = useFocusTrap<HTMLDivElement>({
    active: open,
    onEscape: onClose,
    initialFocus: closeRef,
  });

  const [dragOffset, setDragOffset] = useState(0);
  const dragStart = useRef<number | null>(null);

  // A portrait phone gets a bottom sheet; anything wider gets a side sheet, so
  // the rink keeps its full height.
  // A full-screen surface never becomes a bottom sheet: it IS the screen.
  const asBottomSheet = isPhone && !isLandscape && size === 'panel';

  if (!open) return null;

  const panelClass = asBottomSheet
    ? 'sheet-enter safe-bottom absolute inset-x-0 bottom-0 max-h-[var(--sheet-max-height)] rounded-t-2xl border-t'
    : size === 'full'
      ? 'sheet-enter safe-bottom absolute inset-0 max-h-full'
      : `sheet-enter safe-bottom absolute inset-y-0 ${
          side === 'left' ? 'left-0 border-r' : 'right-0 border-l'
        } w-[min(360px,88vw)] max-h-full`;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[120]" style={{ top: 'calc(var(--top-strip-height) + var(--safe-top))' }}>
      <div
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px]"
        onPointerDown={onClose}
        aria-hidden="true"
      />

      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        style={dragOffset ? { transform: `translateY(${dragOffset}px)` } : undefined}
        className={`${panelClass} safe-x flex flex-col border-slate-400/15 ${
          size === 'full'
            ? 'bg-[#060b12]'
            : 'bg-[#08111d]/95 backdrop-blur-2xl shadow-[0_24px_64px_rgba(0,0,0,0.72)]'
        }`}
      >
        {asBottomSheet && (
          <div
            className="flex justify-center pt-2.5 pb-2 touch-none cursor-grab active:cursor-grabbing select-none"
            onPointerDown={event => {
              try {
                (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
              } catch {
                /* pointer capture fallback */
              }
              dragStart.current = event.clientY;
            }}
            onPointerMove={event => {
              if (dragStart.current === null) return;
              setDragOffset(Math.max(0, event.clientY - dragStart.current));
            }}
            onPointerUp={event => {
              try {
                if ((event.currentTarget as HTMLElement).hasPointerCapture?.(event.pointerId)) {
                  (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
                }
              } catch {
                /* pointer release fallback */
              }
              if (dragOffset > DISMISS_DISTANCE) onClose();
              dragStart.current = null;
              setDragOffset(0);
            }}
            onPointerCancel={event => {
              try {
                if ((event.currentTarget as HTMLElement).hasPointerCapture?.(event.pointerId)) {
                  (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
                }
              } catch {
                /* pointer release fallback */
              }
              dragStart.current = null;
              setDragOffset(0);
            }}
          >
            <span className="h-1.5 w-12 rounded-full bg-white/30" aria-hidden="true" />
          </div>
        )}

        <div className="app-chrome flex shrink-0 items-center justify-between gap-3 border-b border-slate-400/15 bg-[#08101a]/95 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="ui-title truncate">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="selectable mt-0.5 text-[12.5px] leading-snug text-slate-400">
                {description}
              </p>
            )}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="ui-btn touch-target shrink-0"
          >
            Close
          </button>
        </div>

        {/*
          tabIndex on the scroll container: a region that scrolls but cannot be
          focused is unreachable for a keyboard user who has no other way to
          scroll it (axe: scrollable-region-focusable).
        */}
        <div
          tabIndex={0}
          className="sheet-scroll sheet-content min-h-0 flex-1 overflow-y-auto px-2 py-3 focus-visible:outline-none"
        >
          {children}
        </div>

        {footer && <div className="shrink-0 border-t border-slate-400/15 bg-[#08101a]/95 px-4 py-3">{footer}</div>}
      </div>
    </div>
  );
}
