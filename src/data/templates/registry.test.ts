// ============================================================================
// THE CATALOGUE IS REAL
//
// A template that does not compile, does not validate, or cannot be played is
// worse than no template: a coach finds it in the library, uses it, and hits a
// broken drill at a rink. Every one is checked here rather than trusted.
// ============================================================================

import { describe, it, expect } from 'vitest';
import { DRILL_TEMPLATES, findTemplate } from './registry';
import { TOP_TEN_TEMPLATES } from './topTen';
import { RINK_LANDMARKS } from './builder';
import { validateV3Document } from '@/domain/v3/validation';
import { projectToV2 } from '@/domain/v3/projectToV2';
import { compileDrill } from '@/sim/compileDrill';
import { sampleFrame } from '@/sim/sampleFrame';
import { RINK } from '@/core/constants';
import { validateDrillMechanics } from '@/engine/drillValidation';
import { distance } from '@/utils/geometry';
import { paceFactor } from '@/sim/pace';
import { validateDrillIntelligence } from '@/domain/validation/coachIntelligence';

describe('every template', () => {
  for (const item of DRILL_TEMPLATES) {
    describe(item.document.metadata.title, () => {
      it('is a coherent v3 document', () => {
        const result = validateV3Document(item.document);
        expect(result.errors, JSON.stringify(result.errors, null, 1)).toEqual([]);
      });

      it('carries the metadata a library needs', () => {
        const meta = item.document.metadata;
        expect(meta.title.length).toBeGreaterThan(3);
        expect(meta.summary.length).toBeGreaterThan(20);
        expect(meta.categories.length).toBeGreaterThan(0);
        expect(meta.ageBands.length).toBeGreaterThan(0);
        expect(meta.durationMinutes).toBeGreaterThan(0);
      });

      it('carries the coaching content that makes it usable at a rink', () => {
        const meta = item.document.metadata;
        expect(meta.setupNotes.length, 'setup notes').toBeGreaterThan(0);
        expect(meta.coachingPoints.length, 'coaching points').toBeGreaterThan(1);
      });

      it('records its provenance, so it is cleared to ship', () => {
        expect(item.document.metadata.source?.author).toBeTruthy();
        expect(item.document.metadata.source?.license).toBeTruthy();
      });

      it('shoots into the open side of a mini-net', () => {
        const { equipment, puckTracks } = item.document;
        for (const net of equipment.filter(gear => gear.kind === 'mini-net')) {
          const mouth = { x: Math.sin(net.rotation ?? 0), y: -Math.cos(net.rotation ?? 0) };
          for (const action of puckTracks.flatMap(track => track.actions)) {
            if (action.type !== 'shot' || distance(action.target, net.position) > 30) continue;
            const side =
              (action.fromPoint.x - net.position.x) * mouth.x + (action.fromPoint.y - net.position.y) * mouth.y;
            expect(side, net.id).toBeGreaterThan(0);
          }
        }
      });

      it('keeps everybody on the ice', () => {
        for (const actor of item.document.actors) {
          expect(actor.position.x, `${actor.id} x`).toBeGreaterThanOrEqual(RINK.x);
          expect(actor.position.x, `${actor.id} x`).toBeLessThanOrEqual(RINK.x + RINK.width);
          expect(actor.position.y, `${actor.id} y`).toBeGreaterThanOrEqual(RINK.y);
          expect(actor.position.y, `${actor.id} y`).toBeLessThanOrEqual(RINK.y + RINK.height);
        }
      });

      it('keeps every route and every puck action on the ice', () => {
        const points = [
          ...item.document.actorTracks.flatMap(track =>
            track.segments.flatMap(segment => segment.points)
          ),
          ...item.document.puckTracks.flatMap(track =>
            track.actions.flatMap(action => [action.fromPoint, ...action.waypoints])
          ),
        ];
        for (const point of points) {
          expect(point.x).toBeGreaterThanOrEqual(RINK.x - 1);
          expect(point.x).toBeLessThanOrEqual(RINK.x + RINK.width + 1);
          expect(point.y).toBeGreaterThanOrEqual(RINK.y - 1);
          expect(point.y).toBeLessThanOrEqual(RINK.y + RINK.height + 1);
        }
      });

      it('plays through without the engine falling over', () => {
        const { drill } = projectToV2(item.document);
        const compiled = compileDrill(drill);

        // Sample across the whole run: a drill that throws or produces a
        // non-finite position halfway through is broken at a rink, not here.
        for (let step = 0; step <= 10; step++) {
          const frame = sampleFrame(compiled, (step / 10) * compiled.durationSeconds);
          for (const player of Object.values(frame.players)) {
            expect(Number.isFinite(player.position.x), `t=${step / 10}`).toBe(true);
            expect(Number.isFinite(player.position.y), `t=${step / 10}`).toBe(true);
          }
        }
      });

      it('passes the same blocking checks as the editor Play button', () => {
        const { drill } = projectToV2(item.document);
        const blocking = validateDrillMechanics(drill).filter(issue => issue.severity === 'error');

        expect(blocking, JSON.stringify(blocking, null, 1)).toEqual([]);
      });

      it('opens with a clean coaching report', () => {
        // The editor runs this same check the moment a coach opens the drill.
        // A shipped drill that greets them with "pass arrives 5s early" is a
        // drill they stop trusting, so the catalogue holds itself to zero.
        const notes = validateDrillIntelligence(item.document).issues.map(
          issue => `${issue.title}: ${issue.message}`
        );
        expect(notes, notes.join(' | ')).toEqual([]);
      });

      it('completes every puck action it draws', () => {
        const { drill } = projectToV2(item.document);
        const compiled = compileDrill(drill);
        const finished = sampleFrame(compiled, compiled.durationSeconds);
        const unfinished = finished.eventExecutions
          .map((execution, index) => `${compiled.events[index]?.source.type ?? index}#${index + 1}: ${execution.status}`)
          .filter(line => !line.endsWith('completed'));
        expect(unfinished, unfinished.join(' | ')).toEqual([]);
      });

      it('puts every shot it draws on target: no unintended wide shots or posts', () => {
        const { drill } = projectToV2(item.document);
        const compiled = compileDrill(drill);
        const finished = sampleFrame(compiled, compiled.durationSeconds);
        const offTarget = drill.events
          .filter(event => event.type === 'shot' && !event.result)
          .map(event => ({ event, outcome: finished.eventExecutions.find(e => e.eventId === event.id)?.outcome }))
          .filter(({ outcome }) => outcome === 'wide' || outcome === 'post')
          .map(({ event, outcome }) => `${event.id}: ${outcome}`);
        expect(offTarget, offTarget.join(' | ')).toEqual([]);
      });

      it('only asks for a finishing shot when it means it', () => {
        const policy = item.document.phases[0].finishPolicy;
        const hasShot = item.document.puckTracks.some(track =>
          track.actions.some(action => action.type === 'shot')
        );
        // A drill that ends at a shot should say so, and one that does not
        // must not have a shot bolted onto it.
        if (policy === 'finish-with-shot') expect(hasShot).toBe(true);
      });

      it('never asks a skater to turn back at full speed', () => {
        const compiled = compileDrill(projectToV2(item.document).drill);
        for (const [id, r] of compiled.routes) expect(r.warnings.filter(text => /too sharp/.test(text)), id).toEqual([]);
      });

      it('has active skater movement and no long dead-air tail', () => {
        const { drill } = projectToV2(item.document);
        const compiled = compileDrill(drill);
        const movingRoutes = drill.skatePaths.filter(path => path.points.length >= 2);
        expect(movingRoutes.length, 'every template must have moving skaters').toBeGreaterThan(0);

        let lastActive = 0;
        for (const ev of compiled.events) {
          lastActive = Math.max(lastActive, ev.arrivalSeconds);
        }
        for (const [id, r] of compiled.routes) {
          if (r.totalLength < 10) continue;
          const player = compiled.players.get(id);
          if (!player || player.role === 'G') continue;
          const end = r.legs?.length
            ? Math.max(...r.legs.map(leg => leg.startAtSeconds + leg.motion.duration))
            : (r.startAtSeconds ?? 0) + r.motion.duration;
          lastActive = Math.max(lastActive, Math.min(compiled.durationSeconds, end));
        }
        // Judged at standard pace: a younger group's drill is slowed as a whole.
        const deadTail = Math.max(0, compiled.durationSeconds - lastActive) * paceFactor(drill.settings?.pace);
        expect(deadTail, `dead tail ${deadTail.toFixed(1)}s`).toBeLessThanOrEqual(2.2);
      });
    });
  }
});

describe('the catalogue', () => {
  it('ships a preloaded top ten pack with passing and scoring in every drill', () => {
    expect(TOP_TEN_TEMPLATES).toHaveLength(10);
    for (const item of TOP_TEN_TEMPLATES) {
      const actions = item.document.puckTracks.flatMap(track => track.actions);
      expect(actions.some(action => action.type === 'pass'), item.id).toBe(true);
      expect(actions.some(action => action.type === 'shot'), item.id).toBe(true);
      expect(item.document.phases[0].finishPolicy, item.id).toBe('finish-with-shot');
      expect(item.document.metadata.tags).toContain('top 10');
    }
  });

  it('holds the catalogue the market review asks for', () => {
    // 24 originals across passing/warm-up, small-area games and
    // transition/rush. Four examples in a menu sheet is what scored 2/10.
    expect(DRILL_TEMPLATES.length).toBeGreaterThanOrEqual(24);
  });

  it('spans all three families of drill', () => {
    const areas = new Set(DRILL_TEMPLATES.map(item => item.document.metadata.rinkArea));
    const categories = new Set(DRILL_TEMPLATES.flatMap(item => item.document.metadata.categories));

    expect(categories.has('passing')).toBe(true);
    expect(categories.has('small-area-game')).toBe(true);
    expect(categories.has('transition')).toBe(true);
    expect(areas.size).toBeGreaterThan(2);
  });

  it('covers the youth age bands a coach filters by', () => {
    const bands = new Set(DRILL_TEMPLATES.flatMap(item => item.document.metadata.ageBands));
    expect(bands.has('u9')).toBe(true);
    expect(bands.has('u13')).toBe(true);
    expect(bands.has('u18')).toBe(true);
  });

  it('includes drills that use equipment, which v2 could not represent', () => {
    const withGear = DRILL_TEMPLATES.filter(item => item.document.equipment.length > 0);
    expect(withGear.length).toBeGreaterThan(3);
  });

  it('has no duplicate ids', () => {
    const ids = DRILL_TEMPLATES.map(item => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('is addressable by id', () => {
    const first = DRILL_TEMPLATES[0];
    expect(findTemplate(first.id)).toBe(first);
    expect(findTemplate('not-a-template')).toBeNull();
  });

  it('covers more than one category', () => {
    const categories = new Set(DRILL_TEMPLATES.flatMap(item => item.document.metadata.categories));
    expect(categories.size).toBeGreaterThan(2);
  });

  it('includes drills that do NOT end with a shot', () => {
    // The point of the finish policy: a passing warm-up or a possession game
    // is a complete drill, and the catalogue has to prove that is expressible.
    const policies = DRILL_TEMPLATES.map(item => item.document.phases[0].finishPolicy);
    expect(policies.some(policy => policy !== 'finish-with-shot')).toBe(true);
  });

  it('includes a drill with more passes than the old cap allowed', () => {
    const most = Math.max(
      ...DRILL_TEMPLATES.map(item =>
        item.document.puckTracks.reduce(
          (total, track) => total + track.actions.filter(action => action.type === 'pass').length,
          0
        )
      )
    );
    expect(most).toBeGreaterThanOrEqual(4);
  });

  it('places drills against real rink landmarks', () => {
    expect(RINK_LANDMARKS.blueLineLeft).toBe(RINK.blueLineLeftX);
    expect(RINK_LANDMARKS.blueLineRight).toBe(RINK.blueLineRightX);
    expect(RINK_LANDMARKS.centreX).toBe(RINK.centerX);
    expect(RINK_LANDMARKS.centreY).toBe(RINK.centerY);
  });

  it('no template ships actor groups until the edit-save round trip preserves them', () => {
    // A stored document's groups survive mergeEditedIntoStored, but a v2 edit
    // round-trip cannot carry SkaterActor.groupId (migrateV2ToV3 never sets it),
    // so a groups-bearing template would silently lose group membership on the
    // coach's first save. Design the groupId round-trip before shipping one.
    // See Phase 2 Task 4 review finding (2026-07-29).
    for (const { id, document } of DRILL_TEMPLATES) {
      expect(document.groups, `template ${id}`).toEqual([]);
    }
  });
});

describe('Puck Race to Possession outcome', () => {
  it('executes a dump-in, a two-player chase, a winning pickup, a net drive, and a shot', () => {
    const item = findTemplate('tpl-puck-race');
    expect(item).not.toBeNull();

    const { drill } = projectToV2(item!.document);
    expect(drill.events.map(event => event.type)).toEqual(['dump', 'pickup', 'shot']);
    expect(drill.settings?.finishPolicy).toBe('finish-with-shot');

    const compiled = compileDrill(drill);
    const [dumpEvent, pickupEvent, shotEvent] = compiled.events;
    const dumpTarget = dumpEvent.source.toPoint;
    const start = sampleFrame(compiled, 0);
    const chase = sampleFrame(compiled, 2.4);

    // Both racers have left together and materially closed on the dumped puck.
    for (const playerId of ['r1', 'r2']) {
      expect(chase.players[playerId].routeProgress).toBeGreaterThan(0.2);
      expect(distance(chase.players[playerId].position, dumpTarget)).toBeLessThan(
        distance(start.players[playerId].position, dumpTarget)
      );
    }
    expect(sampleFrame(compiled, dumpEvent.arrivalSeconds).puck?.state).toBe('loose');

    const afterPickup = sampleFrame(compiled, pickupEvent.arrivalSeconds + 0.01);
    expect(afterPickup.puck).toMatchObject({ state: 'possessed', carrierId: 'r1' });
    expect(afterPickup.eventExecutions[1]).toMatchObject({
      status: 'completed',
      outcome: 'recovered',
    });

    // The winner carries away from the corner toward the net before releasing.
    const beforeShot = sampleFrame(compiled, shotEvent.departureSeconds - 0.01);
    expect(beforeShot.puck).toMatchObject({ state: 'possessed', carrierId: 'r1' });
    expect(beforeShot.players.r1.position.y).toBeGreaterThan(afterPickup.players.r1.position.y);
    expect(beforeShot.players.r1.position.x).toBeGreaterThan(800);

    const finished = sampleFrame(compiled, compiled.durationSeconds);
    expect(finished.eventExecutions[2].status).toBe('completed');
    expect(finished.eventExecutions[2].outcome).toMatch(/goal|save|rebound|wide|post/);
    expect(finished.eventExecutions.every(execution => execution.status !== 'blocked')).toBe(true);
  });
});
