// ============================================================================
// INTELLIGENT COACH MENTOR ENGINE
//
// Fast, 100%-offline hockey coaching advisor grounded in the LIVE drill on
// the rink (compiled simulation + drill story + efficiency grade + validation).
//
// Gives any coach — from first-year youth volunteer to travel/junior head coach:
//   1. A 15-second on-ice whiteboard script tailored to the team's age group
//   2. A concrete line-management & wave-interval plan so nobody stands still
//   3. "If you see X -> Say Y" live verbal correction cards
//   4. 1-tap executable drill upgrades (polish, defender, 2nd wave, half-ice, loop)
//   5. Interactive Ask-Coach Q&A answering real on-ice coaching questions
//   6. Smart next-drill progression recommendations from the 78-drill catalogue
// ============================================================================

import type { Drill, PlaybackPace } from '@/core/types';
import { getCachedDrillIntelligence } from '@/components/intelligence/intelligenceCache';
import { buildDrillStory } from './drillStory';
import { DRILL_TEMPLATES } from '@/data/templates/registry';
import { recommendDrills } from '@/domain/recommendation/recommendationEngine';
import type { AgeBand, DrillCategory, SkillLevel } from '@/domain/v3/types';

export type MentorActionKind =
  | 'polish'
  | 'add-defender'
  | 'second-wave'
  | 'half-ice'
  | 'loop-play'
  | 'pace-u9'
  | 'pace-u13'
  | 'pace-u18';

export interface MentorQuickAction {
  kind: MentorActionKind;
  label: string;
  reason: string;
}

export interface IfThenCue {
  ifYouSee: string;
  sayThis: string;
  why: string;
}

export interface ProgressionPick {
  templateId: string;
  title: string;
  stage: 'Warm-Up' | 'Skill Progression' | 'Game Compete';
  summary: string;
  durationMinutes: number;
  why: string;
}

export interface CoachBriefing {
  ageLabel: string;
  headline: string;
  whiteboardScript: string[];
  lineManagement: {
    recommendedWhistleSeconds: number;
    estimatedRepsPer8Min: number;
    activityGrade: string;
    flowPlan: string;
  };
  ifThenCues: IfThenCue[];
  quickActions: MentorQuickAction[];
  nextDrills: ProgressionPick[];
}

export interface MentorAnswer {
  question: string;
  answer: string;
  keyTakeaways: string[];
  suggestedActions: MentorQuickAction[];
  suggestedDrills: ProgressionPick[];
}

export const MENTOR_SAMPLE_QUESTIONS: string[] = [
  'How do I stop players standing around in line?',
  'My players keep missing passes on this drill',
  'How do I make this harder with more game pressure?',
  'How should I adapt this for U9 / U11 players?',
  'What should my goalie focus on during this drill?',
  'What drill should we run next in practice?',
];

const AGE_LABELS: Record<PlaybackPace, string> = {
  u7: 'U7 · Cross-Ice ADM',
  u9: 'U9 · Half-Ice Station',
  u11: 'U11 · Moving Targets',
  u13: 'U13 · Game Habits',
  u15: 'U15 · High Tempo',
  u18: 'U18 · Pro Structure',
  adult: 'Adult · Smart Spacing',
};

function ageBandFromPace(pace: PlaybackPace): AgeBand {
  return pace;
}

function skillFromPace(pace: PlaybackPace): SkillLevel {
  if (pace === 'u7' || pace === 'u9') return 'beginner';
  if (pace === 'u11' || pace === 'u13') return 'developing';
  return 'advanced';
}

function inferCategories(drill: Drill): DrillCategory[] {
  const name = `${drill.name} ${drill.settings?.coaching?.objective ?? ''}`.toLowerCase();
  const cats: DrillCategory[] = [];
  if (/breakout|exit|d-to-d|reverse/.test(name)) cats.push('breakout');
  if (/power play|1-3-1|umbrella|pp\b/.test(name)) cats.push('power-play');
  if (/penalty kill|pk\b|box|diamond/.test(name)) cats.push('penalty-kill');
  if (/forecheck|trap|dump/.test(name)) cats.push('forecheck');
  if (/rush|2v1|3v2|2-on-1|3-on-2|transition/.test(name)) cats.push('rush', 'transition');
  if (/goalie|crease|tracking|rebound/.test(name)) cats.push('goalie');
  if (/3v3|2v2|battle|small|mini-net|compete/.test(name)) cats.push('small-area-game', 'battle');
  if (/cycle|corner|wall/.test(name)) cats.push('puck-handling', 'passing');
  if (cats.length === 0) {
    const passes = drill.events.filter(e => e.type === 'pass').length;
    const shots = drill.events.filter(e => e.type === 'shot').length;
    if (passes > 0) cats.push('passing');
    if (shots > 0) cats.push('shooting');
    if (cats.length === 0) cats.push('skating', 'warm-up');
  }
  return [...new Set(cats)];
}

function pickProgressions(drill: Drill, pace: PlaybackPace): ProgressionPick[] {
  const docs = DRILL_TEMPLATES.map(t => t.document).filter(
    d => d.metadata.title.toLowerCase() !== drill.name.toLowerCase()
  );
  const ageBand = ageBandFromPace(pace);
  const skillLevel = skillFromPace(pace);
  const inferred = inferCategories(drill);
  const goalieCount = drill.players.filter(p => p.role === 'G').length;

  const picks: ProgressionPick[] = [];
  const used = new Set<string>();

  const pickOne = (
    stage: ProgressionPick['stage'],
    categories: DrillCategory[],
    why: string
  ) => {
    const recs = recommendDrills(
      docs.filter(d => !used.has(d.id)),
      { ageBand, skillLevel, categories, goalieCount: goalieCount > 0 ? goalieCount : undefined },
      4
    );
    const chosen = recs[0]?.drill;
    if (!chosen) return;
    used.add(chosen.id);
    picks.push({
      templateId: chosen.id,
      title: chosen.metadata.title,
      stage,
      summary: chosen.metadata.summary,
      durationMinutes: chosen.metadata.durationMinutes,
      why,
    });
  };

  pickOne('Warm-Up', ['warm-up', 'passing', 'skating'], 'Builds high-touch flow and skating edges before teaching details.');
  pickOne('Skill Progression', inferred, 'Directly layers game timing onto the habits taught in this drill.');
  pickOne('Game Compete', ['small-area-game', 'battle', 'rush'], 'Tests the same reads under real live compete and body pressure.');

  return picks;
}

/**
 * Generates an intelligent, drill-grounded coaching briefing for the current rink.
 */
export function buildCoachBriefing(
  drill: Drill,
  revision = 0,
  overridePace?: PlaybackPace
): CoachBriefing {
  const pace: PlaybackPace = overridePace ?? drill.settings?.pace ?? 'u13';
  const intel = getCachedDrillIntelligence(drill, revision);
  const story = buildDrillStory(drill);

  const skaters = drill.players.filter(p => p.role !== 'G');
  const goalies = drill.players.filter(p => p.role === 'G');
  const homeSkaters = skaters.filter(p => p.team === 'home');
  const awaySkaters = skaters.filter(p => p.team === 'away');
  const passes = drill.events.filter(e => e.type === 'pass');
  const shots = drill.events.filter(e => e.type === 'shot');
  const movingCount = new Set(drill.skatePaths.filter(p => p.points.length >= 2).map(p => p.ownerId)).size;
  const dur = Math.max(3, Math.round(intel.durationSeconds));

  // 1. 15-second on-ice whiteboard script tailored to age band
  const objective = drill.settings?.coaching?.objective?.trim();
  const focusLine =
    objective ||
    (passes.length >= 2 && shots.length > 0
      ? `Move the puck crisp tape-to-tape (${passes.length} passes) and attack the net in stride.`
      : passes.length > 0
        ? `Keep feet moving and deliver flat, firm passes (${passes.length} pass sequence).`
        : shots.length > 0
          ? 'Drive with speed, protect the puck, and release in stride.'
          : 'Skate every route at full game speed — zero gliding into turns.');

  const ageTone =
    pace === 'u7' || pace === 'u9'
      ? 'Keep it simple: demonstrate ONCE in 15 seconds, then get pucks moving right away.'
      : pace === 'u11' || pace === 'u13'
        ? 'Call out TWO habits before the first whistle — let players make mistakes and coach on the fly.'
        : 'Demand game-speed execution on rep one: shoulder checks, loud communication, and stop at the net.';

  const whiteboardScript: string[] = [
    `"Gather in — we're running ${drill.name || 'this drill'} (${skaters.length} skaters${goalies.length ? `, ${goalies.length} goalie${goalies.length > 1 ? 's' : ''}` : ''})."`,
    `"Main focus: ${focusLine}"`,
    story.steps.length > 0
      ? `"Sequence: ${story.steps
          .slice(0, 3)
          .map(s => s.title)
          .join(' → ')}."`
      : '"Draw 1–2 skating routes and a pass before explaining so players can picture their exact lane."',
    `"Coaching note (${AGE_LABELS[pace]}): ${ageTone}"`,
  ];

  // 2. Ice-flow & line-management calculation
  const recommendedWhistleSeconds = Math.max(4, Math.min(12, Math.round(dur * 0.85)));
  const wavesPer8Min = Math.round((8 * 60) / Math.max(5, recommendedWhistleSeconds + 2));
  const playersPerGroup = Math.max(1, homeSkaters.length);
  const squadEstimate = 15;
  const estimatedRepsPer8Min = Math.max(3, Math.round((wavesPer8Min * playersPerGroup) / squadEstimate));

  const flowPlan =
    intel.efficiency.grade === 'A' || intel.efficiency.grade === 'B'
      ? `Great flow (Grade ${intel.efficiency.grade}). Launch the next wave every ~${recommendedWhistleSeconds}s as the previous group clears the slot — keeps ~${estimatedRepsPer8Min} reps per skater in 8 minutes.`
      : `Activity Grade is ${intel.efficiency.grade} — reduce standing in line by running simultaneous waves from opposite corners or splitting into a half-ice station. Blow the whistle every ${recommendedWhistleSeconds}s.`;

  // 3. "If you see X -> Say Y" live verbal cues
  const ifThenCues: IfThenCue[] = [];
  if (passes.length > 0) {
    ifThenCues.push({
      ifYouSee: 'Passes bouncing off skates or landing behind the receiver',
      sayThis: '"Show your blade early and pass to where they are going — not where they were!"',
      why: 'Moving catches require early stick presentation and leading the receiver into stride.',
    });
  }
  if (movingCount < skaters.length && skaters.length >= 3) {
    ifThenCues.push({
      ifYouSee: 'Off-puck players standing still watching the carrier',
      sayThis: '"Move your feet the second the puck moves — give the carrier two moving options!"',
      why: 'Static support lets defenders cover two players at once.',
    });
  }
  if (awaySkaters.length > 0) {
    ifThenCues.push({
      ifYouSee: 'Attackers drifting wide or defenders backing into their own goalie',
      sayThis: '"Attack the middle triangle / Defenders hold a 1.5-stick gap at the blue line!"',
      why: 'Proper gap control forces real game decisions from both offense and defense.',
    });
  } else {
    ifThenCues.push({
      ifYouSee: 'Players cruising at 60% speed because there is no opponent',
      sayThis: '"Game speed through the turn — next round we add a live defender!"',
      why: 'Uncontested reps build bad habits unless tempo stays high or pressure is layered in.',
    });
  }
  if (shots.length > 0) {
    ifThenCues.push({
      ifYouSee: 'Shooters peeling off to the corner immediately after shooting',
      sayThis: '"Shoot in stride and stop at the blue paint for the rebound!"',
      why: 'Over 40% of youth and junior goals come on second-chance net-front plays.',
    });
  }
  if (goalies.length > 0) {
    ifThenCues.push({
      ifYouSee: 'Goalie sliding past the post or dropping early on cross-ice passes',
      sayThis: '"Eyes first, head turns, crisp T-push — arrive set before the shooter releases!"',
      why: 'Tracking with eyes before pushing eliminates over-sliding and opens clean rebound control.',
    });
  }
  if (ifThenCues.length < 3) {
    ifThenCues.push({
      ifYouSee: 'Players slowing down before starting their route',
      sayThis: '"Three hard crossover starts out of the gate — bend the knees, chest up!"',
      why: 'First-three-stride acceleration separates players in every zone.',
    });
  }

  // 4. Smart 1-tap executable drill actions
  const quickActions: MentorQuickAction[] = [];
  if (intel.report.issues.length > 0) {
    quickActions.push({
      kind: 'polish',
      label: `Auto-fix ${intel.report.issues.length} play check issue${intel.report.issues.length === 1 ? '' : 's'}`,
      reason: 'Syncs pass timing to receiver stride and resolves lane/spacing warnings.',
    });
  }
  if (awaySkaters.length === 0 && skaters.length >= 2) {
    quickActions.push({
      kind: 'add-defender',
      label: 'Add active defender pressure',
      reason: 'Turns a zero-pressure drill into a real game-read progression.',
    });
  }
  if (skaters.length <= 5 && drill.skatePaths.length > 0) {
    quickActions.push({
      kind: 'second-wave',
      label: 'Add mirrored 2nd wave (2× reps)',
      reason: 'Cuts line waiting in half by running simultaneous opposing waves.',
    });
  }
  if (pace === 'u7' || pace === 'u9' || pace === 'u11') {
    quickActions.push({
      kind: 'half-ice',
      label: 'Convert to half-ice ADM station',
      reason: 'Compresses spacing to increase puck touches and fit shared-ice stations.',
    });
  }
  quickActions.push({
    kind: 'loop-play',
    label: 'Loop continuously on rink',
    reason: 'Runs the drill non-stop on a tablet or screen while you coach.',
  });

  return {
    ageLabel: AGE_LABELS[pace],
    headline:
      intel.report.issues.length === 0
        ? `Rink-ready · Activity Grade ${intel.efficiency.grade} · ${dur}s loop`
        : `${intel.report.issues.length} timing/spacing note${intel.report.issues.length === 1 ? '' : 's'} · Activity Grade ${intel.efficiency.grade}`,
    whiteboardScript,
    lineManagement: {
      recommendedWhistleSeconds,
      estimatedRepsPer8Min,
      activityGrade: intel.efficiency.grade,
      flowPlan,
    },
    ifThenCues: ifThenCues.slice(0, 4),
    quickActions: quickActions.slice(0, 5),
    nextDrills: pickProgressions(drill, pace),
  };
}

/**
 * Answers a coach's free-form hockey coaching question grounded in the live drill.
 */
export function askCoachMentor(
  question: string,
  drill: Drill,
  revision = 0,
  pace?: PlaybackPace
): MentorAnswer {
  const clean = question.trim();
  const lower = clean.toLowerCase();
  const briefing = buildCoachBriefing(drill, revision, pace);
  const skaters = drill.players.filter(p => p.role !== 'G');
  const passes = drill.events.filter(e => e.type === 'pass').length;
  const defenders = skaters.filter(p => p.team === 'away').length;

  // 1. Goalie coaching (checked early so "goalie lateral passes" / "goalie rebound" always hits goalie advice)
  if (/goalie|keeper|netmind|crease|save|rebound|screen|t-push/.test(lower)) {
    return {
      question: clean,
      answer: `Never treat your goalie as a shooting target! Give them ONE specific habit during "${drill.name || 'this drill'}": square depth on the initial threat, eyes-first T-push on lateral passes, and directing every rebound cleanly into the corner away from the slot.`,
      keyTakeaways: [
        'Space shots at least 4–5 seconds apart so the goalie can reset cleanly to the top of the crease.',
        'Cue "Eyes → Head → Hands → Push" on cross-ice royal-road passes.',
        'Reward controlled corner rebounds and glove freezes just like big saves.',
      ],
      suggestedActions: [
        { kind: 'loop-play', label: 'Loop drill at 0.5× for goalie reads', reason: 'Let the keeper track shot release angles.' },
      ],
      suggestedDrills: [
        {
          templateId: 'tpl-pro-goalie-tracking',
          title: 'Goalie Lateral Tracking & Rebound Control',
          stage: 'Skill Progression',
          summary: 'Royal-road lateral tracking forcing crisp T-pushes and corner rebounds.',
          durationMinutes: 10,
          why: 'Dedicated crease tracking drill built specifically for goalie development.',
        },
        ...briefing.nextDrills.slice(0, 1),
      ],
    };
  }

  // 2. Line waiting / tempo / standing still
  if (/line|stand|wait|tempo|flow|busy|rep|station|slow/.test(lower)) {
    return {
      question: clean,
      answer: `For "${drill.name || 'this drill'}", keep wait time under 25 seconds by launching a fresh wave every ~${briefing.lineManagement.recommendedWhistleSeconds}s instead of waiting for the previous shot to finish. Split into two opposite-corner waves or a half-ice ADM station to double puck touches.`,
      keyTakeaways: [
        'Use a 2nd simultaneous wave from opposite corners so players skate every 15–20 seconds.',
        'Limit whiteboard explanations to 15 seconds — demo once and correct on the fly.',
        'Target a 3:1 movement-to-rest ratio; if a line exceeds 4 players, add a second station.',
      ],
      suggestedActions: [
        { kind: 'second-wave', label: 'Add mirrored 2nd wave', reason: 'Doubles live reps immediately.' },
        { kind: 'half-ice', label: 'Convert to half-ice station', reason: 'Fits 2–3 stations on one sheet.' },
        { kind: 'loop-play', label: 'Loop drill on rink', reason: 'Show players continuous wave timing.' },
      ],
      suggestedDrills: briefing.nextDrills.slice(0, 2),
    };
  }

  // 2. Passing accuracy / missed passes / timing
  if (/pass|miss|tape|catch|timing|bobble|receiv/.test(lower)) {
    return {
      question: clean,
      answer: `This drill currently has ${passes} pass${passes === 1 ? '' : 'es'}. Most youth passing breakdowns happen because receivers stop skating or passers look down at the puck. Cue receivers to present their blade early across their body and run Auto-Sync so every pass meets the skater in stride.`,
      keyTakeaways: [
        'Require players to call out their teammate’s name BEFORE the pass is released.',
        'Cushion the puck with soft top-hand wrists — never stab at a hard pass.',
        'Shorten pass distances for U9/U11 (under 45 ft) and step into the pass with weight transfer.',
      ],
      suggestedActions: [
        { kind: 'polish', label: 'Auto-sync pass timing', reason: 'Aligns every pass arrival to the receiver’s blade.' },
        { kind: 'pace-u13', label: 'Set U13 balanced tempo', reason: 'Gives skaters realistic catch windows.' },
      ],
      suggestedDrills: briefing.nextDrills.filter(d => d.stage !== 'Game Compete').slice(0, 2),
    };
  }

  // 3. Harder / progression / pressure / defender / compete
  if (/hard|pressure|defend|compete|progress|game|challeng|2v1|3v2/.test(lower)) {
    return {
      question: clean,
      answer:
        defenders === 0
          ? `"${drill.name || 'This drill'}" currently runs uncontested (0 defenders). Layer game realism in three steps: (1) add a passive stick-only defender, (2) add a live angling defender who can clear turnovers, (3) keep score first-to-5 goals so compete jumps immediately.`
          : `You already have ${defenders} defender${defenders === 1 ? '' : 's'} on the ice. Raise the challenge by adding a backchecker released 1 second late, requiring a one-touch pass across the royal road, or keeping a 2-minute shift score.`,
      keyTakeaways: [
        'Progress from 0 pressure → angled stick pressure → live compete within the same 10-minute block.',
        'Add a consequence (push-ups or quick lap) for offside entries or missed nets to sharpen focus.',
        'Switch wings halfway through so players work both forehand and backhand sides.',
      ],
      suggestedActions: [
        { kind: 'add-defender', label: 'Add active defender pressure', reason: 'Forces real heads-up reads.' },
        { kind: 'pace-u18', label: 'Boost to U18 pro tempo', reason: 'Simulates game-speed timing.' },
      ],
      suggestedDrills: briefing.nextDrills.filter(d => d.stage !== 'Warm-Up').slice(0, 2),
    };
  }

  // 4. Younger age groups / U7 / U9 / U11 / ADM
  if (/u7|u9|u11|young|beginner|kid|adm|simplif/.test(lower)) {
    return {
      question: clean,
      answer: `For U7–U11 players, simplify "${drill.name || 'this drill'}" into a half-ice or cross-ice station with short passes (20–40 ft), clear cone landmarks, and one simple verbal cue ("knees bent, stick on ice"). Avoid long lectures — run 45-second stations and rotate.`,
      keyTakeaways: [
        'Use cones or tires as visual turning cues instead of abstract zone lines.',
        'Keep passes short and flat — no long stretch passes across two lines for U9.',
        'End every station with a mini-net finish or tag game so kids love practice.',
      ],
      suggestedActions: [
        { kind: 'half-ice', label: 'Convert to half-ice ADM station', reason: 'Right-sizes ice for youth skaters.' },
        { kind: 'pace-u9', label: 'Set U9 station pace', reason: 'Adjusts skating speed and pass limits.' },
      ],
      suggestedDrills: briefing.nextDrills.slice(0, 2),
    };
  }

  // 6. Next drill / practice planning / default intelligent coaching guidance
  return {
    question: clean,
    answer: `Right now "${drill.name || 'this drill'}" grades ${briefing.lineManagement.activityGrade} with ${skaters.length} skaters and ${passes} pass${passes === 1 ? '' : 'es'}. Run it for 8–10 minutes on a ~${briefing.lineManagement.recommendedWhistleSeconds}s wave whistle, then transition straight into one of the progression drills below so players apply the exact same habit in live competition.`,
    keyTakeaways: [
      briefing.whiteboardScript[1].replace(/^"|"$/g, ''),
      briefing.ifThenCues[0]?.sayThis.replace(/^"|"$/g, '') ?? 'Keep feet moving through every touch.',
      'Follow a structured skill drill with a small-area compete game that rewards the exact same habit.',
    ],
    suggestedActions: briefing.quickActions.slice(0, 3),
    suggestedDrills: briefing.nextDrills,
  };
}
