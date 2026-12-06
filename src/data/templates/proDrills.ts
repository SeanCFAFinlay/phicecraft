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

export const PRO_DRILL_TEMPLATES: DrillTemplate[] = [
  horseshoeWarmup,
  goalieLateralTracking,
  dToDStretchBreakout,
  highLowRoyalRoad,
  threeVThreeMiniNetGame,
  forecheck212Turnover,
];
