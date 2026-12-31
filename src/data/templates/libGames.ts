// ============================================================================
// SMALL-AREA GAMES, BATTLES, RACES AND STATIONS
//
// Thirty compete drills that fit in one end, one half or one corner of the
// ice, so a full roster can be split into groups and nobody stands in a line.
// Original first-party content.
//
// Conventions used throughout:
//   - Red (home) attacks the RIGHT net unless the drill is played cross-ice,
//     where the mini-nets sit against the side boards.
//   - A mini-net's mouth faces -y at rotation 0. The four constants below turn
//     it to open the way a net against that side of the area has to open.
//   - The first setup notes place people and gear exactly as drawn; the last
//     ones are the rules and the scoring, so a coach can read them out.
//   - The diagram shows ONE representative rep of a live game.
// ============================================================================

import {
  RINK_LANDMARKS as L,
  coach,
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

const goalieRight = goalie('gkr', 'away', '30', { x: 922, y: L.centreY });
const goalieLeft = goalie('gkl', 'home', '30', { x: 78, y: L.centreY });

/** Mini-net rotations, named for the direction the mouth faces. */
const OPENS_UP = 0;
const OPENS_DOWN = Math.PI;
const OPENS_LEFT = -Math.PI / 2;
const OPENS_RIGHT = Math.PI / 2;

/** Mouth of a mini-net standing against the top or bottom boards. */
const TOP_NET_Y = 28;
const BOTTOM_NET_Y = 397;

// ============================================================================
// SMALL-AREA GAMES
// ============================================================================

const fourGateEscape = template({
  id: 'tpl-ga-four-gate-escape',
  title: 'Four-Gate Escape 2v2',
  summary:
    'A 2v2 with no nets: a point is scored by skating the puck under control through any of four gates, so the attack has to change direction when one gate is closed.',
  categories: ['small-area-game', 'puck-handling', 'battle'],
  tags: ['2v2', 'gates', 'change of direction', 'deception', 'no goalie'],
  ageBands: ['u9', 'u11', 'u13', 'u15'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 8,
  durationSeconds: 7,
  equipmentSummary: ['4 gates', 'pucks'],
  setupNotes: [
    'Set four gates about 10 feet wide in one end zone: two near the top boards, two near the bottom boards.',
    'Play 2v2 for 30 to 40 seconds, then change; keep spare pucks outside the area.',
    'One point for carrying the puck through a gate in either direction. A pass through a gate does not count.',
    'The same gate cannot be used twice in a row, and the puck stays live after a point.',
  ],
  coachingPoints: [
    'Attack one gate hard enough that the defender believes it, then turn away with the puck on the far side of your body.',
    'Partner: move to the gate nobody is guarding before the cutback, not after it.',
    'Head up out of the turn - the next gate is found with the eyes, not the feet.',
    'Defenders: one closes the puck, the other protects the most dangerous gate, and you talk.',
  ],
  progressions: ['Take one gate away so there are three to defend.', 'A give-and-go before the gate is worth two points.'],
  variations: ['Play 3v3 with five gates.', 'Play 1v1 for 20 seconds as a conditioning shift.'],
  actors: [
    skater('h1', 'home', '9', { x: 760, y: 265 }),
    skater('h2', 'home', '17', { x: 690, y: 205 }),
    skater('x1', 'away', '5', { x: 795, y: 115 }),
    skater('x2', 'away', '8', { x: 655, y: 140 }),
  ],
  equipment: [
    gear('gate-1', 'gate', { x: 705, y: 65 }),
    gear('gate-2', 'gate', { x: 850, y: 65 }),
    gear('gate-3', 'gate', { x: 705, y: 355 }),
    gear('gate-4', 'gate', { x: 850, y: 355 }),
  ],
  routes: [
    // Sell the top gate, then turn away from it.
    route('h1', [{ x: 760, y: 265 }, { x: 812, y: 225 }, { x: 845, y: 172 }], { startAt: 0 }),
    route('x1', [{ x: 795, y: 115 }, { x: 835, y: 112 }, { x: 850, y: 122 }], { startAt: 0.5 }),
    route('h1', [{ x: 845, y: 172 }, { x: 868, y: 205 }, { x: 838, y: 250 }], { startAt: 2.6 }),
    route('x1', [{ x: 850, y: 122 }, { x: 856, y: 160 }, { x: 832, y: 200 }], { startAt: 2.9 }),
    // The partner slides to the open gate and carries through it.
    route('h2', [{ x: 690, y: 205 }, { x: 676, y: 245 }, { x: 690, y: 290 }], { startAt: 1.2 }),
    route('x2', [{ x: 655, y: 140 }, { x: 650, y: 185 }, { x: 655, y: 222 }], { startAt: 1.4 }),
    route('h2', [{ x: 690, y: 290 }, { x: 703, y: 325 }, { x: 705, y: 392 }], { startAt: 4.1 }),
    route('x2', [{ x: 655, y: 222 }, { x: 658, y: 270 }, { x: 672, y: 322 }], { startAt: 3.9 }),
  ],
  puck: {
    from: 'h1',
    actions: [pass('h1', 'h2', { at: 3.2, flightSeconds: 0.7 })],
  },
  finishPolicy: 'finish-with-possession',
});

const fourNetSwitch = template({
  id: 'tpl-ga-four-net-switch',
  title: 'Four-Net 3v3: Switch the Attack',
  summary:
    'Cross-ice 3v3 where each team attacks two mini-nets. When the defence loads up on one, the puck goes through the middle to the other.',
  categories: ['small-area-game', 'passing', 'transition'],
  tags: ['3v3', 'cross-ice', 'four nets', 'change the point of attack', 'no goalie'],
  ageBands: ['u9', 'u11', 'u13', 'u15'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 10,
  durationSeconds: 7,
  equipmentSummary: ['4 mini-nets', 'pucks'],
  setupNotes: [
    'Play across one end zone with two mini-nets on each side boards, about 30 feet apart.',
    'Red attacks the two nets on the bottom boards; blue attacks the two on the top boards.',
    'Shifts of 40 seconds. After a goal, the team scored on starts again from between its own nets.',
    'A goal is one point; a goal scored within two passes of switching sides is two.',
  ],
  coachingPoints: [
    'Draw two defenders to the puck before you move it - a switch too early just moves the traffic.',
    'Middle player: open your hips so you can see both nets when the pass arrives.',
    'Far-side player: stay wide and patient; coming to the puck closes your own net.',
    'Defenders: shift together, and the far defender keeps an eye on the second net.',
  ],
  progressions: ['Two-touch limit for the middle player.', 'A goal only counts after the puck has crossed the middle.'],
  variations: ['Play 4v4 with older groups.', 'Give the defending team three nets to protect on the last shift.'],
  actors: [
    skater('h1', 'home', '9', { x: 270, y: 110 }),
    skater('h2', 'home', '17', { x: 140, y: 125 }),
    skater('h3', 'home', '11', { x: 205, y: 195 }),
    skater('x1', 'away', '5', { x: 280, y: 240 }),
    skater('x2', 'away', '8', { x: 150, y: 260 }),
    skater('x3', 'away', '14', { x: 220, y: 305 }),
  ],
  equipment: [
    gear('net-t1', 'mini-net', { x: 140, y: TOP_NET_Y }, { rotation: OPENS_DOWN }),
    gear('net-t2', 'mini-net', { x: 295, y: TOP_NET_Y }, { rotation: OPENS_DOWN }),
    gear('net-b1', 'mini-net', { x: 140, y: BOTTOM_NET_Y }, { rotation: OPENS_UP }),
    gear('net-b2', 'mini-net', { x: 295, y: BOTTOM_NET_Y }, { rotation: OPENS_UP }),
  ],
  routes: [
    route('h1', [{ x: 270, y: 110 }, { x: 298, y: 155 }, { x: 302, y: 205 }], { startAt: 0 }),
    route('x1', [{ x: 280, y: 240 }, { x: 294, y: 256 }], { startAt: 0.4 }),
    route('x3', [{ x: 220, y: 305 }, { x: 245, y: 318 }, { x: 265, y: 322 }], { startAt: 0.5 }),
    route('x2', [{ x: 150, y: 260 }, { x: 180, y: 268 }, { x: 205, y: 266 }], { startAt: 0.8 }),
    route('h3', [{ x: 205, y: 195 }, { x: 215, y: 172 }, { x: 212, y: 150 }], { startAt: 0.6 }),
    route('h2', [{ x: 140, y: 125 }, { x: 118, y: 165 }, { x: 122, y: 215 }, { x: 134, y: 290 }], { startAt: 2.3 }),
    route('x2', [{ x: 205, y: 266 }, { x: 186, y: 300 }, { x: 172, y: 330 }], { startAt: 3.4 }),
  ],
  puck: {
    from: 'h1',
    actions: [
      pass('h1', 'h3', { at: 1.9, flightSeconds: 0.5 }),
      pass('h3', 'h2', { at: 2.9, flightSeconds: 0.5 }),
      shot('h2', { at: 4.9, flightSeconds: 0.35, target: { x: 140, y: BOTTOM_NET_Y } }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const takeItBack = template({
  id: 'tpl-ga-take-it-back',
  title: 'Take-It-Back 2v2',
  summary:
    'A one-net 2v2 with a real goalie. Whoever wins the puck must get it above the cones before attacking, which builds a small breakout into every change of possession.',
  categories: ['small-area-game', 'battle', 'transition'],
  tags: ['2v2', 'one net', 'half court', 'support', 'live goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 10,
  durationSeconds: 8,
  equipmentSummary: ['4 cones', '1 net', 'pucks'],
  setupNotes: [
    'Four cones across the zone just above the tops of the circles make the take-back line. One goalie, two pairs.',
    'Start with a loose puck in the corner; every save, goal or cleared puck is played from there again.',
    'After any change of possession the puck must cross the cone line, by pass or by carry, before that team can shoot.',
    'First pair to three goals stays on. Limit shifts to 45 seconds.',
  ],
  coachingPoints: [
    'First touch goes away from pressure, second touch goes up to your partner.',
    'Partner without the puck: sprint above the line as soon as your team wins it.',
    'Once it is above the line, attack before the defenders set their gap.',
    'Defenders: get to the inside first, then pressure - do not chase the puck above the line together.',
  ],
  progressions: ['The puck has to be passed across the line, not carried.', 'Five seconds to shoot once the line is cleared.'],
  variations: ['Play 3v3 with older groups.', 'Play 1v1 with a neutral passer above the line.'],
  actors: [
    skater('h1', 'home', '9', { x: 815, y: 288 }),
    skater('h2', 'home', '17', { x: 790, y: 225 }),
    skater('x1', 'away', '5', { x: 855, y: 245 }),
    skater('x2', 'away', '8', { x: 800, y: 150 }),
    goalieRight,
  ],
  equipment: coneLine('line', { x: 740, y: 60 }, { x: 740, y: 365 }, 4),
  routes: [
    route('h1', [{ x: 815, y: 288 }, { x: 842, y: 310 }, { x: 870, y: 332 }], { startAt: 0 }),
    route('x1', [{ x: 855, y: 245 }, { x: 868, y: 262 }, { x: 876, y: 280 }], { startAt: 0.6 }),
    // Partner clears the line, then turns and attacks.
    route('h2', [{ x: 790, y: 225 }, { x: 745, y: 205 }, { x: 698, y: 225 }, { x: 685, y: 270 }], { startAt: 0.5 }),
    route('x2', [{ x: 800, y: 150 }, { x: 795, y: 182 }, { x: 788, y: 205 }], { startAt: 0.9 }),
    route('h2', [{ x: 685, y: 270 }, { x: 690, y: 312 }, { x: 760, y: 305 }, { x: 822, y: 272 }], { startAt: 3.7 }),
    route('x2', [{ x: 788, y: 205 }, { x: 822, y: 208 }, { x: 850, y: 220 }], { startAt: 4.1, movement: 'backward' }),
    route('h1', [{ x: 870, y: 332 }, { x: 900, y: 322 }, { x: 910, y: 288 }], { startAt: 4.8 }),
    route('x1', [{ x: 876, y: 280 }, { x: 878, y: 262 }, { x: 890, y: 246 }], { startAt: 4.6 }),
  ],
  puck: {
    from: { x: 890, y: 345 },
    actions: [
      pickup('h1', { at: 1.6, flightSeconds: 0.3, target: { x: 890, y: 345 } }),
      pass('h1', 'h2', { at: 2.8, flightSeconds: 0.8 }),
      shot('h2', { at: 6.2, flightSeconds: 0.45 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const backToBackNets = template({
  id: 'tpl-ga-back-to-back-nets',
  title: 'Back-to-Back Nets 2v2',
  summary:
    'Two mini-nets stand back to back in the middle of the zone. Red scores on one, blue on the other, so every attack has to go around the nets.',
  categories: ['small-area-game', 'passing', 'battle'],
  tags: ['2v2', 'behind the net', 'vision', 'give and go', 'no goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'advanced',
  rinkArea: 'third',
  durationMinutes: 8,
  durationSeconds: 7,
  equipmentSummary: ['2 mini-nets', 'pucks'],
  setupNotes: [
    'Place two mini-nets back to back at the middle of one end zone, mouths facing the goal line and the blue line.',
    'Red scores on the net facing the goal line, blue on the net facing the blue line.',
    'Play 2v2 for 35 seconds. A missed shot is live; use spare pucks when one leaves the zone.',
    'A goal straight off a pass from the far side of the nets counts double.',
  ],
  coachingPoints: [
    'Use the nets as a pick: carry on one side until the defender commits, then move the puck past them.',
    'Receiver: stay a stick length off the net, blade open to the mouth, ready to shoot on the first touch.',
    'Passer: look at the net you are carrying toward, not at the partner you are going to use.',
    'Defenders: one plays the puck, one plays the mouth. Never both on the same side.',
  ],
  progressions: ['One-touch finishes only.', 'Add a neutral player who is always on offence.'],
  variations: ['Turn the nets sideways so both teams attack along the wall.', 'Spread the nets 10 feet apart to open a lane between them.'],
  actors: [
    skater('h1', 'home', '9', { x: 690, y: 240 }),
    skater('h2', 'home', '17', { x: 865, y: 95 }),
    skater('x1', 'away', '5', { x: 655, y: 180 }),
    skater('x2', 'away', '8', { x: 850, y: 255 }),
  ],
  equipment: [
    gear('net-blue', 'mini-net', { x: 768, y: 212 }, { rotation: OPENS_LEFT }),
    gear('net-red', 'mini-net', { x: 808, y: 212 }, { rotation: OPENS_RIGHT }),
  ],
  routes: [
    route('h1', [{ x: 690, y: 240 }, { x: 708, y: 290 }, { x: 745, y: 318 }, { x: 785, y: 322 }], { startAt: 0 }),
    route('x1', [{ x: 655, y: 180 }, { x: 655, y: 240 }, { x: 685, y: 300 }, { x: 728, y: 330 }], { startAt: 0.4 }),
    route('x2', [{ x: 850, y: 255 }, { x: 848, y: 290 }, { x: 832, y: 312 }], { startAt: 0.9 }),
    route('h2', [{ x: 865, y: 95 }, { x: 888, y: 130 }, { x: 890, y: 185 }], { startAt: 1.1 }),
    route('h2', [{ x: 890, y: 185 }, { x: 876, y: 200 }, { x: 858, y: 208 }], { startAt: 3.4 }),
    route('x2', [{ x: 832, y: 312 }, { x: 845, y: 285 }, { x: 852, y: 262 }], { startAt: 3.2 }),
  ],
  puck: {
    from: 'h1',
    actions: [
      pass('h1', 'h2', { at: 2.6, flightSeconds: 0.7 }),
      shot('h2', { at: 4.3, flightSeconds: 0.3, target: { x: 808, y: 212 } }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const perimeterHelpers = template({
  id: 'tpl-ga-perimeter-helpers',
  title: 'Perimeter Helpers 2v2+2',
  summary:
    'Cross-ice 2v2 with one stationary helper per team on the edge of the area. The helper turns a covered puck carrier into a give-and-go.',
  categories: ['small-area-game', 'passing', 'puck-handling'],
  tags: ['2v2', 'give and go', 'cross-ice', 'support', 'no goalie'],
  ageBands: ['u9', 'u11', 'u13'],
  skillLevel: 'beginner',
  rinkArea: 'third',
  durationMinutes: 9,
  durationSeconds: 7,
  equipmentSummary: ['2 mini-nets', 'pucks'],
  setupNotes: [
    'Play across one end zone with a mini-net on each side boards.',
    'Each team has two players inside and one helper on the edge: red by the goal line, blue by the blue line.',
    'Helpers cannot be checked or shoot, and have two seconds to give the puck back. Rotate helpers every 30 seconds.',
    'Goal: one point. Goal off a return pass from the helper: two points.',
  ],
  coachingPoints: [
    'Pass, then go: the give-and-go works because you are faster than the defender turning around.',
    'Cut behind the defender’s back, where they cannot see you and the puck at the same time.',
    'Helper: stick on the ice, and lead the runner so they never slow down.',
    'Defenders: stay with the passer - do not turn to watch the puck.',
  ],
  progressions: ['Helpers are limited to one touch.', 'Every goal must come off a helper.'],
  variations: ['Both helpers play for whichever team has the puck.', 'Put the helpers behind the nets for low-to-high passes.'],
  actors: [
    skater('h1', 'home', '9', { x: 765, y: 110 }),
    skater('h2', 'home', '17', { x: 880, y: 290 }),
    skater('hh', 'home', '4', { x: 925, y: 190 }),
    skater('x1', 'away', '5', { x: 790, y: 185 }),
    skater('x2', 'away', '8', { x: 838, y: 312 }),
    skater('xh', 'away', '2', { x: 650, y: 235 }),
  ],
  equipment: [
    gear('net-top', 'mini-net', { x: 790, y: TOP_NET_Y }, { rotation: OPENS_DOWN }),
    gear('net-bottom', 'mini-net', { x: 790, y: BOTTOM_NET_Y }, { rotation: OPENS_UP }),
  ],
  routes: [
    route('h1', [{ x: 765, y: 110 }, { x: 732, y: 150 }, { x: 728, y: 215 }, { x: 752, y: 285 }, { x: 772, y: 325 }], { startAt: 0.6 }),
    route('x1', [{ x: 790, y: 185 }, { x: 822, y: 180 }, { x: 845, y: 184 }], { startAt: 0.6 }),
    route('x1', [{ x: 845, y: 184 }, { x: 812, y: 200 }, { x: 790, y: 232 }], { startAt: 3.2 }),
    route('h2', [{ x: 880, y: 290 }, { x: 890, y: 325 }, { x: 878, y: 355 }], { startAt: 1 }),
    route('x2', [{ x: 838, y: 312 }, { x: 846, y: 332 }, { x: 838, y: 350 }], { startAt: 1.2 }),
  ],
  puck: {
    from: 'h1',
    actions: [
      pass('h1', 'hh', { at: 0.7, flightSeconds: 0.7 }),
      pass('hh', 'h1', { at: 2.5, flightSeconds: 0.8 }),
      shot('h1', { at: 4.1, flightSeconds: 0.35, target: { x: 790, y: BOTTOM_NET_Y } }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const highRover = template({
  id: 'tpl-ga-high-rover',
  title: 'High Rover 2v2+1',
  summary:
    'A one-net 2v2 with a rover in the high slot who always plays for the team with the puck, giving every attack a 3v2 if it uses the top of the zone.',
  categories: ['small-area-game', 'passing', 'shooting', 'battle'],
  tags: ['3v2', 'rover', 'low to high', 'one net', 'live goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 10,
  durationSeconds: 7,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'Play below the blue line on one net with a live goalie. The rover (number 99) starts in the high slot.',
    'Blue has the puck here, so the rover plays for blue. Give the rover a pinnie so both teams can see them.',
    'When possession changes, the new team must pass to the rover before it can attack.',
    'Shifts of 40 seconds; the rover changes every two shifts. First team to three goals wins.',
  ],
  coachingPoints: [
    'Low players: look high early - the rover is open because both defenders are staring at the wall.',
    'Rover: catch with your feet moving and be a threat to shoot, so a defender has to step up.',
    'Weak-side player: slide to the back post the moment the puck goes high.',
    'Defenders: the one nearest the rover steps out, the other protects the slot. Decide it out loud.',
  ],
  progressions: ['The rover has one touch.', 'The rover may shoot as well as pass.'],
  variations: ['Move the rover behind the net.', 'Play 3v3+1 with the oldest groups.'],
  actors: [
    skater('a1', 'away', '10', { x: 165, y: 365 }),
    skater('a2', 'away', '21', { x: 165, y: 80 }),
    skater('rv', 'away', '99', { x: 300, y: 260 }),
    skater('d1', 'home', '4', { x: 130, y: 300 }, 'D'),
    skater('d2', 'home', '6', { x: 125, y: 195 }, 'D'),
    goalieLeft,
  ],
  routes: [
    route('a1', [{ x: 165, y: 365 }, { x: 195, y: 368 }, { x: 225, y: 350 }], { startAt: 0 }),
    route('d1', [{ x: 130, y: 300 }, { x: 155, y: 312 }, { x: 180, y: 318 }], { startAt: 0.3 }),
    route('rv', [{ x: 300, y: 260 }, { x: 290, y: 225 }, { x: 262, y: 205 }], { startAt: 0.6 }),
    route('d2', [{ x: 125, y: 195 }, { x: 160, y: 208 }, { x: 188, y: 210 }], { startAt: 1.9 }),
    route('a2', [{ x: 165, y: 80 }, { x: 128, y: 92 }, { x: 108, y: 128 }], { startAt: 1.9 }),
    route('d1', [{ x: 180, y: 318 }, { x: 150, y: 285 }, { x: 128, y: 245 }], { startAt: 2.4 }),
  ],
  puck: {
    from: 'a1',
    actions: [
      pass('a1', 'rv', { at: 1.5, flightSeconds: 0.65 }),
      pass('rv', 'a2', { at: 3.1, flightSeconds: 0.7 }),
      shot('a2', { at: 4.2, flightSeconds: 0.35 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const callTheNumber = template({
  id: 'tpl-ga-call-the-number',
  title: 'Call the Number',
  summary:
    'Two teams line up at the blue line. The coach spots a puck and calls one, two or three, and that many skaters from each side go: 1v1, 2v2 or 3v3 to a goal or a whistle.',
  categories: ['small-area-game', 'battle', 'conditioning'],
  tags: ['race', '1v1', '2v2', '3v3', 'reaction', 'live goalie'],
  ageBands: ['u7', 'u9', 'u11', 'u13'],
  skillLevel: 'beginner',
  rinkArea: 'half',
  durationMinutes: 10,
  durationSeconds: 7,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'Red lines up on the blue line near the top boards, blue near the bottom boards. One goalie.',
    'The coach stands inside the zone with the pucks, drops one in front and calls a number.',
    'That many skaters from each team go. The diagram shows a call of "two".',
    'Play 15 to 20 seconds. A goal is a point for the team; skaters return along the boards to the back of their line.',
  ],
  coachingPoints: [
    'Listen in a ready stance: knees bent, stick down, weight on the inside edges.',
    'First skater goes to the puck, everybody else goes to open ice.',
    'Win the race with your first three steps, then get your body between the puck and the other colour.',
    'If you lose the race, get back between the puck and the net - do not chase from behind.',
  ],
  progressions: ['Call uneven numbers, such as "red two, blue one".', 'Roll the puck so the skaters have to read where it is going.'],
  variations: ['Start on the stomach, on one knee or facing the boards.', 'Call a small sum instead of a number for the youngest groups.'],
  actors: [
    skater('h1', 'home', '7', { x: 640, y: 135 }),
    skater('h2', 'home', '12', { x: 640, y: 90 }),
    skater('h3', 'home', '16', { x: 640, y: 45 }),
    skater('x1', 'away', '3', { x: 640, y: 290 }),
    skater('x2', 'away', '8', { x: 640, y: 335 }),
    skater('x3', 'away', '15', { x: 640, y: 380 }),
    coach('co', { x: 712, y: 238 }),
    goalieRight,
  ],
  equipment: [gear('pucks', 'puck-pile', { x: 688, y: 238 }, { count: 8 })],
  routes: [
    route('h1', [{ x: 640, y: 135 }, { x: 695, y: 158 }, { x: 750, y: 192 }, { x: 815, y: 228 }], { startAt: 0.3 }),
    route('x1', [{ x: 640, y: 290 }, { x: 705, y: 288 }, { x: 760, y: 268 }, { x: 815, y: 262 }], { startAt: 0.5 }),
    route('h2', [{ x: 640, y: 90 }, { x: 720, y: 82 }, { x: 800, y: 98 }, { x: 858, y: 142 }], { startAt: 0.4 }),
    route('x2', [{ x: 640, y: 335 }, { x: 730, y: 332 }, { x: 815, y: 310 }, { x: 878, y: 262 }], { startAt: 0.5 }),
  ],
  puck: {
    from: { x: 775, y: 210 },
    actions: [
      pickup('h1', { at: 2, flightSeconds: 0.25, target: { x: 775, y: 210 } }),
      pass('h1', 'h2', { at: 3, flightSeconds: 0.45 }),
      shot('h2', { at: 4.1, flightSeconds: 0.35 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const splitZone = template({
  id: 'tpl-ga-split-zone-4v4',
  title: 'Split-Zone 4v4',
  summary:
    'Cross-ice 4v4 with a line of cones across the middle that nobody may cross: two defenders and two forwards per team, and the puck has to be passed from one half to the other.',
  categories: ['small-area-game', 'passing', 'breakout'],
  tags: ['4v4', 'cross-ice', 'breakout pass', 'support', 'no goalie'],
  ageBands: ['u11', 'u13', 'u15'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 10,
  durationSeconds: 8,
  equipmentSummary: ['5 cones', '2 mini-nets', 'pucks'],
  setupNotes: [
    'Play across one end zone: a mini-net on each side boards and five cones across the middle.',
    'Each team keeps two defenders in its own half and two forwards in the other. Red attacks the bottom net.',
    'Players stay in their half; only the puck crosses the cones. A skater who crosses gives the puck away.',
    'Shifts of 45 seconds, then forwards and defenders swap halves. One point per goal.',
  ],
  coachingPoints: [
    'Defenders: move the puck side to side first - the far lane opens after the checkers slide.',
    'Forwards: get to the wall or the gap between checkers before your partner looks up.',
    'Pass to the blade, on the ice, through the gap; a hard miss is a turnover next to your own net.',
    'After the pass across, both forwards attack: one shoots, one goes to the far post.',
  ],
  progressions: ['One defender may join the attack after passing.', 'Forwards have three seconds to shoot.'],
  variations: ['Play 3v3 with one defender and two forwards.', 'Allow a saucer pass to count double for older groups.'],
  actors: [
    skater('hd1', 'home', '4', { x: 280, y: 120 }, 'D'),
    skater('hd2', 'home', '6', { x: 145, y: 105 }, 'D'),
    skater('hf1', 'home', '9', { x: 290, y: 262 }),
    skater('hf2', 'home', '17', { x: 125, y: 262 }),
    skater('xf1', 'away', '10', { x: 235, y: 172 }),
    skater('xf2', 'away', '21', { x: 165, y: 178 }),
    skater('xd1', 'away', '2', { x: 245, y: 345 }, 'D'),
    skater('xd2', 'away', '5', { x: 170, y: 330 }, 'D'),
  ],
  equipment: [
    ...coneLine('mid', { x: 85, y: L.centreY }, { x: 345, y: L.centreY }, 5),
    gear('net-top', 'mini-net', { x: 210, y: TOP_NET_Y }, { rotation: OPENS_DOWN }),
    gear('net-bottom', 'mini-net', { x: 210, y: BOTTOM_NET_Y }, { rotation: OPENS_UP }),
  ],
  routes: [
    route('hd1', [{ x: 280, y: 120 }, { x: 292, y: 98 }, { x: 278, y: 82 }], { startAt: 0 }),
    route('hd2', [{ x: 145, y: 105 }, { x: 125, y: 118 }, { x: 112, y: 145 }], { startAt: 1 }),
    route('xf1', [{ x: 235, y: 172 }, { x: 250, y: 152 }, { x: 246, y: 135 }], { startAt: 0.4 }),
    route('xf2', [{ x: 165, y: 178 }, { x: 180, y: 160 }, { x: 175, y: 150 }], { startAt: 0.9 }),
    route('hf2', [{ x: 125, y: 262 }, { x: 98, y: 272 }, { x: 95, y: 300 }], { startAt: 1.7 }),
    route('xd2', [{ x: 170, y: 330 }, { x: 155, y: 338 }, { x: 142, y: 340 }], { startAt: 2.6 }),
    route('xd1', [{ x: 245, y: 345 }, { x: 215, y: 350 }, { x: 196, y: 350 }], { startAt: 2.8 }),
    route('hf1', [{ x: 290, y: 262 }, { x: 282, y: 285 }, { x: 262, y: 305 }], { startAt: 3 }),
  ],
  puck: {
    from: 'hd1',
    actions: [
      pass('hd1', 'hd2', { at: 1.2, flightSeconds: 0.7 }),
      pass('hd2', 'hf2', { at: 2.8, flightSeconds: 0.65 }),
      pass('hf2', 'hf1', { at: 4.1, flightSeconds: 0.7 }),
      shot('hf1', { at: 5.3, flightSeconds: 0.35, target: { x: 210, y: BOTTOM_NET_Y } }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const circleSplit = template({
  id: 'tpl-ga-circle-split-4v2',
  title: 'Circle Keep-Away 4v2: Split the Pair',
  summary:
    'Four passers work the outside of the centre circle against two checkers inside it, looking for the pass that goes between them.',
  categories: ['small-area-game', 'passing', 'warm-up'],
  tags: ['4v2', 'keep-away', 'seam pass', 'penalty kill sticks', 'no goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'station',
  durationMinutes: 6,
  durationSeconds: 7,
  equipmentSummary: ['pucks'],
  setupNotes: [
    'Four passers around the outside of a faceoff circle, two checkers inside it. Use every circle to keep groups small.',
    'Passers may slide along the line but not into the circle. Checkers stay inside.',
    'Each completed pass is one point; a pass that splits the two checkers is three.',
    'A stolen puck or a pass that leaves the circle ends the round: the passer at fault and their neighbour go in.',
  ],
  coachingPoints: [
    'Move the puck before the pressure arrives - catch it already knowing your next pass.',
    'Pull the checkers to one side with two quick short passes, then look for the split.',
    'Receivers: slide a step to open the lane instead of waiting for the passer to find it.',
    'Checkers: work as a pair, sticks on the ice, and take the middle away first.',
  ],
  progressions: ['Two-touch limit, then one touch.', 'Three passes in a row, then the puck must go through the middle.'],
  variations: ['5v2 for younger players, 4v3 for a stronger group.', 'Checkers hold their sticks upside down to open more lanes.'],
  actors: [
    skater('p1', 'home', '9', { x: 490, y: 132 }),
    skater('p2', 'home', '11', { x: 580, y: 205 }),
    skater('p3', 'home', '17', { x: 510, y: 293 }),
    skater('p4', 'home', '4', { x: 420, y: 218 }),
    skater('x1', 'away', '5', { x: 480, y: 195 }),
    skater('x2', 'away', '8', { x: 512, y: 238 }),
  ],
  routes: [
    route('p1', [{ x: 490, y: 132 }, { x: 512, y: 130 }], { startAt: 0 }),
    route('x1', [{ x: 480, y: 195 }, { x: 505, y: 175 }, { x: 526, y: 170 }], { startAt: 0.3 }),
    route('x2', [{ x: 512, y: 238 }, { x: 532, y: 252 }, { x: 542, y: 256 }], { startAt: 0.8 }),
    route('p2', [{ x: 580, y: 205 }, { x: 582, y: 220 }], { startAt: 0.8 }),
    route('p4', [{ x: 420, y: 218 }, { x: 424, y: 198 }], { startAt: 1.4 }),
    route('x1', [{ x: 526, y: 170 }, { x: 500, y: 168 }, { x: 476, y: 172 }], { startAt: 2.7 }),
    route('x2', [{ x: 542, y: 256 }, { x: 515, y: 235 }, { x: 494, y: 218 }], { startAt: 2.7 }),
    route('p3', [{ x: 510, y: 293 }, { x: 486, y: 293 }], { startAt: 2.9 }),
  ],
  puck: {
    from: 'p1',
    actions: [
      pass('p1', 'p2', { at: 1, flightSeconds: 0.5 }),
      pass('p2', 'p4', { at: 2.3, flightSeconds: 0.7 }),
      pass('p4', 'p3', { at: 3.9, flightSeconds: 0.5 }),
    ],
  },
  finishPolicy: 'finish-with-possession',
});

// ============================================================================
// 1V1, 2V1 AND 3V2 BATTLES
// ============================================================================

const pickANet = template({
  id: 'tpl-ga-pick-a-net-1v1',
  title: 'Pick-a-Net 1v1',
  summary:
    'One attacker, one defender and two nets on the same boards. The attacker sells one net, then cuts back across the defender to score on the other.',
  categories: ['small-area-game', 'puck-handling', 'battle'],
  tags: ['1v1', 'deception', 'cutback', 'cross-ice', 'no goalie'],
  ageBands: ['u9', 'u11', 'u13'],
  skillLevel: 'beginner',
  rinkArea: 'third',
  durationMinutes: 8,
  durationSeconds: 7,
  equipmentSummary: ['2 mini-nets', 'pucks'],
  setupNotes: [
    'Two mini-nets against the bottom boards, about 40 feet apart. Attackers line up at the top boards with pucks.',
    'The defender starts in the middle, level with the space between the nets, and moves when the attacker does.',
    'The attacker has eight seconds to score on either net.',
    'Goal: point for the attacker. A steal carried back past the middle: point for the defender. Swap roles each rep.',
  ],
  coachingPoints: [
    'Skate the fake with your feet, hips and eyes - a stick wiggle alone fools nobody.',
    'Change speed as well as direction: slow into the cut, fast out of it.',
    'Puck crosses to the far side of your body as you cut, away from the defender’s stick.',
    'Defender: watch the chest, stay in the middle and make them go the long way around.',
  ],
  progressions: ['Add a second defender who starts three seconds later.', 'The attacker must cut back at least once before scoring.'],
  variations: ['Run two areas side by side so more players are moving.', 'Place a third net in the middle worth half a point.'],
  actors: [
    skater('h1', 'home', '9', { x: 790, y: 55 }),
    skater('x1', 'away', '5', { x: 785, y: 190 }),
  ],
  equipment: [
    gear('net-l', 'mini-net', { x: 690, y: BOTTOM_NET_Y }, { rotation: OPENS_UP }),
    gear('net-r', 'mini-net', { x: 885, y: BOTTOM_NET_Y }, { rotation: OPENS_UP }),
  ],
  routes: [
    route('h1', [
      { x: 790, y: 55 }, { x: 750, y: 115 }, { x: 712, y: 180 }, { x: 718, y: 232 },
      { x: 775, y: 250 }, { x: 838, y: 275 }, { x: 868, y: 330 },
    ], { startAt: 0 }),
    route('x1', [{ x: 785, y: 190 }, { x: 752, y: 235 }, { x: 715, y: 290 }], { startAt: 0.4, movement: 'backward' }),
    route('x1', [{ x: 715, y: 290 }, { x: 765, y: 318 }, { x: 822, y: 338 }], { startAt: 3.15 }),
  ],
  puck: {
    from: 'h1',
    actions: [shot('h1', { at: 4.6, flightSeconds: 0.3, target: { x: 885, y: BOTTOM_NET_Y } })],
  },
  finishPolicy: 'finish-with-shot',
});

const chipAndRace = template({
  id: 'tpl-ga-chip-and-race-1v1',
  title: 'Chip and Race 1v1',
  summary:
    'When the defender steps up at the blue line, the attacker chips the puck off the boards behind them, goes around the inside and wins the race to it.',
  categories: ['battle', 'rush', 'small-area-game'],
  tags: ['1v1', 'chip', 'zone entry', 'wall play', 'race', 'live goalie'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 8,
  durationSeconds: 9,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'Attackers with pucks at the red line near the top boards; the defender starts just inside the blue line.',
    'The defender must step up and take the wall. That is the picture we are teaching the attacker to read.',
    'Live from the chip: play to a shot, a clear past the blue line, or a whistle after ten seconds.',
    'Alternate sides of the ice every rep so both the forehand and backhand chip are used.',
  ],
  coachingPoints: [
    'Chip it soft and off the boards - it should land behind the defender, not in the corner with the goalie.',
    'Chip to the wall, skate to the inside: the defender can only turn one way.',
    'Release the puck before you are within a stick length, or it hits their shin pads.',
    'Defender: after stepping up, turn toward the puck and take the shortest line back to the middle.',
  ],
  progressions: ['The defender may choose to back off, and the attacker carries it instead.', 'Add a second attacker who supports in the middle for a 2v1.'],
  variations: ['Use a bump back to a trailing teammate instead of the chip.', 'Make the race winner beat the goalie within three seconds.'],
  actors: [
    skater('h1', 'home', '9', { x: 515, y: 75 }),
    skater('x1', 'away', '5', { x: 745, y: 125 }, 'D'),
    goalieRight,
  ],
  routes: [
    route('h1', [
      { x: 515, y: 75 }, { x: 610, y: 62 }, { x: 672, y: 88 }, { x: 735, y: 112 },
      { x: 795, y: 72 }, { x: 848, y: 48 }, { x: 895, y: 78 }, { x: 896, y: 130 }, { x: 868, y: 160 },
    ], { startAt: 0 }),
    route('x1', [{ x: 745, y: 125 }, { x: 728, y: 82 }, { x: 708, y: 52 }], { startAt: 0.7 }),
    route('x1', [{ x: 708, y: 52 }, { x: 752, y: 72 }, { x: 800, y: 130 }, { x: 852, y: 202 }], { startAt: 3 }),
  ],
  puck: {
    from: 'h1',
    actions: [
      dump('h1', { x: 795, y: 56 }, { at: 1.6, flightSeconds: 0.9, waypoints: [{ x: 705, y: 6 }] }),
      pickup('h1', { at: 3.9, flightSeconds: 0.25, target: { x: 850, y: 52 } }),
      shot('h1', { at: 6.2, flightSeconds: 0.35 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const goalLineAmbush = template({
  id: 'tpl-ga-goal-line-ambush-2v1',
  title: 'Goal-Line Ambush 2v1',
  summary:
    'Two attackers come off the goal line from opposite corners against one defender in the slot, and have to move the puck across before the goalie can follow.',
  categories: ['small-area-game', 'shooting', 'defensive-zone'],
  tags: ['2v1', 'low play', 'cross-crease', 'net front', 'live goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'quarter',
  durationMinutes: 8,
  durationSeconds: 6,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'A line of attackers in each corner at the goal line, pucks in both. The defender starts in the slot.',
    'One attacker from each corner goes on the whistle; the corner with the puck alternates.',
    'Both attackers must climb above the bottom of the circles before anyone shoots.',
    'Six seconds to score. Two reps for the defender, then they join a line.',
  ],
  coachingPoints: [
    'Puck carrier: climb off the goal line with your head up and look like a shooter.',
    'Make the defender turn their feet toward you, then pass behind their heels.',
    'Weak-side attacker: arrive late, stick on the ice, and shoot low on the first touch.',
    'Defender: stay between the two of them, stick in the lane, and let the goalie have the shooter.',
  ],
  progressions: ['Add a second defender who leaves from the blue line on the whistle.', 'Second puck: the coach feeds another one as soon as the first play is over.'],
  variations: ['The puck starts behind the net.', 'Finish with a one-timer only.'],
  actors: [
    skater('f1', 'home', '17', { x: 912, y: 355 }),
    skater('f2', 'home', '9', { x: 912, y: 70 }),
    skater('x1', 'away', '5', { x: 850, y: 212 }, 'D'),
    goalieRight,
  ],
  routes: [
    route('f1', [{ x: 912, y: 355 }, { x: 872, y: 348 }, { x: 838, y: 325 }, { x: 822, y: 295 }], { startAt: 0 }),
    route('x1', [{ x: 850, y: 212 }, { x: 862, y: 236 }, { x: 868, y: 262 }], { startAt: 0.7 }),
    route('f2', [{ x: 912, y: 70 }, { x: 872, y: 75 }, { x: 848, y: 105 }, { x: 852, y: 150 }], { startAt: 0.5 }),
    route('x1', [{ x: 868, y: 262 }, { x: 876, y: 230 }, { x: 878, y: 198 }], { startAt: 2.8 }),
  ],
  puck: {
    from: 'f1',
    actions: [pass('f1', 'f2', { at: 2.4, flightSeconds: 0.6 }), shot('f2', { at: 3.4, flightSeconds: 0.35 })],
  },
  finishPolicy: 'finish-with-shot',
});

const chaserRush = template({
  id: 'tpl-ga-chaser-2v1',
  title: 'Beat the Clock: 2v1 Becomes 2v2',
  summary:
    'A half-ice 2v1 where a fourth player chases from behind. The attackers have a few seconds of advantage and must use it before it becomes 2v2.',
  categories: ['rush', 'transition', 'conditioning'],
  tags: ['2v1', 'back pressure', 'tracking', 'decision', 'live goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 10,
  durationSeconds: 8,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'Two attackers at the red line, wide of the faceoff circle. A defender starts between the blue line and the circles.',
    'The chaser starts two strides behind the attackers, in the middle, and leaves one second after them.',
    'Play until a goal, a save that is frozen or a clear past the blue line.',
    'Attackers get one point for a goal; the defending pair gets one for a clear. Change roles every four reps.',
  ],
  coachingPoints: [
    'Attack the space at full speed for three strides before you think about a move.',
    'Puck carrier: drive wide until the defender leaves the middle, then pass. If they never leave, shoot.',
    'Second attacker: stay behind the puck at the blue line, then drive the far post.',
    'Chaser: skate through the middle to the open player, not to the puck. Lift the stick from the inside.',
  ],
  progressions: ['The chaser leaves at the same time as the attackers.', 'After a clear, the defending pair counterattacks to the red line.'],
  variations: ['Start the chaser on one knee for younger groups.', 'Let the chaser pick which attacker to take, so the defender has to read them.'],
  actors: [
    skater('h1', 'home', '9', { x: 510, y: 125 }),
    skater('h2', 'home', '17', { x: 505, y: 305 }),
    skater('x1', 'away', '5', { x: 700, y: 212 }, 'D'),
    skater('x2', 'away', '14', { x: 450, y: 212 }),
    goalieRight,
  ],
  routes: [
    route('h1', [{ x: 510, y: 125 }, { x: 625, y: 105 }, { x: 745, y: 110 }, { x: 830, y: 140 }], { startAt: 0 }),
    route('h2', [{ x: 505, y: 305 }, { x: 625, y: 318 }, { x: 765, y: 305 }, { x: 872, y: 262 }], { startAt: 0.4 }),
    route('x1', [{ x: 700, y: 212 }, { x: 765, y: 205 }, { x: 835, y: 195 }], { startAt: 0.6, movement: 'backward' }),
    route('x2', [{ x: 450, y: 212 }, { x: 590, y: 218 }, { x: 730, y: 232 }, { x: 835, y: 240 }], { startAt: 1 }),
  ],
  puck: {
    from: 'h1',
    actions: [pass('h1', 'h2', { at: 3.2, flightSeconds: 0.75 }), shot('h2', { at: 4.7, flightSeconds: 0.35 })],
  },
  finishPolicy: 'finish-with-shot',
});

const eightSecond3v2 = template({
  id: 'tpl-ga-eight-second-3v2',
  title: 'Eight-Second 3v2 Down Low',
  summary:
    'Three attackers get eight seconds against two defenders below the tops of the circles. The clock forces quick puck movement and a player at the net.',
  categories: ['small-area-game', 'passing', 'shooting', 'defensive-zone'],
  tags: ['3v2', 'down low', 'shot clock', 'net front', 'live goalie'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'third',
  durationMinutes: 10,
  durationSeconds: 7,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'Attackers: one in the corner with the puck, one on the half wall, one in the far slot. Two defenders inside, one goalie.',
    'Everything stays below the tops of the circles. The coach counts eight seconds out loud from the first touch.',
    'Goal: two points. Shot on net: one. A defender who carries it out above the circles earns two for the defence.',
    'Three reps in a row with new pucks, then the groups rotate.',
  ],
  coachingPoints: [
    'Puck goes faster than feet: two quick passes beat a defender that no deke will.',
    'After you pass from the corner, go to the net. Standing still turns a 3v2 into a 2v2.',
    'Far-side player: wait in the soft ice behind the defenders and shoot in one motion.',
    'Defenders: stay inside the dots, sticks on the ice, one on the puck and one in the slot.',
  ],
  progressions: ['Cut the clock to six seconds.', 'A third defender joins at the four-second call.'],
  variations: ['Begin with a rim or a loose puck instead of possession.', 'Goals off a rebound or tip count three.'],
  actors: [
    skater('f1', 'home', '17', { x: 900, y: 355 }),
    skater('f2', 'home', '11', { x: 790, y: 365 }, 'C'),
    skater('f3', 'home', '9', { x: 765, y: 120 }),
    skater('x1', 'away', '5', { x: 868, y: 298 }, 'D'),
    skater('x2', 'away', '2', { x: 868, y: 180 }, 'D'),
    goalieRight,
  ],
  routes: [
    route('f2', [{ x: 790, y: 365 }, { x: 775, y: 345 }, { x: 772, y: 318 }], { startAt: 0.3 }),
    route('x1', [{ x: 868, y: 298 }, { x: 850, y: 302 }, { x: 832, y: 304 }], { startAt: 1.2 }),
    // Pass from the corner, then go to the net.
    route('f1', [{ x: 900, y: 355 }, { x: 922, y: 318 }, { x: 908, y: 275 }, { x: 890, y: 250 }], { startAt: 1.3 }),
    route('x2', [{ x: 868, y: 180 }, { x: 850, y: 205 }, { x: 845, y: 230 }], { startAt: 1.3 }),
    route('f3', [{ x: 765, y: 120 }, { x: 782, y: 142 }, { x: 812, y: 158 }], { startAt: 1.9 }),
    route('x2', [{ x: 845, y: 230 }, { x: 852, y: 212 }, { x: 858, y: 196 }], { startAt: 3.2 }),
  ],
  puck: {
    from: 'f1',
    actions: [
      pass('f1', 'f2', { at: 0.9, flightSeconds: 0.6 }),
      pass('f2', 'f3', { at: 2.5, flightSeconds: 0.7 }),
      shot('f3', { at: 3.9, flightSeconds: 0.4 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const shakeTheShadow = template({
  id: 'tpl-ga-shake-the-shadow',
  title: 'Shake the Shadow 1v1',
  summary:
    'Inside a coned box, the puck carrier uses cutbacks and speed changes to lose a mirroring defender, then breaks out of the box to the net on the whistle.',
  categories: ['battle', 'puck-handling', 'skating', 'conditioning'],
  tags: ['1v1', 'edges', 'cutbacks', 'agility', 'gap control', 'live goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'quarter',
  durationMinutes: 8,
  durationSeconds: 8,
  equipmentSummary: ['4 cones', '1 net', 'pucks'],
  setupNotes: [
    'Four cones make a box in the high slot, roughly 25 feet by 40. One pair works, the next pair is ready outside.',
    'The puck carrier starts in the box with the defender an arm and a stick length away, on the net side.',
    'For six to eight seconds the defender only mirrors: no poke checks, just feet and position.',
    'On the whistle it is live. The attacker breaks for the net and the defender tries to stop the shot.',
  ],
  coachingPoints: [
    'Cut on your inside edges with your knees bent; standing up before a turn tells the defender where you are going.',
    'Two slow moves, then one fast one. Constant speed is easy to mirror.',
    'Leave the box the instant the defender’s weight is going the other way.',
    'Defender: short shuffles and small crossovers, chest square, stay a step on the net side.',
  ],
  progressions: ['The defender may use the stick inside the box.', 'The attacker chooses when to break, with no whistle.'],
  variations: ['Run it with no puck as a skating warm-up.', 'Make the box smaller for older groups.'],
  actors: [
    skater('h1', 'home', '9', { x: 725, y: 150 }),
    skater('x1', 'away', '5', { x: 775, y: 165 }, 'D'),
    goalieRight,
  ],
  equipment: [
    gear('box-1', 'cone', { x: 670, y: 112 }),
    gear('box-2', 'cone', { x: 805, y: 112 }),
    gear('box-3', 'cone', { x: 670, y: 312 }),
    gear('box-4', 'cone', { x: 805, y: 312 }),
  ],
  routes: [
    route('h1', [{ x: 725, y: 150 }, { x: 698, y: 185 }, { x: 702, y: 232 }, { x: 730, y: 272 }], { startAt: 0 }),
    route('x1', [{ x: 775, y: 165 }, { x: 752, y: 205 }, { x: 760, y: 250 }, { x: 785, y: 285 }], { startAt: 0.25 }),
    route('h1', [
      { x: 730, y: 272 }, { x: 700, y: 262 }, { x: 698, y: 212 }, { x: 745, y: 172 }, { x: 812, y: 152 }, { x: 862, y: 168 },
    ], { startAt: 2.85 }),
    route('x1', [{ x: 785, y: 285 }, { x: 792, y: 250 }, { x: 820, y: 218 }, { x: 858, y: 208 }], { startAt: 3.4 }),
  ],
  puck: {
    from: 'h1',
    actions: [shot('h1', { at: 5.8, flightSeconds: 0.35 })],
  },
  finishPolicy: 'finish-with-shot',
});

const ownTheRing = template({
  id: 'tpl-ga-own-the-ring',
  title: 'Own the Ring 1v1',
  summary:
    'Puck protection inside a faceoff circle: keep the puck away from a live checker for eight seconds, then turn the protection into an attack on the net.',
  categories: ['battle', 'puck-handling'],
  tags: ['1v1', 'puck protection', 'edges', 'body position', 'live goalie'],
  ageBands: ['u9', 'u11', 'u13', 'u15'],
  skillLevel: 'beginner',
  rinkArea: 'quarter',
  durationMinutes: 6,
  durationSeconds: 7,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'One pair in each end-zone circle: a puck carrier near the outside line and a checker near the dot.',
    'The carrier must stay inside the circle for eight seconds. The checker is live, stick and body position only.',
    'On the whistle the carrier may leave and attack the net. Circles alternate so the goalie sees one shot at a time.',
    'One point for surviving eight seconds, two more for a goal. The checker takes two points for a steal.',
  ],
  coachingPoints: [
    'Your back and hips go to the checker, the puck stays out on the far side.',
    'Skate the outside of the circle with small, strong crossovers - never stop with your feet together.',
    'Free arm up as a guard, but no grabbing or pushing off.',
    'Checker: cut across the circle to get ahead of them instead of following the same track.',
  ],
  progressions: ['Shrink the space to half the circle.', 'Add a second checker for the final three seconds.'],
  variations: ['No sticks for the checker, body position only.', 'Two pucks and two carriers against one checker.'],
  actors: [
    skater('h1', 'home', '9', { x: 788, y: 128 }),
    skater('x1', 'away', '5', { x: 838, y: 118 }),
    goalieRight,
  ],
  routes: [
    route('h1', [
      { x: 788, y: 128 }, { x: 786, y: 82 }, { x: 822, y: 46 }, { x: 872, y: 46 },
      { x: 902, y: 88 }, { x: 896, y: 134 }, { x: 868, y: 160 },
    ], { startAt: 0 }),
    route('x1', [{ x: 838, y: 118 }, { x: 834, y: 96 }, { x: 852, y: 92 }, { x: 856, y: 112 }, { x: 838, y: 142 }], { startAt: 0.9 }),
  ],
  puck: {
    from: 'h1',
    actions: [shot('h1', { at: 4.1, flightSeconds: 0.35 })],
  },
  finishPolicy: 'finish-with-shot',
});

// ============================================================================
// CORNER, WALL AND NET-FRONT BATTLES
// ============================================================================

const winItLow = template({
  id: 'tpl-ga-win-low-use-point',
  title: 'Win It Low, Use the Point 2v2',
  summary:
    'A 2v2 for a loose puck in the corner with a neutral point player up top. A pair can only score after it wins the puck and gets it back to the point.',
  categories: ['battle', 'small-area-game', 'shooting'],
  tags: ['2v2', 'corner', 'low to high', 'net front', 'live goalie'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 10,
  durationSeconds: 8,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'Two pairs start around the faceoff circle. The coach spots or rims a puck into the corner.',
    'The point player (number 4) is neutral, stays above the circles and cannot be pressured.',
    'The pair that wins the puck must get it to the point. The point shoots for a tip or passes back low.',
    'Play 25 seconds. Any goal after a point pass counts one; a tip or rebound counts two.',
  ],
  coachingPoints: [
    'First player in: check your shoulder, then take away the checker’s path with your body.',
    'Second player: come underneath on the wall, about two stick lengths away, as the easy outlet.',
    'Puck goes to the point, bodies go to the net - turn and drive as soon as you release it.',
    'Defending pair: once the puck goes high, find a stick at the net before you find the puck.',
  ],
  progressions: ['The point has one touch.', 'The defending pair may pressure the point after two seconds.'],
  variations: ['Use a point on each side so the puck can go across.', 'Coach calls "low": the point must return the puck instead of shooting.'],
  actors: [
    skater('h1', 'home', '9', { x: 800, y: 118 }),
    skater('h2', 'home', '17', { x: 770, y: 165 }),
    skater('pt', 'home', '4', { x: 655, y: 95 }, 'D'),
    skater('x1', 'away', '5', { x: 842, y: 158 }, 'D'),
    skater('x2', 'away', '8', { x: 810, y: 215 }),
    goalieRight,
  ],
  routes: [
    route('h1', [{ x: 800, y: 118 }, { x: 842, y: 88 }, { x: 878, y: 68 }], { startAt: 0 }),
    route('x1', [{ x: 842, y: 158 }, { x: 860, y: 132 }, { x: 872, y: 115 }], { startAt: 0.5 }),
    route('h2', [{ x: 770, y: 165 }, { x: 758, y: 105 }, { x: 790, y: 62 }], { startAt: 0.4 }),
    route('x2', [{ x: 810, y: 215 }, { x: 800, y: 175 }, { x: 792, y: 130 }], { startAt: 1.5 }),
    route('h1', [{ x: 878, y: 68 }, { x: 908, y: 102 }, { x: 905, y: 148 }, { x: 886, y: 180 }], { startAt: 3 }),
    route('x1', [{ x: 872, y: 115 }, { x: 866, y: 160 }, { x: 872, y: 212 }], { startAt: 3.2 }),
    route('pt', [{ x: 655, y: 95 }, { x: 662, y: 130 }, { x: 668, y: 168 }], { startAt: 3.6 }),
    route('h2', [{ x: 790, y: 62 }, { x: 762, y: 82 }, { x: 750, y: 120 }], { startAt: 4.4 }),
  ],
  puck: {
    from: { x: 898, y: 56 },
    actions: [
      pickup('h1', { at: 1.7, flightSeconds: 0.25, target: { x: 898, y: 56 } }),
      pass('h1', 'h2', { at: 2.4, flightSeconds: 0.45 }),
      pass('h2', 'pt', { at: 3.6, flightSeconds: 0.6 }),
      shot('pt', { at: 5.6, flightSeconds: 0.75 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const reboundScramble = template({
  id: 'tpl-ga-rebound-scramble-2v2',
  title: 'Rebound Scramble 2v2',
  summary:
    'A low shot from the high slot starts a 2v2 at the net. Two attackers hunt the rebound while two defenders tie up sticks and clear.',
  categories: ['battle', 'shooting', 'goalie', 'defensive-zone'],
  tags: ['2v2', 'rebound', 'net front', 'box out', 'live goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 8,
  durationSeconds: 6,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'A shooter in the high slot with a pile of pucks. Two attackers and two defenders paired up between the dots.',
    'The shot is low and on net, meant to leave a rebound. Nobody moves toward the net until the shooter starts forward.',
    'Live on the rebound for five seconds, or until the puck is cleared past the dots. The shooter does not join.',
    'Attackers score a point per goal, defenders a point per clear. Six pucks, then switch.',
  ],
  coachingPoints: [
    'Attackers: arrive at the net as the puck does, stick on the ice and knees bent.',
    'Shoot the rebound straight away - low and quick beats a perfect shot that never leaves.',
    'Defenders: find your player first, then the puck. Get inside and lift or pin the stick.',
    'Goalie: track the rebound with your eyes and push across before you go down again.',
  ],
  progressions: ['The shooter becomes a third attacker after the rebound.', 'Attackers start behind the defenders and must fight to get inside.'],
  variations: ['Shoot from the side for a longer rebound to the far dot.', 'Defenders turn their sticks over to focus on body position.'],
  actors: [
    skater('sh', 'home', '4', { x: 690, y: 252 }, 'D'),
    skater('f1', 'home', '9', { x: 800, y: 140 }),
    skater('f2', 'home', '17', { x: 795, y: 300 }),
    skater('x1', 'away', '5', { x: 845, y: 160 }, 'D'),
    skater('x2', 'away', '2', { x: 842, y: 292 }, 'D'),
    goalieRight,
  ],
  equipment: [gear('pucks', 'puck-pile', { x: 660, y: 275 }, { count: 10 })],
  routes: [
    route('sh', [{ x: 690, y: 252 }, { x: 715, y: 242 }, { x: 738, y: 234 }], { startAt: 0 }),
    route('f1', [{ x: 800, y: 140 }, { x: 830, y: 178 }, { x: 852, y: 200 }], { startAt: 0.8 }),
    route('x1', [{ x: 845, y: 160 }, { x: 875, y: 172 }, { x: 890, y: 182 }], { startAt: 0.9 }),
    route('f2', [{ x: 795, y: 300 }, { x: 830, y: 268 }, { x: 862, y: 238 }], { startAt: 0.8 }),
    route('x2', [{ x: 842, y: 292 }, { x: 878, y: 288 }, { x: 898, y: 272 }], { startAt: 0.9 }),
  ],
  puck: {
    from: 'sh',
    actions: [
      shot('sh', { at: 1.7, flightSeconds: 0.55, target: { x: L.goalLineRight, y: 221 } }),
      pickup('f2', { at: 2.45, flightSeconds: 0.25, target: { x: 882, y: 227 } }),
      shot('f2', { at: 3.2, flightSeconds: 0.25, target: { x: L.goalLineRight, y: 203 } }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const postToSlot = template({
  id: 'tpl-ga-post-to-slot-1v1',
  title: 'Post-to-Slot Sprint 1v1',
  summary:
    'Two players leave opposite sides of the net and race out to a puck in the slot. The winner has to turn back toward the goal with the loser between them and the net.',
  categories: ['battle', 'skating', 'small-area-game'],
  tags: ['1v1', 'race', 'tight turn', 'body position', 'live goalie'],
  ageBands: ['u9', 'u11', 'u13', 'u15'],
  skillLevel: 'developing',
  rinkArea: 'quarter',
  durationMinutes: 6,
  durationSeconds: 7,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'One line on each side of the net at the goal line, well clear of the posts. The coach stands in the high slot with pucks.',
    'The coach places a puck between the circles and says go. First to touch it is the attacker.',
    'The attacker turns back and tries to score; the other player defends.',
    'Ten seconds per rep. A goal is one point, and a defender who clears it above the circles also gets one.',
  ],
  coachingPoints: [
    'Explode off the goal line: three short steps, then lengthen.',
    'Pick the puck up on the move and turn away from the other player, not into them.',
    'Tight turn: lead with the inside foot, stick and puck out front, eyes to the net early.',
    'Lost the race? Stop short, get to the net side and take away the middle.',
  ],
  progressions: ['Place the puck closer to one player so the other starts as a defender.', 'Send two from each line for a 2v2.'],
  variations: ['Start facing the end boards.', 'The coach slides the puck to either wall instead of placing it.'],
  actors: [
    skater('h1', 'home', '9', { x: 938, y: 130 }),
    skater('x1', 'away', '5', { x: 938, y: 295 }),
    coach('co', { x: 715, y: 235 }),
    goalieRight,
  ],
  equipment: [gear('pucks', 'puck-pile', { x: 690, y: 235 }, { count: 8 })],
  routes: [
    route('h1', [{ x: 938, y: 130 }, { x: 892, y: 150 }, { x: 842, y: 185 }, { x: 800, y: 200 }, { x: 768, y: 180 }, { x: 775, y: 142 }, { x: 822, y: 132 }, { x: 868, y: 152 }], { startAt: 0 }),
    route('x1', [{ x: 938, y: 295 }, { x: 890, y: 278 }, { x: 842, y: 250 }], { startAt: 0.15 }),
    route('x1', [{ x: 842, y: 250 }, { x: 845, y: 218 }, { x: 862, y: 198 }], { startAt: 2.8 }),
  ],
  puck: {
    from: { x: 798, y: 200 },
    actions: [
      pickup('h1', { at: 1.75, flightSeconds: 0.25, target: { x: 798, y: 200 } }),
      shot('h1', { at: 4.3, flightSeconds: 0.35 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const catAndMouse = template({
  id: 'tpl-ga-cat-and-mouse',
  title: 'Cat and Mouse Behind the Net 1v1',
  summary:
    'The attacker owns the ice behind the net and the defender owns the front. A hard fake one way opens the walk-out on the other side.',
  categories: ['battle', 'puck-handling', 'goalie'],
  tags: ['1v1', 'behind the net', 'walk-out', 'deception', 'post play', 'live goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'quarter',
  durationMinutes: 6,
  durationSeconds: 8,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'The attacker starts behind the net with a puck. The defender starts in front, above the crease.',
    'The defender may not go behind the goal line until the attacker comes out.',
    'The attacker has eight seconds to come out either side and score.',
    'Best of five, then the pair swaps. Use both ends so two groups work at once.',
  ],
  coachingPoints: [
    'Go far enough on the fake that the defender crosses the middle of the net; half a fake moves nobody.',
    'Stop on both edges and push off hard - the second start wins the rep.',
    'Come out above the post, not along the goal line, so there is an angle to shoot.',
    'Defender: move with short shuffles, stay off the goalie and keep your stick at the near post.',
  ],
  progressions: ['Add a second attacker in the slot for a pass out.', 'The defender can choose to chase, and the attacker reads it.'],
  variations: ['No stick for the defender in the first round.', 'A wraparound goal counts two.'],
  actors: [
    skater('h1', 'home', '9', { x: 966, y: 140 }),
    skater('x1', 'away', '5', { x: 880, y: 175 }, 'D'),
    goalieRight,
  ],
  routes: [
    route('h1', [{ x: 966, y: 140 }, { x: 980, y: 178 }, { x: 981, y: 225 }, { x: 966, y: 272 }], { startAt: 0 }),
    route('x1', [{ x: 880, y: 175 }, { x: 876, y: 212 }, { x: 884, y: 255 }], { startAt: 0.5 }),
    route('h1', [
      { x: 966, y: 272 }, { x: 981, y: 238 }, { x: 981, y: 188 }, { x: 962, y: 142 }, { x: 922, y: 128 }, { x: 888, y: 150 },
    ], { startAt: 2.75 }),
    route('x1', [{ x: 884, y: 255 }, { x: 872, y: 228 }, { x: 872, y: 200 }], { startAt: 3.4 }),
  ],
  puck: {
    from: 'h1',
    actions: [shot('h1', { at: 5.6, flightSeconds: 0.3 })],
  },
  finishPolicy: 'finish-with-shot',
});

const digAndKickOut = template({
  id: 'tpl-ga-dig-and-kick-out',
  title: 'Dig and Kick-Out 2v2',
  summary:
    'A wall battle with defined jobs: the first player wins body position on the boards and bumps the puck out, the second reads it, picks it up and attacks the middle.',
  categories: ['battle', 'small-area-game', 'puck-handling'],
  tags: ['2v2', 'wall battle', 'support', 'roles', 'live goalie'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'quarter',
  durationMinutes: 8,
  durationSeconds: 8,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'The coach places a puck against the half-wall boards. The first player from each pair starts the same distance away.',
    'Second players start in the middle of the ice and cannot enter the battle until the puck moves off the wall.',
    'On the whistle the first two go for the puck. The winner bumps it out to a partner and the 2v2 is live to the net.',
    'A goal is one point. Three wall wins in a row is also a point, so the battle itself matters.',
  ],
  coachingPoints: [
    'Arrive at an angle with your feet moving, stop on the inside edge and get low before contact.',
    'Seal the checker with your hips and back; move the puck with your stick or skate, not with your hands on the wall.',
    'Support player: be where the puck is going to come out, close enough for a ten-foot bump.',
    'Contact is shoulder to shoulder or hip to hip along the boards. Nobody is ever hit from behind.',
  ],
  progressions: ['Second players may join as soon as the first two touch the puck.', 'Add a point player for a third option.'],
  variations: ['Age groups without body contact play it as stick and position only.', 'Start from the opposite wall so everybody battles on both sides.'],
  actors: [
    skater('h1', 'home', '9', { x: 735, y: 105 }),
    skater('h2', 'home', '17', { x: 690, y: 175 }),
    skater('x1', 'away', '5', { x: 825, y: 105 }),
    skater('x2', 'away', '8', { x: 795, y: 200 }),
    coach('co', { x: 640, y: 55 }),
    goalieRight,
  ],
  routes: [
    route('h1', [{ x: 735, y: 105 }, { x: 738, y: 65 }, { x: 754, y: 30 }], { startAt: 0 }),
    route('x1', [{ x: 825, y: 105 }, { x: 815, y: 72 }, { x: 797, y: 48 }], { startAt: 0.2 }),
    route('h2', [{ x: 690, y: 175 }, { x: 676, y: 125 }, { x: 688, y: 78 }], { startAt: 1 }),
    route('x2', [{ x: 795, y: 200 }, { x: 788, y: 178 }, { x: 785, y: 160 }], { startAt: 1.4 }),
    route('h2', [{ x: 688, y: 78 }, { x: 712, y: 130 }, { x: 732, y: 205 }, { x: 790, y: 232 }, { x: 838, y: 228 }], { startAt: 3.4 }),
    route('x2', [{ x: 785, y: 160 }, { x: 822, y: 170 }, { x: 868, y: 186 }], { startAt: 4 }),
    route('h1', [{ x: 754, y: 30 }, { x: 775, y: 90 }, { x: 830, y: 118 }, { x: 878, y: 142 }], { startAt: 4 }),
    route('x1', [{ x: 797, y: 48 }, { x: 830, y: 62 }, { x: 862, y: 92 }], { startAt: 4.2 }),
  ],
  puck: {
    from: { x: 778, y: 30 },
    actions: [
      pickup('h1', { at: 1.6, flightSeconds: 0.25, target: { x: 778, y: 30 } }),
      pass('h1', 'h2', { at: 2.8, flightSeconds: 0.45 }),
      shot('h2', { at: 6.1, flightSeconds: 0.4 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

// ============================================================================
// RACES
// ============================================================================

const nearFarRace = template({
  id: 'tpl-ga-near-far-cone-race',
  title: 'Near or Far Cone Race',
  summary:
    'Two skaters start side by side. The coach calls "near" or "far", each rounds that cone on their own side, and the first one back to the middle wins the puck and the shot.',
  categories: ['skating', 'conditioning', 'battle'],
  tags: ['race', 'reaction', 'tight turn', 'crossovers', 'live goalie'],
  ageBands: ['u7', 'u9', 'u11'],
  skillLevel: 'beginner',
  rinkArea: 'half',
  durationMinutes: 6,
  durationSeconds: 8,
  equipmentSummary: ['4 cones', '1 net', 'pucks'],
  setupNotes: [
    'Two lines at the blue line, ten feet apart. A near and a far cone on each side of the zone, in mirror image.',
    'Put a puck in the middle of the slot. The coach waits until both skaters are still, then calls "near" or "far".',
    'Each skater goes around the outside of the called cone on their own side. The diagram shows "far".',
    'First to the puck shoots; the other chases until the whistle. One point for the puck, one for the goal.',
  ],
  coachingPoints: [
    'Ready position: knees bent, stick in two hands, eyes up while you listen.',
    'Run the first steps on your toes, then push long.',
    'Bend your knees and lean into the turn; stay close to the cone without touching it.',
    'Come out of the turn with crossovers, already looking for the puck.',
  ],
  progressions: ['Call both cones, near then far.', 'Carry a puck around the cone and shoot your own.'],
  variations: ['Use colours or animals instead of near and far for the youngest groups.', 'Skate backward to the cone and forward out of it.'],
  actors: [
    skater('h1', 'home', '7', { x: 640, y: 188 }),
    skater('x1', 'away', '3', { x: 640, y: 238 }),
    coach('co', { x: 700, y: 213 }),
    goalieRight,
  ],
  equipment: [
    gear('near-top', 'cone', { x: 690, y: 135 }),
    gear('far-top', 'cone', { x: 750, y: 85 }),
    gear('near-bottom', 'cone', { x: 690, y: 290 }),
    gear('far-bottom', 'cone', { x: 750, y: 340 }),
  ],
  routes: [
    route('h1', [
      { x: 640, y: 188 }, { x: 658, y: 125 }, { x: 702, y: 68 }, { x: 752, y: 48 },
      { x: 788, y: 80 }, { x: 798, y: 140 }, { x: 808, y: 195 }, { x: 858, y: 212 },
    ], { startAt: 0.2 }),
    route('x1', [
      { x: 640, y: 238 }, { x: 658, y: 302 }, { x: 702, y: 358 }, { x: 754, y: 378 },
      { x: 790, y: 345 }, { x: 800, y: 295 }, { x: 822, y: 258 },
    ], { startAt: 0.5 }),
  ],
  puck: {
    from: { x: 823, y: 216 },
    actions: [
      pickup('h1', { at: 4.45, flightSeconds: 0.25, target: { x: 823, y: 216 } }),
      shot('h1', { at: 5.5, flightSeconds: 0.35 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const chaseDown = template({
  id: 'tpl-ga-chase-down',
  title: 'Chase-Down Breakaway',
  summary:
    'The puck carrier gets a small head start from the red line and a chaser tries to catch them before the shot. A finish under real pressure for one, a clean stick check for the other.',
  categories: ['conditioning', 'skating', 'shooting'],
  tags: ['race', 'breakaway', 'back pressure', 'stick lift', 'live goalie'],
  ageBands: ['u9', 'u11', 'u13', 'u15', 'u18'],
  skillLevel: 'beginner',
  rinkArea: 'half',
  durationMinutes: 6,
  durationSeconds: 8,
  equipmentSummary: ['2 cones', '1 net', 'pucks'],
  setupNotes: [
    'One cone at the red line for the puck carrier, a second cone about two strides behind it and to the inside for the chaser.',
    'Both go on the same whistle, so the head start is only the distance between the cones.',
    'The chaser may lift or poke the stick from the side. A trip or a slash gives the attacker a free breakaway.',
    'One point for a goal, one point to the chaser for no shot. Swap lines after each rep.',
  ],
  coachingPoints: [
    'Carrier: push the puck out front and skate - extra stickhandles are what let the chaser catch up.',
    'Get across the chaser’s path early so they have to go around you.',
    'Decide your shot or move by the hash marks; at the crease it is too late.',
    'Chaser: aim for the inside hip, get level, then lift the stick. Do not reach from behind.',
  ],
  progressions: ['Move the chaser’s cone level with the carrier’s.', 'The carrier starts from a stop facing the other way.'],
  variations: ['Run it from both sides of the ice at once with a goalie in each net.', 'Start with the carrier picking a loose puck off the boards.'],
  actors: [
    skater('h1', 'home', '9', { x: 515, y: 110 }),
    skater('x1', 'away', '5', { x: 455, y: 160 }),
    goalieRight,
  ],
  equipment: [
    gear('start-1', 'cone', { x: 515, y: 80 }),
    gear('start-2', 'cone', { x: 455, y: 190 }),
  ],
  routes: [
    route('h1', [{ x: 515, y: 110 }, { x: 630, y: 122 }, { x: 750, y: 158 }, { x: 866, y: 198 }], { startAt: 0 }),
    route('x1', [{ x: 455, y: 160 }, { x: 580, y: 172 }, { x: 710, y: 200 }, { x: 832, y: 236 }], { startAt: 0 }),
  ],
  puck: {
    from: 'h1',
    actions: [shot('h1', { at: 4, flightSeconds: 0.3 })],
  },
  finishPolicy: 'finish-with-shot',
});

const crossIceRelay = template({
  id: 'tpl-ga-cross-ice-relay',
  title: 'Cross-Ice Puck Relay',
  summary:
    'Two teams race across the ice and back: weave the puck through three cones, sprint home on the outside and pass to the next skater in line.',
  categories: ['puck-handling', 'skating', 'conditioning', 'warm-up'],
  tags: ['relay', 'race', 'team', 'stickhandling', 'no goalie'],
  ageBands: ['u7', 'u9', 'u11'],
  skillLevel: 'beginner',
  rinkArea: 'third',
  durationMinutes: 6,
  durationSeconds: 10.5,
  equipmentSummary: ['6 cones', 'pucks'],
  setupNotes: [
    'Two teams line up at the top boards, one lane each, with three cones running across the ice in front of them.',
    'Each team uses its own puck. The diagram follows the red team’s puck; blue skates the same course.',
    'Weave through the cones, go around the last one, and skate back outside the cones.',
    'The next skater goes when the pass arrives. A lost puck is picked up where it was lost. First team finished wins.',
  ],
  coachingPoints: [
    'Head up between the cones: look at the next cone, not at the puck.',
    'Small, soft touches in the weave, then push the puck ahead for the sprint home.',
    'Slow down to make a good pass. A bad pass costs more time than it saves.',
    'Next skater: stick on the ice and feet ready before the puck is on its way.',
  ],
  progressions: ['Weave both ways, out and back.', 'Go around each cone in a full circle.'],
  variations: ['Without a puck, or skating backward on the way home.', 'Finish the last leg by scoring on a mini-net.'],
  actors: [
    skater('h1', 'home', '7', { x: 285, y: 60 }),
    skater('h2', 'home', '12', { x: 330, y: 38 }),
    skater('x1', 'away', '3', { x: 135, y: 60 }),
    skater('x2', 'away', '8', { x: 90, y: 60 }),
  ],
  equipment: [
    ...coneLine('red', { x: 285, y: 130 }, { x: 285, y: 310 }, 3),
    ...coneLine('blue', { x: 135, y: 130 }, { x: 135, y: 310 }, 3),
  ],
  routes: [
    route('h1', [
      { x: 285, y: 60 }, { x: 258, y: 125 }, { x: 285, y: 175 }, { x: 312, y: 220 }, { x: 285, y: 265 },
      { x: 258, y: 312 }, { x: 285, y: 346 }, { x: 325, y: 325 }, { x: 338, y: 250 }, { x: 338, y: 165 },
    ], { startAt: 0 }),
    route('x1', [
      { x: 135, y: 60 }, { x: 162, y: 125 }, { x: 135, y: 175 }, { x: 108, y: 220 }, { x: 135, y: 265 },
      { x: 162, y: 312 }, { x: 135, y: 346 }, { x: 95, y: 325 }, { x: 82, y: 250 }, { x: 82, y: 175 },
    ], { startAt: 0.4 }),
    route('h2', [{ x: 330, y: 38 }, { x: 305, y: 45 }, { x: 285, y: 62 }], { startAt: 3 }),
    route('h2', [{ x: 285, y: 62 }, { x: 260, y: 122 }, { x: 285, y: 175 }], { startAt: 7.6 }),
  ],
  puck: {
    from: 'h1',
    actions: [pass('h1', 'h2', { at: 6.6, flightSeconds: 0.7 })],
  },
  finishPolicy: 'finish-with-possession',
});

const robTheNest = template({
  id: 'tpl-ga-rob-the-nest',
  title: 'Rob the Nest',
  summary:
    'Four skaters, four tires and a pile of pucks in the middle. Bring pucks home one at a time, then raid the other nests when the pile is gone.',
  categories: ['small-area-game', 'puck-handling', 'skating', 'warm-up'],
  tags: ['fun', 'race', 'stops and starts', 'heads up', 'no goalie'],
  ageBands: ['u7', 'u9'],
  skillLevel: 'beginner',
  rinkArea: 'third',
  durationMinutes: 6,
  durationSeconds: 7,
  equipmentSummary: ['4 tires', '12 or more pucks'],
  setupNotes: [
    'Put a tire near each corner of the area and a dozen pucks in the middle. One skater starts beside each tire.',
    'On the whistle everyone skates to the middle, takes ONE puck and carries it home to rest against their tire.',
    'When the middle is empty, skaters may take one puck at a time from any other nest. No guarding your own.',
    'Play 60 seconds, then count. The diagram follows one puck; all four skaters are doing the same thing.',
  ],
  coachingPoints: [
    'Slow down before the puck, not on top of it - bend your knees and stop.',
    'Keep the puck close to your stick on the way home so nobody bumps it loose.',
    'Look up! There are three other skaters coming through the middle.',
    'After you drop a puck off, turn quickly and go again.',
  ],
  progressions: ['Go around your own tire before leaving the puck.', 'Pucks must be passed into the nest from two stick lengths away.'],
  variations: ['Pairs share a nest and take turns.', 'Everybody skates on one foot, or backward, for the last ten seconds.'],
  actors: [
    skater('h1', 'home', '7', { x: 125, y: 115 }),
    skater('h2', 'home', '12', { x: 125, y: 315 }),
    skater('x1', 'away', '3', { x: 310, y: 115 }),
    skater('x2', 'away', '8', { x: 310, y: 315 }),
  ],
  equipment: [
    gear('nest-1', 'tire', { x: 335, y: 75 }),
    gear('nest-2', 'tire', { x: 100, y: 350 }),
    gear('nest-3', 'tire', { x: 100, y: 75 }),
    gear('nest-4', 'tire', { x: 335, y: 350 }),
    gear('pile', 'puck-pile', { x: 217, y: 213 }, { count: 12 }),
  ],
  routes: [
    route('x1', [{ x: 310, y: 115 }, { x: 280, y: 150 }, { x: 249, y: 184 }], { startAt: 0 }),
    route('h1', [{ x: 125, y: 115 }, { x: 155, y: 150 }, { x: 184, y: 184 }], { startAt: 0.2 }),
    route('h2', [{ x: 125, y: 315 }, { x: 155, y: 278 }, { x: 184, y: 242 }], { startAt: 0.3 }),
    route('x2', [{ x: 310, y: 315 }, { x: 280, y: 278 }, { x: 249, y: 242 }], { startAt: 0.1 }),
    route('x1', [{ x: 249, y: 184 }, { x: 262, y: 158 }, { x: 292, y: 142 }, { x: 318, y: 102 }], { startAt: 2.7 }),
    route('h1', [{ x: 184, y: 184 }, { x: 172, y: 158 }, { x: 142, y: 142 }, { x: 117, y: 102 }], { startAt: 2.75 }),
    route('h2', [{ x: 184, y: 242 }, { x: 172, y: 270 }, { x: 142, y: 286 }, { x: 117, y: 324 }], { startAt: 3 }),
    route('x2', [{ x: 249, y: 242 }, { x: 262, y: 270 }, { x: 292, y: 286 }, { x: 318, y: 324 }], { startAt: 2.8 }),
  ],
  puck: {
    from: { x: 211, y: 201 },
    actions: [pickup('h1', { at: 2.1, flightSeconds: 0.3, target: { x: 211, y: 201 } })],
  },
  finishPolicy: 'finish-with-possession',
});

// ============================================================================
// CONDITIONING GAMES
// ============================================================================

const changeOnTheFly = template({
  id: 'tpl-ga-change-on-the-fly',
  title: 'Change on the Fly 2v2',
  summary:
    'Cross-ice 2v2 in short, hard shifts. On the whistle the puck stays live: the carrier passes to a teammate coming on, and everybody else sprints off.',
  categories: ['conditioning', 'small-area-game', 'transition'],
  tags: ['2v2', 'line change', 'short shifts', 'cross-ice', 'no goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 10,
  durationSeconds: 8,
  equipmentSummary: ['2 mini-nets', 'pucks'],
  setupNotes: [
    'Play across one end zone with a mini-net on each side boards. Both teams wait along the blue line, red on top.',
    'Whistle every 20 to 25 seconds. The puck carrier must pass to a fresh teammate; nobody shoots on the whistle.',
    'Players coming off leave by the boards on their own side, so new players come on through the middle.',
    'Red attacks the bottom net. Keep a running score; a goal within five seconds of a change is worth two.',
  ],
  coachingPoints: [
    'Work at full speed because the shift is short. If you can coast, the shift is too long.',
    'Tired players: sprint off. The change is only as fast as the last skater leaving.',
    'New players: come on with speed and look for the puck before your first stride.',
    'Attack at once - the other team is changing too, and somebody is late.',
  ],
  progressions: ['Shorten shifts to 15 seconds.', 'Only the team without the puck is allowed to change.'],
  variations: ['Play 3v3 with bigger groups.', 'Change one player at a time by calling their number.'],
  actors: [
    skater('h1', 'home', '9', { x: 790, y: 150 }),
    skater('h2', 'home', '17', { x: 880, y: 185 }),
    skater('h3', 'home', '11', { x: 645, y: 175 }),
    skater('h4', 'home', '19', { x: 645, y: 130 }),
    skater('x1', 'away', '5', { x: 815, y: 235 }),
    skater('x2', 'away', '8', { x: 890, y: 285 }),
    skater('x3', 'away', '14', { x: 645, y: 270 }),
    skater('x4', 'away', '21', { x: 645, y: 315 }),
  ],
  equipment: [
    gear('net-top', 'mini-net', { x: 810, y: TOP_NET_Y }, { rotation: OPENS_DOWN }),
    gear('net-bottom', 'mini-net', { x: 810, y: BOTTOM_NET_Y }, { rotation: OPENS_UP }),
  ],
  routes: [
    // Coming off along the boards.
    route('h1', [{ x: 790, y: 150 }, { x: 750, y: 92 }, { x: 700, y: 78 }, { x: 650, y: 75 }], { startAt: 0.9 }),
    route('h2', [{ x: 880, y: 185 }, { x: 850, y: 100 }, { x: 760, y: 48 }, { x: 650, y: 32 }], { startAt: 0.4 }),
    route('x1', [{ x: 815, y: 235 }, { x: 775, y: 325 }, { x: 715, y: 358 }, { x: 650, y: 362 }], { startAt: 0.3 }),
    route('x2', [{ x: 890, y: 285 }, { x: 850, y: 345 }, { x: 750, y: 385 }, { x: 650, y: 400 }], { startAt: 0.4 }),
    // Coming on through the middle.
    route('h3', [{ x: 645, y: 175 }, { x: 680, y: 192 }, { x: 708, y: 228 }, { x: 728, y: 272 }], { startAt: 0.3 }),
    route('h4', [{ x: 645, y: 130 }, { x: 720, y: 142 }, { x: 815, y: 175 }, { x: 868, y: 240 }, { x: 862, y: 305 }], { startAt: 0.8 }),
    route('x3', [{ x: 645, y: 270 }, { x: 668, y: 270 }, { x: 688, y: 282 }], { startAt: 1.4 }),
    route('x4', [{ x: 645, y: 315 }, { x: 705, y: 326 }, { x: 775, y: 338 }, { x: 812, y: 345 }], { startAt: 2.1 }),
  ],
  puck: {
    from: 'h1',
    actions: [
      pass('h1', 'h3', { at: 0.9, flightSeconds: 0.55 }),
      pass('h3', 'h4', { at: 3.3, flightSeconds: 0.65 }),
      shot('h4', { at: 5, flightSeconds: 0.35, target: { x: 810, y: BOTTOM_NET_Y } }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

const shotToGap = template({
  id: 'tpl-ga-shot-to-gap',
  title: 'Shoot, Then Stop the Next One',
  summary:
    'Continuous half-ice 1v1: the player who has just shot sprints out from the net to close the gap on the next attacker, pivots and defends the rush.',
  categories: ['conditioning', 'transition', 'defensive-zone'],
  tags: ['1v1', 'continuous', 'gap control', 'pivot', 'live goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 8,
  durationSeconds: 8,
  equipmentSummary: ['1 net', 'pucks'],
  setupNotes: [
    'Two lines with pucks outside the blue line, one near each boards. Lines alternate.',
    'After shooting, a player turns up ice at once and becomes the defender against the next attacker.',
    'The next attacker leaves when the defender passes the tops of the circles. The diagram starts right after blue’s shot.',
    'Attack, defend, then out along the boards. Run it for two minutes at a time with a short rest.',
  ],
  coachingPoints: [
    'The drill is won by how fast you turn from shooter to defender. No looking at the scoreboard.',
    'Close the space while the attacker is still building speed, then pivot at about two stick lengths.',
    'Skate backward with your knees bent and your stick out in front, taking away the middle.',
    'Attacker: attack the space before the defender is set. Speed first, move second.',
  ],
  progressions: ['The attacker leaves as soon as the shot is taken.', 'Add a second attacker, so the tired shooter defends a 2v1.'],
  variations: ['All attacks from the same side, so defenders work on one pivot.', 'A stop earns a rest: the defender leaves and the attacker stays on.'],
  actors: [
    skater('h1', 'home', '9', { x: 590, y: 75 }),
    skater('h2', 'home', '17', { x: 545, y: 55 }),
    skater('x1', 'away', '5', { x: 862, y: 232 }),
    skater('x2', 'away', '8', { x: 590, y: 350 }),
    goalieRight,
  ],
  routes: [
    route('x1', [{ x: 862, y: 232 }, { x: 822, y: 195 }, { x: 765, y: 162 }], { startAt: 0 }),
    route('h1', [{ x: 590, y: 75 }, { x: 670, y: 72 }, { x: 750, y: 82 }, { x: 822, y: 108 }, { x: 872, y: 148 }], { startAt: 1 }),
    route('x1', [{ x: 765, y: 162 }, { x: 805, y: 162 }, { x: 862, y: 192 }], { startAt: 2.5, movement: 'backward' }),
  ],
  puck: {
    from: 'h1',
    actions: [shot('h1', { at: 4.6, flightSeconds: 0.35 })],
  },
  finishPolicy: 'finish-with-shot',
});

const everybodyUp = template({
  id: 'tpl-ga-everybody-up-3v3',
  title: 'Everybody Up 3v3',
  summary:
    'Cross-ice 3v3 where a goal only counts if all three attackers are over the middle line. Nobody can cheat, and nobody can rest at the back.',
  categories: ['conditioning', 'small-area-game', 'transition'],
  tags: ['3v3', 'cross-ice', 'trailer', 'work rate', 'no goalie'],
  ageBands: ['u11', 'u13', 'u15', 'u18'],
  skillLevel: 'developing',
  rinkArea: 'third',
  durationMinutes: 9,
  durationSeconds: 7,
  equipmentSummary: ['5 cones', '2 mini-nets', 'pucks'],
  setupNotes: [
    'Play across one end zone: a mini-net on each side boards and a line of cones across the middle.',
    'Red attacks the top net. A goal counts only if all three attackers are past the cones when the puck goes in.',
    'If a defender is still on the wrong side of the cones when the goal goes in, it counts double.',
    'Shifts of 30 seconds with 60 seconds of rest, so run three teams per area.',
  ],
  coachingPoints: [
    'Third player up is the trailer: arrive late into open ice, call for it and be ready to shoot.',
    'Puck carrier: drive wide and hold it for a moment, so your team can catch up.',
    'Everyone goes both ways. Sprint back through the middle the moment the puck is lost.',
    'Defenders: count the attackers out loud and pick up the last one in.',
  ],
  progressions: ['Shorten the rest to 45 seconds.', 'All three attackers must touch the puck before a goal.'],
  variations: ['Play 2v2 on a narrower strip.', 'Older groups: the line moves closer to the attacking net.'],
  actors: [
    skater('h1', 'home', '9', { x: 725, y: 325 }),
    skater('h2', 'home', '17', { x: 865, y: 318 }),
    skater('h3', 'home', '11', { x: 800, y: 380 }),
    skater('x1', 'away', '5', { x: 757, y: 240 }),
    skater('x2', 'away', '8', { x: 824, y: 242 }),
    skater('x3', 'away', '14', { x: 795, y: 165 }),
  ],
  equipment: [
    ...coneLine('mid', { x: 660, y: L.centreY }, { x: 920, y: L.centreY }, 5),
    gear('net-top', 'mini-net', { x: 790, y: TOP_NET_Y }, { rotation: OPENS_DOWN }),
    gear('net-bottom', 'mini-net', { x: 790, y: BOTTOM_NET_Y }, { rotation: OPENS_UP }),
  ],
  routes: [
    route('h1', [{ x: 725, y: 325 }, { x: 698, y: 270 }, { x: 692, y: 205 }, { x: 698, y: 145 }], { startAt: 0 }),
    route('x1', [{ x: 757, y: 240 }, { x: 757, y: 185 }, { x: 742, y: 130 }], { startAt: 0.2, movement: 'backward' }),
    route('h2', [{ x: 865, y: 318 }, { x: 888, y: 255 }, { x: 886, y: 185 }, { x: 868, y: 125 }], { startAt: 0.3 }),
    route('x2', [{ x: 824, y: 242 }, { x: 823, y: 180 }, { x: 834, y: 115 }], { startAt: 0.4, movement: 'backward' }),
    route('x3', [{ x: 795, y: 165 }, { x: 778, y: 120 }, { x: 758, y: 82 }], { startAt: 0.7, movement: 'backward' }),
    route('h3', [{ x: 800, y: 380 }, { x: 808, y: 330 }, { x: 824, y: 255 }, { x: 808, y: 185 }], { startAt: 1 }),
  ],
  puck: {
    from: 'h1',
    actions: [
      pass('h1', 'h3', { at: 3, flightSeconds: 0.6 }),
      shot('h3', { at: 4.4, flightSeconds: 0.45, target: { x: 790, y: TOP_NET_Y } }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

// ============================================================================
// STATIONS
// ============================================================================

const wallPickup = template({
  id: 'tpl-ga-wall-pickup-station',
  title: 'Wall Pickup & Escape Station',
  summary:
    'A small station for one of the most repeated plays in hockey: check your shoulder, pick the puck off the boards, turn away from pressure and make a clean first pass.',
  categories: ['puck-handling', 'passing', 'breakout'],
  tags: ['station', 'retrieval', 'shoulder check', 'escape turn', 'no goalie'],
  ageBands: ['u9', 'u11', 'u13', 'u15'],
  skillLevel: 'developing',
  rinkArea: 'station',
  durationMinutes: 6,
  durationSeconds: 8,
  equipmentSummary: ['1 tire', 'pucks'],
  setupNotes: [
    'Spread pucks a few feet apart along the side boards. A tire stands in front of the wall to turn around.',
    'The first player retrieves; the checker follows a stride behind at half speed; the third player is the outlet.',
    'Look over the shoulder, pick up the puck, escape around the tire and pass to the outlet.',
    'Rotate: retriever to outlet, outlet to checker, checker to retriever. Groups of three to five.',
  ],
  coachingPoints: [
    'Shoulder check before you get to the puck, not when you are on it.',
    'Come at the boards on an angle, never straight on, with your knees bent.',
    'Protect with your inside shoulder and turn away from the checker’s side.',
    'Two hard strides out of the turn, eyes up, then a firm flat pass.',
  ],
  progressions: ['The checker chooses a side late, so the retriever must read it.', 'The checker goes at full speed with the stick live.'],
  variations: ['Use a stop and reverse instead of the turn.', 'The outlet moves up or down the wall to change the pass.'],
  actors: [
    skater('p1', 'home', '9', { x: 700, y: 300 }),
    skater('p2', 'home', '17', { x: 690, y: 195 }),
    skater('x1', 'away', '5', { x: 658, y: 330 }),
  ],
  equipment: [
    gear('turn', 'tire', { x: 815, y: 340 }),
    gear('wall-pucks', 'puck-pile', { x: 725, y: 408 }, { count: 6 }),
  ],
  routes: [
    route('p1', [
      { x: 700, y: 300 }, { x: 730, y: 352 }, { x: 775, y: 385 }, { x: 832, y: 382 },
      { x: 856, y: 342 }, { x: 830, y: 298 }, { x: 785, y: 285 },
    ], { startAt: 0 }),
    route('x1', [{ x: 658, y: 330 }, { x: 690, y: 362 }, { x: 732, y: 382 }, { x: 772, y: 372 }], { startAt: 0.8 }),
    route('p2', [{ x: 690, y: 195 }, { x: 700, y: 212 }, { x: 704, y: 230 }], { startAt: 2.6 }),
  ],
  puck: {
    from: { x: 800, y: 402 },
    actions: [
      pickup('p1', { at: 1.6, flightSeconds: 0.25, target: { x: 800, y: 402 } }),
      pass('p1', 'p2', { at: 4.1, flightSeconds: 0.5 }),
    ],
  },
  finishPolicy: 'stop-after-sequence',
});

const tireTriangle = template({
  id: 'tpl-ga-tire-triangle-station',
  title: 'Tire Triangle & Give-and-Go Station',
  summary:
    'A neutral-zone station: carry the puck in an S through two tires, turn tightly around a third, then use a partner for a give-and-go and a shot on a mini-net.',
  categories: ['puck-handling', 'skating', 'shooting'],
  tags: ['station', 'tight turns', 'give and go', 'edges', 'no goalie'],
  ageBands: ['u9', 'u11', 'u13'],
  skillLevel: 'beginner',
  rinkArea: 'station',
  durationMinutes: 6,
  durationSeconds: 10,
  equipmentSummary: ['3 tires', '1 mini-net', 'pucks'],
  setupNotes: [
    'Three tires in a triangle between the blue lines, with a mini-net against the bottom boards.',
    'The line starts to the left of the triangle with pucks. One player stands below it as the passer.',
    'Go above the first tire, below the second, turn around the third, pass, take the return and shoot.',
    'The next skater leaves when the one in front reaches the third tire. The shooter becomes the passer.',
  ],
  coachingPoints: [
    'Lead every turn with your eyes, then your stick, then your inside foot.',
    'Keep the puck on the outside of the turn and roll your wrists to cup it.',
    'Three quick strides after each tire - the turn is only useful if you leave it faster.',
    'Pass early, keep skating, and have your blade ready for the return.',
  ],
  progressions: ['Shoot the return pass with one touch.', 'Two skaters race on mirrored triangles.'],
  variations: ['Skate it the other way round so both edges get used.', 'Do the triangle without a puck, then pick one up for the pass.'],
  actors: [
    skater('s1', 'home', '9', { x: 400, y: 205 }),
    skater('pp', 'home', '17', { x: 405, y: 310 }),
  ],
  equipment: [
    gear('tire-1', 'tire', { x: 445, y: 125 }),
    gear('tire-2', 'tire', { x: 545, y: 125 }),
    gear('tire-3', 'tire', { x: 510, y: 235 }),
    gear('net', 'mini-net', { x: 500, y: BOTTOM_NET_Y }, { rotation: OPENS_UP }),
  ],
  routes: [
    route('s1', [
      { x: 400, y: 205 }, { x: 402, y: 130 }, { x: 440, y: 82 }, { x: 488, y: 110 }, { x: 532, y: 166 },
      { x: 575, y: 185 }, { x: 578, y: 235 }, { x: 540, y: 280 }, { x: 505, y: 300 }, { x: 502, y: 335 },
    ], { startAt: 0 }),
    route('pp', [{ x: 405, y: 310 }, { x: 415, y: 325 }, { x: 420, y: 342 }], { startAt: 4 }),
  ],
  puck: {
    from: 's1',
    actions: [
      pass('s1', 'pp', { at: 5, flightSeconds: 0.45 }),
      pass('pp', 's1', { at: 5.65, flightSeconds: 0.4 }),
      shot('s1', { at: 6.45, flightSeconds: 0.25, target: { x: 500, y: BOTTOM_NET_Y } }),
    ],
  },
  finishPolicy: 'finish-with-shot',
});

export const GAMES_LIBRARY_TEMPLATES: DrillTemplate[] = [
  fourGateEscape,
  fourNetSwitch,
  takeItBack,
  backToBackNets,
  perimeterHelpers,
  highRover,
  callTheNumber,
  splitZone,
  circleSplit,
  pickANet,
  chipAndRace,
  goalLineAmbush,
  chaserRush,
  eightSecond3v2,
  shakeTheShadow,
  ownTheRing,
  winItLow,
  reboundScramble,
  postToSlot,
  catAndMouse,
  digAndKickOut,
  nearFarRace,
  chaseDown,
  crossIceRelay,
  robTheNest,
  changeOnTheFly,
  shotToGap,
  everybodyUp,
  wallPickup,
  tireTriangle,
];
