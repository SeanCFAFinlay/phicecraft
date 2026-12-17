// ============================================================================
// PRO DRILLS PACK
//
// Six high-realism animated drills requested by coaches:
//   1. Continuous-Flow Horseshoe Passing Warmup (corner puck piles + cones)
//   2. Goalie Lateral Crease Tracking & Rebound Control
//   3. D-to-D Reverse Breakout with Weak-Side Stretch Pass
//   4. High-Low Royal Road One-Timer Progression
//   5. 3v3 Half-Ice Mini-Net Compete Game (with red-line dividers)
//   6. 2-1-2 Aggressive Forecheck Turnover to Quick Shot
// ============================================================================

import {
  RINK_LANDMARKS as L,
  coneLine,
  gear,
  goalie,
  pass,
  route,
  shot,
  skater,
  template,
  type DrillTemplate,
} from './builder';

const homeGoalieLeft = goalie('gkl', 'home', '30', { x: 80, y: L.centreY });
const awayGoalieRight = goalie('gkr', 'away', '1', { x: 922, y: L.centreY });

// ----------------------------------------------------------------------------
// 1. Continuous-Flow Horseshoe Passing Warmup
// ----------------------------------------------------------------------------

export const horseshoeWarmup: DrillTemplate = template({
  id: 'tpl-pro-horseshoe-warmup',
  title: 'Continuous-Flow Horseshoe Warmup',
  summary:
    'High-tempo full-ice passing warmup. Skater loops around the far blue-line cone, receives two crisp tape-to-tape feeds in full stride, and attacks the net with a quick shot.',
  categories: ['warm-up', 'passing', 'skating', 'shooting'],
  tags: ['horseshoe', 'warmup', 'continuous-flow', 'full-ice', 'passing'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'full',
  durationMinutes: 8,
  equipmentSummary: ['pucks', '4 cones', '2 nets'],
  setupNotes: [
    'Place corner queues and puck piles in diagonally opposite corners.',
    'Set two turning cones near the blue lines to enforce wide horseshoe arcs.',
  ],
  coachingPoints: [
    'Keep feet moving through the horseshoe turn — never glide into the pass.',
    'Give a visible stick target and call for the pass before crossing the blue line.',
    'Finish the shot in stride and follow for a rebound.',
  ],
  progressions: [
    'Run simultaneously from both ends for double reps.',
    'Require a quick touch-pass give-and-go at the far blue line.',
  ],
  actors: [
    skater('f1', 'home', '11', { x: 145, y: 360 }, 'C'),
    skater('f2', 'home', '19', { x: 110, y: 375 }, 'LW'),
    skater('p1', 'home', '7', { x: 355, y: 80 }, 'RW'),
    skater('p2', 'home', '88', { x: 645, y: 345 }, 'RW'),
    homeGoalieLeft,
    awayGoalieRight,
  ],
  equipment: [
    gear('pucks-bl', 'puck-pile', { x: 132, y: 382 }, { count: 12 }),
    gear('pucks-tr', 'puck-pile', { x: 868, y: 45 }, { count: 12 }),
    gear('cone-l1', 'cone', { x: 375, y: 155 }),
    gear('cone-l2', 'cone', { x: 375, y: 270 }),
    gear('cone-r1', 'cone', { x: 625, y: 155 }),
    gear('cone-r2', 'cone', { x: 625, y: 270 }),
  ],
  routes: [
    route(
      'f1',
      [
        { x: 145, y: 360 },
        { x: 255, y: 245 },
        { x: 335, y: 135 },
        { x: 485, y: 112 },
        { x: 660, y: 175 },
        { x: 830, y: 205 },
      ],
      { durationSeconds: 6.4 }
    ),
    route('p1', [{ x: 355, y: 80 }, { x: 385, y: 90 }], { startAt: 1.5, durationSeconds: 2.0 }),
    route('p2', [{ x: 645, y: 345 }, { x: 665, y: 315 }], { startAt: 3.4, durationSeconds: 2.0 }),
  ],
  puck: {
    from: 'f1',
    actions: [
      pass('f1', 'p1', { at: 1.6 }),
      pass('p1', 'f1', { at: 2.8 }),
      pass('f1', 'p2', { at: 4.1 }),
      pass('p2', 'f1', { at: 5.1 }),
      shot('f1', { at: 6.2 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 7.6,
});

// ----------------------------------------------------------------------------
// 2. Goalie Lateral Crease Tracking & Rebound Control
// ----------------------------------------------------------------------------

export const goalieLateralTracking: DrillTemplate = template({
  id: 'tpl-pro-goalie-tracking',
  title: 'Goalie Lateral Tracking & Rebound Control',
  summary:
    'Goalie-focused royal-road tracking drill. Two shooters work side-to-side passes across the slot forcing crisp T-pushes, square set position, and controlled corner rebounds.',
  categories: ['goalie', 'shooting', 'passing'],
  tags: ['goalie', 'tracking', 'rebound', 't-push', 'half-ice'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 10,
  goalieCount: 1,
  equipmentSummary: ['pucks', '1 net', '2 cones'],
  setupNotes: [
    'Two shooters start on opposite faceoff dots with a low feeder near the corner.',
    'Goalie begins squared to the high-left shooter at the top of the blue paint.',
  ],
  coachingPoints: [
    'Head turns first, hands lead the body, then explosive T-push across the crease.',
    'Arrive set before the shooter releases — never slide past the post.',
    'Direct rebounds cleanly into the corners away from the slot.',
  ],
  progressions: [
    'Add a third net-front player to hunt rebounds.',
    'Vary between quick one-timers and pump-fake holds.',
  ],
  actors: [
    skater('s1', 'home', '9', { x: 705, y: 105 }, 'LW'),
    skater('s2', 'home', '88', { x: 710, y: 320 }, 'RW'),
    skater('low', 'home', '19', { x: 882, y: 368 }, 'C'),
    awayGoalieRight,
  ],
  equipment: [
    gear('g-pucks', 'puck-pile', { x: 685, y: 78 }, { count: 15 }),
    gear('g-cone-1', 'cone', { x: 812, y: 145 }),
    gear('g-cone-2', 'cone', { x: 812, y: 280 }),
  ],
  routes: [
    route('s1', [{ x: 705, y: 105 }, { x: 765, y: 112 }, { x: 818, y: 138 }], { durationSeconds: 4.8 }),
    route('s2', [{ x: 710, y: 320 }, { x: 775, y: 312 }, { x: 822, y: 292 }], { startAt: 0.6, durationSeconds: 3.6 }),
    route('low', [{ x: 882, y: 368 }, { x: 878, y: 335 }, { x: 868, y: 295 }], { startAt: 1.6, durationSeconds: 3.2 }),
  ],
  puck: {
    from: 's1',
    actions: [
      pass('s1', 's2', { at: 1.4 }),
      pass('s2', 'low', { at: 2.8 }),
      pass('low', 's1', { at: 4.0 }),
      shot('s1', { at: 5.2 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 6.8,
});

// ----------------------------------------------------------------------------
// 3. D-to-D Reverse Breakout with Weak-Side Stretch Pass
// ----------------------------------------------------------------------------

export const dToDStretchBreakout: DrillTemplate = template({
  id: 'tpl-pro-d-to-d-stretch',
  title: 'D-to-D Reverse & Weak-Side Stretch',
  summary:
    'Modern transition breakout beating an aggressive forecheck. Defenseman reverses behind the net to draw F1, then the partner hits the weak-side winger streaking through neutral ice.',
  categories: ['breakout', 'transition', 'passing'],
  tags: ['breakout', 'd-to-d', 'stretch-pass', 'full-ice'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'full',
  durationMinutes: 12,
  equipmentSummary: ['pucks', '2 nets'],
  setupNotes: [
    '5-on-2 defensive zone breakout setup with F1 pressuring the retrieval defenseman.',
    'Weak-side winger times their cut across the far blue line.',
  ],
  coachingPoints: [
    'Retrieval D sells the strong-side wheel before snapping the reverse behind the net.',
    'Partner takes two hard strides out from the post to create a clean stretch lane.',
    'Weak-side winger stays onside and accelerates across the neutral zone.',
  ],
  actors: [
    skater('ld', 'home', '4', { x: 88, y: 115 }, 'D'),
    skater('rd', 'home', '6', { x: 105, y: 292 }, 'D'),
    skater('c', 'home', '11', { x: 235, y: 230 }, 'C'),
    skater('rw', 'home', '17', { x: 265, y: 365 }, 'RW'),
    skater('lw', 'home', '9', { x: 365, y: 108 }, 'LW'),
    skater('f1', 'away', '14', { x: 215, y: 135 }, 'F'),
    skater('d1', 'away', '2', { x: 590, y: 225 }, 'D'),
    homeGoalieLeft,
    awayGoalieRight,
  ],
  routes: [
    route('ld', [{ x: 88, y: 115 }, { x: 24, y: 165 }, { x: 24, y: 255 }], { durationSeconds: 2.0 }),
    route('rd', [{ x: 105, y: 292 }, { x: 145, y: 305 }, { x: 245, y: 280 }], { startAt: 1.0, durationSeconds: 3.0 }),
    route('c', [{ x: 235, y: 230 }, { x: 420, y: 255 }, { x: 740, y: 235 }, { x: 900, y: 224 }], { startAt: 0.8, durationSeconds: 4.8 }),
    route('rw', [{ x: 265, y: 365 }, { x: 375, y: 350 }, { x: 640, y: 315 }], { startAt: 1.8, durationSeconds: 4.8 }),
    route('lw', [{ x: 365, y: 108 }, { x: 590, y: 118 }, { x: 815, y: 148 }, { x: 875, y: 185 }], { startAt: 1.4, durationSeconds: 4.8 }),
    route('f1', [{ x: 215, y: 135 }, { x: 112, y: 125 }, { x: 108, y: 195 }], { durationSeconds: 3.4 }),
    route('d1', [{ x: 590, y: 225 }, { x: 715, y: 205 }, { x: 815, y: 205 }], { movement: 'backward', startAt: 2.2, durationSeconds: 4.5 }),
  ],
  puck: {
    from: 'ld',
    actions: [
      pass('ld', 'rd', { at: 1.5 }),
      pass('rd', 'lw', { at: 3.3 }),
      shot('lw', { at: 6.2 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 7.8,
});

// ----------------------------------------------------------------------------
// 4. High-Low Royal Road One-Timer Progression
// ----------------------------------------------------------------------------

export const highLowRoyalRoad: DrillTemplate = template({
  id: 'tpl-pro-royal-road-onetimer',
  title: 'High-Low Royal Road One-Timer',
  summary:
    'Offensive-zone deception play. Half-wall attacker draws coverage high, hits the goal-line playmaker, who snaps a royal-road seam pass to the weak-side one-timer.',
  categories: ['power-play', 'passing', 'shooting'],
  tags: ['royal-road', 'one-timer', 'o-zone', 'deception'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 10,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Set three forwards in an offensive umbrella/goal-line triangle against two defenders and goalie.',
  ],
  coachingPoints: [
    'Half-wall player threatens the shot first to pull defenders into the lane.',
    'Goal-line feeder steps off the post to open the seam across the royal road.',
    'Weak-side shooter reloads into quiet ice and leans into the one-timer.',
  ],
  actors: [
    skater('lw', 'home', '8', { x: 720, y: 88 }, 'LW'),
    skater('c', 'home', '19', { x: 895, y: 112 }, 'C'),
    skater('rw', 'home', '88', { x: 755, y: 332 }, 'RW'),
    skater('pk1', 'away', '2', { x: 770, y: 208 }, 'D'),
    skater('pk2', 'away', '5', { x: 815, y: 188 }, 'D'),
    awayGoalieRight,
  ],
  routes: [
    route('lw', [{ x: 720, y: 88 }, { x: 750, y: 98 }], { durationSeconds: 2.0 }),
    route('c', [{ x: 895, y: 112 }, { x: 892, y: 142 }, { x: 888, y: 162 }], { startAt: 1.0, durationSeconds: 2.8 }),
    route('rw', [{ x: 755, y: 332 }, { x: 805, y: 312 }, { x: 832, y: 298 }], { startAt: 1.5, durationSeconds: 3.4 }),
    route('pk1', [{ x: 770, y: 208 }, { x: 775, y: 202 }], { durationSeconds: 2.6 }),
    route('pk2', [{ x: 815, y: 188 }, { x: 812, y: 175 }], { startAt: 1.2, durationSeconds: 2.6 }),
  ],
  puck: {
    from: 'lw',
    actions: [
      pass('lw', 'c', { at: 1.5 }),
      pass('c', 'rw', { at: 3.2 }),
      shot('rw', { at: 4.7 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 6.4,
});

// ----------------------------------------------------------------------------
// 5. 3v3 Half-Ice Mini-Net Compete Game
// ----------------------------------------------------------------------------

export const threeVThreeMiniNetGame: DrillTemplate = template({
  id: 'tpl-pro-3v3-mininet-compete',
  title: '3v3 Half-Ice Mini-Net Compete',
  summary:
    'High-compete ADM small-area game inside the offensive zone. Red-line dividers keep play tight while two angled mini-nets reward quick puck movement, support triangles, and fast transitions.',
  categories: ['small-area-game', 'battle', 'passing', 'shooting'],
  tags: ['3v3', 'small-area', 'mini-nets', 'adm', 'station'],
  ageBands: ['u9', 'u11', 'u13', 'u15'],
  skillLevel: 'beginner',
  rinkArea: 'half',
  durationMinutes: 10,
  goalieCount: 0,
  equipmentSummary: ['pucks', '2 mini-nets', 'red-line dividers'],
  setupNotes: [
    'Divide the rink at center ice with bumper barriers.',
    'Place two mini-nets facing across the offensive zone for rapid 3v3 shifts.',
  ],
  coachingPoints: [
    'Always provide two close passing outlets in a triangle.',
    'Move immediately to open space after passing.',
    'Celebrate quick transitions from defense to offense.',
  ],
  actors: [
    skater('h1', 'home', '11', { x: 645, y: 135 }, 'C'),
    skater('h2', 'home', '9', { x: 735, y: 325 }, 'LW'),
    skater('h3', 'home', '17', { x: 830, y: 165 }, 'RW'),
    skater('a1', 'away', '4', { x: 635, y: 255 }, 'D'),
    skater('a2', 'away', '7', { x: 645, y: 345 }, 'F'),
    skater('a3', 'away', '12', { x: 855, y: 102 }, 'F'),
  ],
  equipment: [
    gear('div-1', 'barrier', { x: 500, y: 65 }, { size: { width: 70, height: 16 }, rotation: Math.PI / 2 }),
    gear('div-2', 'barrier', { x: 500, y: 165 }, { size: { width: 70, height: 16 }, rotation: Math.PI / 2 }),
    gear('div-3', 'barrier', { x: 500, y: 265 }, { size: { width: 70, height: 16 }, rotation: Math.PI / 2 }),
    gear('div-4', 'barrier', { x: 500, y: 365 }, { size: { width: 70, height: 16 }, rotation: Math.PI / 2 }),
    gear('mnet-1', 'mini-net', { x: 565, y: 212 }, { rotation: -Math.PI / 2 }),
    gear('mnet-2', 'mini-net', { x: 895, y: 212 }, { rotation: Math.PI / 2 }),
  ],
  routes: [
    route('h1', [{ x: 645, y: 135 }, { x: 690, y: 112 }, { x: 765, y: 120 }], { durationSeconds: 4.5 }),
    route('h2', [{ x: 735, y: 325 }, { x: 790, y: 328 }, { x: 845, y: 295 }], { durationSeconds: 4.8 }),
    route('h3', [{ x: 830, y: 165 }, { x: 855, y: 185 }, { x: 862, y: 205 }], { startAt: 1.0, durationSeconds: 3.6 }),
    route('a1', [{ x: 635, y: 255 }, { x: 665, y: 245 }, { x: 705, y: 235 }], { durationSeconds: 4.2 }),
    route('a2', [{ x: 645, y: 345 }, { x: 705, y: 352 }, { x: 765, y: 348 }], { durationSeconds: 4.5 }),
    route('a3', [{ x: 855, y: 102 }, { x: 865, y: 132 }, { x: 872, y: 158 }], { durationSeconds: 4.2 }),
  ],
  puck: {
    from: 'h1',
    actions: [
      pass('h1', 'h2', { at: 1.5 }),
      pass('h2', 'h3', { at: 3.2 }),
      shot('h3', { at: 4.7, target: { x: 895, y: 212 } }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 6.2,
});

// ----------------------------------------------------------------------------
// 6. 2-1-2 Aggressive Forecheck Turnover to Quick Shot
// ----------------------------------------------------------------------------

export const forecheck212Turnover: DrillTemplate = template({
  id: 'tpl-pro-212-forecheck-turnover',
  title: '2-1-2 Forecheck Turnover to Slot Shot',
  summary:
    'Hard rim dump triggers F1 angle and F2 corner pin, forcing a turnover straight to F3 waiting in the high slot for an immediate scoring chance.',
  categories: ['forecheck', 'battle', 'shooting'],
  tags: ['forecheck', '2-1-2', 'dump-and-chase', 'turnover'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 12,
  equipmentSummary: ['pucks', '1 net', '2 cones'],
  setupNotes: [
    'Forwards attack off the red line with a hard rim into the right corner.',
    'F1 takes away the behind-the-net escape; F2 pins the wall; F3 holds high slot.',
  ],
  coachingPoints: [
    'F1 approaches stick-on-puck to force the defender up the strong-side wall.',
    'F2 seals the boards and wins the loose puck cleanly.',
    'F3 stays above the circles ready to hammer the turnover feed.',
  ],
  actors: [
    skater('f1', 'home', '11', { x: 615, y: 255 }, 'C'),
    skater('f2', 'home', '17', { x: 625, y: 350 }, 'RW'),
    skater('f3', 'home', '9', { x: 610, y: 145 }, 'LW'),
    skater('d1', 'away', '4', { x: 845, y: 315 }, 'D'),
    skater('d2', 'away', '2', { x: 820, y: 135 }, 'D'),
    awayGoalieRight,
  ],
  equipment: [...coneLine('fc-cone', { x: 625, y: 80 }, { x: 625, y: 345 }, 2)],
  routes: [
    route('f1', [{ x: 615, y: 255 }, { x: 795, y: 295 }, { x: 882, y: 245 }], { durationSeconds: 4.8 }),
    route('f2', [{ x: 625, y: 350 }, { x: 785, y: 368 }, { x: 885, y: 360 }], { durationSeconds: 3.8 }),
    route('f3', [{ x: 610, y: 145 }, { x: 725, y: 185 }, { x: 795, y: 205 }], { durationSeconds: 4.8 }),
    route('d1', [{ x: 845, y: 315 }, { x: 912, y: 315 }], { durationSeconds: 3.4 }),
    route('d2', [{ x: 820, y: 135 }, { x: 858, y: 145 }], { durationSeconds: 4.0 }),
  ],
  puck: {
    from: 'f1',
    actions: [
      pass('f1', 'f2', { at: 1.4, passType: 'rim' }),
      pass('f2', 'f3', { at: 3.6 }),
      shot('f3', { at: 5.4 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 7.2,
});

// ----------------------------------------------------------------------------
// 7. Neutral Zone Hinge & Regroup 3v2
// ----------------------------------------------------------------------------

export const nzHingeRegroup: DrillTemplate = template({
  id: 'tpl-pro-nz-hinge-regroup',
  title: 'Neutral Zone Hinge & Regroup 3v2',
  summary:
    'Modern NHL transition regroup. Defensemen execute a crisp D-to-D hinge across the neutral zone while the center swings low with speed to trigger a 3-on-2 zone entry.',
  categories: ['transition', 'breakout', 'passing', 'rush'],
  tags: ['regroup', 'hinge', 'neutral-zone', '3v2', 'transition'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'full',
  durationMinutes: 12,
  equipmentSummary: ['pucks', '2 nets'],
  setupNotes: [
    'Defense pair holds the defensive blue line; three forwards curl back through neutral ice.',
    'Two away defenders defend the far blue line with tight neutral-zone gaps.',
  ],
  coachingPoints: [
    'D-to-D hinge shifts the forecheck laterally before hitting the swinging center.',
    'Center stays low and builds speed under the puck — never stand flat-footed.',
    'Wide winger hits the blue line in full stride and drives the net hard after passing.',
  ],
  progressions: [
    'Add an F1 forechecker pressuring the first defenseman.',
    'Have the defense pair follow up into the offensive zone as a late 4th wave.',
  ],
  actors: [
    skater('d1', 'home', '4', { x: 345, y: 318 }, 'D'),
    skater('d2', 'home', '2', { x: 322, y: 118 }, 'D'),
    skater('c', 'home', '19', { x: 465, y: 248 }, 'C'),
    skater('lw', 'home', '9', { x: 448, y: 88 }, 'LW'),
    skater('rw', 'home', '88', { x: 452, y: 342 }, 'RW'),
    skater('ad1', 'away', '5', { x: 675, y: 205 }, 'D'),
    skater('ad2', 'away', '7', { x: 685, y: 285 }, 'D'),
    awayGoalieRight,
  ],
  routes: [
    route('d1', [{ x: 345, y: 318 }, { x: 382, y: 314 }, { x: 445, y: 304 }], { durationSeconds: 3.4 }),
    route('d2', [{ x: 322, y: 118 }, { x: 358, y: 126 }, { x: 445, y: 138 }], { startAt: 0.4, durationSeconds: 3.6 }),
    route('c', [{ x: 465, y: 248 }, { x: 455, y: 182 }, { x: 625, y: 162 }, { x: 845, y: 210 }], { durationSeconds: 5.2 }),
    route('lw', [{ x: 448, y: 88 }, { x: 585, y: 82 }, { x: 785, y: 120 }, { x: 872, y: 174 }], { startAt: 0.8, durationSeconds: 4.5 }),
    route('rw', [{ x: 452, y: 342 }, { x: 595, y: 325 }, { x: 810, y: 265 }, { x: 896, y: 222 }], { startAt: 0.8, durationSeconds: 4.0 }),
    route('ad1', [{ x: 675, y: 205 }, { x: 765, y: 205 }, { x: 835, y: 196 }], { startAt: 1.6, durationSeconds: 3.6, movement: 'backward' }),
    route('ad2', [{ x: 685, y: 285 }, { x: 770, y: 272 }, { x: 842, y: 256 }], { startAt: 1.6, durationSeconds: 3.6, movement: 'backward' }),
  ],
  puck: {
    from: 'd1',
    actions: [
      pass('d1', 'd2', { at: 1.1 }),
      pass('d2', 'c', { at: 2.3 }),
      pass('c', 'lw', { at: 3.7 }),
      shot('lw', { at: 5.3 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 6.7,
});

// ----------------------------------------------------------------------------
// 8. 3-on-2 Middle Drive & High-Slot Trailer
// ----------------------------------------------------------------------------

export const threeOnTwoTrailerDrive: DrillTemplate = template({
  id: 'tpl-pro-3v2-trailer-drive',
  title: '3-on-2 Middle Drive & High-Slot Trailer',
  summary:
    'Classic NHL rush attack creating layered offense. Middle forward drives straight to the paint to push defenders deep while the wide carrier drops to the trailing high-slot shooter.',
  categories: ['rush', 'transition', 'shooting', 'passing'],
  tags: ['3v2', 'rush', 'trailer', 'middle-drive', 'high-slot'],
  ageBands: ['u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 10,
  equipmentSummary: ['pucks', '1 net', '2 cones'],
  setupNotes: [
    'Three forwards attack from center ice in wide lanes against two defenders.',
    'Middle forward commits hard to the net; weak-side forward holds as the high-slot trailer.',
  ],
  coachingPoints: [
    'Middle lane drive forces both defenders to collapse below the hash marks.',
    'Wide puck carrier delays a half-stride at the top of the circle to open the drop seam.',
    'Trailer arrives late with stick cocked in the high slot for an immediate release.',
  ],
  progressions: [
    'Add a backchecking F3 released 1 second late from the red line.',
    'Require the middle-drive forward to stay in front as a net-front screen.',
  ],
  actors: [
    skater('f1', 'home', '88', { x: 515, y: 322 }, 'RW'),
    skater('f2', 'home', '19', { x: 505, y: 210 }, 'C'),
    skater('f3', 'home', '9', { x: 475, y: 112 }, 'LW'),
    skater('d1', 'away', '4', { x: 695, y: 262 }, 'D'),
    skater('d2', 'away', '2', { x: 698, y: 162 }, 'D'),
    awayGoalieRight,
  ],
  equipment: [
    gear('tr-cone-1', 'cone', { x: 625, y: 78 }),
    gear('tr-cone-2', 'cone', { x: 625, y: 348 }),
  ],
  routes: [
    route('f1', [{ x: 515, y: 322 }, { x: 675, y: 332 }, { x: 792, y: 298 }, { x: 855, y: 245 }], { durationSeconds: 4.4 }),
    route('f2', [{ x: 505, y: 210 }, { x: 685, y: 196 }, { x: 835, y: 185 }], { durationSeconds: 4.2 }),
    route('f3', [{ x: 475, y: 112 }, { x: 605, y: 158 }, { x: 725, y: 212 }, { x: 785, y: 218 }], { durationSeconds: 4.5 }),
    route('d1', [{ x: 695, y: 262 }, { x: 785, y: 256 }, { x: 848, y: 246 }], { durationSeconds: 4.0, movement: 'backward' }),
    route('d2', [{ x: 698, y: 162 }, { x: 788, y: 168 }, { x: 855, y: 176 }], { durationSeconds: 4.0, movement: 'backward' }),
  ],
  puck: {
    from: 'f1',
    actions: [
      pass('f1', 'f3', { at: 2.6 }),
      shot('f3', { at: 4.1 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 5.5,
});

// ----------------------------------------------------------------------------
// 9. 1-on-1 Corner Escape & Net Drive
// ----------------------------------------------------------------------------

export const cornerEscapeBattle: DrillTemplate = template({
  id: 'tpl-pro-1v1-corner-escape',
  title: '1-on-1 Corner Escape & Net Drive',
  summary:
    'High-compete offensive corner protection drill. Attacker absorbs pressure on the boards, executes a sharp punch-turn escape into quiet ice, and drives the net for a finish.',
  categories: ['battle', 'puck-handling', 'skating', 'shooting'],
  tags: ['1v1', 'corner-battle', 'escape-turn', 'puck-protection', 'half-ice'],
  ageBands: ['u11', 'u13', 'u15', 'u18', 'adult'],
  skillLevel: 'developing',
  rinkArea: 'half',
  durationMinutes: 10,
  equipmentSummary: ['pucks', '1 net', '2 cones'],
  setupNotes: [
    'Place a puck pile near the bottom faceoff dot; attacker starts low with a defender shading inside.',
    'Run rapid 10-second battle reps alternating both corners so players train forehand and backhand escapes.',
  ],
  coachingPoints: [
    'Shoulder-check before touching the puck to read which side the defender over-commits.',
    'Drop hips low and protect the puck on the outside edge through the tight escape turn.',
    'Explode out of the turn with three crossovers straight toward the blue paint.',
  ],
  progressions: [
    'Add a high-wall support player for a quick give-and-go escape.',
    'Start from a coach rim into the corner to train live puck retrievals.',
  ],
  actors: [
    skater('f1', 'home', '17', { x: 850, y: 358 }, 'RW'),
    skater('d1', 'away', '6', { x: 802, y: 318 }, 'D'),
    awayGoalieRight,
  ],
  equipment: [
    gear('ce-pucks', 'puck-pile', { x: 755, y: 378 }, { count: 10 }),
    gear('ce-cone-1', 'cone', { x: 750, y: 270 }),
    gear('ce-cone-2', 'cone', { x: 750, y: 155 }),
  ],
  routes: [
    route(
      'f1',
      [
        { x: 850, y: 358 },
        { x: 902, y: 338 },
        { x: 878, y: 286 },
        { x: 816, y: 244 },
        { x: 842, y: 196 },
      ],
      { durationSeconds: 4.3 }
    ),
    route(
      'd1',
      [
        { x: 802, y: 318 },
        { x: 858, y: 326 },
        { x: 836, y: 280 },
        { x: 798, y: 240 },
        { x: 814, y: 204 },
      ],
      { durationSeconds: 4.3 }
    ),
  ],
  puck: {
    from: 'f1',
    actions: [shot('f1', { at: 4.0 })],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 5.4,
});

// ----------------------------------------------------------------------------
// 10. Power Play Bumper-to-Backdoor Tic-Tac-Toe
// ----------------------------------------------------------------------------

export const ppBumperBackdoor: DrillTemplate = template({
  id: 'tpl-pro-pp-bumper-backdoor',
  title: 'Power Play Bumper-to-Backdoor One-Timer',
  summary:
    'Elite 1-3-1 power play scoring sequence. Point quarterback shifts the penalty kill to the half wall, flashes the seam into the bumper, and snaps a one-touch backdoor finish.',
  categories: ['power-play', 'passing', 'shooting'],
  tags: ['power-play', '1-3-1', 'bumper', 'backdoor', 'one-timer'],
  ageBands: ['u15', 'u18', 'adult'],
  skillLevel: 'advanced',
  rinkArea: 'half',
  durationMinutes: 12,
  equipmentSummary: ['pucks', '1 net'],
  setupNotes: [
    'Arrange 5 power play attackers in a crisp 1-3-1 umbrella against a compact PK box.',
    'Bumper stays hidden in the quiet seam between the high and low killers.',
  ],
  coachingPoints: [
    'Point QB walks the blue line to pull the top killer before feeding the half wall.',
    'Bumper opens hips toward the backdoor post before the pass arrives for an instant one-touch.',
    'Backdoor shooter seals the far post and hammers the puck before the goalie can T-push across.',
  ],
  progressions: [
    'Let the bumper read the low killer — shoot if open, touch backdoor if the killer steps up.',
    'Mirror to the opposite half-wall flank to build dual-side threats.',
  ],
  actors: [
    skater('qb', 'home', '8', { x: 645, y: 212 }, 'D'),
    skater('flank', 'home', '91', { x: 730, y: 86 }, 'LW'),
    skater('bumper', 'home', '19', { x: 785, y: 215 }, 'C'),
    skater('backdoor', 'home', '88', { x: 852, y: 318 }, 'RW'),
    skater('netfront', 'home', '17', { x: 890, y: 158 }, 'F'),
    skater('pk1', 'away', '4', { x: 745, y: 182 }, 'D'),
    skater('pk2', 'away', '5', { x: 848, y: 212 }, 'D'),
    awayGoalieRight,
  ],
  routes: [
    route('qb', [{ x: 645, y: 212 }, { x: 655, y: 175 }], { durationSeconds: 2.0 }),
    route('flank', [{ x: 730, y: 86 }, { x: 758, y: 98 }], { startAt: 0.4, durationSeconds: 2.4 }),
    route('bumper', [{ x: 785, y: 215 }, { x: 804, y: 205 }], { startAt: 1.4, durationSeconds: 2.2 }),
    route('backdoor', [{ x: 852, y: 318 }, { x: 866, y: 292 }], { startAt: 2.4, durationSeconds: 2.2 }),
    route('netfront', [{ x: 890, y: 158 }, { x: 896, y: 188 }], { startAt: 2.0, durationSeconds: 2.6 }),
    route('pk1', [{ x: 745, y: 182 }, { x: 755, y: 168 }], { startAt: 0.6, durationSeconds: 2.2 }),
    route('pk2', [{ x: 848, y: 212 }, { x: 858, y: 202 }], { startAt: 1.6, durationSeconds: 2.2 }),
  ],
  puck: {
    from: 'qb',
    actions: [
      pass('qb', 'flank', { at: 1.1 }),
      pass('flank', 'bumper', { at: 2.3 }),
      pass('bumper', 'backdoor', { at: 3.5 }),
      shot('backdoor', { at: 4.6 }),
    ],
  },
  finishPolicy: 'finish-with-shot',
  durationSeconds: 6.0,
});

export const PRO_DRILL_TEMPLATES: DrillTemplate[] = [
  horseshoeWarmup,
  goalieLateralTracking,
  dToDStretchBreakout,
  highLowRoyalRoad,
  threeVThreeMiniNetGame,
  forecheck212Turnover,
  nzHingeRegroup,
  threeOnTwoTrailerDrive,
  cornerEscapeBattle,
  ppBumperBackdoor,
];
