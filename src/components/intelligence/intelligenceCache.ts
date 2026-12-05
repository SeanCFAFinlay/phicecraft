// ============================================================================
// SHARED REVISION-KEYED INTELLIGENCE CACHE
//
// Ensures IntelligenceBadge and IntelligencePanel share a single V2->V3
// migration, simulation compilation, timeline sweep, and efficiency calculation
// per (drill, documentRevision) instead of running duplicate work.
// ============================================================================

import type { Drill } from '@/core/types';
import type { DrillDocumentV3 } from '@/domain/v3/types';
import { migrateV2ToV3 } from '@/domain/v3/migrateV2ToV3';
import {
  validateDrillIntelligence,
  type DrillValidationReport,
} from '@/domain/validation/coachIntelligence';
import {
  analyzeDrillEfficiency,
  type DrillEfficiency,
} from '@/domain/validation/drillEfficiency';
import { getAnalysisTimelineForDrill } from '@/domain/validation/analysisTimeline';

export interface CachedDrillIntelligence {
  v3Doc: DrillDocumentV3;
  report: DrillValidationReport;
  efficiency: DrillEfficiency;
  durationSeconds: number;
}

const cache = new WeakMap<Drill, { revision: number; value: CachedDrillIntelligence }>();

export function getCachedDrillIntelligence(
  drill: Drill,
  revision: number
): CachedDrillIntelligence {
  const hit = cache.get(drill);
  if (hit && hit.revision === revision) return hit.value;

  const v3Doc = migrateV2ToV3(drill);
  const timeline = getAnalysisTimelineForDrill(drill);
  const report = validateDrillIntelligence(v3Doc, undefined, drill);
  const efficiency = analyzeDrillEfficiency(v3Doc, { timeline, v2Drill: drill });
  const durationSeconds = timeline?.compiled.durationSeconds ?? v3Doc.presentation.durationSeconds ?? 8;

  const value: CachedDrillIntelligence = { v3Doc, report, efficiency, durationSeconds };
  cache.set(drill, { revision, value });
  return value;
}
