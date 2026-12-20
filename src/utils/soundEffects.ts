/**
 * Accessible Audio Engine (Earcons & Auditory Cues)
 * Uses Web Audio API without requiring any external mp3 files.
 */

class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  public enabled: boolean = true;
  private activeSoundCount = 0;
  private lastSoundEndTime = 0;
  private soundStartListeners: Set<() => void> = new Set();
  private soundEndListeners: Set<() => void> = new Set();

  public isPlaying(): boolean {
    return this.activeSoundCount > 0;
  }

  public isEchoGuardActive(): boolean {
    return this.isPlaying() || Date.now() - this.lastSoundEndTime < 300;
  }

  public onSoundStart(cb: () => void): () => void {
    this.soundStartListeners.add(cb);
    return () => this.soundStartListeners.delete(cb);
  }

  public onSoundEnd(cb: () => void): () => void {
    this.soundEndListeners.add(cb);
    return () => this.soundEndListeners.delete(cb);
  }

  private notifySoundStart() {
    this.activeSoundCount++;
    this.soundStartListeners.forEach((cb) => {
      try {
        cb();
      } catch {}
    });
  }

  private notifySoundEnd(delayMs: number) {
    setTimeout(() => {
      this.activeSoundCount = Math.max(0, this.activeSoundCount - 1);
      if (this.activeSoundCount === 0) {
        this.lastSoundEndTime = Date.now();
        this.soundEndListeners.forEach((cb) => {
          try {
            cb();
          } catch {}
        });
      }
    }, Math.max(20, delayMs));
  }

  public initCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public unlock() {
    this.initCtx();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  // Soft tone generator
  private playSequence(
    notes: Array<{ frequency: number; type?: OscillatorType; delaySec: number; durationSec: number; gain: number }>,
    endDelayMs: number
  ) {
    if (!this.enabled) return;
    let started = false;
    try {
      this.initCtx();
      if (!this.ctx) return;

      this.notifySoundStart();
      started = true;
      const now = this.ctx.currentTime;

      for (const note of notes) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        if (note.type) osc.type = note.type;
        osc.frequency.setValueAtTime(note.frequency, now + note.delaySec);
        gain.gain.setValueAtTime(note.gain, now + note.delaySec);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delaySec + note.durationSec);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + note.delaySec);
        osc.stop(now + note.delaySec + note.durationSec);
      }

      this.notifySoundEnd(endDelayMs);
    } catch {
      if (started) {
        this.notifySoundEnd(0);
      }
    }
  }

  private playTone(frequency: number, type: OscillatorType, duration: number, gainValue = 0.22) {
    this.playSequence(
      [{ frequency, type, delaySec: 0, durationSec: duration, gain: gainValue }],
      duration * 1000 + 40
    );
  }

  // Earcon: Navigation (Next / Previous)
  playNavigate() {
    this.playTone(440, 'sine', 0.08, 0.2); // A4
  }

  // Earcon: Option Selected (1, 2, 3, 4)
  playSelect() {
    this.playTone(660, 'sine', 0.1, 0.25); // E5
  }

  // Earcon: Marked for Review (Chime)
  playMark() {
    this.playSequence(
      [
        { frequency: 523.25, delaySec: 0, durationSec: 0.12, gain: 0.22 },
        { frequency: 659.25, delaySec: 0.08, durationSec: 0.12, gain: 0.22 },
      ],
      240
    );
  }

  // Earcon: Clear Selection
  playClear() {
    this.playTone(330, 'triangle', 0.12, 0.2);
  }

  // Earcon: Microphone Started Listening (Ascending double chime)
  playMicStart() {
    this.playSequence(
      [
        { frequency: 523.25, type: 'sine', delaySec: 0, durationSec: 0.14, gain: 0.25 },
        { frequency: 783.99, type: 'sine', delaySec: 0.09, durationSec: 0.14, gain: 0.25 },
      ],
      280
    );
  }

  // Earcon: Microphone Paused/Stopped (Descending gentle chime)
  playMicStop() {
    this.playSequence(
      [
        { frequency: 659.25, type: 'sine', delaySec: 0, durationSec: 0.12, gain: 0.18 },
        { frequency: 440, type: 'sine', delaySec: 0.08, durationSec: 0.12, gain: 0.18 },
      ],
      240
    );
  }

  // Earcon: Timer Milestone Alert
  playTimerAlert() {
    this.playSequence(
      [
        { frequency: 880, delaySec: 0, durationSec: 0.1, gain: 0.25 },
        { frequency: 880, delaySec: 0.15, durationSec: 0.1, gain: 0.25 },
        { frequency: 880, delaySec: 0.3, durationSec: 0.1, gain: 0.25 },
      ],
      480
    );
  }

  // Earcon: Submission Celebration Fanfare
  playSuccess() {
    this.playSequence(
      [
        { frequency: 440, delaySec: 0, durationSec: 0.25, gain: 0.25 },
        { frequency: 554.37, delaySec: 0.1, durationSec: 0.25, gain: 0.25 },
        { frequency: 659.25, delaySec: 0.2, durationSec: 0.25, gain: 0.25 },
        { frequency: 880, delaySec: 0.3, durationSec: 0.25, gain: 0.25 },
      ],
      620
    );
  }
}

export const soundEffects = new SoundEffectsEngine();

// Auto-unlock audio context on user interaction to comply with modern browser autoplay policies
if (typeof window !== 'undefined') {
  const handleInteraction = () => {
    soundEffects.unlock();
  };
  window.addEventListener('click', handleInteraction, { passive: true, once: true });
  window.addEventListener('keydown', handleInteraction, { passive: true, once: true });
  window.addEventListener('touchstart', handleInteraction, { passive: true, once: true });
}
