// ============================================================================
// DRILL DIAGRAM
//
// A drill's picture, drawn only once it is about to scroll into view. Drawing
// one takes a few milliseconds on a laptop and far longer on a tablet, so
// drawing the whole library up front kept coaches waiting to see any of it.
// ============================================================================

import { useEffect, useRef, useState } from 'react';
import { findTemplate } from '@/data/templates/registry';
import { projectToV2 } from '@/domain/v3/projectToV2';
import { cachedThumbnail } from './thumbnailRenderer';

/** Wider than tall, because a rink is. */
const THUMB = { width: 400, height: 170 };

function draw(id: string): string | null {
  const template = findTemplate(id);
  return template ? cachedThumbnail(id, projectToV2(template.document).drill, THUMB) : null;
}

/**
 * The panel the list scrolls in. The look-ahead margin only counts when it is
 * measured from the element that scrolls, not from the window.
 */
function scrollPanel(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return null;
}

export function DrillDiagram({ id, className }: { id: string; className: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  const [image, setImage] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (near || !frame.current) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) setNear(true);
      },
      { root: scrollPanel(frame.current), rootMargin: '400px 0px' }
    );
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [near]);

  useEffect(() => {
    if (near) setImage(draw(id));
  }, [near, id]);

  // No canvas in this browser: the card's words are enough on their own.
  if (image === null) return null;

  return (
    <div ref={frame} className={`overflow-hidden ${className}`} style={{ aspectRatio: `${THUMB.width} / ${THUMB.height}` }}>
      {image && (
        // Decorative: the title, summary and tags already say what the drill is.
        <img src={image} alt="" width={THUMB.width} height={THUMB.height} decoding="async" className="h-full w-full" />
      )}
    </div>
  );
}
