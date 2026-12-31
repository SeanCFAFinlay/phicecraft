import { describe, expect, it, vi } from 'vitest';

const simulated = vi.hoisted(() => ({ count: 0 }));
vi.mock('@/sim/compileDrill', async importOriginal => {
  const real = await importOriginal<typeof import('@/sim/compileDrill')>();
  const compileDrill: typeof real.compileDrill = (...args) => {
    simulated.count += 1;
    return real.compileDrill(...args);
  };
  return { ...real, compileDrill };
});

import { EMPTY_FILTERS, availableFacets, queryLibrary } from '@/features/library/libraryStore';
import { DRILL_TEMPLATES } from './registry';

describe('opening the playbook', () => {
  it('lists, filters and sorts every drill without simulating one', () => {
    availableFacets(DRILL_TEMPLATES);
    const entries = queryLibrary({
      templates: DRILL_TEMPLATES,
      favourites: new Set(),
      filters: { ...EMPTY_FILTERS, query: 'passing' },
      sort: 'featured',
    });
    expect(entries.length).toBeGreaterThan(0);
    expect(simulated.count).toBe(0);
  });

  it('works a drill out once, and copies it whole', () => {
    const { document } = DRILL_TEMPLATES[0];
    const copy = structuredClone(document);
    expect(copy.actorTracks.length).toBeGreaterThan(0);
    expect(copy.puckTracks).toEqual(document.puckTracks);
    const before = simulated.count;
    expect(document.actorTracks).toBe(document.actorTracks);
    expect(simulated.count).toBe(before);
  });

  it('plays a drill only for young players at their pace', () => {
    const young = DRILL_TEMPLATES.find(item => item.id === 'tpl-sk-traffic-lights');
    expect(young?.document.presentation.pace).toBe('u9');
    expect(DRILL_TEMPLATES[0].document.presentation.pace).toBeUndefined();
  });
});
