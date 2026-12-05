// ============================================================================
// OPTIONAL BYO-KEY LLM DRILL SYNTHESIS
//
// Lets coaches optionally plug in any OpenAI-compatible API endpoint + key
// (OpenAI, Gemini OpenAI-compat, Groq, Ollama, etc.) stored strictly on-device.
// Every generated drill is parsed, constrained to regulation rink coordinates,
// synced through `polishDrill()`, and validated — with automatic fallback to
// the offline deterministic drill generator if unconfigured or offline.
// ============================================================================

import type { Drill, DrillAnnotation, DrillEvent, Player, PlayerRole, Point, SkatePath, Team } from '@/core/types';
import { generateId } from '@/utils/id';
import { polishDrill } from '@/engine/drillPolish';
import { generateDrillFromPrompt, type GeneratedDrillResult } from './drillGenerator';

const STORAGE_KEY = 'phicecraft.aiConfig';

export interface LlmConfig {
  endpoint: string;
  apiKey: string;
  model: string;
}

const DEFAULT_CONFIG: LlmConfig = {
  endpoint: 'https://api.openai.com/v1/chat/completions',
  apiKey: '',
  model: 'gpt-4o-mini',
};

export function loadLlmConfig(): LlmConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_CONFIG };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<LlmConfig>;
    return {
      endpoint: parsed.endpoint?.trim() || DEFAULT_CONFIG.endpoint,
      apiKey: parsed.apiKey?.trim() || '',
      model: parsed.model?.trim() || DEFAULT_CONFIG.model,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveLlmConfig(config: LlmConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    /* storage blocked */
  }
}

export function hasLlmKey(): boolean {
  return loadLlmConfig().apiKey.length > 0;
}

interface RawLlmDrill {
  name?: string;
  objective?: string;
  cues?: string[];
  players?: { id: string; team: Team; number: string; role?: PlayerRole; x: number; y: number; hasPuck?: boolean }[];
  routes?: { ownerId: string; points: Point[]; mode?: 'skate' | 'backward' | 'glide' }[];
  events?: {
    type: 'pass' | 'shot' | 'dump';
    fromPlayerId: string;
    toPlayerId?: string;
    toPoint?: Point;
    at?: number;
    passStyle?: 'tape' | 'rim' | 'saucer';
    shotStyle?: 'standard' | 'one-timer' | 'screen-tip';
  }[];
  annotations?: { kind: 'zone' | 'callout'; x: number; y: number; label: string; color?: string }[];
}

function hydrateLlmDrill(raw: RawLlmDrill, fallbackPrompt: string): Drill | null {
  if (!Array.isArray(raw.players) || raw.players.length < 2) return null;

  const idMap = new Map<string, string>();
  const mapId = (key: string) => {
    let id = idMap.get(key);
    if (!id) {
      id = generateId();
      idMap.set(key, id);
    }
    return id;
  };

  const players: Player[] = raw.players.slice(0, 14).map((p, idx) => ({
    id: mapId(p.id || `p${idx}`),
    team: p.team === 'away' ? 'away' : 'home',
    number: String(p.number ?? idx + 1).slice(0, 4),
    role: (['C', 'LW', 'RW', 'D', 'F', 'G'] as const).includes(p.role as PlayerRole) ? (p.role as PlayerRole) : 'F',
    x: Number.isFinite(p.x) ? p.x : 500,
    y: Number.isFinite(p.y) ? p.y : 212,
    hasPuck: Boolean(p.hasPuck),
  }));

  const byId = new Map(players.map(p => [p.id, p]));

  const skatePaths: SkatePath[] = (raw.routes ?? [])
    .filter(r => Array.isArray(r.points) && r.points.length >= 2 && idMap.has(r.ownerId))
    .map(r => {
      const ownerId = mapId(r.ownerId);
      const owner = byId.get(ownerId)!;
      return {
        id: generateId(),
        ownerId,
        team: owner.team,
        points: r.points.slice(0, 8).map(pt => ({ x: Number(pt.x) || owner.x, y: Number(pt.y) || owner.y })),
        mode: r.mode ?? 'skate',
        shape: 'spline' as const,
      };
    });

  const events: DrillEvent[] = [];
  for (const ev of raw.events ?? []) {
    if (!idMap.has(ev.fromPlayerId)) continue;
    const fromId = mapId(ev.fromPlayerId);
    const fromP = byId.get(fromId)!;
    const at = typeof ev.at === 'number' ? Math.max(0.1, Math.min(0.92, ev.at)) : undefined;

    if (ev.type === 'pass' && ev.toPlayerId && idMap.has(ev.toPlayerId)) {
      const toId = mapId(ev.toPlayerId);
      const toP = byId.get(toId)!;
      events.push({
        id: generateId(),
        type: 'pass',
        fromPlayerId: fromId,
        toPlayerId: toId,
        fromPoint: { x: fromP.x, y: fromP.y },
        toPoint: { x: toP.x, y: toP.y },
        team: fromP.team,
        at,
        passStyle: ev.passStyle,
      });
    } else if (ev.type === 'shot') {
      const targetNet = fromP.team === 'home' ? 'R' : 'L';
      events.push({
        id: generateId(),
        type: 'shot',
        fromPlayerId: fromId,
        fromPoint: { x: fromP.x, y: fromP.y },
        toPoint: ev.toPoint ?? { x: targetNet === 'R' ? 945 : 55, y: 212.5 },
        targetNet,
        team: fromP.team,
        at,
        shotStyle: ev.shotStyle,
      });
    } else if (ev.type === 'dump' && ev.toPoint) {
      events.push({
        id: generateId(),
        type: 'dump',
        fromPlayerId: fromId,
        fromPoint: { x: fromP.x, y: fromP.y },
        toPoint: ev.toPoint,
        targetNet: 'dump',
        team: fromP.team,
        at,
      });
    }
  }

  const annotations: DrillAnnotation[] = (raw.annotations ?? [])
    .slice(0, 6)
    .filter(a => typeof a.label === 'string' && a.label.trim().length > 0)
    .map(a => ({
      id: generateId(),
      kind: a.kind === 'zone' ? 'zone' : 'callout',
      x: Number.isFinite(a.x) ? a.x : 750,
      y: Number.isFinite(a.y) ? a.y : 212,
      label: a.label.trim().slice(0, 32),
      color: a.color || '#38bdf8',
    }));

  const drill: Drill = {
    schemaVersion: 2,
    id: generateId(),
    name: (raw.name?.trim() || fallbackPrompt.trim() || 'AI Hockey Drill').slice(0, 60),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    players,
    skatePaths,
    events,
    annotations,
    settings: {
      assistance: 'standard',
      recovery: 'authored',
      timeLimitSeconds: 8,
      reducedEffects: false,
      coaching: {
        teams: { home: 'Home', away: 'Away' },
        objective: raw.objective?.trim() || fallbackPrompt.trim(),
        cues: Array.isArray(raw.cues) ? raw.cues.join('\n') : '',
      },
    },
  };

  return polishDrill(drill).drill;
}

const SYSTEM_PROMPT = `You design realistic ice hockey drills in strict JSON for a 1000x425 rink (left goal line x=55, left blue x=375, center x=500 y=212.5, right blue x=625, right goal line x=945, boards y=0..425). Home attacks right net (945,212.5).
Return ONLY valid JSON matching:
{"name":string,"objective":string,"cues":string[],"players":[{"id":string,"team":"home"|"away","number":string,"role":"C"|"LW"|"RW"|"D"|"F"|"G","x":number,"y":number,"hasPuck":boolean}],"routes":[{"ownerId":string,"points":[{"x":number,"y":number}],"mode":"skate"|"backward"|"glide"}],"events":[{"type":"pass"|"shot"|"dump","fromPlayerId":string,"toPlayerId"?:string,"toPoint"?:{"x":number,"y":number},"at":number,"passStyle"?:"tape"|"rim"|"saucer","shotStyle"?:"standard"|"one-timer"|"screen-tip"}],"annotations":[{"kind":"zone"|"callout","x":number,"y":number,"label":string,"color":string}]}
Rules: exactly one player has hasPuck=true; events ordered chronologically with at in 0.15..0.85; keep all coordinates inside x=30..970, y=30..395.`;

export async function generateDrillWithAI(
  prompt: string
): Promise<{ result: GeneratedDrillResult; source: 'ai' | 'offline'; note?: string }> {
  const cfg = loadLlmConfig();
  if (!cfg.apiKey) {
    return {
      result: generateDrillFromPrompt(prompt),
      source: 'offline',
      note: 'Built with offline hockey engine (add an optional AI key for custom LLM synthesis).',
    };
  }

  try {
    const response = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new Error('Empty AI response');

    const parsed = JSON.parse(content) as RawLlmDrill;
    const drill = hydrateLlmDrill(parsed, prompt);
    if (!drill) throw new Error('Could not build valid players from AI response');

    return {
      result: {
        drill,
        summary: `AI built "${drill.name}" (${drill.players.length} players · ${drill.skatePaths.length} routes · ${drill.events.length} actions)`,
        detectedTags: ['AI Synthesized', `${drill.players.length} Players`, `${drill.events.length} Actions`],
        matchedArchetype: drill.name,
      },
      source: 'ai',
    };
  } catch (err) {
    return {
      result: generateDrillFromPrompt(prompt),
      source: 'offline',
      note: `AI unavailable (${err instanceof Error ? err.message : 'offline'}) — fell back to smart offline drill engine.`,
    };
  }
}
