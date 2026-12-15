// ============================================================================
// PLAYBACK STORE
//
// The frame store. The rAF loop writes here 60 times a second and the canvas
// reads it directly; React never sees a per-frame update. Panels that display
// a number (the clock, the timeline head) subscribe to a coarse snapshot that
// only changes when the displayed value would.
// ============================================================================

import type { Drill, ID, Point } from '@/core/types';
import { GHOST_TRAIL_MAX_LENGTH } from '@/core/constants';
import { getMechanicsConfig } from '@/sim/config';
import { EMPTY_FRAME, GhostTrailBuffer, derivePlaybackFrame, type PlaybackFrame } from './playbackFrame';

/** What React is allowed to see. Deliberately small and low-frequency. */
export interface PlaybackDisplaySnapshot {
  /** Progress rounded to 1%, so a panel re-renders ~100 times per play, not 60/s. */
  progressPercent: number;
  durationSeconds: number;
  lifecycle: PlaybackFrame['lifecycle'];
  firedEventCount: number;
  /** Current 1-based repetition number when looping continuously. */
  loopCount: number;
}

export class PlaybackStore {
  private frame: PlaybackFrame = EMPTY_FRAME;
  private drill: Drill | null = null;
  private playing = false;
  private routeOwners: ID[] = [];
  private loopCount = 1;

  /** Canvas-level subscribers: called on every frame. */
  private frameListeners = new Set<() => void>();
  /** React-level subscribers: called only when the display snapshot changes. */
  private displayListeners = new Set<() => void>();

  private display: PlaybackDisplaySnapshot = {
    progressPercent: 0,
    durationSeconds: 0,
    lifecycle: 'ready',
    firedEventCount: 0,
    loopCount: 1,
  };

  readonly trails = new GhostTrailBuffer(GHOST_TRAIL_MAX_LENGTH);

  // --------------------------------------------------------------------------
  // Subscriptions
  // --------------------------------------------------------------------------

  subscribeToFrames = (listener: () => void): (() => void) => {
    this.frameListeners.add(listener);
    return () => {
      this.frameListeners.delete(listener);
    };
  };

  subscribe = (listener: () => void): (() => void) => {
    this.displayListeners.add(listener);
    return () => {
      this.displayListeners.delete(listener);
    };
  };

  getSnapshot = (): PlaybackDisplaySnapshot => this.display;

  getFrame = (): PlaybackFrame => this.frame;

  /** True while the clock is running, so a frame can be drawn the moment it is sampled. */
  get isPlaying(): boolean {
    return this.playing;
  }

  get isScrubbed(): boolean {
    return this.frame.progress > 0 || Object.keys(this.frame.positions).length > 0;
  }

  // --------------------------------------------------------------------------
  // Writing
  // --------------------------------------------------------------------------

  /** The document the clock samples. Changing it resets the frame. */
  setDrill(drill: Drill): void {
    if (this.drill === drill) return;
    this.drill = drill;
    this.routeOwners = [...new Set(drill.skatePaths.map(route => route.ownerId))];
    this.reset();
  }

  setPlaying(playing: boolean): void {
    this.playing = playing;
    if (!playing) return;
    this.trails.clear();
  }

  /** Advance to the next loop repetition and wipe ghost trails for a clean start. */
  advanceLoop(): number {
    this.loopCount += 1;
    this.trails.clear();
    this.publishDisplay(this.frame);
    return this.loopCount;
  }

  /**
   * Sample the deterministic engine at `progress` and publish the frame.
   * Called by the rAF loop and by scrubbing; both take the same path.
   */
  seek(progress: number): PlaybackFrame {
    if (!this.drill) return this.frame;

    const previousProgress = this.frame.progress;
    const frame = derivePlaybackFrame(this.drill, progress, this.playing);
    this.frame = frame;

    // Clear trails whenever jumping backward (scrub or loop wrap 1 -> 0) so
    // no stretched streak line snaps across the ice.
    if (frame.progress < previousProgress - 0.05) {
      this.trails.clear();
    }

    // Trails accumulate only while actually playing - scrubbing must not smear.
    if (this.playing) {
      for (const id of this.routeOwners) {
        const position = frame.positions[id];
        if (position) this.trails.push(id, position);
      }
    }

    for (const listener of this.frameListeners) listener();
    this.publishDisplay(frame);
    return frame;
  }

  private publishDisplay(frame: PlaybackFrame): void {
    const next: PlaybackDisplaySnapshot = {
      progressPercent: Math.round(frame.progress * 100),
      durationSeconds: frame.durationSeconds,
      lifecycle: frame.lifecycle,
      firedEventCount: frame.firedEventIndices.length,
      loopCount: this.loopCount,
    };

    const changed =
      next.progressPercent !== this.display.progressPercent ||
      next.durationSeconds !== this.display.durationSeconds ||
      next.lifecycle !== this.display.lifecycle ||
      next.firedEventCount !== this.display.firedEventCount ||
      next.loopCount !== this.display.loopCount;

    if (!changed) return;
    this.display = next;
    for (const listener of this.displayListeners) listener();
  }

  reset(): void {
    this.frame = EMPTY_FRAME;
    this.loopCount = 1;
    this.trails.clear();
    // The clock shows the drill's real length before the first Play, not
    // "0.0s / 0.0s" - a coach reads that as an empty or broken drill.
    const durationSeconds = this.drill ? getMechanicsConfig(this.drill).durationSeconds : 0;
    this.display = {
      progressPercent: 0,
      durationSeconds,
      lifecycle: 'ready',
      firedEventCount: 0,
      loopCount: 1,
    };
    for (const listener of this.frameListeners) listener();
    for (const listener of this.displayListeners) listener();
  }

  /** Player positions for hit-testing while the playhead is not at rest. */
  positionFor(playerId: ID): Point | undefined {
    return this.frame.positions[playerId];
  }
}
