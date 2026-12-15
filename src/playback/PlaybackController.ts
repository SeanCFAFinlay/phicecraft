// ============================================================================
// PLAYBACK CONTROLLER
//
// The requestAnimationFrame clock. It samples the deterministic engine and
// writes into the frame store; it never dispatches a React action per frame.
// React hears from it exactly twice per play: started, and completed.
// ============================================================================

import type { PlaybackStore } from './PlaybackStore';

export interface PlaybackControllerEvents {
  onComplete: () => void;
  /** Fired once each time a continuous loop finishes a repetition. */
  onLoopComplete?: (completedRep: number) => void;
}

export interface PlaybackStartOptions {
  loop?: boolean;
  loopPauseMs?: number;
}

export class PlaybackController {
  private rafHandle: number | null = null;
  private startedAt: number | null = null;
  private holdUntil: number | null = null;
  private lastDrivenProgress = -1;
  private speed = 1;
  private loop = false;
  private loopPauseMs = 500;
  private running = false;

  constructor(
    private readonly store: PlaybackStore,
    private readonly events: PlaybackControllerEvents
  ) {}

  get isRunning(): boolean {
    return this.running;
  }

  /** Start (or resume) from the store's current progress. */
  start(speed: number, options?: PlaybackStartOptions): void {
    this.stop();
    this.speed = speed > 0 ? speed : 1;
    if (options?.loop !== undefined) this.loop = options.loop;
    if (options?.loopPauseMs !== undefined) this.loopPauseMs = Math.max(0, options.loopPauseMs);
    this.running = true;
    this.startedAt = null;
    this.holdUntil = null;
    this.lastDrivenProgress = this.store.getFrame().progress;
    this.store.setPlaying(true);
    this.rafHandle = requestAnimationFrame(this.step);
  }

  setSpeed(speed: number): void {
    if (!this.running) {
      this.speed = speed > 0 ? speed : 1;
      return;
    }
    // Re-seed the clock so a mid-play speed change does not jump the playhead.
    this.speed = speed > 0 ? speed : 1;
    this.startedAt = null;
  }

  /** Toggle continuous repeat playback; applies immediately even mid-run. */
  setLoop(loop: boolean): void {
    this.loop = loop;
  }

  /** Configure the brief end-of-rep beat (ms) held before wrapping back to 0. */
  setLoopPause(pauseMs: number): void {
    this.loopPauseMs = Math.max(0, pauseMs);
  }

  stop(): void {
    if (this.rafHandle !== null) {
      cancelAnimationFrame(this.rafHandle);
      this.rafHandle = null;
    }
    this.running = false;
    this.startedAt = null;
    this.holdUntil = null;
    this.lastDrivenProgress = -1;
    this.store.setPlaying(false);
  }

  private restartLoop(timestamp: number): void {
    this.holdUntil = null;
    this.store.advanceLoop();
    this.lastDrivenProgress = 0;
    this.store.seek(0);
    this.startedAt = timestamp;
  }

  private step = (timestamp: number): void => {
    if (!this.running) return;

    const frame = this.store.getFrame();
    const duration = frame.durationSeconds > 0 ? frame.durationSeconds : 1;
    const total = duration / this.speed;

    // Detect manual scrubs or step jumps mid-play (including during an end-of-rep beat).
    const externallyMoved = Math.abs(frame.progress - this.lastDrivenProgress) > 1e-6;
    if (externallyMoved) {
      this.holdUntil = null;
      this.startedAt = timestamp - frame.progress * total * 1000;
    }

    // Hold cleanly on the final frame for the configured between-rep beat so
    // goals, saves, and final catches register before wrapping to 0.
    if (this.holdUntil !== null) {
      if (!this.loop) {
        this.stop();
        this.events.onComplete();
        return;
      }
      if (timestamp >= this.holdUntil) {
        this.restartLoop(timestamp);
      }
      this.rafHandle = requestAnimationFrame(this.step);
      return;
    }

    // Seed from wherever the playhead already is, so pressing play after
    // scrubbing resumes instead of jumping back to zero.
    if (this.startedAt === null) {
      this.startedAt = timestamp - frame.progress * total * 1000;
    }

    const elapsed = (timestamp - this.startedAt) / 1000;
    const progress = Math.min(elapsed / total, 1);

    this.lastDrivenProgress = progress;
    this.store.seek(progress);

    if (progress >= 1) {
      if (this.loop) {
        const completedRep = this.store.getSnapshot().loopCount;
        this.events.onLoopComplete?.(completedRep);
        if (this.loopPauseMs > 0) {
          this.holdUntil = timestamp + this.loopPauseMs;
        } else {
          this.restartLoop(timestamp);
        }
        this.rafHandle = requestAnimationFrame(this.step);
        return;
      }
      this.stop();
      this.events.onComplete();
      return;
    }

    this.rafHandle = requestAnimationFrame(this.step);
  };
}
