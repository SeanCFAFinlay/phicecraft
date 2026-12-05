// ============================================================================
// FORMATION QUICK PICKER
//
// Fast visual formation and tactical placement selector.
// Allows coaches to deploy canonical game setups (1-3-1 PP, PK Box, 3v2 Rush,
// 2v1 Rush, 5v5 Breakout, 2-1-2 Forecheck, 1-2-2 Trap, Faceoffs) in a single tap.
// ============================================================================

import { useState, useMemo, useEffect, useRef } from 'react';
import { useCommands } from '@/hooks/useAppState';
import { FORMATION_PRESETS, type PlayFormationPreset, type FormationPresetDefinition } from '@/engine/formations';

interface FormationQuickPickerProps {
  onClose: () => void;
}

type CategoryFilter = 'All' | 'Special Teams' | 'Systems' | 'Rush & Set Plays' | 'Quick Drills';

export function FormationQuickPicker({ onClose }: FormationQuickPickerProps) {
  const commands = useCommands();
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    searchInputRef.current?.focus();
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const categories: CategoryFilter[] = ['All', 'Special Teams', 'Systems', 'Rush & Set Plays', 'Quick Drills'];

  const filteredPresets = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return FORMATION_PRESETS.filter(preset => {
      const matchesCategory = selectedCategory === 'All' || preset.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        preset.title.toLowerCase().includes(q) ||
        preset.subtitle.toLowerCase().includes(q) ||
        preset.category.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  const handleSelect = async (presetId: PlayFormationPreset) => {
    onClose();
    await commands.loadFormation(presetId, true);
  };

  const getCategoryBadgeClass = (cat: FormationPresetDefinition['category']) => {
    switch (cat) {
      case 'Special Teams':
        return 'border-amber-500/40 bg-amber-500/15 text-amber-300';
      case 'Systems':
        return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300';
      case 'Rush & Set Plays':
        return 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300';
      case 'Quick Drills':
        return 'border-purple-500/40 bg-purple-500/15 text-purple-300';
      default:
        return 'border-white/20 bg-white/10 text-white/80';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick Formations & Tactical Placements"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md animate-in fade-in duration-150"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-app-border bg-[rgba(5,14,24,0.98)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div>
              <h2 className="ui-title">
                Setups
              </h2>
              <p className="ui-hint">
                Place a game setup, rush, special-teams unit or faceoff in one tap
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close formation picker"
            className="ui-btn touch-target"
          >
            Close
          </button>
        </div>

        {/* Search & Category Filter */}
        <div className="border-b border-white/10 bg-white/[0.02] px-5 py-3 space-y-2.5">
          <div className="relative">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search formations (e.g. 1-3-1, 3v2, breakout, trap, pk box, faceoff)..."
              className="ui-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-white/50 hover:text-white"
              >
                ✕
              </button>
            )}
          </div>

          {/* Category Chips */}
          <div className="flex flex-wrap gap-1.5 overflow-x-auto scrollbar-hide">
            {categories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={selectedCategory === cat}
                className="ui-chip touch-target"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Formations Grid */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {filteredPresets.length === 0 ? (
            <div className="py-12 text-center text-sm text-white/50">
              No formations match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {filteredPresets.map(preset => {
                const samplePlayers = preset.players();
                const homeCount = samplePlayers.filter(p => p.team === 'home' && p.role !== 'G').length;
                const awayCount = samplePlayers.filter(p => p.team === 'away' && p.role !== 'G').length;
                const goalieCount = samplePlayers.filter(p => p.role === 'G').length;

                return (
                  <div
                    key={preset.id}
                    className="ui-card group relative flex flex-col justify-between p-3.5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${getCategoryBadgeClass(
                            preset.category
                          )}`}
                        >
                          {preset.category}
                        </span>
                        <span className="text-[11px] font-medium text-white/40">
                          Home {homeCount} · Away {awayCount}
                          {goalieCount > 0 ? ` · ${goalieCount} G` : ''}
                        </span>
                      </div>

                      <h3 className="ui-subtitle mt-2 text-[14px]">
                        {preset.title}
                      </h3>
                      <p className="ui-hint mt-0.5 line-clamp-2">
                        {preset.subtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleSelect(preset.id)}
                      className="ui-btn ui-btn-primary touch-target mt-3"
                    >
                      Use this setup
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-white/[0.02] px-5 py-3 text-xs text-white/50">
          <span>A setup places the players and who starts with the puck.</span>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn ui-btn-quiet touch-target"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
