// ============================================================================
// SHARED ANALYSIS TIMELINE
//
// Compiles a drill once and walks its deterministic simulation timeline once at
// 0.1s resolution, cached per CompiledDrill. Coach intelligence, positioning
// checks, and drill efficiency all share this single pass instead of repeating
// 4x–8x compilations and timeline sweeps on every edit.
// ============================================================================

import type { Drill } from '@/core/types';
import type { DrillDocumentV3 } from '@/domain/v3/types';
import { projectToV2 } from '@/domain/v3/projectToV2';
import { compileDrill } from '@/sim/compileDrill';
import { sampleRawFrame } from '@/sim/sampleFrame';
import type { CompiledDrill, SimulationFrame } from '@/sim/types';

export const ANALYSIS_STEP_SECONDS = 0.1;

export interface AnalysisTimeline {
  compiled: CompiledDrill;
  times: number[];
  frames: SimulationFrame[];
  finalFrame: SimulationFrame;
  /** Standard-pace seconds per drill second (e.g. 0.5 for U7, 1.0 for U15). */
  paceFactor: number;
  /** Read a cached frame near `timeSeconds` or sample on demand. */
  frameAt(timeSeconds: number): SimulationFrame;
}

const timelineCache = new WeakMap<CompiledDrill, AnalysisTimeline>();

export function getAnalysisTimelineForDrill(drill: Drill): AnalysisTimeline | null {
  try {
    const compiled = compileDrill(drill);
    const cached = timelineCache.get(compiled);
    if (cached) return cached;

    const times: number[] = [];
    const frames: SimulationFrame[] = [];
    for (let t = 0; t <= compiled.durationSeconds + 1e-6; t += ANALYSIS_STEP_SECONDS) {
      times.push(t);
      frames.push(sampleRawFrame(compiled, t));
    }
    const finalFrame =
      times.length > 0 && Math.abs(times[times.length - 1] - compiled.durationSeconds) < 1e-4
        ? frames[frames.length - 1]
        : sampleRawFrame(compiled, compiled.durationSeconds);

    const extraFrames = new Map<number, SimulationFrame>();
    const paceFactor = 1 / (compiled.config.timeScale ?? 1);

    const timeline: AnalysisTimeline = {
      compiled,
      times,
      frames,
      finalFrame,
      paceFactor,
      frameAt(timeSeconds: number): SimulationFrame {
        const clamped = Math.max(0, Math.min(compiled.durationSeconds, timeSeconds));
        const nearestIdx = Math.round(clamped / ANALYSIS_STEP_SECONDS);
        if (
          nearestIdx >= 0 &&
          nearestIdx < times.length &&
          Math.abs(times[nearestIdx] - clamped) < 1e-4
        ) {
          return frames[nearestIdx];
        }
        const key = Math.round(clamped * 100);
        let frame = extraFrames.get(key);
        if (!frame) {
          frame = sampleRawFrame(compiled, clamped);
          extraFrames.set(key, frame);
        }
        return frame;
      },
    };

    timelineCache.set(compiled, timeline);
    return timeline;
  } catch {
    return null;
  }
}

export function getAnalysisTimeline(drill: DrillDocumentV3, existingV2?: Drill): AnalysisTimeline | null {
  if (existingV2) return getAnalysisTimelineForDrill(existingV2);
  try {
    return getAnalysisTimelineForDrill(projectToV2(drill).drill);
  } catch {
    return null;
  }
}
