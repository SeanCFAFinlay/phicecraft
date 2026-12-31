// ============================================================================
// FLOW LIBRARY
//
// Passing patterns, timing and flow, breakouts, regroups, rushes, and tracking
// back against the rush. Original first-party drills written for this product.
//
// The home team attacks the right-hand net unless a drill's setup notes say
// otherwise. Skaters are paced by the simulator at real skating speed, so the
// release times below are placed for where people actually are, and forwards
// are staggered so that the puck is always first over the blue line.
// ============================================================================

import {
  RINK_LANDMARKS as L,
  coneLine,
  dump,
  gear,
  goalie,
  pass,
  pickup,
  route,
  shot,
  skater,
  template,
  type DrillTemplate,
} from './builder';
import type { Point } from '@/core/types';

const farGoalie = goalie('gk-far', 'away', '1', { x: 920, y: L.centreY });
const ownGoalie = goalie('gk-own', 'home', '30', { x: 80, y: L.centreY });

/** Points along a circle, for patterns that rotate around a faceoff circle. */
function arc(centre: Point, radius: number, fromDegrees: number, sweepDegrees: number, steps = 8): Point[] {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = ((fromDegrees + (sweepDegrees * index) / steps) * Math.PI) / 180;
    return {
      x: Math.round(centre.x + radius * Math.cos(angle)),
      y: Math.round(centre.y + radius * Math.sin(angle)),
    };
  });
}

// ============================================================================
// PASSING AND GIVE-AND-GO
// ============================================================================

export const wallBumps: DrillTemplate = template({
  id: 'tpl-fl-wall-bumps',
  title: 'Wall Bumps: Three Give-and-Gos Up the Boards',
  summary:
    'One skater leaves the corner and plays a give-and-go with each of three teammates posted along the boards, then attacks the net.',
  categories: ['passing', 'warm-up', 'shooting'],
  tags: ['give-and-go', 'bump pass', 'lead pass', 'full ice'],
  ageBands: ['u9', 'u11', 'u13'],
  skillLevel: 'beginner',
  rinkArea: 'full',
  durationMinutes: 8,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Line up in the corner with the pucks. Post three passers a few feet off the same boards: top of the circle, before the red line, and just outside the far blue line.',
    'Each skater starts with a puck and gives and goes with all three passers before shooting.',
    'Send the next skater when the one ahead gets the puck back from the first passer. Change passers every two minutes.',
  ],
  coachingPoints: [
    'Pass, then keep your feet moving. The return goes where you are going, not where you were.',
    'Passers: blade on the ice and open to the middle before the puck comes.',
    'Skater: give the pass before you are level with the passer so the return can lead you.',
    'Take two hard strides after the last return, then shoot in stride.',
  ],
  progressions: ['Passers return the puck with one touch.', 'Run the other boards at the same time from the opposite corner.'],
  variations: ['Backhand passes only on the way up the ice.', 'The last passer follows in for the rebound.'],
  actors: [
    skater('f1', 'home', '9', { x: 110, y: 150 }),
    skater('b1', 'home', '12', { x: 250, y: 45 }),
    skater('b2', 'home', '15', { x: 432, y: 42 }),
    skater('b3', 'home', '18', { x: 610, y: 45 }),
    farGoalie,
  ],
  equipment: [gear('pile', 'puck-pile', { x: 100, y: 110 }, { count: 12 })],
  routes: [
    route('f1', [
      { x: 110, y: 150 },
      { x: 300, y: 140 },
      { x: 500, y: 142 },
      { x: 700, y: 155 },
      { x: 855, y: 192 },
    ]),
  ],
  puck: {
    from: 'f1',
    actions: [
      pass('f1', 'b1', { at: 0.7, flightSeconds: 0.55 }),
      pass('b1', 'f1', { at: 1.6, flightSeconds: 0.5 }),
      pass('f1', 'b2', { at: 2.6, flightSeconds: 0.55 }),
      pass('b2', 'f1', { at: 3.5, flightSeconds: 0.5 }),
      pass('f1', 'b3', { at: 4.3, flightSeconds: 0.55 }),
      pass('b3', 'f1', { at: 5.2, flightSeconds: 0.5 }),
      shot('f1', { at: 7.0, flightSeconds: 0.5 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

export const downAndBackGiveAndGo: DrillTemplate = template({
  id: 'tpl-fl-down-back-give-go',
  title: 'Down-and-Back Give-and-Go Race',
  summary:
    'A skater crosses the ice, turns around the far cones and comes back, trading passes with one middle passer in each direction.',
  categories: ['passing', 'skating', 'puck-handling'],
  tags: ['give-and-go', 'cross-ice', 'relay', 'station'],
  ageBands: ['u9', 'u11'],
  skillLevel: 'beginner',
  rinkArea: 'third',
  durationMinutes: 7,
  equipmentSummary: ['pucks', '3 cones'],
  setupNotes: [
    'Use one end zone, going board to board. Set three cones in an arc near the far boards as the turn.',
    'One passer stands in the middle of the zone, halfway across.',
    'The skater leaves the near boards with a puck: pass and get it back going down, around the cones, pass and get it back coming home.',
    'Run it as a relay against a second team at the other end of the rink.',
  ],
  coachingPoints: [
    'Pass early, before you reach the passer, so the puck comes back in front of you.',
    'Knees bent and outside leg driving through the turn. No gliding around the cones.',
    'Passer: turn your feet to face the skater on the way back; do not reach across your body.',
    'Both hands on the stick for every catch.',
  ],
  progressions: ['The passer slides a few strides up or down so the skater has to look for them.'],
  variations: ['Turn the other way around the cones.', 'Swap passer and skater after every trip.'],
  actors: [
    skater('r', 'home', '7', { x: 685, y: 45 }),
    skater('m', 'home', '16', { x: 770, y: 205 }),
    skater('n', 'home', '21', { x: 655, y: 32 }),
  ],
  equipment: [
    gear('turn-1', 'cone', { x: 725, y: 315 }),
    gear('turn-2', 'cone', { x: 770, y: 332 }),
    gear('turn-3', 'cone', { x: 815, y: 315 }),
  ],
  routes: [
    route('r', [
      { x: 685, y: 45 },
      { x: 685, y: 180 },
      { x: 695, y: 310 },
      { x: 770, y: 368 },
      { x: 845, y: 310 },
      { x: 855, y: 180 },
      { x: 855, y: 60 },
    ]),
    route('m', [{ x: 770, y: 205 }, { x: 772, y: 235 }], { startAt: 2.7 }),
  ],
  puck: {
    from: 'r',
    actions: [
      pass('r', 'm', { at: 0.9, flightSeconds: 0.6 }),
      pass('m', 'r', { at: 2.0, flightSeconds: 0.5 }),
      pass('r', 'm', { at: 5.0, flightSeconds: 0.5 }),
      pass('m', 'r', { at: 5.9, flightSeconds: 0.5 }),
    ],
  },
  finishPolicy: 'stop-after-sequence',
});

export const stopShowAndGo: DrillTemplate = template({
  id: 'tpl-fl-stop-show-go',
  title: 'Stop, Show & Go Partner Passing',
  summary:
    'Partners take turns skating to a cone, stopping, showing the stick and receiving, so every pass has a still target and a ready blade.',
  categories: ['passing', 'warm-up', 'skating'],
  tags: ['first passes', 'stopping', 'stick target', 'partners'],
  ageBands: ['u7', 'u9'],
  skillLevel: 'beginner',
  rinkArea: 'third',
  durationMinutes: 6,
  equipmentSummary: ['pucks', '3 cones', '1 net'],
  setupNotes: [
    'Zigzag three cones through one end zone, from inside the blue line to the far faceoff circle.',
    'Partners start just inside the blue line, one on each side, with one puck between them.',
    'Only one partner skates at a time. The other passes once the skater has stopped at the cone and shows a stick.',
    'Last catch is the shooter. Swap jobs on the next turn.',
  ],
  coachingPoints: [
    'Snow stop with both skates, then stick flat on the ice. That is the signal to pass.',
    'Passer: look at the blade you are passing to, then sweep the puck, no slapping.',
    'Catch it soft. Let the stick give a little when the puck arrives.',
    'Praise the show as much as the pass.',
  ],
  progressions: ['Slow down at the cone instead of stopping.', 'Receive while skating past the cone.'],
  variations: ['Stop on the other foot each turn.', 'Say your partner\'s name before you pass.'],
  actors: [
    skater('k1', 'home', '3', { x: 645, y: 118 }),
    skater('k2', 'home', '8', { x: 660, y: 300 }),
    farGoalie,
  ],
  equipment: [
    gear('stop-1', 'cone', { x: 748, y: 95 }),
    gear('stop-2', 'cone', { x: 818, y: 318 }),
    gear('stop-3', 'cone', { x: 872, y: 128 }),
  ],
  routes: [
    route('k1', [{ x: 645, y: 118 }, { x: 688, y: 114 }, { x: 730, y: 112 }], { durationSeconds: 2.1 }),
    route('k2', [{ x: 660, y: 300 }, { x: 730, y: 304 }, { x: 798, y: 300 }], { startAt: 3.6, durationSeconds: 2.8 }),
    route('k1', [{ x: 730, y: 112 }, { x: 790, y: 125 }, { x: 850, y: 150 }], { startAt: 7.4, durationSeconds: 2.6 }),
  ],
  puck: {
    from: 'k2',
    actions: [
      pass('k2', 'k1', { at: 2.5, flightSeconds: 1 }),
      pass('k1', 'k2', { at: 6.3, flightSeconds: 1 }),
      pass('k2', 'k1', { at: 10.2, flightSeconds: 0.8 }),
      shot('k1', { at: 11.8, flightSeconds: 0.5 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 15,
});

export const doubleCrossPairs: DrillTemplate = template({
  id: 'tpl-fl-double-cross-pairs',
  title: 'Double-Cross Partner Passing',
  summary:
    'Two partners swap lanes twice on their way down the ice, passing after each cross instead of during it.',
  categories: ['passing', 'warm-up', 'skating'],
  tags: ['lane change', '2v0', 'timing', 'full ice'],
  ageBands: ['u11', 'u13', 'u15'],
  skillLevel: 'developing',
  rinkArea: 'full',
  durationMinutes: 8,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Two lines on the goal line, one on each side of the net. The first skater in the line with the pucks leaves half a second ahead.',
    'Pass across, then cross lanes before the red line. Pass back, then cross again before the far circles. One last pass sets up the shot.',
    'The lead skater always crosses in front. The partner cuts behind, about two stick lengths back.',
  ],
  coachingPoints: [
    'Cross first, get your eyes up, then pass. No blind passes in the middle of the cross.',
    'Same rule every time so nobody collides: lead skater in front, partner behind.',
    'Use crossovers to change lanes; do not coast across.',
    'Fill the lane all the way to the dots before you turn up ice.',
  ],
  progressions: ['Add a saucer pass on the second exchange.', 'Add one retreating defender from the red line.'],
  variations: ['The lead skater delays the second cross so the partner has to adjust.'],
  actors: [
    skater('lead', 'home', '10', { x: 150, y: 125 }),
    skater('trail', 'home', '20', { x: 100, y: 300 }),
    farGoalie,
  ],
  routes: [
    route('lead', [
      { x: 150, y: 125 },
      { x: 290, y: 135 },
      { x: 430, y: 285 },
      { x: 570, y: 300 },
      { x: 720, y: 160 },
      { x: 865, y: 160 },
    ]),
    route('trail', [
      { x: 100, y: 300 },
      { x: 240, y: 290 },
      { x: 390, y: 140 },
      { x: 530, y: 120 },
      { x: 690, y: 265 },
      { x: 850, y: 262 },
    ], { startAt: 0.2 }),
  ],
  puck: {
    from: 'lead',
    actions: [
      pass('lead', 'trail', { at: 1.2, flightSeconds: 0.7 }),
      pass('trail', 'lead', { at: 4.3, flightSeconds: 0.7 }),
      pass('lead', 'trail', { at: 7.5, flightSeconds: 0.5 }),
      shot('trail', { at: 8.5, flightSeconds: 0.4 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 14,
});

const centreIce: Point = { x: L.centreX, y: L.centreY };

export const rotatingStar: DrillTemplate = template({
  id: 'tpl-fl-rotating-star',
  title: 'Rotating Star: Skip-One Passing',
  summary:
    'Five skaters circle centre ice together while the puck skips every second player, so every pass has to lead a moving target.',
  categories: ['passing', 'warm-up', 'skating'],
  tags: ['crossovers', 'moving target', 'centre circle', 'no goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 5,
  goalieCount: 0,
  equipmentSummary: ['pucks', '1 cone'],
  setupNotes: [
    'Five skaters spread evenly in a big ring, about two strides outside the centre faceoff circle. One cone on the centre dot.',
    'Everybody skates the ring the same way at the same speed.',
    'Never pass to a neighbour: skip the player right behind you and pass to the next one, who is skating toward the puck. Five passes and the puck is back with the player who started.',
  ],
  coachingPoints: [
    'Lead the receiver by a stick length. They are moving, and so are you.',
    'Hold your spacing. If the ring bunches up, the lanes close.',
    'Keep crossing over with the puck. Do not stop moving your feet to pass.',
    'Look at your next target before the puck reaches you.',
  ],
  progressions: ['Add a second puck two skaters behind the first.', 'One touch only.'],
  variations: ['Whistle means everyone turns and skates the ring the other way.', 'Call a name and break the skip-one rule.'],
  actors: [0, 1, 2, 3, 4].map(index =>
    skater(`s${index + 1}`, 'home', String(index + 1), arc(centreIce, 135, -90 + index * 72, 0, 1)[0])
  ),
  equipment: [gear('centre-cone', 'cone', centreIce)],
  routes: [0, 1, 2, 3, 4].map(index =>
    route(`s${index + 1}`, arc(centreIce, 135, -90 + index * 72, 288, 12))
  ),
  puck: {
    from: 's1',
    actions: [
      pass('s1', 's4', { at: 1.0, flightSeconds: 0.8 }),
      pass('s4', 's2', { at: 2.2, flightSeconds: 0.8 }),
      pass('s2', 's5', { at: 3.4, flightSeconds: 0.8 }),
      pass('s5', 's3', { at: 4.6, flightSeconds: 0.8 }),
      pass('s3', 's1', { at: 5.8, flightSeconds: 0.8 }),
    ],
  },
  finishPolicy: 'loop',
  durationSeconds: 12,
});

export const hourglassPassing: DrillTemplate = template({
  id: 'tpl-fl-hourglass',
  title: 'Hourglass Pass-and-Follow',
  summary:
    'Four corners and a middle player move the puck in an hourglass, and every passer follows the pass to take the next spot.',
  categories: ['passing', 'warm-up'],
  tags: ['pass and follow', 'open hips', 'neutral zone', 'no goalie'],
  ageBands: ['u11', 'u13', 'u15'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 6,
  goalieCount: 0,
  equipmentSummary: ['pucks', '4 cones'],
  setupNotes: [
    'Four cones make a square in the neutral zone. One player at each cone, one in the middle, and extras lined up behind the first cone.',
    'The puck goes corner, middle, opposite corner, up the side, back to the middle, last corner, then to the next player in line.',
    'Follow your pass and take over the spot you passed to.',
  ],
  coachingPoints: [
    'Middle player: open your hips so you see both the passer and the target before the puck arrives.',
    'Follow the pass at full speed. If you are late, the pattern stops.',
    'Pass to the outside of the cone so the receiver can step into it.',
    'Call the name of the player you are passing to.',
  ],
  progressions: ['The middle player must play it in one touch.', 'Start a second puck when the first reaches the third corner.'],
  variations: ['Run the hourglass in the opposite direction.'],
  actors: [
    skater('a', 'home', '1', { x: 385, y: 95 }),
    skater('m', 'home', '2', { x: 500, y: 212 }),
    skater('c', 'home', '3', { x: 612, y: 332 }),
    skater('b', 'home', '4', { x: 612, y: 95 }),
    skater('d', 'home', '5', { x: 388, y: 332 }),
    skater('e', 'home', '6', { x: 340, y: 72 }),
  ],
  equipment: [
    gear('nw', 'cone', { x: 365, y: 112 }),
    gear('ne', 'cone', { x: 635, y: 112 }),
    gear('se', 'cone', { x: 635, y: 315 }),
    gear('sw', 'cone', { x: 365, y: 315 }),
  ],
  routes: [
    route('a', [{ x: 385, y: 95 }, { x: 440, y: 150 }, { x: 492, y: 200 }], { startAt: 0.9, durationSeconds: 2.7 }),
    route('m', [{ x: 500, y: 212 }, { x: 550, y: 268 }, { x: 600, y: 325 }], { startAt: 2.0, durationSeconds: 2.8 }),
    route('c', [{ x: 612, y: 332 }, { x: 625, y: 225 }, { x: 612, y: 125 }], { startAt: 3.2, durationSeconds: 3.2 }),
    route('b', [{ x: 612, y: 95 }, { x: 560, y: 150 }, { x: 508, y: 205 }], { startAt: 5.0, durationSeconds: 2.7 }),
    route('a', [{ x: 492, y: 200 }, { x: 445, y: 260 }, { x: 400, y: 318 }], { startAt: 6.2, durationSeconds: 2.7 }),
    route('d', [{ x: 388, y: 332 }, { x: 372, y: 235 }, { x: 382, y: 140 }], { startAt: 7.4, durationSeconds: 3 }),
    route('e', [{ x: 340, y: 72 }, { x: 362, y: 80 }, { x: 392, y: 92 }], { startAt: 5.5, durationSeconds: 1.8 }),
  ],
  puck: {
    from: 'a',
    actions: [
      pass('a', 'm', { at: 0.8, flightSeconds: 0.6 }),
      pass('m', 'c', { at: 1.9, flightSeconds: 0.6 }),
      pass('c', 'b', { at: 3.1, flightSeconds: 0.8 }),
      pass('b', 'a', { at: 4.7, flightSeconds: 0.6 }),
      pass('a', 'd', { at: 6.0, flightSeconds: 0.6 }),
      pass('d', 'e', { at: 7.2, flightSeconds: 0.8 }),
    ],
  },
  finishPolicy: 'loop',
  durationSeconds: 13,
});

export const overlapGiveAndGo: DrillTemplate = template({
  id: 'tpl-fl-overlap-half-wall',
  title: 'Overlap Give-and-Go Off the Half Wall',
  summary:
    'The point man passes to the half wall, loops around the outside of the receiver for the return, then feeds the original receiver rolling to the slot.',
  categories: ['passing', 'shooting', 'puck-handling'],
  tags: ['overlap', 'give-and-go', 'two-man game', 'slot finish'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 8,
  equipmentSummary: ['pucks', '1 net', '1 cone'],
  setupNotes: [
    'Player 1 starts inside the blue line with a puck. Player 2 is at the half wall, a few strides off the boards.',
    'The cone inside the circle stands in for the defender Player 2 has to roll around.',
    'Pass down, run the overlap between the receiver and the boards, take the return low, then find the roll.',
  ],
  coachingPoints: [
    'Passer: explode the moment the puck leaves. The overlap only works if you are at full speed behind the receiver.',
    'Receiver: hold the puck on your forehand and look at the net until the overlap clears you.',
    'After the return pass, roll off the cone to the slot with your stick loaded.',
    'Low player: pass before you reach the goal line, while the angle to the slot is still open.',
  ],
  progressions: ['Replace the cone with a live defender covering the half wall.', 'Add a second defender at the net front.'],
  variations: ['The receiver fakes the return and takes it to the middle alone.', 'Run it from the other half wall.'],
  actors: [
    skater('p1', 'home', '14', { x: 655, y: 235 }),
    skater('p2', 'home', '27', { x: 765, y: 325 }),
    farGoalie,
  ],
  equipment: [gear('defender-cone', 'cone', { x: 812, y: 292 })],
  routes: [
    route('p1', [
      { x: 655, y: 235 },
      { x: 685, y: 330 },
      { x: 755, y: 385 },
      { x: 840, y: 375 },
      { x: 895, y: 325 },
    ], { startAt: 0.6 }),
    route('p2', [
      { x: 765, y: 325 },
      { x: 755, y: 270 },
      { x: 795, y: 232 },
      { x: 840, y: 218 },
    ], { startAt: 3.3 }),
  ],
  puck: {
    from: 'p1',
    actions: [
      pass('p1', 'p2', { at: 0.5, flightSeconds: 0.6 }),
      pass('p2', 'p1', { at: 3.0, flightSeconds: 0.4 }),
      pass('p1', 'p2', { at: 4.5, flightSeconds: 0.5 }),
      shot('p2', { at: 5.3, flightSeconds: 0.35 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

export const saucerLane: DrillTemplate = template({
  id: 'tpl-fl-saucer-lane',
  title: 'Saucer Lane: Partners Over the Barriers',
  summary:
    'Partners skate the length of the ice with a row of low barriers between them, lifting each pass over and landing it flat.',
  categories: ['passing', 'puck-handling'],
  tags: ['saucer pass', 'soft hands', 'partners', 'full ice'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'full',
  durationMinutes: 8,
  goalieCount: 0,
  equipmentSummary: ['pucks', '4 low barriers or spare sticks'],
  setupNotes: [
    'Lay four low barriers end to end with gaps, down the middle of the ice from the near circles to the far circles.',
    'Partners start level on the goal line, one on each side, and skate at three-quarter speed.',
    'Each pass goes over a barrier. Return on the other side along the boards.',
  ],
  coachingPoints: [
    'Start the puck on the heel and roll it off the toe. The spin is what lands it flat.',
    'Follow through low and toward the target. A high finish gives a high pass.',
    'Aim to land it a stick length before the receiver, not on the shaft.',
    'Receiver: present the blade early and cushion the landing.',
  ],
  progressions: ['Go to game speed.', 'Backhand saucer from the weak side.'],
  variations: ['Add a chaser behind the pair so the passes come under pressure.', 'Finish with a 2v0 on the far net.'],
  actors: [
    skater('left', 'home', '13', { x: 110, y: 140 }),
    skater('right', 'home', '31', { x: 110, y: 285 }),
  ],
  equipment: [250, 400, 550, 700].map((x, index) =>
    gear(`bar-${index + 1}`, 'barrier', { x, y: L.centreY }, { size: { width: 90, height: 12 } })
  ),
  routes: [
    route('left', [
      { x: 110, y: 140 },
      { x: 350, y: 132 },
      { x: 600, y: 132 },
      { x: 850, y: 140 },
    ]),
    route('right', [
      { x: 110, y: 285 },
      { x: 350, y: 293 },
      { x: 600, y: 293 },
      { x: 850, y: 285 },
    ]),
  ],
  puck: {
    from: 'left',
    actions: [
      pass('left', 'right', { at: 1.6, flightSeconds: 0.75, passType: 'saucer' }),
      pass('right', 'left', { at: 3.0, flightSeconds: 0.75, passType: 'saucer' }),
      pass('left', 'right', { at: 4.4, flightSeconds: 0.75, passType: 'saucer' }),
      pass('right', 'left', { at: 5.8, flightSeconds: 0.75, passType: 'saucer' }),
    ],
  },
  finishPolicy: 'stop-after-sequence',
});

// ============================================================================
// TIMING AND FLOW
// ============================================================================

export const postUpAndSlash: DrillTemplate = template({
  id: 'tpl-fl-post-up-slash',
  title: 'Post Up & Slash',
  summary:
    'One winger comes back to the puck and posts up on the wall while the other slashes underneath at full speed for the bump pass.',
  categories: ['passing', 'transition', 'shooting'],
  tags: ['timing', 'bump pass', 'neutral zone', '2v0'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'full',
  durationMinutes: 9,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'A defenceman with pucks starts just outside the near blue line.',
    'Winger 1 starts near the far blue line and skates back to the wall at the red line. Winger 2 starts wide on the other side.',
    'Defenceman hits the post-up, the post-up bumps it to the slash, and both wingers attack the net.',
  ],
  coachingPoints: [
    'Post up by skating back to the puck. Do not stand on the wall and wait.',
    'Slash starts when the pass leaves the defenceman, so you arrive with speed instead of early.',
    'Bump it softly into the space ahead of the slash.',
    'After the bump, turn up the wall and stay wide until the puck is over the blue line.',
  ],
  progressions: ['Add a defender pressing the post-up from behind.', 'Add a second defender to make it a 2v1 at the far end.'],
  variations: ['The post-up fakes the bump and turns up the wall with it.'],
  actors: [
    skater('d', 'home', '5', { x: 325, y: 235 }, 'D'),
    skater('w1', 'home', '17', { x: 580, y: 112 }, 'LW'),
    skater('w2', 'home', '22', { x: 335, y: 370 }, 'RW'),
    farGoalie,
  ],
  equipment: [gear('pile', 'puck-pile', { x: 300, y: 212 }, { count: 10 })],
  routes: [
    route('w1', [{ x: 580, y: 112 }, { x: 530, y: 110 }, { x: 492, y: 88 }, { x: 492, y: 55 }], { durationSeconds: 2.2 }),
    route('w1', [
      { x: 492, y: 55 },
      { x: 560, y: 66 },
      { x: 700, y: 105 },
      { x: 860, y: 172 },
    ], { startAt: 3.2, durationSeconds: 4.6 }),
    route('w2', [
      { x: 335, y: 370 },
      { x: 430, y: 320 },
      { x: 530, y: 215 },
      { x: 650, y: 205 },
      { x: 770, y: 255 },
      { x: 860, y: 252 },
    ], { startAt: 0.6 }),
    route('d', [{ x: 325, y: 235 }, { x: 380, y: 230 }, { x: 520, y: 225 }], { startAt: 2.4 }),
  ],
  puck: {
    from: 'd',
    actions: [
      pass('d', 'w1', { at: 1.4, flightSeconds: 0.8 }),
      pass('w1', 'w2', { at: 2.9, flightSeconds: 0.55 }),
      pass('w2', 'w1', { at: 5.6, flightSeconds: 0.55 }),
      shot('w1', { at: 7.3, flightSeconds: 0.4 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

export const fillWeave: DrillTemplate = template({
  id: 'tpl-fl-fill-weave',
  title: 'Three-Lane Fill Weave to the Net',
  summary:
    'Three forwards pass and fill behind the receiver all the way down the ice, so all three lanes stay full until the shot.',
  categories: ['passing', 'warm-up', 'rush'],
  tags: ['weave', 'lane filling', '3v0', 'timing'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'full',
  durationMinutes: 8,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Three lines across the near end: middle with the pucks, one on each wing. The right wing, who gets the second pass, starts a few strides up ice.',
    'Pass to a wing, then skate behind that player and take over their lane. The receiver carries to the middle.',
    'Three passes, then a shot, with the other two going to the net. The puck carrier leads the way over the blue line.',
  ],
  coachingPoints: [
    'Go behind the player you passed to, never in front.',
    'Receiver: attack the middle of the ice as soon as you catch it.',
    'Fill the lane out to the dots. A narrow weave leaves nobody to pass to.',
    'Slow your feet, not your route, if you are going to beat the puck to the blue line.',
  ],
  progressions: ['Add one defender at the far blue line.', 'Shooter turns back and defends the next three.'],
  variations: ['Add a fourth pass once the group is in the zone.', 'Last pass has to be a drop.'],
  actors: [
    skater('mid', 'home', '19', { x: 110, y: 212 }, 'C'),
    skater('lw', 'home', '11', { x: 135, y: 90 }, 'LW'),
    skater('rw', 'home', '81', { x: 205, y: 340 }, 'RW'),
    farGoalie,
  ],
  routes: [
    route('mid', [
      { x: 110, y: 212 },
      { x: 220, y: 130 },
      { x: 400, y: 85 },
      { x: 570, y: 115 },
      { x: 720, y: 205 },
      { x: 868, y: 235 },
    ], { startAt: 0.4 }),
    route('lw', [
      { x: 135, y: 90 },
      { x: 280, y: 125 },
      { x: 420, y: 250 },
      { x: 570, y: 335 },
      { x: 720, y: 325 },
      { x: 850, y: 280 },
    ]),
    route('rw', [
      { x: 205, y: 340 },
      { x: 370, y: 315 },
      { x: 520, y: 200 },
      { x: 650, y: 110 },
      { x: 780, y: 110 },
      { x: 885, y: 165 },
    ]),
  ],
  puck: {
    from: 'mid',
    actions: [
      pass('mid', 'lw', { at: 0.7, flightSeconds: 0.6 }),
      pass('lw', 'rw', { at: 2.7, flightSeconds: 0.6 }),
      pass('rw', 'lw', { at: 6.1, flightSeconds: 0.75 }),
      shot('lw', { at: 7.6, flightSeconds: 0.45 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 14,
});

export const longShortLong: DrillTemplate = template({
  id: 'tpl-fl-long-short-long',
  title: 'Long, Short, Long',
  summary:
    'A long pass across the ice, a short bump back, and a long lead pass to the first passer, who has never stopped skating.',
  categories: ['passing', 'warm-up', 'shooting'],
  tags: ['pass weight', 'flow', 'lead pass', 'full ice'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'full',
  durationMinutes: 8,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Skater starts in the near corner with a puck. The far-side passer is on the opposite boards just past the blue line; the short passer is inside, about 25 feet away.',
    'Long pass cross-ice, short bump inside, long lead pass to the skater up the wall, who shoots.',
    'The far-side passer follows up ice for the rebound, then both join the ends of the lines.',
  ],
  coachingPoints: [
    'Change the weight: firm and flat on the long ones, soft on the bump.',
    'Skater: pass and go. You should be at top speed when it comes back.',
    'Short passer: catch it already turned up ice, then lead the skater to the blue line.',
    'Trailer: get to the far post. Rebounds come out on the side you are arriving from.',
  ],
  progressions: ['One touch on the bump.', 'Add a backchecker who leaves with the first pass.'],
  variations: ['Run both corners at the same time with the traffic up opposite walls.'],
  actors: [
    skater('f', 'home', '24', { x: 125, y: 340 }),
    skater('far', 'home', '6', { x: 425, y: 65 }),
    skater('short', 'home', '44', { x: 385, y: 195 }),
    farGoalie,
  ],
  equipment: [gear('pile', 'puck-pile', { x: 100, y: 358 }, { count: 12 })],
  routes: [
    route('f', [
      { x: 125, y: 340 },
      { x: 330, y: 352 },
      { x: 560, y: 348 },
      { x: 730, y: 305 },
      { x: 860, y: 240 },
    ]),
    route('far', [
      { x: 425, y: 65 },
      { x: 600, y: 85 },
      { x: 780, y: 130 },
      { x: 888, y: 182 },
    ], { startAt: 2.6 }),
    route('short', [{ x: 385, y: 195 }, { x: 420, y: 205 }, { x: 465, y: 215 }], { startAt: 2.3 }),
  ],
  puck: {
    from: 'f',
    actions: [
      pass('f', 'far', { at: 0.6, flightSeconds: 1.3 }),
      pass('far', 'short', { at: 2.3, flightSeconds: 0.5 }),
      pass('short', 'f', { at: 3.6, flightSeconds: 0.9 }),
      shot('f', { at: 6.9, flightSeconds: 0.5 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

export const bendYourRoute: DrillTemplate = template({
  id: 'tpl-fl-bend-the-line',
  title: 'Bend Your Route: Onside Timing 2v0',
  summary:
    'The player without the puck bends along the blue line to stay onside, then bursts behind the entry for the pass.',
  categories: ['passing', 'transition', 'skating'],
  tags: ['offside', 'timing', '2v0', 'zone entry'],
  ageBands: ['u11', 'u13'],
  skillLevel: 'beginner',
  rinkArea: 'half',
  durationMinutes: 8,
  equipmentSummary: ['pucks', '1 net', '3 cones'],
  setupNotes: [
    'Two lines at the near blue line, one on each side. Pucks on one side only.',
    'Three cones just outside the far blue line show the route the second player has to bend along.',
    'The carrier takes it straight over the line. The partner skates along the cones and turns in only after the puck is across.',
  ],
  coachingPoints: [
    'Watch the puck, not the line. Your skates go in after the puck does.',
    'Bend your route instead of stopping. You want to be moving fast when you turn in.',
    'Carrier: go hard and straight through the blue line. Do not make your partner guess.',
    'Pass as soon as your partner turns up ice with a stick on the ice.',
  ],
  progressions: ['Take the cones away.', 'Add a defender at the top of the circles.'],
  variations: ['Carrier changes speed before the line and the partner has to adjust.', 'Partners decide on the way who carries.'],
  actors: [
    skater('car', 'home', '8', { x: 330, y: 125 }),
    skater('ben', 'home', '29', { x: 335, y: 330 }),
    farGoalie,
  ],
  equipment: coneLine('line', { x: 612, y: 345 }, { x: 612, y: 265 }, 3),
  routes: [
    route('car', [
      { x: 330, y: 125 },
      { x: 520, y: 112 },
      { x: 680, y: 120 },
      { x: 800, y: 145 },
      { x: 880, y: 175 },
    ]),
    route('ben', [
      { x: 335, y: 330 },
      { x: 490, y: 352 },
      { x: 572, y: 325 },
      { x: 592, y: 255 },
      { x: 680, y: 218 },
      { x: 815, y: 232 },
    ]),
  ],
  puck: {
    from: 'car',
    actions: [pass('car', 'ben', { at: 4.6, flightSeconds: 0.55 }), shot('ben', { at: 6.2, flightSeconds: 0.45 })],
  },
  finishPolicy: 'finish-with-shot',
});

// ============================================================================
// BREAKOUTS
// ============================================================================

export const upBumpGo: DrillTemplate = template({
  id: 'tpl-fl-up-bump-go',
  title: 'Up, Bump, Go: Strong-Side Breakout 5v0',
  summary:
    'All five skaters break out up the strong side: defence to the wall, bump to the low centre, and a pass across to the far winger in flight.',
  categories: ['breakout', 'transition', 'passing'],
  tags: ['5v0', 'support', 'strong side', 'timing'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'full',
  durationMinutes: 10,
  equipmentSummary: ['pucks', '2 nets'],
  setupNotes: [
    'Five skaters in defensive-zone spots: strong-side defenceman in the corner with the puck, partner at the net front, centre low in the slot, wingers on the walls.',
    'Strong-side winger posts at the hash marks with their back to the boards.',
    'Run it to the far net with the defence following to the far blue line. Next five start as the shot is taken.',
  ],
  coachingPoints: [
    'Up: the first pass goes hard to the winger\'s forehand, off the boards by a stick length.',
    'Bump: the winger plays it inside to the centre and does not try to turn with it.',
    'Centre: swing low so you are under the puck, facing up ice, when the bump comes.',
    'Go: far winger leaves when the bump is made, not before, and gives the centre a wide target.',
    'Defence close the gap behind the rush. Be at the red line when the puck enters the zone.',
  ],
  progressions: ['Add one forechecker on the first pass.', 'Add two forecheckers and let the defence choose the side.'],
  variations: ['If the bump is covered, the winger chips it up the boards to the centre in space.'],
  actors: [
    skater('d1', 'home', '4', { x: 95, y: 335 }, 'D'),
    skater('d2', 'home', '2', { x: 110, y: 165 }, 'D'),
    skater('c', 'home', '19', { x: 145, y: 215 }, 'C'),
    skater('rw', 'home', '18', { x: 215, y: 388 }, 'RW'),
    skater('lw', 'home', '9', { x: 225, y: 65 }, 'LW'),
    ownGoalie,
    farGoalie,
  ],
  routes: [
    route('d1', [{ x: 95, y: 335 }, { x: 260, y: 315 }, { x: 430, y: 295 }, { x: 600, y: 285 }], { startAt: 1.6 }),
    route('d2', [{ x: 110, y: 165 }, { x: 280, y: 160 }, { x: 440, y: 150 }, { x: 590, y: 145 }], { startAt: 1.8 }),
    route('c', [
      { x: 145, y: 215 },
      { x: 180, y: 280 },
      { x: 280, y: 298 },
      { x: 430, y: 255 },
      { x: 620, y: 228 },
      { x: 780, y: 225 },
      { x: 880, y: 236 },
    ]),
    route('rw', [{ x: 215, y: 388 }, { x: 400, y: 372 }, { x: 620, y: 345 }, { x: 800, y: 295 }], { startAt: 2.6 }),
    route('lw', [{ x: 225, y: 65 }, { x: 420, y: 72 }, { x: 610, y: 90 }, { x: 760, y: 130 }, { x: 850, y: 170 }], { startAt: 1.2 }),
  ],
  puck: {
    from: 'd1',
    actions: [
      pass('d1', 'rw', { at: 0.7, flightSeconds: 0.55 }),
      pass('rw', 'c', { at: 1.8, flightSeconds: 0.5 }),
      pass('c', 'lw', { at: 3.7, flightSeconds: 0.85 }),
      shot('lw', { at: 7.4, flightSeconds: 0.45 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 14,
});

export const doubleSwingBreakout: DrillTemplate = template({
  id: 'tpl-fl-double-swing',
  title: 'Controlled Breakout: Double Swing',
  summary:
    'A defenceman stops behind the net while the centre and a winger swing one after the other, giving two layers of speed through the middle.',
  categories: ['breakout', 'transition'],
  tags: ['set breakout', 'swing', 'layers', '1-forechecker'],
  ageBands: ['u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'full',
  durationMinutes: 12,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Defenceman 1 stops behind the net with the puck. Defenceman 2 waits in the far corner as the safety outlet.',
    'Centre swings low through the near corner. The right winger swings second, higher, through the slot.',
    'Left winger stretches to the far blue line and holds there to push the defence back.',
    'One forechecker waits at the hash marks and may only contain. Finish with a carry over the far blue line.',
  ],
  coachingPoints: [
    'Defenceman behind the net: eyes up, puck still, wait until the first swing passes the goal line.',
    'The two swings are one second apart. Together, one checker can cover both.',
    'First swing pulls the forechecker to the wall. Second swing is the speed through the middle.',
    'Stretch winger: stay level with the line and stay moving along it so you are onside and a real option.',
  ],
  progressions: ['Allow the forechecker to attack the net.', 'Add a second forechecker at the blue line.'],
  variations: ['Go straight to the stretch winger if the middle is closed.', 'Defenceman 1 carries out the weak side.'],
  actors: [
    skater('d1', 'home', '5', { x: 24, y: 222 }, 'D'),
    skater('d2', 'home', '3', { x: 85, y: 85 }, 'D'),
    skater('c', 'home', '13', { x: 290, y: 235 }, 'C'),
    skater('rw', 'home', '26', { x: 370, y: 355 }, 'RW'),
    skater('lw', 'home', '10', { x: 520, y: 60 }, 'LW'),
    skater('x', 'away', '21', { x: 225, y: 190 }),
    ownGoalie,
  ],
  routes: [
    route('d1', [{ x: 24, y: 222 }, { x: 28, y: 275 }, { x: 62, y: 312 }], { startAt: 2.2 }),
    route('c', [
      { x: 290, y: 235 },
      { x: 190, y: 285 },
      { x: 130, y: 345 },
      { x: 180, y: 392 },
      { x: 300, y: 385 },
      { x: 450, y: 355 },
      { x: 600, y: 330 },
      { x: 700, y: 325 },
    ]),
    route('rw', [
      { x: 370, y: 355 },
      { x: 290, y: 290 },
      { x: 270, y: 215 },
      { x: 340, y: 160 },
      { x: 480, y: 165 },
      { x: 640, y: 190 },
      { x: 780, y: 205 },
    ], { startAt: 1.6 }),
    route('lw', [{ x: 520, y: 60 }, { x: 585, y: 58 }, { x: 600, y: 90 }], { startAt: 2 }),
    route('x', [{ x: 225, y: 190 }, { x: 215, y: 240 }, { x: 250, y: 310 }], { startAt: 1.8, movement: 'glide' }),
    route('d2', [{ x: 85, y: 85 }, { x: 200, y: 100 }, { x: 330, y: 130 }], { startAt: 4 }),
  ],
  puck: {
    from: 'd1',
    actions: [
      pass('d1', 'c', { at: 2.9, flightSeconds: 0.8 }),
      pass('c', 'rw', { at: 5.0, flightSeconds: 0.75 }),
    ],
  },
  finishPolicy: 'finish-with-zone-entry',
  durationSeconds: 14,
});

export const cutBackRetrieval: DrillTemplate = template({
  id: 'tpl-fl-cut-back-retrieval',
  title: 'Cut-Back Retrieval Under Pressure',
  summary:
    'A defenceman races back to a spotted puck with a forechecker chasing, cuts back against the pressure and starts the breakout.',
  categories: ['breakout', 'defensive-zone', 'puck-handling'],
  tags: ['retrieval', 'shoulder check', 'escape turn', 'forecheck pressure'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 9,
  goalieCount: 1,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Coach spots a puck in the corner below the circle.',
    'Defenceman starts inside the blue line, forechecker outside the blue line, both facing the end boards. They go on the whistle.',
    'Centre waits in the high slot and winger on the far wall. The rep ends when the winger has the puck near the blue line.',
  ],
  coachingPoints: [
    'Two shoulder checks on the way back: one early to see the pressure, one late to see which hip they are on.',
    'Show one way with your shoulders, then cut back the other way off the inside edge.',
    'Put your body between the checker and the puck through the whole turn.',
    'Centre: move with the defenceman and give a target in the middle as soon as they come out of the turn.',
    'Take the first good option. The escape buys one second, not three.',
  ],
  progressions: ['Move the forechecker two strides closer.', 'Add a second forechecker taking away the centre.'],
  variations: ['Forechecker picks the angle and the defenceman must read it.', 'Rim it if both options are covered.'],
  actors: [
    skater('d', 'home', '7', { x: 300, y: 290 }, 'D'),
    skater('c', 'home', '12', { x: 265, y: 175 }, 'C'),
    skater('w', 'home', '28', { x: 230, y: 52 }, 'LW'),
    skater('x', 'away', '15', { x: 388, y: 335 }),
    ownGoalie,
  ],
  routes: [
    route('d', [
      { x: 300, y: 290 },
      { x: 190, y: 345 },
      { x: 110, y: 372 },
      { x: 72, y: 340 },
      { x: 95, y: 295 },
      { x: 150, y: 280 },
    ]),
    route('x', [
      { x: 388, y: 335 },
      { x: 280, y: 370 },
      { x: 170, y: 394 },
      { x: 105, y: 385 },
    ]),
    route('c', [
      { x: 265, y: 175 },
      { x: 200, y: 175 },
      { x: 180, y: 205 },
      { x: 235, y: 225 },
      { x: 360, y: 200 },
    ], { startAt: 2.4 }),
    route('w', [{ x: 230, y: 52 }, { x: 300, y: 58 }, { x: 420, y: 75 }], { startAt: 4.6 }),
  ],
  puck: {
    from: { x: 100, y: 372 },
    actions: [
      pickup('d', { at: 2.45, flightSeconds: 0.2 }),
      pass('d', 'c', { at: 4.4, flightSeconds: 0.5 }),
      pass('c', 'w', { at: 5.6, flightSeconds: 0.7 }),
    ],
  },
  finishPolicy: 'stop-after-sequence',
});

export const weakSideSlash: DrillTemplate = template({
  id: 'tpl-fl-weak-side-slash',
  title: 'Weak-Side Winger Slash Breakout',
  summary:
    'When the strong-side wall is pinched, the far winger slashes through the middle for the first pass and the centre fills the empty lane.',
  categories: ['breakout', 'transition', 'rush'],
  tags: ['slash', 'lane exchange', 'beat the pinch', 'timing'],
  ageBands: ['u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'full',
  durationMinutes: 10,
  equipmentSummary: ['pucks', '2 nets'],
  setupNotes: [
    'Defenceman has the puck in the corner. The strong-side winger is on the wall with an opponent pinching down on them.',
    'The far winger starts high on the opposite wall, the centre low in front of the net.',
    'Far winger slashes across the middle; centre takes the lane they left. Finish on the far net.',
  ],
  coachingPoints: [
    'Defenceman: see the pinch, then look inside. The open player is behind the pinch.',
    'Far winger: slash flat across the middle at the top of the circles, stick ahead of you.',
    'Centre: as soon as the winger slashes, their lane is yours. Go wide and go now.',
    'Strong-side winger: hold the pincher on the wall, then join as the late middle.',
  ],
  progressions: ['Add a forechecker on the defenceman.', 'Add a defender at the red line so the exit becomes a 3v1.'],
  variations: ['Defenceman may use the wall if the opponent does not pinch.'],
  actors: [
    skater('d', 'home', '4', { x: 75, y: 325 }, 'D'),
    skater('c', 'home', '21', { x: 135, y: 195 }, 'C'),
    skater('lw', 'home', '14', { x: 285, y: 62 }, 'LW'),
    skater('rw', 'home', '23', { x: 205, y: 388 }, 'RW'),
    skater('x', 'away', '8', { x: 345, y: 368 }, 'D'),
    ownGoalie,
    farGoalie,
  ],
  routes: [
    route('d', [{ x: 75, y: 325 }, { x: 95, y: 345 }, { x: 140, y: 338 }], { durationSeconds: 1.9 }),
    route('x', [{ x: 345, y: 368 }, { x: 290, y: 382 }, { x: 240, y: 388 }], { startAt: 0.4 }),
    route('lw', [
      { x: 285, y: 62 },
      { x: 272, y: 130 },
      { x: 310, y: 215 },
      { x: 430, y: 282 },
      { x: 600, y: 315 },
      { x: 760, y: 295 },
      { x: 860, y: 248 },
    ], { startAt: 0.4 }),
    route('c', [
      { x: 135, y: 195 },
      { x: 215, y: 135 },
      { x: 350, y: 92 },
      { x: 540, y: 88 },
      { x: 720, y: 115 },
      { x: 860, y: 168 },
    ]),
    route('rw', [
      { x: 205, y: 388 },
      { x: 245, y: 340 },
      { x: 380, y: 250 },
      { x: 560, y: 215 },
      { x: 740, y: 212 },
    ], { startAt: 3.2 }),
  ],
  puck: {
    from: 'd',
    actions: [
      pass('d', 'lw', { at: 2.1, flightSeconds: 0.8 }),
      pass('lw', 'c', { at: 4.3, flightSeconds: 0.8 }),
      shot('c', { at: 7.6, flightSeconds: 0.45 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 13,
});

export const beatThePinch: DrillTemplate = template({
  id: 'tpl-fl-beat-the-pinch',
  title: 'Beat the Pinch: Off the Boards to a 2v1',
  summary:
    'A winger with a defender pinching down banks the puck off the boards past them to the centre, and two forwards leave on a 2v1.',
  categories: ['breakout', 'rush', 'transition'],
  tags: ['bank pass', 'pinch', '2v1', 'support under'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'advanced',
  rinkArea: 'full',
  durationMinutes: 10,
  equipmentSummary: ['pucks', '2 nets'],
  setupNotes: [
    'Defenceman starts in the corner with the puck, winger on the half wall, centre in the slot, far winger wide.',
    'One opposing defenceman pinches from the blue line when the first pass is made. Their partner waits in the neutral zone.',
    'Winger banks the puck past the pinch to the centre. Centre and far winger go 2v1.',
  ],
  coachingPoints: [
    'Winger: check the pinch before the puck gets to you. Decide first, catch second.',
    'Bank it low and early so it comes off the boards behind the pincher\'s skates.',
    'Take the contact and seal the pincher after the puck is gone.',
    'Centre: stay close enough underneath to win the race, but do not get ahead of the puck.',
    '2v1: attack with speed and make the defender choose by the top of the circles.',
  ],
  progressions: ['Pinching defender may choose to back off.', 'Winger joins late to make it a 3v1.'],
  variations: ['Chip it high off the glass with older groups.'],
  actors: [
    skater('d', 'home', '3', { x: 85, y: 315 }, 'D'),
    skater('rw', 'home', '25', { x: 195, y: 385 }, 'RW'),
    skater('c', 'home', '11', { x: 150, y: 225 }, 'C'),
    skater('lw', 'home', '71', { x: 255, y: 90 }, 'LW'),
    skater('x1', 'away', '6', { x: 385, y: 335 }, 'D'),
    skater('x2', 'away', '5', { x: 560, y: 195 }, 'D'),
    ownGoalie,
    farGoalie,
  ],
  routes: [
    route('x1', [{ x: 385, y: 335 }, { x: 310, y: 362 }, { x: 240, y: 380 }], { startAt: 0.6 }),
    route('c', [
      { x: 150, y: 225 },
      { x: 220, y: 295 },
      { x: 330, y: 335 },
      { x: 480, y: 325 },
      { x: 660, y: 305 },
      { x: 850, y: 255 },
    ], { startAt: 0.4 }),
    route('lw', [
      { x: 255, y: 90 },
      { x: 430, y: 100 },
      { x: 620, y: 115 },
      { x: 780, y: 140 },
      { x: 865, y: 172 },
    ], { startAt: 1.9 }),
    route('x2', [{ x: 560, y: 195 }, { x: 700, y: 210 }, { x: 860, y: 216 }], { startAt: 1.9, movement: 'backward' }),
    route('d', [{ x: 85, y: 315 }, { x: 180, y: 285 }, { x: 330, y: 255 }], { startAt: 2 }),
  ],
  puck: {
    from: 'd',
    actions: [
      pass('d', 'rw', { at: 0.6, flightSeconds: 0.5 }),
      pass('rw', 'c', { at: 1.9, flightSeconds: 0.9, passType: 'bank', waypoints: [{ x: 262, y: 419 }] }),
      pass('c', 'lw', { at: 5.7, flightSeconds: 0.7 }),
      shot('lw', { at: 7.9, flightSeconds: 0.45 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 13,
});

export const readTheChecker: DrillTemplate = template({
  id: 'tpl-fl-read-the-checker',
  title: 'Read the Checker: Pick the Open Wall',
  summary:
    'A young defender behind the net looks up, sees which winger is covered, and starts the breakout to the open side.',
  categories: ['breakout', 'passing', 'defensive-zone'],
  tags: ['decision', 'heads up', 'first breakout', '4v1'],
  ageBands: ['u9', 'u11'],
  skillLevel: 'beginner',
  rinkArea: 'third',
  durationMinutes: 8,
  goalieCount: 1,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'One player behind the net with the puck, a winger on each wall at the hash marks, a centre in the high slot.',
    'One checker starts in the slot and secretly picks a wall to cover.',
    'Defender skates out on the open side, passes to that winger, and the winger finds the centre leaving the zone.',
  ],
  coachingPoints: [
    'Head up behind the net. Ask yourself: which side has nobody on it?',
    'Skate out from behind the net before you pass. It opens up the lane.',
    'Wingers: back to the boards, stick on the ice, ready on both sides.',
    'Centre: skate toward the side the puck goes to, then up the middle.',
  ],
  progressions: ['Checker may change their mind once.', 'Add a second checker on the centre.'],
  variations: ['Winger may carry it out if the centre is covered.', 'Change jobs after every three turns.'],
  actors: [
    skater('d', 'home', '2', { x: 24, y: 205 }, 'D'),
    skater('w1', 'home', '9', { x: 205, y: 60 }, 'LW'),
    skater('w2', 'home', '17', { x: 200, y: 370 }, 'RW'),
    skater('c', 'home', '10', { x: 225, y: 230 }, 'C'),
    skater('x', 'away', '5', { x: 160, y: 280 }),
    ownGoalie,
  ],
  routes: [
    route('d', [{ x: 24, y: 205 }, { x: 30, y: 150 }, { x: 72, y: 112 }], { startAt: 0.8 }),
    route('x', [{ x: 160, y: 280 }, { x: 172, y: 320 }, { x: 188, y: 342 }]),
    route('c', [
      { x: 225, y: 230 },
      { x: 220, y: 175 },
      { x: 275, y: 150 },
      { x: 400, y: 180 },
    ], { startAt: 2.6 }),
    route('w1', [{ x: 205, y: 60 }, { x: 300, y: 58 }, { x: 410, y: 72 }], { startAt: 4.4 }),
  ],
  puck: {
    from: 'd',
    actions: [
      pass('d', 'w1', { at: 2.7, flightSeconds: 0.7 }),
      pass('w1', 'c', { at: 4.1, flightSeconds: 0.6 }),
    ],
  },
  finishPolicy: 'stop-after-sequence',
});

// ============================================================================
// NEUTRAL-ZONE REGROUPS
// ============================================================================

export const turnBackRegroup: DrillTemplate = template({
  id: 'tpl-fl-turn-back-regroup',
  title: 'Line Is Closed: Turn-Back Regroup 2v2',
  summary:
    'Two defenders stand up at the blue line, so the carrier turns back, uses the defenceman to switch sides and attacks again with speed.',
  categories: ['transition', 'rush', 'passing'],
  tags: ['regroup', '2v2', 'patience', 'switch sides'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 10,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Two forwards and a supporting defenceman start at the near blue line. Two defenders hold the far blue line.',
    'Carrier skates at the line, finds it closed and turns back toward the middle.',
    'Puck goes back to the defenceman, across to the far-side forward, and the first carrier loops behind the play to rejoin. The 2v2 is live.',
  ],
  coachingPoints: [
    'No room at the line? Turn back before you reach the defender\'s stick. Keep the puck.',
    'Turn to the inside so you can see the defenceman through the whole turn.',
    'Defenceman: stay 30 feet behind the play and move it across in one motion.',
    'Far-side forward: time your route so you take the pass moving forward outside the line.',
    'Defenders: hold the line together, then back up together when the puck changes sides.',
  ],
  progressions: ['Allow the carrier to choose: turn back, or attack if the line is open.', 'Add a second supporting defenceman.'],
  variations: ['Defenders win it: they have to pass it past the red line to score a point.'],
  actors: [
    skater('f1', 'home', '20', { x: 395, y: 330 }, 'RW'),
    skater('f2', 'home', '61', { x: 385, y: 80 }, 'LW'),
    skater('d', 'home', '8', { x: 330, y: 225 }, 'D'),
    skater('x1', 'away', '4', { x: 662, y: 290 }, 'D'),
    skater('x2', 'away', '3', { x: 662, y: 160 }, 'D'),
    farGoalie,
  ],
  routes: [
    route('f1', [
      { x: 395, y: 330 },
      { x: 510, y: 345 },
      { x: 582, y: 320 },
      { x: 568, y: 275 },
      { x: 522, y: 262 },
    ], { durationSeconds: 3.8 }),
    route('f1', [
      { x: 522, y: 262 },
      { x: 480, y: 288 },
      { x: 500, y: 332 },
      { x: 600, y: 338 },
      { x: 735, y: 312 },
      { x: 862, y: 258 },
    ], { startAt: 4.3, durationSeconds: 5.6 }),
    route('d', [{ x: 330, y: 225 }, { x: 390, y: 218 }, { x: 440, y: 205 }], { startAt: 1.4 }),
    route('f2', [
      { x: 385, y: 80 },
      { x: 480, y: 62 },
      { x: 620, y: 72 },
      { x: 760, y: 108 },
      { x: 860, y: 165 },
    ], { startAt: 3.9 }),
    route('x1', [{ x: 662, y: 290 }, { x: 740, y: 280 }, { x: 850, y: 235 }], { startAt: 5.0, movement: 'backward' }),
    route('x2', [{ x: 662, y: 160 }, { x: 740, y: 155 }, { x: 845, y: 180 }], { startAt: 4.8, movement: 'backward' }),
  ],
  puck: {
    from: 'f1',
    actions: [
      pass('f1', 'd', { at: 3.6, flightSeconds: 0.5 }),
      pass('d', 'f2', { at: 4.8, flightSeconds: 0.7 }),
      shot('f2', { at: 8.8, flightSeconds: 0.5 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 13,
});

export const doubleEndedRegroup: DrillTemplate = template({
  id: 'tpl-fl-double-ended-regroup',
  title: 'Double-Ended Regroup Flow',
  summary:
    'Two forwards regroup with a defenceman at one blue line, then with another at the opposite one, before attacking the net 2v0.',
  categories: ['transition', 'passing', 'conditioning'],
  tags: ['regroup', 'flow', 'curl', '2v0'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'full',
  durationMinutes: 10,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'A defenceman stands just inside the neutral zone at each blue line. Two forwards start in the middle, one on each side.',
    'The right-hand defenceman has the puck. Forwards curl in front of them, take a pass, and go the other way.',
    'Regroup with the left-hand defenceman, curl again, and attack the right-hand net.',
  ],
  coachingPoints: [
    'Curl facing the puck. If you turn your back you lose a second finding it.',
    'Speed comes out of the turn. Three crossovers, then straight.',
    'One forward takes the pass, the other stays wide as the next option.',
    'Defencemen: move your feet before you pass so the lane changes.',
    'Talk early. Call "wheel" or "up" before the defenceman has the puck.',
  ],
  progressions: ['Add a third forward through the middle.', 'Put a defender in to make the last attack a 2v1.'],
  variations: ['Coach calls out a third regroup.', 'Defenceman follows the play and takes the late shot.'],
  actors: [
    skater('dr', 'home', '5', { x: 608, y: 240 }, 'D'),
    skater('dl', 'home', '2', { x: 330, y: 212 }, 'D'),
    skater('f1', 'home', '18', { x: 450, y: 60 }, 'LW'),
    skater('f2', 'home', '37', { x: 510, y: 365 }, 'RW'),
    farGoalie,
  ],
  routes: [
    route('f1', [
      { x: 450, y: 60 },
      { x: 560, y: 62 },
      { x: 590, y: 105 },
      { x: 530, y: 140 },
      { x: 420, y: 135 },
      { x: 355, y: 95 },
      { x: 400, y: 55 },
      { x: 540, y: 58 },
      { x: 700, y: 95 },
      { x: 860, y: 172 },
    ], { startAt: 0.7 }),
    route('f2', [
      { x: 510, y: 365 },
      { x: 590, y: 345 },
      { x: 585, y: 300 },
      { x: 500, y: 288 },
      { x: 400, y: 300 },
      { x: 360, y: 340 },
      { x: 420, y: 372 },
      { x: 560, y: 360 },
      { x: 720, y: 320 },
      { x: 855, y: 255 },
    ]),
    route('dl', [{ x: 330, y: 212 }, { x: 345, y: 225 }, { x: 362, y: 238 }], { startAt: 4.2 }),
    route('dr', [{ x: 608, y: 240 }, { x: 600, y: 230 }, { x: 588, y: 222 }], { startAt: 1.2 }),
  ],
  puck: {
    from: 'dr',
    actions: [
      pass('dr', 'f1', { at: 3.1, flightSeconds: 0.5 }),
      pass('f1', 'dl', { at: 4.3, flightSeconds: 0.5 }),
      pass('dl', 'f2', { at: 5.2, flightSeconds: 0.6 }),
      pass('f2', 'f1', { at: 8.4, flightSeconds: 0.9 }),
      shot('f1', { at: 10.5, flightSeconds: 0.45 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 16,
});

export const fourthAttacker: DrillTemplate = template({
  id: 'tpl-fl-fourth-attacker',
  title: 'Fourth Attacker: Defenceman Joins, Winger Covers',
  summary:
    'Off a regroup the far-side defenceman jumps into the rush as the wide lane, and the winger who left that lane stays high to cover.',
  categories: ['transition', 'rush'],
  tags: ['activating D', 'regroup', 'cover', '4v2'],
  ageBands: ['u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'full',
  durationMinutes: 12,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Two defencemen just inside their own blue line, three forwards ahead of them in the neutral zone, two opposing defenders at the far blue line.',
    'Centre swings low for the first pass. The left winger cuts to the middle and the left defenceman jumps up the lane they left.',
    'The left winger now has the point. Say it out loud before the rep: "D goes, wing stays".',
  ],
  coachingPoints: [
    'Jump early, while the puck is moving to the centre. A late jump is just a trailer.',
    'Left winger: drag your defender inside, then stop high. You are a defenceman until the play ends.',
    'Centre: draw the middle defender toward you before you move it wide.',
    'Defenceman who joined: attack with the puck like a forward, then get back hard on any turnover.',
  ],
  progressions: ['Add a backchecking forward.', 'On a save, the opponents counter 2v2 the other way.'],
  variations: ['Right side activates instead.', 'Centre chooses between the joining defenceman and the right winger.'],
  actors: [
    skater('d1', 'home', '7', { x: 330, y: 300 }, 'D'),
    skater('d2', 'home', '27', { x: 340, y: 125 }, 'D'),
    skater('c', 'home', '15', { x: 480, y: 225 }, 'C'),
    skater('lw', 'home', '91', { x: 520, y: 70 }, 'LW'),
    skater('rw', 'home', '12', { x: 470, y: 372 }, 'RW'),
    skater('x1', 'away', '44', { x: 665, y: 270 }, 'D'),
    skater('x2', 'away', '6', { x: 665, y: 165 }, 'D'),
    farGoalie,
  ],
  routes: [
    route('c', [
      { x: 480, y: 225 },
      { x: 420, y: 205 },
      { x: 400, y: 240 },
      { x: 480, y: 270 },
      { x: 620, y: 250 },
      { x: 760, y: 238 },
      { x: 872, y: 226 },
    ], { startAt: 0.7 }),
    route('d2', [
      { x: 340, y: 125 },
      { x: 440, y: 85 },
      { x: 600, y: 72 },
      { x: 740, y: 105 },
      { x: 850, y: 158 },
    ], { startAt: 1.4 }),
    route('lw', [
      { x: 520, y: 70 },
      { x: 530, y: 120 },
      { x: 575, y: 165 },
      { x: 680, y: 170 },
    ], { startAt: 2.5 }),
    route('rw', [
      { x: 470, y: 372 },
      { x: 600, y: 368 },
      { x: 740, y: 335 },
      { x: 860, y: 275 },
    ], { startAt: 3.2 }),
    route('d1', [{ x: 330, y: 300 }, { x: 430, y: 310 }, { x: 590, y: 300 }], { startAt: 2.4 }),
    route('x1', [{ x: 665, y: 270 }, { x: 760, y: 265 }, { x: 845, y: 250 }], { startAt: 2.2, movement: 'backward' }),
    route('x2', [{ x: 665, y: 165 }, { x: 760, y: 180 }, { x: 850, y: 198 }], { startAt: 2.2, movement: 'backward' }),
  ],
  puck: {
    from: 'd1',
    actions: [
      pass('d1', 'c', { at: 2.0, flightSeconds: 0.5 }),
      pass('c', 'd2', { at: 4.0, flightSeconds: 0.7 }),
      shot('d2', { at: 6.9, flightSeconds: 0.5 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 13,
});

// ============================================================================
// RUSHES
// ============================================================================

export const freezeTheMiddle: DrillTemplate = template({
  id: 'tpl-fl-freeze-the-middle',
  title: 'Freeze the Middle 3v2: Attack Between the Pair',
  summary:
    'The centre carries straight at the space between two defenders, makes both of them hold the middle, then moves the puck to a winger with room.',
  categories: ['rush', 'transition', 'shooting'],
  tags: ['3v2', 'middle carry', 'odd man', 'wide outlet'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 10,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Three forwards leave from the near blue line, the centre in the middle with the puck and half a stride ahead of the wingers.',
    'Two defenders start inside the far blue line, a stick length either side of the middle.',
    'The centre carries over the line at the gap between them, passes to either winger and drives into the slot. The far winger goes to the back post.',
  ],
  coachingPoints: [
    'Centre: skate at the space between the defenders, not at one of them. Both have to respect you.',
    'Hold the puck until a defender leans in. Pass too early and nobody has moved.',
    'Wingers: stay outside the dots until the pass is made. Width is what stretches the pair.',
    'Shoot low for the far pad. The back-post winger is there for the rebound.',
    'Defenders: stay connected, sticks in the lanes, and give up the outside shot before the middle.',
  ],
  progressions: ['If neither defender leans in, the centre keeps it and shoots.', 'Add a backchecker chasing the centre.'],
  variations: ['Coach points to the winger who should get the pass as the puck crosses the line.'],
  actors: [
    skater('c', 'home', '19', { x: 385, y: 212 }, 'C'),
    skater('rw', 'home', '27', { x: 370, y: 345 }, 'RW'),
    skater('lw', 'home', '9', { x: 370, y: 85 }, 'LW'),
    skater('x1', 'away', '4', { x: 660, y: 168 }, 'D'),
    skater('x2', 'away', '6', { x: 660, y: 262 }, 'D'),
    farGoalie,
  ],
  routes: [
    route('c', [
      { x: 385, y: 212 },
      { x: 560, y: 212 },
      { x: 700, y: 216 },
      { x: 808, y: 218 },
    ]),
    route('rw', [
      { x: 370, y: 345 },
      { x: 540, y: 362 },
      { x: 690, y: 345 },
      { x: 800, y: 302 },
      { x: 858, y: 272 },
    ], { startAt: 0.4 }),
    route('lw', [
      { x: 370, y: 85 },
      { x: 540, y: 68 },
      { x: 690, y: 88 },
      { x: 810, y: 132 },
      { x: 892, y: 176 },
    ], { startAt: 0.4 }),
    route('x1', [{ x: 660, y: 168 }, { x: 760, y: 180 }, { x: 850, y: 186 }], { startAt: 1.8, movement: 'backward' }),
    route('x2', [{ x: 660, y: 262 }, { x: 760, y: 246 }, { x: 852, y: 244 }], { startAt: 1.8, movement: 'backward' }),
  ],
  puck: {
    from: 'c',
    actions: [pass('c', 'rw', { at: 4.1, flightSeconds: 0.5 }), shot('rw', { at: 6.0, flightSeconds: 0.45 })],
  },
  finishPolicy: 'finish-with-shot',
});

export const loopToTwoOnOne: DrillTemplate = template({
  id: 'tpl-fl-loop-2v1-chaser',
  title: 'Loop to a 2v1 With a Chaser',
  summary:
    'Two forwards loop back for a spotted puck and attack one defender 2v1 while a chaser closes from behind to take away their time.',
  categories: ['rush', 'transition', 'conditioning'],
  tags: ['2v1', 'backcheck', 'pace', 'odd man'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'full',
  durationMinutes: 10,
  equipmentSummary: ['pucks', '1 net', '2 cones'],
  setupNotes: [
    'Both forwards start on the red line at opposite boards and loop around the cones just outside the near blue line.',
    'A puck is spotted at the back of one loop, a stride inside the near blue line. The forward on that side picks it up on the way around.',
    'Defender starts at the far blue line. The chaser starts at the top of the near circles and goes when the puck is touched.',
  ],
  coachingPoints: [
    'Come out of the loop at top speed. The chaser is only a problem if you slow down.',
    'Carrier: go at the defender\'s outside shoulder and be a threat to shoot.',
    'Pass before the hash marks, flat and in front of your partner.',
    'Defender: stay in the middle and take the pass away late. The chaser is coming to help you.',
    'Chaser: skate for the player without the puck.',
  ],
  progressions: ['Start the chaser two strides closer.', 'Add a second defender and a third forward.'],
  variations: ['Goal counts double if it comes off a pass.', 'The other forward picks up the puck.'],
  actors: [
    skater('f1', 'home', '14', { x: 490, y: 55 }, 'LW'),
    skater('f2', 'home', '41', { x: 490, y: 370 }, 'RW'),
    skater('xd', 'away', '2', { x: 612, y: 212 }, 'D'),
    skater('xc', 'away', '19', { x: 270, y: 215 }, 'C'),
    farGoalie,
  ],
  equipment: [
    gear('loop-top', 'cone', { x: 412, y: 98 }),
    gear('loop-bottom', 'cone', { x: 412, y: 330 }),
  ],
  routes: [
    route('f1', [
      { x: 490, y: 55 },
      { x: 410, y: 58 },
      { x: 352, y: 102 },
      { x: 420, y: 138 },
      { x: 580, y: 120 },
      { x: 740, y: 125 },
      { x: 860, y: 168 },
    ]),
    route('f2', [
      { x: 490, y: 370 },
      { x: 410, y: 368 },
      { x: 360, y: 325 },
      { x: 420, y: 288 },
      { x: 580, y: 300 },
      { x: 740, y: 290 },
      { x: 855, y: 248 },
    ], { startAt: 0.4 }),
    route('xd', [{ x: 612, y: 212 }, { x: 740, y: 205 }, { x: 862, y: 208 }], { startAt: 3.2, movement: 'backward' }),
    route('xc', [{ x: 270, y: 215 }, { x: 440, y: 212 }, { x: 640, y: 225 }, { x: 800, y: 240 }], { startAt: 2.4 }),
  ],
  puck: {
    from: { x: 352, y: 102 },
    actions: [
      pickup('f1', { at: 2.0, flightSeconds: 0.25 }),
      pass('f1', 'f2', { at: 5.8, flightSeconds: 0.65 }),
      shot('f2', { at: 7.3, flightSeconds: 0.45 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 13,
});

export const scissorEntry: DrillTemplate = template({
  id: 'tpl-fl-scissor-entry',
  title: 'Scissor Entry 2v2',
  summary:
    'Two attackers cross just inside the blue line to make the defenders switch or get in each other\'s way, then hit the gap that opens.',
  categories: ['rush', 'transition', 'shooting'],
  tags: ['2v2', 'crossing', 'switch', 'zone entry'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 9,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Attackers leave from the near blue line in wide lanes. The defenders start inside the far blue line.',
    'Carrier enters first and cuts across the middle. The partner stays a few strides behind and cuts the opposite way underneath.',
    'Carrier either leaves the puck for the partner or keeps it. Play to a whistle or a save.',
  ],
  coachingPoints: [
    'Cross inside the line, not before it. Crossing early gives the defenders time to sort it out.',
    'Carrier crosses in front and the partner behind, close enough that one defender has to choose.',
    'Read the switch: if they both follow the puck, the pass is there. If they stay, keep it.',
    'Defenders: talk early. "Switch" or "stay" before the cross, not after it.',
  ],
  progressions: ['Add a trailing third attacker.', 'Defenders get a point for every clean switch.'],
  variations: ['Fake the cross and stay in your lane.', 'Partner carries and the first attacker cuts behind.'],
  actors: [
    skater('f1', 'home', '9', { x: 395, y: 120 }, 'LW'),
    skater('f2', 'home', '88', { x: 360, y: 315 }, 'RW'),
    skater('x1', 'away', '5', { x: 670, y: 160 }, 'D'),
    skater('x2', 'away', '7', { x: 670, y: 275 }, 'D'),
    farGoalie,
  ],
  routes: [
    route('f1', [
      { x: 395, y: 120 },
      { x: 560, y: 125 },
      { x: 660, y: 165 },
      { x: 745, y: 265 },
      { x: 860, y: 285 },
    ]),
    route('f2', [
      { x: 360, y: 315 },
      { x: 540, y: 310 },
      { x: 645, y: 250 },
      { x: 735, y: 150 },
      { x: 850, y: 165 },
    ], { startAt: 0.3 }),
    route('x1', [{ x: 670, y: 160 }, { x: 760, y: 195 }, { x: 845, y: 212 }], { startAt: 1.9, movement: 'backward' }),
    route('x2', [{ x: 670, y: 275 }, { x: 765, y: 290 }, { x: 852, y: 268 }], { startAt: 1.9, movement: 'backward' }),
  ],
  puck: {
    from: 'f1',
    actions: [pass('f1', 'f2', { at: 4.7, flightSeconds: 0.5 }), shot('f2', { at: 6.1, flightSeconds: 0.45 })],
  },
  finishPolicy: 'finish-with-shot',
});

export const eastWestHold: DrillTemplate = template({
  id: 'tpl-fl-east-west-hold',
  title: 'Buy Time East-West: 1v2 to 2v2',
  summary:
    'Outnumbered at the line, the carrier skates across the ice outside the zone to pull the defenders over until a teammate arrives with speed.',
  categories: ['rush', 'transition', 'puck-handling'],
  tags: ['1v2', 'patience', 'late support', 'slip pass'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 9,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Carrier starts at the near blue line against two defenders at the far one. The second attacker starts deep in their own zone and leaves on the same whistle.',
    'Carrier skates across the ice just outside the far blue line, staying out of reach.',
    'Second attacker hits the open lane behind the shift and takes a slip pass at the line.',
  ],
  coachingPoints: [
    'One against two is not a race. Protect the puck and make them come with you.',
    'Move sideways with your hands free and your head turned up ice.',
    'Support: call early so the carrier knows which lane, and arrive at top speed.',
    'Slip the pass before the support reaches the line so nobody has to slow down.',
    'After the pass, turn up ice and drive the far post.',
  ],
  progressions: ['Defenders may step up and attack the carrier.', 'Add a backchecker behind the second attacker.'],
  variations: ['Carrier may cut in alone if the two defenders split too far apart.'],
  actors: [
    skater('f1', 'home', '96', { x: 390, y: 95 }, 'LW'),
    skater('f2', 'home', '34', { x: 195, y: 235 }, 'C'),
    skater('x1', 'away', '3', { x: 675, y: 150 }, 'D'),
    skater('x2', 'away', '8', { x: 680, y: 255 }, 'D'),
    farGoalie,
  ],
  routes: [
    route('f1', [
      { x: 390, y: 95 },
      { x: 500, y: 98 },
      { x: 568, y: 145 },
      { x: 580, y: 235 },
      { x: 595, y: 315 },
      { x: 680, y: 335 },
      { x: 860, y: 270 },
    ]),
    route('f2', [
      { x: 195, y: 235 },
      { x: 340, y: 205 },
      { x: 500, y: 140 },
      { x: 640, y: 120 },
      { x: 770, y: 140 },
      { x: 855, y: 175 },
    ]),
    route('x1', [{ x: 675, y: 150 }, { x: 682, y: 185 }, { x: 686, y: 215 }], { startAt: 1.8, durationSeconds: 1.8, movement: 'backward' }),
    route('x1', [{ x: 686, y: 215 }, { x: 765, y: 215 }, { x: 850, y: 202 }], { startAt: 4.0, durationSeconds: 3.6, movement: 'backward' }),
    route('x2', [{ x: 680, y: 255 }, { x: 688, y: 285 }, { x: 694, y: 310 }], { startAt: 1.8, durationSeconds: 1.7, movement: 'backward' }),
    route('x2', [{ x: 694, y: 310 }, { x: 775, y: 295 }, { x: 852, y: 245 }], { startAt: 3.9, durationSeconds: 3.6, movement: 'backward' }),
  ],
  puck: {
    from: 'f1',
    actions: [pass('f1', 'f2', { at: 3.6, flightSeconds: 0.5 }), shot('f2', { at: 6.6, flightSeconds: 0.45 })],
  },
  finishPolicy: 'finish-with-shot',
});

// ============================================================================
// DEFENDING THE RUSH AND TRACKING BACK
// ============================================================================

export const mirrorCurlGap: DrillTemplate = template({
  id: 'tpl-fl-mirror-curl-1v1',
  title: 'Mirror Curl 1v1: Match the Gap',
  summary:
    'Attacker and defender leave the same boards and curl around cones on opposite sides of centre, so the defender has to earn a tight gap with their feet.',
  categories: ['rush', 'defensive-zone', 'skating'],
  tags: ['1v1', 'gap control', 'pivot', 'angles'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 9,
  equipmentSummary: ['pucks', '1 net', '2 cones'],
  setupNotes: [
    'Both lines stand on the same boards, either side of the red line. The attackers have the pucks.',
    'Attacker curls around the cone near the near blue line. Defender curls around the cone near the far blue line.',
    'Defender comes out of the curl forward, stops, and skates backward before the attacker reaches the red line.',
  ],
  coachingPoints: [
    'Defender: skate the curl hard. The gap is won before you ever turn backward.',
    'Get to two stick lengths by the red line and hold it to the top of the circles.',
    'Stick out front on the ice, chest in line with the attacker\'s inside shoulder.',
    'Attacker: change speed or lane at the blue line. One move, then go.',
  ],
  progressions: ['Move the defender\'s cone closer to the far blue line so the gap is harder to earn.', 'Add a second attacker trailing.'],
  variations: ['Attacker must try to beat the defender wide.', 'Losing player does the next rep as the other role.'],
  actors: [
    skater('f', 'home', '17', { x: 465, y: 385 }),
    skater('x', 'away', '4', { x: 540, y: 385 }, 'D'),
    farGoalie,
  ],
  equipment: [
    gear('cone-f', 'cone', { x: 420, y: 250 }),
    gear('cone-x', 'cone', { x: 560, y: 285 }),
  ],
  routes: [
    route('f', [
      { x: 465, y: 385 },
      { x: 395, y: 335 },
      { x: 375, y: 240 },
      { x: 430, y: 170 },
      { x: 580, y: 145 },
      { x: 750, y: 140 },
      { x: 855, y: 178 },
    ]),
    route('x', [{ x: 540, y: 385 }, { x: 595, y: 335 }, { x: 605, y: 265 }, { x: 588, y: 215 }], { durationSeconds: 3 }),
    route('x', [{ x: 588, y: 215 }, { x: 710, y: 192 }, { x: 858, y: 202 }], { startAt: 3.1, durationSeconds: 5, movement: 'backward' }),
  ],
  puck: { from: 'f', actions: [shot('f', { at: 7.3, flightSeconds: 0.45 })] },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 13,
});

export const steerToTheWall: DrillTemplate = template({
  id: 'tpl-fl-steer-to-wall',
  title: 'Steer to the Wall: Neutral-Zone Angling',
  summary:
    'A forward receives on the wall and tries to reach the far blue line while a checker angles from the middle and runs them out of room.',
  categories: ['defensive-zone', 'forecheck', 'battle', 'skating'],
  tags: ['angling', '1v1', 'neutral zone', 'body position'],
  ageBands: ['u11', 'u13', 'u15'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 8,
  goalieCount: 0,
  equipmentSummary: ['pucks', '2 cones'],
  setupNotes: [
    'Passer with pucks in the near slot. Forward on the wall at the hash marks. Checker starts at the near blue line in the middle of the ice.',
    'Checker leaves when the pass is made. The two cones at the far blue line mark the lane the checker has to close.',
    'Rep ends at the far blue line. The checker wins by getting stick on puck or stopping the forward on the boards.',
  ],
  coachingPoints: [
    'Checker: skate to where the forward is going, not to where they are.',
    'Stay half a stride behind the puck and inside. That leaves only the boards to go to.',
    'Stick on the ice in the passing lane all the way in, then on the puck.',
    'Finish hips first and under control. In non-checking groups, stop at stick-on-puck.',
    'Forward: protect the puck on the wall side and look for the cutback if the checker overskates.',
  ],
  progressions: ['Forward may cut back once.', 'Checker transitions to offence if they win the puck.'],
  variations: ['Checker holds the stick upside down so the feet do the work.', 'Run it on both walls at the same time.'],
  actors: [
    skater('p', 'home', '6', { x: 165, y: 260 }),
    skater('f', 'home', '29', { x: 230, y: 382 }),
    skater('x', 'away', '10', { x: 365, y: 190 }),
  ],
  equipment: [
    gear('gate-in', 'cone', { x: 625, y: 330 }),
    gear('gate-out', 'cone', { x: 625, y: 405 }),
  ],
  routes: [
    route('f', [{ x: 230, y: 382 }, { x: 370, y: 385 }, { x: 500, y: 392 }, { x: 615, y: 396 }], { startAt: 0.6 }),
    route('x', [{ x: 365, y: 190 }, { x: 420, y: 265 }, { x: 510, y: 335 }, { x: 606, y: 368 }], { startAt: 1.2 }),
    route('p', [{ x: 165, y: 260 }, { x: 210, y: 270 }, { x: 260, y: 285 }], { startAt: 1.4 }),
  ],
  puck: { from: 'p', actions: [pass('p', 'f', { at: 0.8, flightSeconds: 0.6 })] },
  finishPolicy: 'finish-with-possession',
});

export const findTheLateMan: DrillTemplate = template({
  id: 'tpl-fl-find-late-man',
  title: 'Find the Late Man: 3v2 With One Tracker',
  summary:
    'A 3v2 rush where the backchecker ignores the puck, comes back through the middle and picks up the third attacker.',
  categories: ['rush', 'defensive-zone', 'transition'],
  tags: ['backcheck', '3v2', 'trailer', 'sorting'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'advanced',
  rinkArea: 'full',
  durationMinutes: 11,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Three attackers leave the near zone: one wide with speed, one driving the middle, one trailing.',
    'Two defenders start at the far blue line. The backchecker starts in the middle at the top of the near circles, behind the play.',
    'Defenders play the first two attackers. The backchecker has the late one. Play until the goalie covers it or the puck leaves the zone.',
  ],
  coachingPoints: [
    'Backchecker: head on a swivel, straight up the middle of the ice. Count attackers as you go.',
    'Pick up the late one stick first, on the inside, between them and the net.',
    'Defenders: when you hear the backchecker call "I have high", tighten up on the first two.',
    'Carrier: if the trailer is covered, shoot for the far pad and send the middle drive to the rebound.',
  ],
  progressions: ['Start the backchecker one stride later each round.', 'Add a second backchecker and a fourth attacker.'],
  variations: ['Defenders win the puck: backchecker is the first outlet for the breakout.'],
  actors: [
    skater('f1', 'home', '24', { x: 330, y: 325 }, 'RW'),
    skater('f2', 'home', '18', { x: 320, y: 205 }, 'C'),
    skater('f3', 'home', '39', { x: 235, y: 110 }, 'LW'),
    skater('x1', 'away', '5', { x: 640, y: 270 }, 'D'),
    skater('x2', 'away', '4', { x: 640, y: 175 }, 'D'),
    skater('bc', 'away', '16', { x: 215, y: 215 }),
    farGoalie,
  ],
  routes: [
    route('f1', [
      { x: 330, y: 325 },
      { x: 500, y: 350 },
      { x: 660, y: 350 },
      { x: 790, y: 315 },
      { x: 855, y: 280 },
    ]),
    route('f2', [
      { x: 320, y: 205 },
      { x: 500, y: 215 },
      { x: 660, y: 225 },
      { x: 790, y: 205 },
      { x: 888, y: 182 },
    ], { startAt: 0.4 }),
    route('f3', [
      { x: 235, y: 110 },
      { x: 420, y: 118 },
      { x: 600, y: 150 },
      { x: 735, y: 172 },
    ], { startAt: 0.8 }),
    route('x1', [{ x: 640, y: 270 }, { x: 740, y: 285 }, { x: 832, y: 256 }], { startAt: 1.4, movement: 'backward' }),
    route('x2', [{ x: 640, y: 175 }, { x: 750, y: 195 }, { x: 850, y: 222 }], { startAt: 1.4, movement: 'backward' }),
    route('bc', [
      { x: 215, y: 215 },
      { x: 420, y: 205 },
      { x: 600, y: 195 },
      { x: 715, y: 205 },
      { x: 778, y: 208 },
    ], { startAt: 0.5 }),
  ],
  puck: {
    from: 'f2',
    actions: [pass('f2', 'f1', { at: 1.6, flightSeconds: 0.6 }), shot('f1', { at: 5.7, flightSeconds: 0.45 })],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 12,
});

export const standUpAndCounter: DrillTemplate = template({
  id: 'tpl-fl-stand-up-counter',
  title: 'Stand Up at the Line, Counter the Dump',
  summary:
    'The defence hold their blue line and force a dump-in, the partner goes back for it, and three quick touches turn it into a counter-attack.',
  categories: ['defensive-zone', 'transition', 'breakout'],
  tags: ['stand up', 'dump-in', 'retrieval', 'counter'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'advanced',
  rinkArea: 'full',
  durationMinutes: 11,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'The opposition attack the left-hand net in this one: a carrier and a support forward start on the far side of the red line.',
    'Defenceman 1 holds the blue line in front of the carrier. Defenceman 2 plays deeper and goes back when the puck is dumped.',
    'The home centre and winger track back, then turn up ice as outlets. Rep ends when the winger has the puck past the red line.',
  ],
  coachingPoints: [
    'Hold the line with your partner\'s help behind you. Force the dump by taking away the carry.',
    'Defenceman 2: go on the dump, not after it lands. Shoulder check on the way.',
    'After the dump, Defenceman 1 slows the forechecker down legally by holding their skating lane.',
    'Centre: come back low enough to be a short, easy pass.',
    'Winger: turn up ice as your partner touches it, and stay wide of the forecheckers.',
  ],
  progressions: ['Let the forecheckers finish the forecheck at full speed.', 'Carry the counter through to a 2v1 on the far net.'],
  variations: ['Carrier may beat the line if the gap is bad.', 'Dump to the other corner and change retrievers.'],
  actors: [
    skater('d1', 'home', '3', { x: 430, y: 150 }, 'D'),
    skater('d2', 'home', '77', { x: 330, y: 235 }, 'D'),
    skater('c', 'home', '13', { x: 470, y: 260 }, 'C'),
    skater('w', 'home', '21', { x: 500, y: 365 }, 'RW'),
    skater('x1', 'away', '9', { x: 700, y: 95 }),
    skater('x2', 'away', '12', { x: 690, y: 230 }),
    ownGoalie,
  ],
  routes: [
    route('x1', [{ x: 700, y: 95 }, { x: 580, y: 90 }, { x: 470, y: 95 }, { x: 410, y: 85 }, { x: 300, y: 78 }]),
    route('d1', [{ x: 430, y: 150 }, { x: 410, y: 135 }, { x: 392, y: 118 }], { startAt: 0.6, movement: 'backward' }),
    route('d2', [
      { x: 330, y: 235 },
      { x: 220, y: 145 },
      { x: 112, y: 55 },
      { x: 70, y: 78 },
      { x: 62, y: 125 },
      { x: 95, y: 155 },
    ], { startAt: 2.4 }),
    route('x2', [{ x: 690, y: 230 }, { x: 540, y: 205 }, { x: 380, y: 170 }, { x: 240, y: 110 }], { startAt: 0.6 }),
    route('c', [
      { x: 470, y: 260 },
      { x: 330, y: 275 },
      { x: 215, y: 262 },
      { x: 185, y: 295 },
      { x: 245, y: 325 },
      { x: 400, y: 300 },
    ], { startAt: 4.3 }),
    route('w', [
      { x: 500, y: 365 },
      { x: 400, y: 350 },
      { x: 365, y: 375 },
      { x: 420, y: 395 },
      { x: 600, y: 375 },
    ], { startAt: 6.0 }),
  ],
  puck: {
    from: 'x1',
    actions: [
      dump('x1', { x: 150, y: 50 }, { at: 2.4, flightSeconds: 1.2 }),
      pickup('d2', { at: 5.6, flightSeconds: 0.3 }),
      pass('d2', 'c', { at: 7.0, flightSeconds: 0.7 }),
      pass('c', 'w', { at: 8.8, flightSeconds: 0.8 }),
    ],
  },
  finishPolicy: 'stop-after-sequence',
  durationSeconds: 14,
});

export const turnAndTrack: DrillTemplate = template({
  id: 'tpl-fl-turn-and-track',
  title: 'Turn and Track: Attackers Become Defenders',
  summary:
    'Two forwards lose the puck deep in the far zone and have to sprint back through the dots to break up the 2v1 coming at their own net.',
  categories: ['transition', 'defensive-zone', 'conditioning'],
  tags: ['backcheck', 'turnover', 'compete', 'tracking lanes'],
  ageBands: ['u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'full',
  durationMinutes: 10,
  goalieCount: 1,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'The opposition attack the left-hand net in this one. Start each rep with the two home forwards standing in the far slot as if they have just turned the puck over.',
    'Two opposing forwards leave from the far circles with the puck. One home defenceman waits at the red line.',
    'On the whistle everyone goes. Home forwards have to track back inside the dots.',
  ],
  coachingPoints: [
    'Three hard strides before you look. The first second decides whether you catch them.',
    'Come back through the middle, inside the dots. Skating at the puck leaves the far side open.',
    'First tracker takes the player without the puck. Second tracker takes the high slot.',
    'Defenceman: slow the rush down and keep them outside. You have help coming.',
    'Stop at your own net front. Skating past it is the same as not coming back.',
  ],
  progressions: ['Give the attackers a longer head start.', 'Add a third attacker as a trailer.'],
  variations: ['A goal means the trackers go again.', 'Trackers win it and attack back the other way.'],
  actors: [
    skater('t1', 'home', '19', { x: 850, y: 185 }, 'C'),
    skater('t2', 'home', '11', { x: 860, y: 262 }, 'RW'),
    skater('hd', 'home', '5', { x: 500, y: 215 }, 'D'),
    skater('x1', 'away', '10', { x: 790, y: 110 }),
    skater('x2', 'away', '20', { x: 770, y: 325 }),
    ownGoalie,
  ],
  routes: [
    route('x1', [
      { x: 790, y: 110 },
      { x: 600, y: 95 },
      { x: 400, y: 100 },
      { x: 240, y: 130 },
      { x: 140, y: 170 },
    ]),
    route('x2', [
      { x: 770, y: 325 },
      { x: 580, y: 335 },
      { x: 390, y: 325 },
      { x: 230, y: 285 },
      { x: 140, y: 250 },
    ]),
    route('hd', [{ x: 500, y: 215 }, { x: 330, y: 205 }, { x: 165, y: 200 }], { startAt: 0.6, movement: 'backward' }),
    route('t1', [
      { x: 850, y: 185 },
      { x: 640, y: 235 },
      { x: 420, y: 275 },
      { x: 250, y: 255 },
      { x: 175, y: 235 },
    ]),
    route('t2', [
      { x: 860, y: 262 },
      { x: 660, y: 205 },
      { x: 440, y: 185 },
      { x: 280, y: 200 },
    ], { startAt: 0.3 }),
  ],
  puck: {
    from: 'x1',
    actions: [pass('x1', 'x2', { at: 1.4, flightSeconds: 0.8 }), shot('x2', { at: 6.2, flightSeconds: 0.45 })],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 13,
});

export const FLOW_LIBRARY_TEMPLATES: DrillTemplate[] = [
  // Passing and give-and-go
  wallBumps,
  downAndBackGiveAndGo,
  stopShowAndGo,
  doubleCrossPairs,
  rotatingStar,
  hourglassPassing,
  overlapGiveAndGo,
  saucerLane,
  // Timing and flow
  postUpAndSlash,
  fillWeave,
  longShortLong,
  bendYourRoute,
  // Breakouts
  upBumpGo,
  doubleSwingBreakout,
  cutBackRetrieval,
  weakSideSlash,
  beatThePinch,
  readTheChecker,
  // Regroups
  turnBackRegroup,
  doubleEndedRegroup,
  fourthAttacker,
  // Rushes
  freezeTheMiddle,
  loopToTwoOnOne,
  scissorEntry,
  eastWestHold,
  // Defending the rush
  mirrorCurlGap,
  steerToTheWall,
  findTheLateMan,
  standUpAndCounter,
  turnAndTrack,
];
