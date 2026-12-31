// ============================================================================
// DRILL DETAILS
//
// Everything a coach needs to run the drill without having invented it: how to
// set it up, what to look for, how to make it harder, and how to make it
// easier. A library that only lists names is a list, not a resource.
// ============================================================================

import { useMemo, useState } from 'react';
import { Sheet } from '@/components/a11y/Sheet';
import { SheetSection } from '@/components/sheets/QuickSheets';
import type { DrillTemplate } from '@/data/templates/builder';
import { cachedThumbnail } from './thumbnailRenderer';
import { projectToV2 } from '@/domain/v3/projectToV2';
import { PrintIcon } from '@/ui/icons';
import { printSingleDrillCard } from '@/ui/exportDrillCard';
import { analyzeDrillEfficiency } from '@/domain/validation/drillEfficiency';
import { describeUsage, summariseUsage } from '@/domain/practice/drillHistory';
import { DrillVideoLink } from './DrillVideoLink';
import { EfficiencySummary } from '@/components/intelligence/EfficiencySummary';

function Points({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <SheetSection title={title}>
      <ul className="ui-hint flex list-disc flex-col gap-1.5 px-7 pb-2 text-[13px]">
        {items.map(item => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </SheetSection>
  );
}

export interface DrillDetailsProps {
  template: DrillTemplate;
  isFavourite: boolean;
  onToggleFavourite: () => void;
  onUse: () => void;
  onLoopAndPlay?: () => void;
  onAddToPractice?: () => string | null;
  onClose: () => void;
}

export function DrillDetails({
  template,
  isFavourite,
  onToggleFavourite,
  onUse,
  onLoopAndPlay,
  onAddToPractice,
  onClose,
}: DrillDetailsProps) {
  const [addedToPlan, setAddedToPlan] = useState<string | null>(null);
  const meta = template.document.metadata;
  const equipment = template.document.equipment;

  const thumbnail = useMemo(() => {
    return cachedThumbnail(
      template.document.id,
      projectToV2(template.document).drill,
      { width: 500, height: 215 }
    );
  }, [template.document]);

  const efficiency = useMemo(() => analyzeDrillEfficiency(template.document), [template.document]);

  const usage = useMemo(() => summariseUsage().get(template.id), [template.id]);

  const facts: [string, string][] = [
    ['Rink area', meta.rinkArea],
    ['Duration', `${meta.durationMinutes} min`],
    ['Skaters', String(meta.skaterCount.max)],
    ['Goalies', String(meta.goalieCount)],
    ['Level', meta.skillLevel],
    ['Ages', meta.ageBands.map(band => band.toUpperCase()).join(', ') || '—'],
  ];

  return (
    <Sheet
      open
      title={meta.title}
      description={meta.summary}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap gap-1.5 px-3 py-2">
          <button
            type="button"
            onClick={onToggleFavourite}
            aria-pressed={isFavourite}
            className={`ui-btn touch-target ${isFavourite ? 'border-app-gold/50 text-app-gold' : ''}`}
          >
            {isFavourite ? 'Starred' : 'Star'}
          </button>
          <button
            type="button"
            onClick={() => printSingleDrillCard(template.document)}
            aria-label="Print this drill"
            className="ui-btn touch-target"
          >
            <PrintIcon size={16} />
            Print
          </button>
          {onAddToPractice && (
            <button
              type="button"
              onClick={() => {
                const planTitle = onAddToPractice();
                if (planTitle) {
                  setAddedToPlan(planTitle);
                  window.setTimeout(() => setAddedToPlan(null), 2600);
                }
              }}
              className={`ui-btn touch-target ${addedToPlan ? 'border-emerald-400/50 text-emerald-300' : ''}`}
            >
              {addedToPlan ? '✓ Added to plan' : '+ Practice'}
            </button>
          )}
          {onLoopAndPlay && (
            <button
              type="button"
              onClick={onLoopAndPlay}
              className="ui-btn touch-target border-sky-400/40 text-sky-200 hover:bg-sky-500/20"
            >
              ⟲ Loop
            </button>
          )}
          <button
            type="button"
            onClick={onUse}
            className="ui-btn ui-btn-primary touch-target flex-1"
          >
            Use this drill
          </button>
        </div>
      }
    >
      {thumbnail && (
        <div className="px-3 pt-1 pb-3">
          <div className="overflow-hidden rounded-xl border border-app-border bg-white">
            <img
              src={thumbnail}
              alt={`Diagram of ${meta.title}`}
              className="h-auto w-full object-contain"
            />
          </div>
        </div>
      )}
      <SheetSection title="At a glance">
        <dl className="grid grid-cols-2 gap-1.5 px-3 pb-2">
          {facts.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-white/5 px-3 py-2">
              <dt className="ui-label">{label}</dt>
              <dd className="ui-subtitle capitalize">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="ui-hint px-3 pb-2">
          {describeUsage(usage)}
          {usage?.lastTeam ? ` · ${usage.lastTeam}` : ''}
        </p>
      </SheetSection>

      <SheetSection title="Video">
        <DrillVideoLink drillId={template.id} />
      </SheetSection>

      <SheetSection title="Activity">
        <div className="px-3 pb-2">
          <EfficiencySummary efficiency={efficiency} />
        </div>
      </SheetSection>

      <Points title="Setup" items={meta.setupNotes} />
      <Points title="Coaching points" items={meta.coachingPoints} />

      {equipment.length > 0 && (
        <SheetSection title="Equipment">
          <p className="ui-hint px-3 pb-2 text-[13px]">
            {meta.equipmentSummary.join(', ') || `${equipment.length} pieces on the ice`}
          </p>
        </SheetSection>
      )}

      <Points title="Progressions" items={meta.progressions} />
      <Points title="Variations" items={meta.variations} />

      <SheetSection title="Source">
        <p className="ui-hint px-3 pb-3">
          {meta.source
            ? `${meta.source.author} · ${meta.source.license}`
            : 'No source recorded for this drill.'}
        </p>
      </SheetSection>
    </Sheet>
  );
}
