// ============================================================================
// SKILLS LIBRARY
//
// Individual skill work: skating and edges, puck control, shooting,
// goalie-focused reps, warm-ups and learn-to-play activities for the youngest
// groups. These are the station and first-half-of-practice blocks, where every
// player is working on their own feet and hands rather than on a system.
//
// All content is original and first-party. The home team attacks the RIGHT
// net unless a drill says otherwise.
// ============================================================================

import {
  RINK_LANDMARKS as L,
  coneLine,
  gear,
  goalie,
  pass,
  passToSpace,
  pickup,
  dump,
  route,
  shot,
  skater,
  template,
  type DrillTemplate,
  type RouteSpec,
} from './builder';
import type { Point } from '@/core/types';
import type { MovementKind } from '@/domain/v3/types';

const p = (x: number, y: number): Point => ({ x, y });

/** The same route on the other side of the ice. */
const acrossIce = (points: Point[]): Point[] => points.map(point => p(point.x, 425 - point.y));

const rightGoalie = goalie('gr', 'away', '30', p(920, L.centreY));

/**
 * One leg of skating that lasts as long as the skating takes: build to top
 * speed, hold it, and stop, with a little extra for the turns.
 */
function skate(actorId: string, startAt: number, points: Point[], movement: MovementKind = 'forward'): RouteSpec {
  let length = 0;
  for (let index = 1; index < points.length; index++) {
    length += Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
  }
  const top = movement === 'backward' ? 65 : 110;
  const speedUpAndStop = (top * top) / 140 + (top * top) / 190;
  const seconds =
    length >= speedUpAndStop
      ? top / 70 + top / 95 + (length - speedUpAndStop) / top
      : Math.sqrt((2 * length * 165) / (70 * 95));
  return route(actorId, points, {
    startAt,
    durationSeconds: Math.max(0.5, Math.round(seconds * 11) / 10),
    movement,
  });
}

// ============================================================================
// SKATING & EDGES
// ============================================================================

/** Wide arcs over and under four staggered cones. */
const OPEN_HIP_ARCS: Point[] = [
  p(540, 112), p(592, 205), p(645, 312), p(698, 212), p(750, 112), p(802, 205), p(850, 305),
];

const openHipTurns = template({
  id: 'tpl-sk-open-hip-arcs',
  title: 'Open-Hip Arcs: Heel-to-Heel Turns',
  summary:
    'Skaters swing wide around four staggered cones and open the hips at each one, riding the arc heel to heel on two inside edges before stepping out and pushing to the next.',
  categories: ['skating'],
  tags: ['edges', 'open hips', 'heel to heel', 'inside edges', 'no puck', 'no goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 6,
  durationSeconds: 16,
  equipmentSummary: ['4 cones'],
  setupNotes: [
    'Four cones staggered high and low from the red line down to the end-zone circles.',
    'One line on the red line. The next skater leaves when the one ahead rounds the second cone.',
    'Finish in the corner and come back up the boards, clear of the drill.',
  ],
  coachingPoints: [
    'Turn the head and chest to the middle of the arc first; the hips open after them.',
    'Heels point at each other, toes out, knees bent over the toes - both skates on inside edges.',
    'Hold the glide for the whole arc without the feet drifting apart.',
    'Step out of the turn with a crossover, not a coast, and build speed to the next cone.',
  ],
  progressions: ['Carry a puck on the forehand through every arc.', 'Take a pass while the hips are open and shoot off the last arc.'],
  variations: ['Younger skaters hold the open position on a big circle before trying the arcs.'],
  actors: [
    skater('s1', 'home', '1', p(510, 212)),
    skater('s2', 'home', '2', p(462, 212)),
    skater('s3', 'home', '3', p(414, 212)),
  ],
  equipment: [
    gear('c1', 'cone', p(540, 150)),
    gear('c2', 'cone', p(645, 272)),
    gear('c3', 'cone', p(750, 150)),
    gear('c4', 'cone', p(872, 262)),
  ],
  routes: [
    skate('s1', 0, [p(510, 212), p(506, 150), ...OPEN_HIP_ARCS, p(905, 322)]),
    skate('s2', 2.8, [p(462, 212), p(500, 150), ...OPEN_HIP_ARCS, p(862, 352)]),
  ],
  puck: { from: p(505, 395), actions: [] },
  finishPolicy: 'none',
});

/** A full lap of a cone, entered and left at the same side, 34 units out. */
function lapOf(cone: Point, side: 'above' | 'below'): Point[] {
  const flip = side === 'above' ? -1 : 1;
  const r = 34;
  return [
    p(cone.x, cone.y + flip * r),
    p(cone.x + r, cone.y),
    p(cone.x, cone.y - flip * r),
    p(cone.x - r, cone.y),
    p(cone.x + 4, cone.y + flip * (r + 4)),
  ];
}

function corkscrewLane(y: number): Point[] {
  return [
    p(500, y),
    ...lapOf(p(590, y), 'above'),
    ...lapOf(p(715, y), 'below'),
    p(790, y + 6),
    p(885, y),
  ];
}

const corkscrewRace = template({
  id: 'tpl-sk-corkscrew-race',
  title: 'Corkscrew Race: Full-Lap Tight Turns',
  summary:
    'Two skaters race side by side. Each one skates a full lap around the first cone, a full lap the other way around the second, then sprints to the finish.',
  categories: ['skating', 'conditioning'],
  tags: ['tight turns', 'race', 'outside edge', 'compete', 'no goalie'],
  ageBands: ['u9', 'u11', 'u13', 'u15'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 6,
  durationSeconds: 16,
  equipmentSummary: ['4 cones'],
  setupNotes: [
    'Two matching lanes from the red line, each with two cones about 25 feet apart.',
    'Skaters go in pairs on the whistle; the finish is level with the end-zone dots.',
    'The next pair sets up as soon as the lanes are clear. Even out the pairs by speed.',
  ],
  coachingPoints: [
    'Drop the inside knee and lead with the inside skate; the outside skate follows in its track.',
    'Keep the turn tight to the cone - a wide lap loses the race.',
    'Hands in front and inside shoulder low, so the weight stays over the edges.',
    'Two hard crossovers out of each lap before the first straight stride.',
  ],
  progressions: ['Both racers carry a puck.', 'Finish with a loose puck to win and a shot.'],
  variations: ['One and a half laps, so skaters come out facing back and have to turn again.'],
  actors: [
    skater('a', 'home', '1', p(500, 115)),
    skater('b', 'away', '2', p(500, 310)),
    skater('a2', 'home', '3', p(452, 115)),
    skater('b2', 'away', '4', p(452, 310)),
  ],
  equipment: [
    gear('a-1', 'cone', p(590, 115)),
    gear('a-2', 'cone', p(715, 115)),
    gear('b-1', 'cone', p(590, 310)),
    gear('b-2', 'cone', p(715, 310)),
  ],
  routes: [
    skate('a', 0.3, corkscrewLane(115)),
    skate('b', 0.3, corkscrewLane(310)),
  ],
  puck: { from: p(505, 212), actions: [] },
  finishPolicy: 'none',
});

const backwardSRetrieval = template({
  id: 'tpl-sk-backward-s-retrieval',
  title: 'Backward S, Pivot & First Touch',
  summary:
    'A defender skates a backward S through the neutral zone on crossovers, pivots at the blue line, picks up a puck in the corner and turns it straight back up ice.',
  categories: ['skating', 'puck-handling'],
  tags: ['backward crossovers', 'pivot', 'retrieval', 'defence', 'no goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'full',
  durationMinutes: 8,
  durationSeconds: 18,
  equipmentSummary: ['pucks', '2 cones'],
  setupNotes: [
    'Defenders line up at the far blue line, facing the net they attack.',
    'Two cones in the neutral zone set the width of the S. Spot a puck in the near corner before each rep.',
    'Run the other corner on the next rep so everyone pivots both ways.',
  ],
  coachingPoints: [
    'Reach with the outside skate and pull the ice underneath; the hips stay level and low.',
    'Chest faces up ice through the whole S - the feet change direction, the eyes do not.',
    'Pivot toward the puck without a hop and take three quick strides.',
    'Look over the shoulder before touching the puck, then turn away from the boards.',
  ],
  progressions: ['Add a forechecker who leaves when the defender pivots.', 'Finish with a pass to a winger on the wall.'],
  variations: ['The coach points left or right at the blue line to pick the corner.'],
  actors: [
    skater('d1', 'home', '4', p(610, 212), 'D'),
    skater('d2', 'home', '5', p(658, 212), 'D'),
    skater('d3', 'home', '6', p(706, 212), 'D'),
  ],
  equipment: [gear('c1', 'cone', p(545, 185)), gear('c2', 'cone', p(455, 240))],
  routes: [
    skate('d1', 0, [p(610, 212), p(545, 145), p(500, 212), p(455, 282), p(385, 225)], 'backward'),
    skate('d1', 7.0, [
      p(385, 225), p(290, 280), p(185, 350), p(122, 372), p(82, 332), p(118, 288), p(200, 300), p(305, 330),
    ]),
  ],
  puck: {
    from: p(112, 385),
    actions: [pickup('d1', { at: 10.4, flightSeconds: 0.2, target: p(112, 385) })],
  },
  finishPolicy: 'finish-with-possession',
});

/** Forward, shuffle, backward, shuffle around one box, then sprint out. */
function boxCircuit(id: string, x0: number, top: number, bottom: number, exitY: number): RouteSpec[] {
  const x1 = x0 + 130;
  return [
    skate(id, 0.4, [p(x0, bottom), p(x0, top)]),
    skate(id, 3.0, [p(x0, top), p(x1, top)], 'lateral'),
    skate(id, 5.7, [p(x1, top), p(x1, bottom)], 'backward'),
    skate(id, 8.5, [p(x1, bottom), p(x0, bottom)], 'lateral'),
    skate(id, 11.3, [p(x0, bottom), p(x0, bottom - 48), p(x0 + 50, exitY), p(x0 + 190, exitY)]),
  ];
}

const boxFootwork = template({
  id: 'tpl-sk-box-footwork',
  title: 'Four-Way Box: Forward, Shuffle, Backward, Shuffle',
  summary:
    'Each skater works around a small square of cones without turning the shoulders: forward up one side, shuffle across, backward down, shuffle home, then sprint out through the middle.',
  categories: ['skating', 'conditioning'],
  tags: ['agility', 'shuffle', 'backward skating', 'stops', 'station', 'no puck', 'no goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 6,
  durationSeconds: 18,
  equipmentSummary: ['8 cones'],
  setupNotes: [
    'Two squares of four cones, about 17 feet a side, one on each side of the end zone.',
    'One skater works in each square, partners rest beside it. Work about 15 seconds, then switch.',
  ],
  coachingPoints: [
    'Shoulders face the same boards the whole way round; only the feet change.',
    'On the shuffle, push off the inside edge of the trailing skate and never click the heels.',
    'Stop on both skates at each cone, then leave on the next push at once.',
    'Hips stay the same height on every side of the square.',
  ],
  progressions: ['Go around both ways without a rest.', 'Hold a puck on the stick for the whole circuit.'],
  variations: ['Defenders start with the backward side; goalies do the square with T-pushes and shuffles.'],
  actors: [
    skater('a', 'home', '1', p(690, 180)),
    skater('b', 'home', '2', p(690, 375)),
    skater('a2', 'home', '3', p(640, 110)),
    skater('b2', 'home', '4', p(640, 315)),
  ],
  equipment: [
    gear('a-1', 'cone', p(712, 80)),
    gear('a-2', 'cone', p(798, 80)),
    gear('a-3', 'cone', p(798, 158)),
    gear('a-4', 'cone', p(712, 158)),
    gear('b-1', 'cone', p(712, 275)),
    gear('b-2', 'cone', p(798, 275)),
    gear('b-3', 'cone', p(798, 353)),
    gear('b-4', 'cone', p(712, 353)),
  ],
  routes: [...boxCircuit('a', 690, 60, 180, 121), ...boxCircuit('b', 690, 255, 375, 316)],
  puck: { from: p(650, 212), actions: [] },
  finishPolicy: 'none',
});

/** One skater's side-to-side pattern, a set distance across from a partner. */
function mirrorTrack(id: string, x: number, delay: number): RouteSpec[] {
  return [
    skate(id, 0.4 + delay, [p(x, 212), p(x, 110)], 'lateral'),
    skate(id, 3.2 + delay, [p(x, 110), p(x, 310)], 'lateral'),
    skate(id, 7.0 + delay, [p(x, 310), p(x, 180)], 'lateral'),
    skate(id, 10.0 + delay, [p(x, 180), p(x, 260)], 'lateral'),
  ];
}

const mirrorShuffle = template({
  id: 'tpl-sk-mirror-partner',
  title: 'Mirror Partner: Stay Square to the Leader',
  summary:
    'Partners face each other two sticks apart. The leader shuffles side to side with stops and changes of direction; the other skater stays square, like a reflection.',
  categories: ['skating', 'warm-up'],
  tags: ['mirror', 'lateral movement', 'reaction', 'partners', 'no puck', 'no goalie'],
  ageBands: ['u9', 'u11', 'u13', 'u15', 'u18'],
  skillLevel: 'beginner',
  rinkArea: 'third',
  durationMinutes: 5,
  durationSeconds: 16,
  equipmentSummary: ['none'],
  setupNotes: [
    'Pairs spread out through the neutral zone, facing each other about 12 feet apart.',
    'The leader works for 15 seconds, rests, and then the partners swap jobs.',
  ],
  coachingPoints: [
    'Follow: look at the leader’s chest, not the skates or the stick.',
    'Leader: change direction off one hard stop, not a slow turn.',
    'Stay low and move by pushing, with the feet never crossing on the short moves.',
    'Follow: if you are beaten, close the gap with crossovers and get square again.',
  ],
  progressions: ['On the whistle both players race to a loose puck behind the follower.', 'The leader carries a puck.'],
  variations: ['Let the leader add forward and backward moves so the gap has to be held as well.'],
  actors: [
    skater('l1', 'home', '1', p(415, 212)),
    skater('f1', 'away', '2', p(478, 212)),
    skater('l2', 'home', '3', p(540, 212)),
    skater('f2', 'away', '4', p(603, 212)),
  ],
  routes: [
    ...mirrorTrack('l1', 415, 0),
    ...mirrorTrack('f1', 478, 0.3),
    ...mirrorTrack('l2', 540, 0.1),
    ...mirrorTrack('f2', 603, 0.4),
  ],
  puck: { from: p(510, 395), actions: [] },
  finishPolicy: 'none',
});

/** Up the wall: inside-edge pushes, a slalom, then crossovers around the dot. */
const ZONE_MEDLEY: Point[] = [
  p(145, 62), p(210, 92), p(280, 62), p(345, 88), p(410, 50), p(490, 130), p(570, 50), p(660, 90),
  p(768, 92), p(845, 28), p(920, 102), p(845, 178),
];

const zoneMedley = template({
  id: 'tpl-sk-zone-edge-medley',
  title: 'Three-Zone Edge Medley',
  summary:
    'A full-ice skating warm-up with a new job in every zone: long inside-edge pushes to the blue line, a slalom through the neutral-zone cones, then crossovers around the far circle.',
  categories: ['warm-up', 'skating'],
  tags: ['edges', 'slalom', 'crossovers', 'full ice', 'no puck', 'no goalie'],
  ageBands: ['u9', 'u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'beginner',
  rinkArea: 'full',
  durationMinutes: 6,
  durationSeconds: 24,
  equipmentSummary: ['6 cones'],
  setupNotes: [
    'Two lines on the goal line, one on each side, with three cones through the neutral zone in front of each.',
    'The next skater leaves when the one ahead reaches the first cone.',
    'After the circle, stop in the middle of the zone and wait there for the line to turn round.',
  ],
  coachingPoints: [
    'Zone one: push all the way out to a straight leg and ride the glide skate for a full count.',
    'Zone two: roll from edge to edge around each cone with quiet shoulders.',
    'Zone three: cross over all the way round, with the outside skate finishing under the body.',
    'Start at half speed on the first lap and add speed every lap.',
  ],
  progressions: ['Zone one backward.', 'Everybody carries a puck from the second lap.'],
  variations: ['Change the job in one zone each lap: single-leg glides, tight turns or quick feet.'],
  actors: [
    skater('a', 'home', '1', p(78, 88)),
    skater('b', 'home', '2', p(78, 337)),
    skater('a2', 'home', '3', p(72, 132)),
    skater('b2', 'home', '4', p(72, 293)),
  ],
  equipment: [
    ...coneLine('top', p(410, 90), p(570, 90), 3),
    ...coneLine('low', p(410, 335), p(570, 335), 3),
  ],
  routes: [
    skate('a', 0, [p(78, 88), ...ZONE_MEDLEY, p(772, 172), p(742, 150)]),
    skate('b', 0, [p(78, 337), ...acrossIce(ZONE_MEDLEY), p(772, 253), p(742, 275)]),
    skate('a2', 3.6, [p(72, 132), ...ZONE_MEDLEY, p(803, 186)]),
    skate('b2', 3.6, [p(72, 293), ...acrossIce(ZONE_MEDLEY), p(803, 239)]),
  ],
  puck: { from: p(505, 212), actions: [] },
  finishPolicy: 'none',
});

// ============================================================================
// PUCK CONTROL
// ============================================================================

const trafficJam = template({
  id: 'tpl-sk-traffic-jam',
  title: 'Traffic Jam: Heads-Up Stickhandling',
  summary:
    'Four players carry pucks around one busy end zone, changing direction to miss each other. When the coach calls a number, that player breaks out of traffic and attacks the net.',
  categories: ['puck-handling', 'warm-up', 'shooting'],
  tags: ['head up', 'stickhandling', 'awareness', 'traffic', 'puck each'],
  ageBands: ['u7', 'u9', 'u11', 'u13'],
  skillLevel: 'beginner',
  rinkArea: 'quarter',
  durationMinutes: 6,
  durationSeconds: 14,
  equipmentSummary: ['1 puck per player', '1 net'],
  setupNotes: [
    'Everyone inside the end zone with a puck. The diagram follows the puck of the player who is called, #7.',
    'Start with four players and add more as they learn to look up.',
    'Only the player whose number is called may shoot; the others keep moving outside the slot.',
  ],
  coachingPoints: [
    'Eyes up: know where the open ice is before you need it.',
    'Soft hands and small touches in a crowd, bigger pushes when there is room.',
    'Use a tight turn or a stop to get away from a jam instead of slowing down.',
    'When your number is called, take the straightest open road to the net.',
  ],
  progressions: ['The coach holds up fingers and players shout the number while they carry.', 'Two coaches poke at any puck that comes near.'],
  variations: ['Backhand only, one hand only, or feet only for ten seconds at a time.'],
  actors: [
    skater('s1', 'home', '7', p(695, 90)),
    skater('s2', 'home', '8', p(870, 75)),
    skater('s3', 'home', '9', p(860, 345)),
    skater('s4', 'home', '10', p(690, 330)),
    rightGoalie,
  ],
  routes: [
    skate('s1', 0, [
      p(695, 90), p(760, 130), p(790, 205), p(750, 270), p(690, 245), p(700, 175), p(765, 165), p(850, 205),
    ]),
    skate('s2', 0.3, [p(870, 75), p(815, 62), p(765, 72), p(720, 45), p(665, 75), p(655, 150), p(660, 215)]),
    skate('s3', 0.2, [p(860, 345), p(845, 290), p(800, 330), p(840, 385), p(775, 385), p(735, 345), p(775, 310)]),
    skate('s4', 0.4, [p(690, 330), p(650, 290), p(620, 335), p(655, 382), p(695, 388)]),
  ],
  puck: { from: 's1', actions: [shot('s1', { at: 6.2, flightSeconds: 0.4 })] },
  finishPolicy: 'finish-with-shot',
});

const delayAndAttack = template({
  id: 'tpl-sk-delay-turn-inside',
  title: 'Wall Delay: Turn Up, Then Attack Inside',
  summary:
    'A forward drives wide on a backing-up defender, delays with a tight turn toward the boards, and uses the space that opens to cut inside and shoot.',
  categories: ['puck-handling', 'skating', 'shooting'],
  tags: ['delay', 'tight turn', 'escape', 'puck protection', 'change of direction'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 8,
  durationSeconds: 14,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Forwards with pucks outside the blue line near the wall, one defender just inside the line in the dot lane.',
    'The defender plays at half speed and keeps backing in, so the delay has something to beat.',
    'Alternate sides, one rep at a time.',
  ],
  coachingPoints: [
    'Sell the drive first: real speed and eyes on the net make the defender back up.',
    'Turn toward the boards with the body between the defender and the puck.',
    'Eyes come up in the middle of the turn, before you decide where to go.',
    'Three hard strides to the inside out of the turn, then shoot before the lane shuts.',
  ],
  progressions: ['The defender goes live once the forward turns.', 'Add a late trailer in the slot as a second choice.'],
  variations: ['If the defender follows into the turn, keep going up the wall and walk the blue line.'],
  actors: [
    skater('f', 'home', '17', p(595, 350), 'RW'),
    skater('d', 'away', '4', p(690, 295), 'D'),
    skater('f2', 'home', '18', p(545, 350), 'RW'),
    rightGoalie,
  ],
  routes: [
    skate('f', 0, [
      p(595, 350), p(700, 355), p(800, 350), p(848, 368), p(838, 402), p(790, 398), p(765, 350), p(795, 295), p(850, 255),
    ]),
    skate('d', 0.4, [p(690, 295), p(780, 300), p(868, 312), p(885, 305)], 'backward'),
  ],
  puck: { from: 'f', actions: [shot('f', { at: 5.9, flightSeconds: 0.4, target: p(945, 206) })] },
  finishPolicy: 'finish-with-shot',
});

const toeDragStaircase = template({
  id: 'tpl-sk-toe-drag-staircase',
  title: 'Toe-Drag Staircase to the Slot',
  summary:
    'Three sticks on the ice make a staircase from the wing to the slot. The skater goes straight at each stick, pulls the puck inside it with the toe of the blade, and shoots off the last step.',
  categories: ['puck-handling', 'shooting'],
  tags: ['toe drag', 'deke', 'inside lane', 'station'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 8,
  durationSeconds: 12,
  equipmentSummary: ['pucks', '3 sticks or barriers', '1 net'],
  setupNotes: [
    'Lay three sticks from the blue line to the slot, each one a step closer to the middle than the last.',
    'One line outside the blue line. The next player goes when the shot is taken.',
    'Set it up from the other wing halfway through so everyone works both ways.',
  ],
  coachingPoints: [
    'Attack the stick with the puck in front and to the side, close enough to make a defender reach.',
    'Roll the top wrist and pull with the toe; the puck moves across before the feet do.',
    'Step inside after the puck, so the body ends up between the stick and the puck.',
    'Shoot from the last pull - the puck is already in a release position.',
  ],
  progressions: ['Swap the last stick for a defender who may poke once.', 'Shorten the gap between the steps.'],
  variations: ['Younger players use a plain forehand-to-backhand slide in place of the toe pull.'],
  actors: [
    skater('s1', 'home', '9', p(575, 335)),
    skater('s2', 'home', '10', p(527, 335)),
    rightGoalie,
  ],
  equipment: [
    gear('stick-1', 'barrier', p(672, 334), { size: { width: 40, height: 6 }, rotation: Math.PI / 2, label: 'Stick' }),
    gear('stick-2', 'barrier', p(748, 292), { size: { width: 40, height: 6 }, rotation: Math.PI / 2, label: 'Stick' }),
    gear('stick-3', 'barrier', p(818, 250), { size: { width: 40, height: 6 }, rotation: Math.PI / 2, label: 'Stick' }),
  ],
  routes: [
    skate('s1', 0, [p(575, 335), p(638, 330), p(672, 294), p(715, 290), p(748, 252), p(788, 248), p(818, 212), p(862, 205)]),
  ],
  puck: { from: 's1', actions: [shot('s1', { at: 4.3, flightSeconds: 0.35, target: p(945, 219) })] },
  finishPolicy: 'finish-with-shot',
});

const selfBank = template({
  id: 'tpl-sk-self-bank-chip',
  title: 'Bank It to Yourself Around a Defender',
  summary:
    'A winger chips the puck off the boards past a standing barrier, skates around the inside of it, picks the puck up again and cuts to the net to shoot.',
  categories: ['puck-handling', 'skating', 'shooting'],
  tags: ['self pass', 'bank', 'chip', 'boards', 'pickup in stride'],
  ageBands: ['u9', 'u11', 'u13', 'u15'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 7,
  durationSeconds: 12,
  equipmentSummary: ['pucks', '1 barrier', '1 net'],
  setupNotes: [
    'One barrier inside the blue line, about 12 feet off the boards, to stand in for a flat-footed defender.',
    'One line outside the blue line on the wall with pucks. Run it down both walls, one side at a time.',
  ],
  coachingPoints: [
    'Aim at a spot on the boards level with the barrier; the puck comes off at the angle it goes in.',
    'Firm but flat: a soft chip dies on the wall, a hard one runs to the corner.',
    'Release early, then move the feet - go around the inside, never through the gap at the wall.',
    'Pick the puck up on the move and turn to the net straight away.',
  ],
  progressions: ['Swap the barrier for a live defender who starts flat-footed.', 'Two barriers and two banks in a row.'],
  variations: ['Slide it through the barrier’s “feet” instead and pick it up on the other side.'],
  actors: [
    skater('w', 'home', '14', p(575, 372), 'RW'),
    skater('w2', 'home', '15', p(527, 372), 'RW'),
    rightGoalie,
  ],
  equipment: [
    gear('post', 'barrier', p(705, 366), { size: { width: 44, height: 12 }, rotation: Math.PI / 2, label: 'Defender' }),
  ],
  routes: [
    skate('w', 0, [p(575, 372), p(640, 368), p(700, 322), p(765, 348), p(815, 350), p(848, 305), p(862, 255)]),
  ],
  puck: {
    from: 'w',
    actions: [
      passToSpace('w', p(778, 372), { at: 1.3, flightSeconds: 0.85, waypoints: [p(715, 420)], passType: 'bank' }),
      pickup('w', { at: 3.1, flightSeconds: 0.2, target: p(828, 372) }),
      shot('w', { at: 4.3, flightSeconds: 0.35, target: p(945, 206) }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const wraparound = template({
  id: 'tpl-sk-wraparound-far-post',
  title: 'Speed Wraparound to the Far Post',
  summary:
    'A forward takes the puck deep down the wing, carries it behind the net at full speed and tucks it in at the far post before the goalie can get across.',
  categories: ['puck-handling', 'shooting', 'goalie'],
  tags: ['wraparound', 'behind the net', 'puck protection', 'post play'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'quarter',
  durationMinutes: 6,
  durationSeconds: 12,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'One line with pucks high on the wing, above the circle.',
    'Go one at a time and alternate wings, so the goalie pushes both ways and shooters wrap on both sides.',
  ],
  coachingPoints: [
    'Arrive at the goal line with speed; the race is behind the net, not in front of it.',
    'Stay tight to the frame, with the puck on the side away from the goalie’s stick.',
    'Reach the puck around the post ahead of the feet and keep it flat on the ice.',
    'Goalie: push across on the skate, lead with the stick, and seal the post before the puck gets there.',
  ],
  progressions: ['Add a chaser who starts one stride behind.', 'Give a partner in the slot a pass if the post is sealed.'],
  variations: ['Stop behind the net and come back out the side you went in.'],
  actors: [
    skater('f', 'home', '11', p(700, 95), 'LW'),
    skater('f2', 'home', '12', p(652, 95), 'LW'),
    rightGoalie,
  ],
  routes: [
    skate('f', 0, [
      p(700, 95), p(800, 78), p(890, 98), p(955, 150), p(983, 200), p(980, 240), p(950, 262), p(918, 252),
    ]),
  ],
  puck: { from: 'f', actions: [shot('f', { at: 5.2, flightSeconds: 0.25, target: p(945, 220) })] },
  finishPolicy: 'finish-with-shot',
});

// ============================================================================
// SHOOTING
// ============================================================================

const againstTheGrain = template({
  id: 'tpl-sk-against-the-grain',
  title: 'Across the Slot: Shoot Against the Grain',
  summary:
    'The shooter carries across the top of the slot so the goalie has to follow, then shoots back toward the side the play came from.',
  categories: ['shooting', 'goalie'],
  tags: ['deception', 'against the grain', 'wrist shot', 'shoot in stride'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 8,
  durationSeconds: 12,
  equipmentSummary: ['pucks', '3 cones', '1 net'],
  setupNotes: [
    'A line with pucks on the wall just outside the blue line.',
    'Three cones along the top of the slot. Skate across above them and shoot past the last one.',
    'Swap walls every few minutes so forehand and backhand sides both get used.',
  ],
  coachingPoints: [
    'Carry across with the hands loose and the puck beside the hip, ready to shoot at any stride.',
    'Look at the far corner while you skate; the goalie will lean the way you are going.',
    'Shoot off the inside leg without gliding, back to the side you came from.',
    'Goalie: keep pushing square to the puck and do not open up while moving.',
  ],
  progressions: ['Add a defender who skates across with the shooter as a moving screen.', 'Read it: if the goalie stays back, shoot the far side.'],
  variations: ['Pull the puck in toward the feet before the release to change the angle once more.'],
  actors: [
    skater('s1', 'home', '16', p(605, 365)),
    skater('s2', 'home', '17', p(557, 365)),
    rightGoalie,
  ],
  equipment: [gear('c1', 'cone', p(800, 275)), gear('c2', 'cone', p(812, 222)), gear('c3', 'cone', p(812, 170))],
  routes: [
    skate('s1', 0, [p(605, 365), p(690, 350), p(752, 298), p(775, 235), p(778, 175), p(808, 128)]),
  ],
  puck: { from: 's1', actions: [shot('s1', { at: 3.85, flightSeconds: 0.5, target: p(945, 220) })] },
  finishPolicy: 'finish-with-shot',
});

const slideBackOneTimer = template({
  id: 'tpl-sk-slide-back-one-timer',
  title: 'Net to Dot: Slide-Back One-Timer',
  summary:
    'The shooter starts at the net front, backs off into the circle with the hips open to the corner, and one-times a pass from the low corner.',
  categories: ['shooting', 'passing'],
  tags: ['one-timer', 'get open', 'timing', 'low feed'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'quarter',
  durationMinutes: 8,
  durationSeconds: 10,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'A passer with the pucks low in the corner and a shooter just off the net front.',
    'Players rotate from passer to shooter. Run it from the other corner halfway through.',
    'Hand it out by side: right shots in one circle, left shots in the other.',
  ],
  coachingPoints: [
    'Back off with short pushes, stick loaded and chest open to the passer.',
    'Stop moving back as the pass leaves, so the weight goes forward into the shot.',
    'Meet the puck level with the front foot, and hit through it at the net.',
    'Passer: flat and firm to the front foot, not at the skates.',
  ],
  progressions: ['Add a defender who starts at the net front and closes after the pass.', 'The passer may walk out if the shooter is covered.'],
  variations: ['Catch and release for players who cannot hit it first time yet.'],
  actors: [
    skater('sh', 'home', '19', p(868, 262)),
    skater('ps', 'home', '20', p(912, 352)),
    skater('sh2', 'home', '21', p(705, 385)),
    rightGoalie,
  ],
  routes: [
    skate('sh', 0.3, [p(868, 262), p(842, 280), p(812, 290)], 'backward'),
    skate('ps', 0.6, [p(912, 352), p(900, 368), p(875, 370)]),
  ],
  puck: {
    from: 'ps',
    actions: [
      pass('ps', 'sh', { at: 1.9, flightSeconds: 0.5, passType: 'one-touch' }),
      shot('sh', { at: 2.5, flightSeconds: 0.45, target: p(945, 205) }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const fakeAndStepAround = template({
  id: 'tpl-sk-fake-step-around',
  title: 'Fake, Freeze & Step Around the Shot Block',
  summary:
    'The shooter winds up in front of a shot blocker, holds the puck, steps around on the open side and shoots through the new lane.',
  categories: ['shooting', 'puck-handling'],
  tags: ['shot fake', 'deception', 'change the angle', 'shot block'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 8,
  durationSeconds: 12,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Shooters line up inside the blue line in the middle with pucks, one blocker at the top of the slot.',
    'The blocker steps up and goes to one knee on the fake. No sliding into the shooter.',
    'Blockers wear full gear and change every four shots.',
  ],
  coachingPoints: [
    'Make the fake look real: head up, shoulder drops, weight goes onto the shooting leg.',
    'Wait for the blocker’s knee to go down before you move the puck.',
    'One wide pull and a crossover step, so the puck is past the blocker’s stick.',
    'Shoot as soon as the lane opens; the goalie is still looking around the blocker.',
  ],
  progressions: ['The blocker chooses to go down or stay up, and the shooter reads it.', 'Add a net-front teammate for rebounds.'],
  variations: ['Step around on the backhand side and pass across to a second shooter.'],
  actors: [
    skater('s1', 'home', '8', p(645, 170), 'D'),
    skater('s2', 'home', '9', p(645, 112), 'D'),
    skater('b', 'away', '6', p(800, 212), 'D'),
    rightGoalie,
  ],
  routes: [
    skate('s1', 0, [p(645, 170), p(690, 188), p(732, 200)]),
    skate('s1', 2.4, [p(732, 200), p(752, 240), p(782, 275), p(815, 280)]),
    skate('b', 0.8, [p(800, 212), p(778, 206)]),
  ],
  puck: { from: 's1', actions: [shot('s1', { at: 4.1, flightSeconds: 0.45, target: p(945, 206) })] },
  finishPolicy: 'finish-with-shot',
});

const lowCurl = template({
  id: 'tpl-sk-low-curl-catch-release',
  title: 'Low Curl to the High Slot: Catch & Release',
  summary:
    'A forward leaves the corner, curls up over the top of the circle, takes a pass from the far wall while coming downhill and shoots within one touch.',
  categories: ['shooting', 'passing', 'skating'],
  tags: ['curl', 'catch and release', 'timing', 'high slot', 'quick release'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 8,
  durationSeconds: 12,
  equipmentSummary: ['pucks', '1 cone', '1 net'],
  setupNotes: [
    'Shooters in one corner, a passer with pucks on the opposite half wall, one cone at the top of the shooters’ circle.',
    'The shooter goes around the outside of the cone. Everyone follows their shot, then moves to the passing line.',
  ],
  coachingPoints: [
    'Skate the curl with crossovers; do not glide and wait for the puck.',
    'Get the stick down and the chest turned to the passer as you come off the top.',
    'Catch the puck beside the back foot and release it in the same motion.',
    'Passer: hold it until the shooter turns downhill, then lead them into the slot.',
  ],
  progressions: ['Add a defender who chases the curl from the net front.', 'The passer may skate in and shoot if the lane is open.'],
  variations: ['Start two shooters, one in each corner, and let the passer pick one.'],
  actors: [
    skater('sh', 'home', '10', p(895, 105)),
    skater('sh2', 'home', '11', p(905, 60)),
    skater('ps', 'home', '12', p(775, 385)),
    rightGoalie,
  ],
  equipment: [gear('c1', 'cone', p(762, 110))],
  routes: [
    skate('sh', 0, [p(895, 105), p(825, 72), p(757, 66), p(718, 108), p(728, 165), p(775, 200), p(835, 212)]),
    skate('ps', 0.8, [p(775, 385), p(745, 368), p(728, 345)]),
  ],
  puck: {
    from: 'ps',
    actions: [
      pass('ps', 'sh', { at: 2.7, flightSeconds: 0.6 }),
      shot('sh', { at: 3.9, flightSeconds: 0.5, target: p(945, 219) }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const movingTip = template({
  id: 'tpl-sk-moving-tip',
  title: 'Moving Tip: Cross the Crease & Change the Puck',
  summary:
    'A forward skates across the front of the net with the stick on the ice while a teammate shoots for the blade from the point. The tip happens on the move, not from a standstill.',
  categories: ['shooting', 'goalie'],
  tags: ['tip', 'deflection', 'net front', 'hand-eye', 'point shot'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 7,
  durationSeconds: 10,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'One shooter at the point with pucks, a line of tippers at the bottom of one circle.',
    'Shots stay below the knee and at about three-quarter power. The next tipper waits outside the circle.',
  ],
  coachingPoints: [
    'Tipper: skate a line above the crease, close enough to tip and clear of the goalie.',
    'Blade on the ice with firm hands; angle the blade and let the puck do the work.',
    'Watch the puck all the way from the point stick to your own.',
    'Shooter: aim at the blade, not the net. A shot at the stick is a pass with pace.',
  ],
  progressions: ['Add a defender who ties up the stick late.', 'Turn and find the rebound after every tip.'],
  variations: ['Cross from the other side to work the backhand tip.'],
  actors: [
    skater('pt', 'home', '4', p(655, 250), 'D'),
    skater('t', 'home', '13', p(842, 318)),
    skater('t2', 'home', '14', p(775, 372)),
    rightGoalie,
  ],
  routes: [
    skate('pt', 0, [p(655, 250), p(662, 222), p(662, 188)]),
    skate('t', 0.6, [p(842, 318), p(872, 270), p(880, 215), p(868, 160)]),
  ],
  puck: {
    from: 'pt',
    actions: [
      pass('pt', 't', { at: 1.5, flightSeconds: 0.65, passType: 'one-touch' }),
      shot('t', { at: 2.25, flightSeconds: 0.3, target: p(945, 206) }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const looseInThePaint = template({
  id: 'tpl-sk-loose-puck-lift',
  title: 'Loose Puck in Tight: Pull & Lift',
  summary:
    'A forward stops at the edge of the crease, finds a loose puck, pulls it across to open the net and lifts it over the goalie’s pad from in close.',
  categories: ['shooting', 'puck-handling', 'goalie'],
  tags: ['in tight', 'lift', 'net front', 'quick hands', 'station'],
  ageBands: ['u9', 'u11', 'u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'station',
  durationMinutes: 6,
  durationSeconds: 10,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'The coach spots a puck a few feet off one post. The first player starts at the hash marks.',
    'One player at a time. The next goes once the goalie is back on their feet.',
    'Move the puck to the other post every round.',
  ],
  coachingPoints: [
    'Come in with the knees bent and the stick already on the ice.',
    'Stop at the puck. Players who glide through it end up past the net.',
    'Pull it sideways first: that is what makes the goalie slide and opens the top.',
    'Open the blade under the puck and flick the wrists up; there is no room for a big swing.',
  ],
  progressions: ['Two players race to the puck from both sides.', 'Finish on the backhand every second turn.'],
  variations: ['No goalie: hang a target under the bar for U9 groups.'],
  actors: [
    skater('f', 'home', '15', p(800, 318)),
    skater('f2', 'home', '16', p(752, 345)),
    rightGoalie,
  ],
  routes: [
    skate('f', 0, [p(800, 318), p(845, 295), p(874, 268)]),
    skate('f', 2.4, [p(874, 268), p(872, 235), p(876, 192)], 'lateral'),
  ],
  puck: {
    from: p(892, 262),
    actions: [
      pickup('f', { at: 1.9, flightSeconds: 0.25, target: p(892, 262) }),
      shot('f', { at: 3.9, flightSeconds: 0.25, target: p(945, 204) }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const breakawayOffCentre = template({
  id: 'tpl-sk-breakaway-one-move',
  title: 'Breakaway: Come In Off-Centre, Make One Move',
  summary:
    'From the red line, a skater attacks off the middle, crosses through a gate in the high slot to move the goalie, then makes one hard move and finishes on the far side.',
  categories: ['shooting', 'puck-handling', 'goalie'],
  tags: ['breakaway', 'deke', 'angle', 'one move', 'goalie read'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 8,
  durationSeconds: 12,
  equipmentSummary: ['pucks', '2 cones', '1 net'],
  setupNotes: [
    'One line on the red line with pucks, off to one side of the centre dot.',
    'Two cones in the high slot make a gate. Go through it, then make the move.',
    'Send the next skater when the last one has cleared the net.',
  ],
  coachingPoints: [
    'Push the puck out front for the first strides, then settle it by the blue line.',
    'Coming in off the middle makes the goalie move sideways before you do anything.',
    'Pick one move early and sell it. Two half-moves are slower than one good one.',
    'Goalie: come out early, match the speed going back, and make the shooter go first.',
  ],
  progressions: ['Start a chaser five feet behind.', 'The coach calls “shoot” or “deke” at the gate.'],
  variations: ['Finish with a shot from the gate instead of a deke.'],
  actors: [
    skater('s1', 'home', '22', p(500, 300)),
    skater('s2', 'home', '23', p(452, 300)),
    rightGoalie,
  ],
  equipment: [gear('g1', 'cone', p(765, 225)), gear('g2', 'cone', p(765, 285))],
  routes: [
    skate('s1', 0, [p(500, 300), p(600, 298), p(695, 276), p(765, 255), p(830, 236), p(868, 212), p(888, 178)]),
  ],
  puck: { from: 's1', actions: [shot('s1', { at: 4.6, flightSeconds: 0.3, target: p(945, 205) })] },
  finishPolicy: 'finish-with-shot',
});

// ============================================================================
// GOALIE
// ============================================================================

const creaseClock = template({
  id: 'tpl-sk-goalie-crease-pattern',
  title: 'Goalie Crease Pattern to a Live Shot',
  summary:
    'The goalie works a set pattern - post, top of the crease, across, other post, and out to the middle - and has to be set as a shooter walks into the slot and shoots.',
  categories: ['goalie', 'skating', 'shooting'],
  tags: ['goalie', 'crease movement', 't-push', 'shuffle', 'set before the shot'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'station',
  durationMinutes: 8,
  durationSeconds: 14,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'The goalie starts in the middle of the crease; shooters line up at the top of the slot with pucks.',
    'The shooter leaves when the goalie pushes off the second post, so the goalie has to finish and get set.',
    'Four patterns, then rest. Quality drops fast when goalies are tired.',
  ],
  coachingPoints: [
    'Stop fully on every point of the pattern before the next push.',
    'Head turns first, then the push skate loads, then the body goes.',
    'Stay the same height all the way round; standing up between pushes costs time.',
    'Feet set and hands out front before the puck leaves the shooter’s stick.',
  ],
  progressions: ['The shooter leaves earlier each round.', 'Run the pattern in butterfly slides, then stand up for the shot.'],
  variations: ['The goalie coach points to the next spot in place of a set pattern.'],
  actors: [
    skater('s1', 'home', '9', p(690, 212)),
    skater('s2', 'home', '10', p(642, 212)),
    goalie('gr', 'away', '30', p(918, L.centreY)),
  ],
  routes: [
    skate('gr', 0.3, [p(918, 212.5), p(936, 192)], 'lateral'),
    skate('gr', 1.7, [p(936, 192), p(912, 198)]),
    skate('gr', 3.0, [p(912, 198), p(912, 227)], 'lateral'),
    skate('gr', 4.4, [p(912, 227), p(936, 233)], 'backward'),
    skate('gr', 5.7, [p(936, 233), p(915, 212.5)]),
    skate('s1', 5.4, [p(690, 212), p(745, 208), p(805, 212)]),
  ],
  puck: { from: 's1', actions: [shot('s1', { at: 7.5, flightSeconds: 0.45, target: p(945, 219) })] },
  finishPolicy: 'finish-with-shot',
});

const angleArc = template({
  id: 'tpl-sk-goalie-angle-arc',
  title: 'Goalie Angles: Follow the Arc',
  summary:
    'A shooter carries the puck around a wide arc from one side of the zone to the other and may shoot at any time, so the goalie has to stay square with small steps the whole way.',
  categories: ['goalie', 'shooting'],
  tags: ['goalie', 'angles', 'shuffle', 'depth', 'patience'],
  ageBands: ['u9', 'u11', 'u13', 'u15', 'u18'],
  skillLevel: 'beginner',
  rinkArea: 'half',
  durationMinutes: 7,
  durationSeconds: 14,
  equipmentSummary: ['pucks', '3 cones', '1 net'],
  setupNotes: [
    'Three cones mark the arc; the shooter stays outside them until the shot.',
    'One line low on the wing with pucks. Skate at about half speed for the goalie’s sake.',
    'Start from the other side every second rep.',
  ],
  coachingPoints: [
    'Goalie: line up the middle of the chest with the puck, not with the shooter’s body.',
    'Short shuffles with the stick on the ice; no big pushes while the puck is in shooting range.',
    'Give up a little depth near the posts and take it back as the puck reaches the middle.',
    'Shooter: change where you shoot from each time so the goalie cannot guess.',
  ],
  progressions: ['Allow one cut-back on the arc before the shot.', 'Add a pass option on the far side.'],
  variations: ['No shot for the first round: the coach stops play and checks the angle with a stick on the ice.'],
  actors: [
    skater('s1', 'home', '18', p(850, 62)),
    skater('s2', 'home', '19', p(805, 38)),
    rightGoalie,
  ],
  equipment: [gear('c1', 'cone', p(812, 122)), gear('c2', 'cone', p(782, 212)), gear('c3', 'cone', p(812, 302))],
  routes: [
    skate('s1', 0, [p(850, 62), p(798, 86), p(758, 130), p(742, 180), p(742, 245), p(758, 295), p(796, 338)]),
  ],
  puck: { from: 's1', actions: [shot('s1', { at: 3.7, flightSeconds: 0.5, target: p(945, 218) })] },
  finishPolicy: 'finish-with-shot',
});

const findItThroughTraffic = template({
  id: 'tpl-sk-goalie-find-through-traffic',
  title: 'Goalie Sight Lines: Find It Through Traffic',
  summary:
    'A defender walks the blue line looking for a lane while a screener slides across the goalie’s eyes. The goalie fights to see the release and controls the puck.',
  categories: ['goalie', 'shooting'],
  tags: ['goalie', 'screen', 'sight line', 'point shot', 'rebound control'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 8,
  durationSeconds: 10,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'One shooter on the point with pucks, one screener in front of the crease, one defender beside them.',
    'Shots stay low. The screener keeps their back to the shooter and stays out of the crease.',
    'The screener and the defender swap jobs after four shots.',
  ],
  coachingPoints: [
    'Goalie: choose a side and look around the screen early, then stay on it. Do not bob back and forth.',
    'Get low to see under arms and between legs, and keep the stick on the ice while you look.',
    'If you lose the puck, hold your depth and square up to where it was last.',
    'Shooter: walk until the shooting lane opens, then get it through at shin height.',
  ],
  progressions: ['The screener may tip the shot.', 'Play the rebound out for three seconds.'],
  variations: ['Use two screeners stacked one behind the other for older goalies.'],
  actors: [
    skater('pt', 'home', '2', p(655, 130), 'D'),
    skater('sc', 'home', '18', p(870, 178)),
    skater('x', 'away', '5', p(862, 258), 'D'),
    rightGoalie,
  ],
  routes: [
    skate('pt', 0, [p(655, 130), p(662, 185), p(660, 250)], 'lateral'),
    skate('sc', 1.0, [p(870, 178), p(878, 200), p(880, 222)], 'lateral'),
    skate('x', 0.8, [p(862, 258), p(872, 262)]),
  ],
  puck: { from: 'pt', actions: [shot('pt', { at: 2.5, flightSeconds: 0.75, target: p(945, 216) })] },
  finishPolicy: 'finish-with-shot',
});

const goalieRimStop = template({
  id: 'tpl-sk-goalie-rim-stop',
  title: 'Goalie Stops the Rim & Feeds the Corner',
  summary:
    'The puck is rimmed around the boards. The goalie leaves the net, stops it behind the goal, passes it to a defender swinging into the corner and gets back to the crease.',
  categories: ['goalie', 'puck-handling', 'passing'],
  tags: ['goalie', 'puck handling', 'rim', 'retrieval', 'communication'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 7,
  durationSeconds: 14,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'A player outside the blue line rims pucks around the boards behind the net. A goalie in the net and defenders at the top of the slot.',
    'The defender leaves on the rim and swings to the corner on the far side from the puck.',
    'Rim from the other wall halfway through.',
  ],
  coachingPoints: [
    'Goalie: leave as the puck is released, and go around the post that is away from the rim.',
    'Set the stick against the boards with the body behind it, so a miss still hits the pads.',
    'Look at the corner before the puck arrives, then make a short, flat pass.',
    'Defender: call for it loudly - “corner” or “leave it” - and be moving up ice when it comes.',
  ],
  progressions: ['Add a forechecker who follows the rim in.', 'The goalie chooses between leaving the puck and passing it.'],
  variations: ['Slow the rim down and let younger goalies just stop it and leave it.'],
  actors: [
    goalie('gl', 'home', '31', p(80, L.centreY)),
    skater('d', 'home', '4', p(230, 250), 'D'),
    skater('d2', 'home', '5', p(290, 250), 'D'),
    skater('r', 'away', '12', p(420, 62)),
  ],
  routes: [
    skate('r', 0, [p(420, 62), p(398, 52)]),
    skate('gl', 0.6, [p(80, 212.5), p(68, 246), p(38, 256), p(24, 236)]),
    skate('d', 0.9, [p(230, 250), p(165, 292), p(105, 322), p(72, 345), p(98, 384), p(180, 392), p(290, 385)]),
    skate('gl', 3.9, [p(24, 236), p(34, 254), p(66, 248), p(80, 212.5)]),
  ],
  puck: {
    from: 'r',
    actions: [
      dump('r', p(18, 214), { at: 0.7, flightSeconds: 1.8, waypoints: [p(260, 10), p(120, 12), p(40, 60), p(12, 130)] }),
      pickup('gl', { at: 2.55, flightSeconds: 0.15, target: p(16, 222) }),
      pass('gl', 'd', { at: 3.2, flightSeconds: 0.6 }),
    ],
  },
  finishPolicy: 'finish-with-possession',
});

const secondSave = template({
  id: 'tpl-sk-goalie-second-save',
  title: 'Second Save: Low Shot, Recover, Rebound',
  summary:
    'A wing shot is kept low to make a rebound, and a second player jumps on it. The goalie makes the first save, gets the eyes back on the puck and pushes to the second.',
  categories: ['goalie', 'shooting'],
  tags: ['goalie', 'rebound', 'recovery', 'second effort', 'low shot'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 8,
  durationSeconds: 10,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'A shooting line with pucks on one wing, a rebound line at the far hash marks.',
    'The first shot stays on the ice. The rebound player times the skate to reach the slot just as the puck comes off the pad.',
    'Play each rep until the goalie covers it or the puck leaves the slot. Swap lines after every rep.',
  ],
  coachingPoints: [
    'Goalie: watch the puck into the pad and follow it off with the head, not just the hands.',
    'Recover with the skate on the side away from the rebound, and push on that edge.',
    'Get the body in front of the second shot before trying to reach for it.',
    'Rebound player: stick on the ice, stop at the net, and shoot it straight away.',
  ],
  progressions: ['Add a defender who picks up the rebound player.', 'The first shooter may pass across instead.'],
  variations: ['Coach throws in the second puck by hand if the first is held or misses.'],
  actors: [
    skater('s1', 'home', '11', p(640, 120), 'LW'),
    skater('s2', 'home', '17', p(790, 312), 'RW'),
    skater('s3', 'home', '12', p(592, 120), 'LW'),
    rightGoalie,
  ],
  routes: [
    skate('s1', 0, [p(640, 120), p(700, 122), p(765, 148)]),
    skate('s2', 1.1, [p(790, 312), p(828, 262), p(852, 200)]),
  ],
  puck: {
    from: 's1',
    actions: [
      shot('s1', { at: 1.9, flightSeconds: 0.55, target: p(945, 217) }),
      pickup('s2', { at: 2.95, flightSeconds: 0.2, target: p(858, 188) }),
      shot('s2', { at: 3.65, flightSeconds: 0.35, target: p(945, 206) }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

// ============================================================================
// WARM-UPS
// ============================================================================

const halfMoon = template({
  id: 'tpl-sk-half-moon-goalie-warm-up',
  title: 'Half-Moon Goalie Warm-Up: Pads, Glove, Blocker',
  summary:
    'Five shooters stand in a half-moon and step in one after another, wall to wall, with easy shots called to one spot each round, so the goalie feels the puck before practice speeds up.',
  categories: ['warm-up', 'goalie', 'shooting'],
  tags: ['goalie', 'warm-up', 'rhythm', 'wrist shots', 'puck each'],
  ageBands: ['u9', 'u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'beginner',
  rinkArea: 'half',
  durationMinutes: 5,
  durationSeconds: 12,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Five shooters in an arc about 40 feet out, each with pucks.',
    'Go in order from one wall to the other, one shooter every second and a half. The diagram follows the last puck.',
    'Round one on the pads, round two glove side, round three blocker side. Then go back the other way.',
  ],
  coachingPoints: [
    'Shooters: wrist shots at three-quarter pace, on the spot that was called. This round belongs to the goalie.',
    'Wait until the goalie is square to you before you step in.',
    'Goalie: follow every puck into the body and out again.',
    'Goalie: move from shooter to shooter with shuffles and be still for each shot.',
  ],
  progressions: ['Shorten the gap between shots.', 'Call shooters in random order.'],
  variations: ['With two goalies, change after each round of five.'],
  actors: [
    skater('s1', 'home', '1', p(828, 58)),
    skater('s2', 'home', '2', p(765, 122)),
    skater('s3', 'home', '3', p(738, 212)),
    skater('s4', 'home', '4', p(765, 303)),
    skater('s5', 'home', '5', p(828, 367)),
    rightGoalie,
  ],
  routes: [
    skate('s1', 0.2, [p(828, 58), p(850, 88)]),
    skate('s2', 1.7, [p(765, 122), p(798, 140)]),
    skate('s3', 3.2, [p(738, 212), p(776, 212)]),
    skate('s4', 4.7, [p(765, 303), p(798, 285)]),
    skate('s5', 6.2, [p(828, 367), p(850, 337)]),
  ],
  puck: { from: 's5', actions: [shot('s5', { at: 7.1, flightSeconds: 0.5, target: p(945, 216) })] },
  finishPolicy: 'finish-with-shot',
});

const crissCross = template({
  id: 'tpl-sk-criss-cross-exchange',
  title: 'Criss-Cross Exchange Warm-Up',
  summary:
    'Two skaters leave opposite walls, cross at the blue line with a short exchange, swing wide on the other side and make one more pass across before the shot.',
  categories: ['warm-up', 'passing', 'shooting'],
  tags: ['criss-cross', 'exchange', 'timing', 'pairs', 'flow'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 6,
  durationSeconds: 12,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Two lines on the red line, one on each wall. Pucks with one line.',
    'The puck carrier crosses in front; the other skater crosses behind.',
    'The next pair leaves once the first pair is over the blue line. Swap lines after each rep.',
  ],
  coachingPoints: [
    'Carrier crosses first and slides the puck behind; the partner crosses underneath and picks it up at speed.',
    'Talk early: call the name of the player who is getting the puck.',
    'Get wide after the cross, so the second pass has to move the goalie.',
    'Shooter arrives with the stick down and shoots within one touch.',
  ],
  progressions: ['Cross twice before going to the net.', 'Add a defender at the blue line to make the exchange live.'],
  variations: ['Fake the exchange every third rep and keep it.'],
  actors: [
    skater('a', 'home', '8', p(505, 75)),
    skater('b', 'home', '18', p(505, 350)),
    skater('a2', 'home', '9', p(457, 75)),
    skater('b2', 'home', '19', p(457, 350)),
    rightGoalie,
  ],
  routes: [
    skate('a', 0, [p(505, 75), p(575, 130), p(645, 225), p(710, 305), p(790, 320), p(848, 268)]),
    skate('b', 0.5, [p(505, 350), p(570, 295), p(638, 200), p(705, 125), p(780, 108), p(845, 145)]),
  ],
  puck: {
    from: 'a',
    actions: [
      pass('a', 'b', { at: 2.3, flightSeconds: 0.4 }),
      pass('b', 'a', { at: 3.6, flightSeconds: 0.7 }),
      shot('a', { at: 4.8, flightSeconds: 0.45, target: p(945, 206) }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

// ============================================================================
// U7 / U9 LEARN TO PLAY
// ============================================================================

/** Cross-ice stop-and-go: three greens and two reds, then home. */
function trafficLightLane(id: string, x: number, lag: number): RouteSpec[] {
  return [
    skate(id, 0.5 + lag, [p(x, 50), p(x, 135)]),
    skate(id, 3.6 + lag, [p(x, 135), p(x, 265)]),
    skate(id, 7.2 + lag, [p(x, 265), p(x, 372)]),
  ];
}

const trafficLights = template({
  id: 'tpl-sk-traffic-lights',
  title: 'Traffic Lights: Go, Slow & Snowplow Stop',
  summary:
    'Young skaters cross the ice when the coach calls green, bend low for yellow and snowplow to a stop on red, so they learn to stop without it feeling like a lesson.',
  categories: ['skating', 'warm-up'],
  tags: ['learn to play', 'stopping', 'listening', 'cross-ice', 'no puck', 'no goalie', 'fun'],
  ageBands: ['u7', 'u9'],
  skillLevel: 'beginner',
  rinkArea: 'quarter',
  durationMinutes: 5,
  durationSeconds: 14,
  equipmentSummary: ['none'],
  setupNotes: [
    'Skaters spread along one side wall of an end zone, two big steps apart, facing across the ice.',
    'The coach stands where everyone can see and holds up a coloured glove or calls the light.',
    'Turn around and play it again from the other wall.',
  ],
  coachingPoints: [
    'Red: heels out, toes in, bend the knees and scrape some snow.',
    'Green: little quick steps first, then big pushes.',
    'Yellow: hands on knees and glide on two feet.',
    'Cheer for the quietest stop, not only for who gets across first.',
  ],
  progressions: ['Everyone pushes a puck and stops it with the stick on red.', 'Stop on one side only: left, then right.'],
  variations: ['Add silly lights: purple means spin around, blue means touch the ice.'],
  actors: [
    skater('s1', 'home', '1', p(680, 50)),
    skater('s2', 'home', '2', p(740, 50)),
    skater('s3', 'home', '3', p(800, 50)),
    skater('s4', 'home', '4', p(860, 50)),
  ],
  routes: [
    ...trafficLightLane('s1', 680, 0),
    ...trafficLightLane('s2', 740, 0.2),
    ...trafficLightLane('s3', 800, 0.1),
    ...trafficLightLane('s4', 860, 0.3),
  ],
  puck: { from: p(645, 212), actions: [] },
  finishPolicy: 'none',
});

/** Skate, slide and stop, pop back up, then skate on to a puck by the net. */
function superheroLane(id: string, y: number, finish: Point): RouteSpec[] {
  return [
    skate(id, 0.3, [p(565, y), p(690, y)]),
    skate(id, 4.4, [p(690, y), p(775, y), finish]),
  ];
}

const superheroGetUps = template({
  id: 'tpl-sk-superhero-get-ups',
  title: 'Superhero Get-Ups: Slide, Pop Up & Score',
  summary:
    'Two young skaters go together: skate to the landing line, slide on the tummy like a superhero, pop back up without help, then find a puck and shoot it into the open net.',
  categories: ['skating', 'shooting'],
  tags: ['learn to play', 'getting up', 'balance', 'confidence', 'no goalie', 'fun'],
  ageBands: ['u7', 'u9'],
  skillLevel: 'beginner',
  rinkArea: 'half',
  durationMinutes: 6,
  durationSeconds: 14,
  equipmentSummary: ['pucks', '4 cones', '1 net'],
  setupNotes: [
    'Two lanes from outside the blue line to an empty net. Four cones mark the two landing spots.',
    'Spot a puck for each skater a few strides past the landing spot. The diagram follows the puck of #1.',
    'Send the next pair when both skaters are up and moving. Keep the lanes a full body-length apart.',
  ],
  coachingPoints: [
    'Slide: bend the knees first and go down soft, with the arms out front and the stick flat on the ice.',
    'Up: get to both knees, put one skate flat, hands on that knee, and push.',
    'Keep the hands off the ice as you get up, and never leave fingers where skates go by.',
    'Up means go: three quick steps straight to the puck.',
  ],
  progressions: ['Slide on the back or roll over once before getting up.', 'Race a partner to one puck between the lanes.'],
  variations: ['Brand-new skaters drop to one knee and get up again in place of the full slide.'],
  actors: [
    skater('k1', 'home', '1', p(565, 150)),
    skater('k2', 'home', '2', p(565, 275)),
    skater('k3', 'home', '3', p(515, 150)),
    skater('k4', 'home', '4', p(515, 275)),
  ],
  equipment: [
    gear('c1', 'cone', p(690, 118)),
    gear('c2', 'cone', p(690, 182)),
    gear('c3', 'cone', p(690, 243)),
    gear('c4', 'cone', p(690, 307)),
  ],
  routes: [...superheroLane('k1', 150, p(850, 182)), ...superheroLane('k2', 275, p(850, 243))],
  puck: {
    from: p(795, 162),
    actions: [
      pickup('k1', { at: 5.6, flightSeconds: 0.25, target: p(795, 162) }),
      shot('k1', { at: 6.7, flightSeconds: 0.5, target: p(945, 208) }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const crossTheRiver = template({
  id: 'tpl-sk-cross-the-river',
  title: 'Cross the River: Dodge the Crocodiles',
  summary:
    'Players with pucks try to get from one bank to the other while two crocodiles in the middle try to knock the pucks away. A fun first taste of finding open ice.',
  categories: ['small-area-game', 'puck-handling', 'skating'],
  tags: ['learn to play', 'dodging', 'open ice', 'cross-ice', 'no goalie', 'fun'],
  ageBands: ['u7', 'u9', 'u11'],
  skillLevel: 'beginner',
  rinkArea: 'quarter',
  durationMinutes: 6,
  durationSeconds: 12,
  equipmentSummary: ['1 puck per player'],
  setupNotes: [
    'Swimmers line up along one side wall with a puck each; two crocodiles start in the middle.',
    'On the whistle everyone swims to the other wall. The diagram follows the puck of #1.',
    'A player who loses the puck gets it back and tries again. Nobody sits out. Change crocodiles every two swims.',
  ],
  coachingPoints: [
    'Look for the open water, not at the crocodile.',
    'Keep the puck on the side away from the crocodile’s stick.',
    'Change speed: go slow, then zoom past.',
    'Crocodiles: stick on the ice and poke the puck. No swinging and no bumping.',
  ],
  progressions: ['Add a third crocodile.', 'Finish the swim with a shot into an empty net.'],
  variations: ['Play without pucks as a tag game for brand-new skaters.'],
  actors: [
    skater('s1', 'home', '1', p(685, 50)),
    skater('s2', 'home', '2', p(745, 45)),
    skater('s3', 'home', '3', p(810, 45)),
    skater('s4', 'home', '4', p(870, 55)),
    skater('c1', 'away', '5', p(730, 235)),
    skater('c2', 'away', '6', p(825, 235)),
  ],
  routes: [
    skate('s1', 0.4, [p(685, 50), p(688, 130), p(662, 215), p(680, 300), p(695, 375)]),
    skate('s2', 0.6, [p(745, 45), p(748, 120), p(782, 190), p(775, 280), p(750, 380)]),
    skate('s3', 1.4, [p(810, 45), p(805, 120), p(775, 205), p(795, 295), p(812, 380)]),
    skate('s4', 0.5, [p(870, 55), p(868, 130), p(885, 200), p(875, 290), p(862, 370)]),
    skate('c1', 0.9, [p(730, 235), p(718, 205), p(715, 180)]),
    skate('c2', 0.9, [p(825, 235), p(838, 205), p(840, 175)]),
  ],
  puck: { from: 's1', actions: [] },
  finishPolicy: 'finish-with-possession',
});

const railwayTrack = template({
  id: 'tpl-sk-railway-passing',
  title: 'Railway Track Passing: Pass, Slide, Pass',
  summary:
    'Partners stand on two rails and pass across the gap, sliding one step along between passes, so first-time passers learn to push the puck, stop it and move again.',
  categories: ['passing', 'puck-handling'],
  tags: ['learn to play', 'first passes', 'partners', 'receiving', 'no goalie'],
  ageBands: ['u7', 'u9', 'u11'],
  skillLevel: 'beginner',
  rinkArea: 'third',
  durationMinutes: 6,
  durationSeconds: 14,
  equipmentSummary: ['1 puck per pair'],
  setupNotes: [
    'Partners face each other about 20 feet apart along the neutral zone, one puck per pair.',
    'Pass, slide one big step along the rail, and pass again. Stop at the end, turn round and come back.',
    'Move partners closer together if passes are not getting there. The diagram follows the front pair’s puck.',
  ],
  coachingPoints: [
    'Push the puck like a broom: start it near the back foot and sweep it to your friend.',
    'Point the blade where you want the puck to go when you finish.',
    'Stick on the ice to show a target, and let the blade give a little as the puck arrives.',
    'Stop the puck first, then slide, then pass. There is no hurry.',
  ],
  progressions: ['Pass while still sliding.', 'Give a point for five passes in a row without a miss.'],
  variations: ['Backhand passes on the way back.'],
  actors: [
    skater('a1', 'home', '1', p(490, 160)),
    skater('a2', 'home', '2', p(490, 265)),
    skater('b1', 'home', '3', p(395, 160)),
    skater('b2', 'home', '4', p(395, 265)),
  ],
  routes: [
    ...(['a1', 'a2', 'b1', 'b2'] as const).flatMap(id => {
      const x = id.startsWith('a') ? 490 : 395;
      const y = id.endsWith('1') ? 160 : 265;
      return [
        skate(id, 1.6, [p(x, y), p(x + 45, y)], 'lateral'),
        skate(id, 4.9, [p(x + 45, y), p(x + 90, y)], 'lateral'),
        skate(id, 8.2, [p(x + 90, y), p(x + 135, y)], 'lateral'),
      ];
    }),
  ],
  puck: {
    from: 'a1',
    actions: [
      pass('a1', 'a2', { at: 0.6, flightSeconds: 0.7 }),
      pass('a2', 'a1', { at: 3.6, flightSeconds: 0.7 }),
      pass('a1', 'a2', { at: 6.9, flightSeconds: 0.7 }),
      pass('a2', 'a1', { at: 10.2, flightSeconds: 0.7 }),
    ],
  },
  finishPolicy: 'loop',
});

const adventureCourse = template({
  id: 'tpl-sk-adventure-course',
  title: 'Adventure Course: Hop, Weave, Find & Shoot',
  summary:
    'A one-way obstacle course for the youngest players: hop over two sticks, go around the tire, weave three cones, find the puck and shoot it into a mini net.',
  categories: ['skating', 'puck-handling', 'shooting'],
  tags: ['learn to play', 'obstacle course', 'balance', 'agility', 'mini net', 'no goalie', 'fun'],
  ageBands: ['u7', 'u9'],
  skillLevel: 'beginner',
  rinkArea: 'quarter',
  durationMinutes: 8,
  durationSeconds: 18,
  equipmentSummary: ['pucks', '3 cones', '1 tire', '2 sticks', '1 mini net'],
  setupNotes: [
    'Set the course as a horseshoe around one end zone, ending at a mini net by the opposite wall from the start.',
    'The next player starts when the one ahead reaches the tire. Put a helper at the hop.',
    'Keep a pile of pucks beside the last cone and spot one for each player.',
  ],
  coachingPoints: [
    'Hop: bend the knees, look forward, and land on two feet.',
    'Tire: small quick steps all the way round, with a hand low if it helps.',
    'Cones: lean like a motorbike and look at the next cone.',
    'Shot: stop by the puck, then sweep it into the net.',
  ],
  progressions: ['Carry a puck from the start and slide it under the sticks.', 'Two courses side by side for a friendly race.'],
  variations: ['Swap the hop for a knee slide or a belly slide and a quick get-up.'],
  actors: [
    skater('k1', 'home', '1', p(660, 70)),
    skater('k2', 'home', '2', p(612, 70)),
    skater('k3', 'home', '3', p(564, 70)),
  ],
  equipment: [
    gear('hop-1', 'barrier', p(715, 70), { size: { width: 44, height: 5 }, rotation: Math.PI / 2, label: 'Hop' }),
    gear('hop-2', 'barrier', p(765, 70), { size: { width: 44, height: 5 }, rotation: Math.PI / 2, label: 'Hop' }),
    gear('tire', 'tire', p(858, 100)),
    gear('c1', 'cone', p(832, 165)),
    gear('c2', 'cone', p(835, 230)),
    gear('c3', 'cone', p(835, 285)),
    gear('pucks', 'puck-pile', p(870, 335), { count: 10 }),
    gear('mini', 'mini-net', p(665, 345), { rotation: Math.PI / 2 }),
  ],
  routes: [
    skate('k1', 0, [
      p(660, 70), p(715, 70), p(765, 70), p(850, 58), p(898, 95), p(870, 142), p(868, 170), p(806, 230), p(862, 285), p(840, 330), p(812, 342),
    ]),
    skate('k1', 7.7, [p(812, 342), p(778, 345), p(752, 345)]),
    skate('k2', 3.4, [p(612, 70), p(715, 70), p(765, 70), p(850, 58), p(898, 95), p(870, 142), p(868, 170), p(810, 215)]),
  ],
  puck: {
    from: p(790, 345),
    actions: [
      pickup('k1', { at: 6.9, flightSeconds: 0.25, target: p(790, 345) }),
      shot('k1', { at: 9.1, flightSeconds: 0.45, target: p(665, 345) }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

export const SKILLS_LIBRARY_TEMPLATES: DrillTemplate[] = [
  // Skating & edges
  openHipTurns,
  corkscrewRace,
  backwardSRetrieval,
  boxFootwork,
  mirrorShuffle,
  zoneMedley,
  // Puck control
  trafficJam,
  delayAndAttack,
  toeDragStaircase,
  selfBank,
  wraparound,
  // Shooting
  againstTheGrain,
  slideBackOneTimer,
  fakeAndStepAround,
  lowCurl,
  movingTip,
  looseInThePaint,
  breakawayOffCentre,
  // Goalie
  creaseClock,
  angleArc,
  findItThroughTraffic,
  goalieRimStop,
  secondSave,
  // Warm-ups
  halfMoon,
  crissCross,
  // U7 / U9 learn to play
  trafficLights,
  superheroGetUps,
  crossTheRiver,
  railwayTrack,
  adventureCourse,
];
