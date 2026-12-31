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
import { readyCardImage, requestCardImage } from './thumbnailRenderer';
import { scrollPanel } from './scrollPanel';

/** Wider than tall, because a rink is. */
const THUMB = { width: 400, height: 170 };

function drillFor(id: string) {
  const template = findTemplate(id);
  return template ? projectToV2(template.document).drill : null;
}

export function DrillDiagram({ id, className }: { id: string; className: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  const [image, setImage] = useState(() => readyCardImage(id));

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
    if (!near || image !== undefined) return;
    // As sharp as this screen can show, and no sharper.
    const scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    return requestCardImage(id, () => drillFor(id), { ...THUMB, scale }, setImage);
  }, [near, id, image]);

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
