// ============================================================================
// COACH ACADEMY — INTERACTIVE HOCKEY COACHING CURRICULUM
//
// Hands-on micro-lessons that TRAIN coaches directly inside PHormation:
// each module pairs core coaching principles with live, playable, looping
// hockey drills from the 78-drill catalogue plus a rink-scenario check.
// Progress persists locally on the device.
// ============================================================================

export interface CoachQuizQuestion {
  scenario: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface CoachAcademyModule {
  id: string;
  number: number;
  title: string;
  level: 'Foundation' | 'Development' | 'Tactical';
  durationMinutes: number;
  summary: string;
  keyPrinciples: string[];
  commonMistake: string;
  demoTemplateId: string;
  demoTitle: string;
  secondaryTemplateId: string;
  secondaryTitle: string;
  quiz: CoachQuizQuestion;
}

export const COACH_ACADEMY_MODULES: readonly CoachAcademyModule[] = [
  {
    id: 'mod-practice-tempo',
    number: 1,
    title: 'High-Tempo Practice Flow (Zero Standing Around)',
    level: 'Foundation',
    durationMinutes: 5,
    summary:
      'Design practices where players skate 70%+ of the ice time using opposite-corner waves, half-ice ADM stations, and 15-second whiteboard explanations.',
    keyPrinciples: [
      'Explain any drill in under 20 seconds: show 1 rep live, then coach while pucks are moving.',
      'Never run 15 skaters out of a single corner line — mirror waves from diagonal corners to double reps.',
      'Use small-area mini-net games at the end of stations to multiply puck touches 3× vs full-ice scrimmage.',
    ],
    commonMistake:
      'Drawing a complex 5-pass full-ice drill on the board for 4 minutes while 16 players get cold waiting for one rep every 90 seconds.',
    demoTemplateId: 'tpl-pro-horseshoe-warmup',
    demoTitle: 'Continuous-Flow Horseshoe Warmup',
    secondaryTemplateId: 'tpl-pro-3v3-mininet-compete',
    secondaryTitle: '3v3 Half-Ice Mini-Net Compete',
    quiz: {
      scenario: 'You have 16 U11 skaters on one sheet of ice and notice 12 kids standing still in line during a passing drill. What is the fastest fix?',
      options: [
        'Talk louder and tell the line to skate faster',
        'Split into opposite-corner simultaneous waves or two half-ice stations',
        'Cancel passing and skate laps around the rink',
      ],
      correctIndex: 1,
      explanation:
        'Simultaneous opposite-corner waves or half-ice stations immediately double or triple reps per player while keeping legs warm and attention locked in.',
    },
  },
  {
    id: 'mod-passing-support',
    number: 2,
    title: 'Teaching Crisp Passing & Support Triangles',
    level: 'Foundation',
    durationMinutes: 5,
    summary:
      'Move beyond stationary perimeter passing: train players to skate into passes, present early stick targets, and create moving support triangles.',
    keyPrinciples: [
      'A good pass starts with the receiver: stick on the ice, blade angled toward the passer, feet moving.',
      'Teach "pass and move" — the instant you release the puck, accelerate into a new passing lane.',
      'Always give the puck carrier two close support options (triangle) instead of stretching 80 feet away.',
    ],
    commonMistake:
      'Running stationary passing drills where players wait flat-footed for the puck, then wonder why passes miss at game speed.',
    demoTemplateId: 'tpl-four-dot-warm-up',
    demoTitle: 'Four-Dot Quick Warm-Up',
    secondaryTemplateId: 'tpl-top10-give-and-go',
    secondaryTitle: 'Give-and-Go to the Net',
    quiz: {
      scenario: 'During a give-and-go drill, your forwards keep firing passes behind their teammates’ skates. Which verbal cue fixes it fastest?',
      options: [
        '"Pass harder so it gets there faster!"',
        '"Stop skating before you ask for the puck!"',
        '"Lead their blade into open ice — pass to where they will be in two strides!"',
      ],
      correctIndex: 2,
      explanation:
        'Leading a moving target into stride builds game-speed reception and keeps the receiver’s momentum going toward the net.',
    },
  },
  {
    id: 'mod-breakouts',
    number: 3,
    title: 'Defensive-Zone Habits & Clean Breakouts',
    level: 'Development',
    durationMinutes: 6,
    summary:
      'Teach defensemen to shoulder-check before retrieval, use D-to-D reverses to beat F1 pressure, and connect with low center support.',
    keyPrinciples: [
      'Shoulder check TWICE before touching the puck: read F1’s angle before deciding Wheel, Reverse, or Quick-Up.',
      'Center stays below the puck as the "third defenseman", curling through the middle with speed.',
      'Strong-side winger seals the hash-mark wall with heels near the boards to see both the puck and pinching D.',
    ],
    commonMistake:
      'Letting wingers fly the zone early to the far blue line, stranding defensemen with zero short breakout outlets under forecheck pressure.',
    demoTemplateId: 'tpl-pro-d-to-d-stretch',
    demoTitle: 'D-to-D Reverse & Weak-Side Stretch',
    secondaryTemplateId: 'tpl-sys-dzone-coverage',
    secondaryTitle: 'D-Zone Coverage: Collapse & Exit',
    quiz: {
      scenario: 'An aggressive F1 forechecker sprints hard down the strong-side boards toward your retrieving defenseman behind the net. What is the highest-percentage breakout play?',
      options: [
        'Force a blind pass straight up the strong-side wall into F1',
        'Sell the strong-side wheel, then snap a D-to-D reverse behind the net to the open weak side',
        'Flip the puck blindly into the slot in front of your own goalie',
      ],
      correctIndex: 1,
      explanation:
        'Selling strong-side and reversing behind the net uses the cage as a natural pick, leaving F1 behind the play and opening clean ice on the weak side.',
    },
  },
  {
    id: 'mod-odd-man-rush',
    number: 4,
    title: 'Attacking & Defending Odd-Man Rushes (2v1 / 3v2)',
    level: 'Development',
    durationMinutes: 6,
    summary:
      'Teach attackers to fill all three lanes with a hard middle drive, while teaching defensemen tight gap control and pass-lane denial.',
    keyPrinciples: [
      'Middle-lane driver sprints straight to the far post to back defenders off and open the high slot.',
      'On a 2v1, the carrier attacks the defender’s inside triangle to freeze their feet before passing across the royal road.',
      'Lone defender protects the middle seam (take away the pass) and lets the goalie take the outside shooter.',
    ],
    commonMistake:
      'Two attackers skating in the exact same lane (making it easy for one defender to cover both) or firing low-percentage perimeter shots with a teammate open backdoor.',
    demoTemplateId: 'tpl-top10-regroup-3v2',
    demoTitle: 'Neutral-Zone Regroup & 3v2',
    secondaryTemplateId: 'tpl-play-3v2-rush-attack',
    secondaryTitle: '3-on-2 Rush: Mid-Lane Drive & Delay',
    quiz: {
      scenario: 'On a 3-on-2 entry, your puck carrier crosses the blue line wide on the left wing while both defenders hold a tight gap. What should the center do?',
      options: [
        'Stop at the blue line and call for a drop pass',
        'Drive hard through the middle lane straight to the net to push both defenders back',
        'Skate behind the puck carrier along the left boards',
      ],
      correctIndex: 1,
      explanation:
        'A hard middle-lane drive forces defenders to collapse toward the crease, opening the high-slot delay lane for the trailing third forward.',
    },
  },
  {
    id: 'mod-special-teams',
    number: 5,
    title: 'Special Teams That Score & Kill',
    level: 'Tactical',
    durationMinutes: 7,
    summary:
      'Run a crisp 1-3-1 umbrella power play built around seam movement and bumper reads, and coach an active penalty kill that pressures on triggers.',
    keyPrinciples: [
      'Power play beats a PK box by moving the puck faster than four killers can slide their feet.',
      'Bumper lives in the quiet pocket between all four killers — one-touch to the weak-side one-timer or quick snapshot.',
      'Penalty killers pressure ONLY on clear triggers: puck on the wall, bobble, or a carrier with their back turned.',
    ],
    commonMistake:
      'Power play players standing stationary around the perimeter trading slow passes while killers stay compact in the house.',
    demoTemplateId: 'tpl-play-131-power-play',
    demoTitle: '1-3-1 Power Play: Flank & Bumper Shot',
    secondaryTemplateId: 'tpl-sys-pk-diamond',
    secondaryTitle: 'Penalty Kill Diamond vs Umbrella',
    quiz: {
      scenario: 'Your 4-man penalty kill is defending a 1-3-1 power play. When should the strong-side killer aggressively pressure the puck?',
      options: [
        'Whenever the point QB has full control with head up at the center blue line',
        'On a clear trigger — a bobbled pass, a rim into the corner, or a flank player turning their back to the ice',
        'Never pressure — stand frozen in front of the crease for the entire 2 minutes',
      ],
      correctIndex: 1,
      explanation:
        'Coordinated trigger pressure forces rushed passes into sealed lanes without pulling the PK out of structure.',
    },
  },
  {
    id: 'mod-goalie-integration',
    number: 6,
    title: 'Developing Goalies Inside Team Practice',
    level: 'Tactical',
    durationMinutes: 5,
    summary:
      'Integrate goaltenders meaningfully into every practice so they build lateral T-pushes, screen tracking, and corner rebound control without fatigue.',
    keyPrinciples: [
      'Never rapid-fire shots every 2 seconds — give goalies a 4–5 second reset window to establish crease depth.',
      'Include royal-road lateral passes in shooting drills so keepers practice eyes-first T-pushes, not just straight shots.',
      'Reward controlled corner rebounds and net-front box-outs so goalies and defenders build real communication.',
    ],
    commonMistake:
      'Running 20-minute breakaway lines that tire out goalies with zero defensive reads or realistic rebound recovery.',
    demoTemplateId: 'tpl-pro-goalie-tracking',
    demoTitle: 'Goalie Lateral Tracking & Rebound Control',
    secondaryTemplateId: 'tpl-top10-low-high-point-shot',
    secondaryTitle: 'Low-to-High Point Shot',
    quiz: {
      scenario: 'During a cross-ice one-timer drill, your goalie keeps sliding completely past the far post and leaving an open net. What coaching cue corrects it?',
      options: [
        '"Push even harder with both skates!"',
        '"Stay deep on the goal line and never come out of the paint!"',
        '"Turn your eyes and head to the shooter FIRST, then square T-push and plant your lead skate to stop set!"',
      ],
      correctIndex: 2,
      explanation:
        'Eyes-first tracking gives the goalie a clean target angle so they brake on their lead edge square to the shooter instead of over-sliding.',
    },
  },
];

const ACADEMY_STORAGE_KEY = 'phormation_coach_academy_v1';

export interface CoachAcademyProgress {
  completedModuleIds: string[];
  answeredQuizByModule: Record<string, number>;
}

export function loadAcademyProgress(): CoachAcademyProgress {
  try {
    const raw = localStorage.getItem(ACADEMY_STORAGE_KEY);
    if (!raw) return { completedModuleIds: [], answeredQuizByModule: {} };
    const parsed = JSON.parse(raw) as Partial<CoachAcademyProgress>;
    return {
      completedModuleIds: Array.isArray(parsed.completedModuleIds) ? parsed.completedModuleIds : [],
      answeredQuizByModule:
        parsed.answeredQuizByModule && typeof parsed.answeredQuizByModule === 'object'
          ? parsed.answeredQuizByModule
          : {},
    };
  } catch {
    return { completedModuleIds: [], answeredQuizByModule: {} };
  }
}

export function saveAcademyProgress(progress: CoachAcademyProgress): void {
  try {
    localStorage.setItem(ACADEMY_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    /* ignore storage quota errors */
  }
}

export function recordAcademyQuizAnswer(
  current: CoachAcademyProgress,
  moduleId: string,
  chosenIndex: number
): { progress: CoachAcademyProgress; isCorrect: boolean } {
  const mod = COACH_ACADEMY_MODULES.find(m => m.id === moduleId);
  const isCorrect = mod ? mod.quiz.correctIndex === chosenIndex : false;
  const completedSet = new Set(current.completedModuleIds);
  if (isCorrect) completedSet.add(moduleId);

  const next: CoachAcademyProgress = {
    completedModuleIds: [...completedSet],
    answeredQuizByModule: {
      ...current.answeredQuizByModule,
      [moduleId]: chosenIndex,
    },
  };
  saveAcademyProgress(next);
  return { progress: next, isCorrect };
}
