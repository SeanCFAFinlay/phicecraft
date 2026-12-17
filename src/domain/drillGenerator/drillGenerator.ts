// ============================================================================
// NATURAL-LANGUAGE PROMPT-TO-DRILL GENERATOR
//
// Deterministic, offline hockey drill synthesizer. Turns plain-English coach
// requests like:
//   - "2-on-1 breakout from the D-zone corner, rim pass, cross-crease one-timer"
//   - "U11 half-ice 3v3 battle with mini-nets"
//   - "Continuous flow horseshoe passing warmup with cones"
//   - "1-3-1 power play bumper one-timer on the left side"
//   - "Goalie lateral crease tracking and rebound control"
// into a complete, animated, timing-synced `Drill` ready to play in 2D or 3D.
// ============================================================================

import type { Drill, EquipmentItem, PlaybackPace } from '@/core/types';
import { generateId } from '@/utils/id';
import { DRILL_TEMPLATES } from '@/data/templates/registry';
import { projectToV2 } from '@/domain/v3/projectToV2';
import { polishDrill } from '@/engine/drillPolish';
import {
  TACTICAL_STAMPS,
  addContinuousSecondWave,
  addDefenderPressure,
  convertToHalfIceStation,
  mirrorDrillWings,
  scaleDrillTempo,
  type TacticalStampId,
} from '@/engine/drillVariations';

export interface GeneratedDrillResult {
  drill: Drill;
  summary: string;
  detectedTags: string[];
  matchedArchetype: string;
}

export interface PromptExample {
  label: string;
  prompt: string;
}

export const DRILL_PROMPT_EXAMPLES: PromptExample[] = [
  {
    label: '2v1 Royal Road Rush',
    prompt: 'U15 2-on-1 rush from neutral ice with wide speed and cross-crease one-timer',
  },
  {
    label: 'D-to-D Stretch Breakout',
    prompt: 'D-to-D reverse breakout behind the net with weak-side stretch pass and shot',
  },
  {
    label: 'U11 3v3 Mini-Net Battle',
    prompt: 'U11 half-ice 3v3 small area compete game with mini-nets',
  },
  {
    label: 'Horseshoe Warmup',
    prompt: 'Continuous flow horseshoe passing warmup with cones and puck piles',
  },
  {
    label: '1-3-1 PP Bumper',
    prompt: '1-3-1 power play flank seam pass to bumper one-timer with screen',
  },
  {
    label: 'Goalie Crease Tracking',
    prompt: 'Goalie lateral crease tracking and rebound control drill',
  },
  {
    label: '2-1-2 Forecheck Turnover',
    prompt: '2-1-2 aggressive forecheck rim dump turnover to high slot shot',
  },
  {
    label: 'NZ Hinge & Regroup 3v2',
    prompt: 'U15 neutral zone D-to-D hinge regroup into 3-on-2 zone entry',
  },
  {
    label: '3v2 High-Slot Trailer',
    prompt: '3-on-2 middle lane drive with drop pass to high-slot trailer one-timer',
  },
  {
    label: '1v1 Corner Escape',
    prompt: '1-on-1 corner battle escape turn and net drive with cones',
  },
  {
    label: 'PP Bumper Backdoor',
    prompt: '1-3-1 power play bumper to backdoor tic-tac-toe one-timer',
  },
];

interface ParsedIntent {
  archetypeKey: string;
  ageBand: PlaybackPace | null;
  mirrorWings: boolean;
  addPressure: boolean;
  halfIce: boolean;
  continuousLoop: boolean;
  secondWave: boolean;
  noGoalie: boolean;
  addCones: boolean;
  addTires: boolean;
  addMiniNets: boolean;
  addPuckPile: boolean;
  emphasizeRebound: boolean;
  emphasizeOneTimer: boolean;
  emphasizeScreen: boolean;
  emphasizeSaucer: boolean;
  emphasizeRim: boolean;
  customTitle: string;
  tags: string[];
}

function detectAgeBand(lower: string): PlaybackPace | null {
  const m = lower.match(/\bu\s?-?(7|8|9|10|11|12|13|14|15|16|17|18)\b/);
  if (m) {
    const n = Number(m[1]);
    if (n <= 8) return 'u7';
    if (n <= 10) return 'u9';
    if (n <= 12) return 'u11';
    if (n <= 14) return 'u13';
    if (n <= 16) return 'u15';
    return 'u18';
  }
  if (/\b(adult|senior|beer league|pro|nhl|junior)\b/.test(lower)) return 'adult';
  return null;
}

interface ArchetypeRule {
  key: string;
  label: string;
  patterns: RegExp[];
  weight?: number;
}

const ARCHETYPE_RULES: ArchetypeRule[] = [
  {
    key: 'tpl-pro-horseshoe-warmup',
    label: 'Continuous-Flow Horseshoe Warmup',
    patterns: [/horseshoe/, /continuous.?flow/, /warm.?up.*pass/, /full.?ice.*warm.?up/],
    weight: 4,
  },
  {
    key: 'tpl-pro-goalie-tracking',
    label: 'Goalie Lateral Tracking',
    patterns: [/goalie/, /goaltend/, /crease.*track/, /t.?push/, /rebound control/],
    weight: 4,
  },
  {
    key: 'tpl-pro-3v3-mininet-compete',
    label: '3v3 Half-Ice Mini-Net Compete',
    patterns: [/3.?v.?3/, /mini.?net/, /small.?area/, /cross.?ice.*battle/, /compete game/],
    weight: 4,
  },
  {
    key: 'tpl-pro-d-to-d-stretch',
    label: 'D-to-D Stretch Breakout',
    patterns: [/stretch/, /d.?to.?d.*breakout/, /reverse.*breakout/, /behind.*net.*breakout/],
    weight: 4,
  },
  {
    key: 'stamp:d-to-d-breakout',
    label: 'D-to-D Breakout',
    patterns: [/break.?out/, /zone exit/, /rim.*winger/],
    weight: 2,
  },
  {
    key: 'tpl-pro-pp-bumper-backdoor',
    label: 'Power Play Bumper-to-Backdoor One-Timer',
    patterns: [/bumper.*backdoor/, /backdoor.*one.?timer/, /tic.?tac.?toe/, /bumper.*one.?timer/],
    weight: 5,
  },
  {
    key: 'tpl-play-131-power-play',
    label: '1-3-1 Power Play',
    patterns: [/1.?3.?1/, /power.?play/, /\bpp\b/, /umbrella/, /bumper/],
    weight: 4,
  },
  {
    key: 'tpl-sys-pk-diamond',
    label: 'Penalty Kill Diamond',
    patterns: [/penalty.?kill/, /\bpk\b/, /diamond/, /shorthanded/],
    weight: 4,
  },
  {
    key: 'tpl-pro-nz-hinge-regroup',
    label: 'Neutral Zone Hinge & Regroup 3v2',
    patterns: [/hinge/, /regroup/, /neutral.?zone.*transition/, /nz.*regroup/],
    weight: 5,
  },
  {
    key: 'tpl-pro-3v2-trailer-drive',
    label: '3-on-2 Middle Drive & High-Slot Trailer',
    patterns: [/3.?(on|v).?2/, /trailer/, /middle.?drive/, /drop.?pass.*slot/],
    weight: 4,
  },
  {
    key: 'tpl-pro-1v1-corner-escape',
    label: '1-on-1 Corner Escape & Net Drive',
    patterns: [/1.?(on|v).?1/, /corner.?battle/, /escape.?turn/, /puck.?protect/, /board.?battle/],
    weight: 4,
  },
  {
    key: 'tpl-pro-royal-road-onetimer',
    label: 'Royal Road One-Timer',
    patterns: [/royal.?road/, /high.?low/, /cross.?crease.*one.?timer/],
    weight: 3,
  },
  {
    key: 'tpl-pro-212-forecheck-turnover',
    label: '2-1-2 Forecheck Turnover',
    patterns: [/2.?1.?2/, /fore.?check/, /dump.?and.?chase/, /rim.*dump/, /turnover/],
    weight: 4,
  },
  {
    key: 'stamp:rush-2v1',
    label: '2-on-1 Odd-Man Rush',
    patterns: [/2.?(on|v).?1/, /odd.?man/, /rush/, /counter.?attack/],
    weight: 3,
  },
  {
    key: 'stamp:wall-cycle',
    label: 'Offensive Wall Cycle',
    patterns: [/cycle/, /stop.?up/, /escape.*wall/, /corner.*cycle/],
    weight: 3,
  },
  {
    key: 'stamp:screen-point-shot',
    label: 'Point Walk & Net-Front Screen',
    patterns: [/point.?shot/, /walk.*line/, /net.?front.*screen/, /tip.?in/, /deflect/],
    weight: 3,
  },
  {
    key: 'stamp:give-and-go',
    label: 'Wall Give-and-Go',
    patterns: [/give.?and.?go/, /one.?two/, /touch.?pass/, /wall.*drive/],
    weight: 3,
  },
  {
    key: 'stamp:corner-queue-feed',
    label: 'Corner Queue Agility Station',
    patterns: [/agility/, /cone.*weave/, /stick.?handl/, /line.*queue/, /skating.*shot/, /station/],
    weight: 2,
  },
];

function parsePrompt(rawPrompt: string): ParsedIntent {
  const clean = rawPrompt.trim();
  const lower = clean.toLowerCase();

  let bestRule = ARCHETYPE_RULES[8]; // default: 2-on-1 rush (engaging & universally readable)
  let bestScore = 0;
  for (const rule of ARCHETYPE_RULES) {
    let score = 0;
    for (const pattern of rule.patterns) {
      if (pattern.test(lower)) score += rule.weight ?? 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  // Also check library titles/tags as a smart fallback if no core archetype matched strongly.
  if (bestScore === 0 && lower.length >= 3) {
    const tokens = lower.split(/[^a-z0-9]+/).filter(w => w.length >= 3);
    let bestTplScore = 0;
    let bestTplId: string | null = null;
    for (const tpl of DRILL_TEMPLATES) {
      const hay = `${tpl.document.metadata.title} ${tpl.document.metadata.summary} ${tpl.document.metadata.tags.join(' ')}`.toLowerCase();
      let s = 0;
      for (const tok of tokens) {
        if (hay.includes(tok)) s += 1;
      }
      if (s > bestTplScore) {
        bestTplScore = s;
        bestTplId = tpl.id;
      }
    }
    if (bestTplId && bestTplScore >= 1) {
      bestRule = { key: bestTplId, label: bestTplId, patterns: [] };
    }
  }

  const ageBand = detectAgeBand(lower);
  const mirrorWings = /\b(left side|other side|mirror|top wing|weak side flip)\b/.test(lower);
  const addPressure = /\b(add defender|with defender|with pressure|active d|under pressure|contested)\b/.test(lower);
  const halfIce = /\b(half.?ice|station|one end|tight space)\b/.test(lower) && bestRule.key !== 'tpl-pro-3v3-mininet-compete';
  const continuousLoop = /\b(loop|continuous|repeat|non.?stop|endless)\b/.test(lower);
  const secondWave = /\b(2.?wave|two.?wave|both sides|double.?wave|simultaneous)\b/.test(lower);
  const noGoalie = /\b(no goalie|without goalie|empty net)\b/.test(lower);
  const addCones = /\b(cone|cones|pylon|pylons|weave)\b/.test(lower);
  const addTires = /\b(tire|tires)\b/.test(lower);
  const addMiniNets = /\b(mini.?net|small net)\b/.test(lower);
  const addPuckPile = /\b(puck pile|pucks in corner|line queue|continuous)\b/.test(lower);
  const emphasizeRebound = /\b(rebound|second chance)\b/.test(lower);
  const emphasizeOneTimer = /\b(one.?timer|1t|clap bomb)\b/.test(lower);
  const emphasizeScreen = /\b(screen|tip|deflect|traffic)\b/.test(lower);
  const emphasizeSaucer = /\b(saucer|sauce)\b/.test(lower);
  const emphasizeRim = /\b(rim|hard around|ring the boards)\b/.test(lower);

  const tags: string[] = [bestRule.label];
  if (ageBand) tags.push(ageBand.toUpperCase());
  if (halfIce) tags.push('Half-Ice Station');
  if (addPressure) tags.push('+Defender Pressure');
  if (continuousLoop) tags.push('Continuous Loop');
  if (secondWave) tags.push('2-Wave Flow');
  if (noGoalie) tags.push('No Goalie');
  if (mirrorWings) tags.push('Mirrored Side');
  if (addCones) tags.push('Cones');
  if (addTires) tags.push('Tires');
  if (addMiniNets) tags.push('Mini-Nets');
  if (emphasizeOneTimer) tags.push('One-Timer');
  if (emphasizeSaucer) tags.push('Saucer Pass');
  if (emphasizeRim) tags.push('Rim Pass');
  if (emphasizeRebound) tags.push('Rebound');
  if (emphasizeScreen) tags.push('Net-Front Screen');

  const customTitle =
    clean.length > 0 && clean.length <= 54
      ? clean.charAt(0).toUpperCase() + clean.slice(1)
      : bestRule.label;

  return {
    archetypeKey: bestRule.key,
    ageBand,
    mirrorWings,
    addPressure,
    halfIce,
    continuousLoop,
    secondWave,
    noGoalie,
    addCones,
    addTires,
    addMiniNets,
    addPuckPile,
    emphasizeRebound,
    emphasizeOneTimer,
    emphasizeScreen,
    emphasizeSaucer,
    emphasizeRim,
    customTitle,
    tags,
  };
}

function cloneFreshDrill(base: Drill): Drill {
  const idMap = new Map<string, string>();
  const mapId = (oldId: string): string => {
    let next = idMap.get(oldId);
    if (!next) {
      next = generateId();
      idMap.set(oldId, next);
    }
    return next;
  };
  return {
    ...base,
    id: generateId(),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    players: base.players.map(p => ({ ...p, id: mapId(p.id) })),
    skatePaths: base.skatePaths.map(r => ({
      ...r,
      id: generateId(),
      ownerId: mapId(r.ownerId),
      points: r.points.map(pt => ({ ...pt })),
      legs: r.legs?.map(l => ({ ...l, points: l.points.map(pt => ({ ...pt })) })),
    })),
    events: base.events.map(ev => {
      const common = {
        id: generateId(),
        fromPlayerId: mapId(ev.fromPlayerId),
        fromPoint: { ...ev.fromPoint },
        toPoint: { ...ev.toPoint },
        waypoints: ev.waypoints?.map(pt => ({ ...pt })),
      };
      if (ev.type === 'pass') {
        return { ...ev, ...common, toPlayerId: mapId(ev.toPlayerId) };
      }
      return { ...ev, ...common };
    }),
    equipment: base.equipment?.map(eq => ({ ...eq, id: generateId(), position: { ...eq.position } })),
    coaches: base.coaches?.map(c => ({ ...c, id: generateId() })),
  };
}

function buildBaseDrill(archetypeKey: string): { drill: Drill; label: string } {
  if (archetypeKey.startsWith('stamp:')) {
    const stampId = archetypeKey.slice('stamp:'.length) as TacticalStampId;
    const stamp = TACTICAL_STAMPS.find(s => s.id === stampId) ?? TACTICAL_STAMPS[3];
    return { drill: stamp.build(), label: stamp.title };
  }
  const tpl = DRILL_TEMPLATES.find(t => t.id === archetypeKey);
  if (tpl) {
    const projected = projectToV2(tpl.document).drill;
    return { drill: cloneFreshDrill(projected), label: tpl.document.metadata.title };
  }
  const fallback = TACTICAL_STAMPS[3];
  return { drill: fallback.build(), label: fallback.title };
}

/**
 * Synthesizes a complete, animated, validated hockey drill from a plain-English description.
 */
export function generateDrillFromPrompt(prompt: string): GeneratedDrillResult {
  const intent = parsePrompt(prompt);
  const { drill: initial, label } = buildBaseDrill(intent.archetypeKey);
  let drill: Drill = { ...initial, name: intent.customTitle };

  if (intent.mirrorWings) {
    drill = mirrorDrillWings(drill);
  }
  if (intent.halfIce) {
    drill = convertToHalfIceStation(drill);
  }
  if (intent.addPressure) {
    drill = addDefenderPressure(drill).drill;
  }
  if (intent.secondWave) {
    drill = addContinuousSecondWave(drill);
  }
  if (intent.noGoalie) {
    const keptIds = new Set(drill.players.filter(p => p.role !== 'G').map(p => p.id));
    drill = {
      ...drill,
      players: drill.players.filter(p => keptIds.has(p.id)),
      skatePaths: drill.skatePaths.filter(r => keptIds.has(r.ownerId)),
      events: drill.events.filter(ev => keptIds.has(ev.fromPlayerId) && (ev.type !== 'pass' || keptIds.has(ev.toPlayerId))),
    };
  }
  if (intent.ageBand) {
    drill = scaleDrillTempo(drill, intent.ageBand);
  }

  // Inject requested training equipment if not already present.
  const equipment: EquipmentItem[] = [...(drill.equipment ?? [])];
  if (intent.addCones && !equipment.some(e => e.kind === 'cone')) {
    equipment.push(
      { id: generateId(), kind: 'cone', position: { x: 640, y: 140 } },
      { id: generateId(), kind: 'cone', position: { x: 640, y: 285 } }
    );
  }
  if (intent.addTires && !equipment.some(e => e.kind === 'tire')) {
    equipment.push(
      { id: generateId(), kind: 'tire', position: { x: 740, y: 180 } },
      { id: generateId(), kind: 'tire', position: { x: 740, y: 245 } }
    );
  }
  if (intent.addMiniNets && !equipment.some(e => e.kind === 'mini-net')) {
    equipment.push({
      id: generateId(),
      kind: 'mini-net',
      position: { x: 890, y: 212 },
      rotation: Math.PI / 2,
    });
  }
  if (intent.addPuckPile && !equipment.some(e => e.kind === 'puck-pile')) {
    equipment.push({
      id: generateId(),
      kind: 'puck-pile',
      position: { x: 645, y: 375 },
      count: 10,
    });
  }

  // Apply finishing & pass-style intent modifiers.
  let firstPassTagged = false;
  const events = drill.events.map((ev, idx) => {
    if (ev.type === 'pass') {
      if (intent.emphasizeRim && !firstPassTagged) {
        firstPassTagged = true;
        return { ...ev, passStyle: 'rim' as const };
      }
      if (intent.emphasizeSaucer) {
        return { ...ev, passStyle: 'saucer' as const };
      }
    }
    if (ev.type === 'shot' && idx === drill.events.length - 1) {
      return {
        ...ev,
        ...(intent.emphasizeRebound ? { result: 'rebound' as const } : {}),
        ...(intent.emphasizeOneTimer
          ? { shotStyle: 'one-timer' as const }
          : intent.emphasizeScreen
            ? { shotStyle: 'screen-tip' as const }
            : {}),
      };
    }
    return ev;
  });

  const extraCues: string[] = [];
  if (intent.emphasizeOneTimer) extraCues.push('Load weight early and snap the one-timer cleanly in stride.');
  if (intent.emphasizeSaucer) extraCues.push('Cushion the saucer pass smoothly and keep the puck flat through the seam.');
  if (intent.emphasizeRim) extraCues.push('Snap the rim hard along the dasher boards so support wins the race cleanly.');
  if (intent.emphasizeRebound) extraCues.push('Crash the crease hard for second-chance rebounds.');
  if (intent.emphasizeScreen) extraCues.push('Establish eyes-taking net-front traffic right before the shot release.');

  drill = {
    ...drill,
    equipment,
    events,
    settings: {
      assistance: drill.settings?.assistance ?? 'standard',
      recovery: drill.settings?.recovery ?? 'authored',
      timeLimitSeconds: drill.settings?.timeLimitSeconds ?? 8,
      reducedEffects: drill.settings?.reducedEffects ?? false,
      ...drill.settings,
      ...(intent.continuousLoop ? { finishPolicy: 'loop' as const } : {}),
      coaching: {
        teams: drill.settings?.coaching?.teams ?? { home: 'Home', away: 'Away' },
        objective: prompt.trim() || drill.settings?.coaching?.objective || label,
        cues: [drill.settings?.coaching?.cues ?? '', ...extraCues].filter(Boolean).join('\n'),
        logos: drill.settings?.coaching?.logos,
        referenceImage: drill.settings?.coaching?.referenceImage,
      },
    },
  };

  // Run final auto-sync & polish pass so timing, spacing, and bounds are 100% clean.
  const polished = polishDrill(drill).drill;

  const summary = `Built "${polished.name}" (${polished.players.length} players · ${polished.skatePaths.length} routes · ${polished.events.length} puck actions)`;
  return {
    drill: polished,
    summary,
    detectedTags: intent.tags,
    matchedArchetype: label,
  };
}
