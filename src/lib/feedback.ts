// Haptics and soft sound cues.

import { settings } from './settings.svelte';

/** `ready`: the microphone is open, speak now (vibration only – a sound could be recorded). */
export type Cue = 'tap' | 'ready' | 'right' | 'almost' | 'wrong' | 'done';

export function haptic(kind: Cue): void {
  if (!settings.haptics || !('vibrate' in navigator)) return;
  const patterns: Record<Cue, number | number[]> = {
    tap: 6,
    ready: 35,
    right: [10, 40, 14],
    almost: [10, 50, 10],
    wrong: [24, 60, 24],
    done: [12, 50, 12, 50, 30],
  };
  navigator.vibrate(patterns[kind]);
}

let ctx: AudioContext | null = null;

function tone(freq: number, at: number, dur: number, gain = 0.05, type: OscillatorType = 'sine'): void {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(ctx.destination);
  o.start(at);
  o.stop(at + dur + 0.05);
}

export function chime(kind: Exclude<Cue, 'tap' | 'ready'>): void {
  if (!settings.sounds) return;
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime + 0.01;
    switch (kind) {
      case 'right':
        tone(659, t, 0.14);
        tone(988, t + 0.09, 0.22);
        break;
      case 'almost':
        tone(587, t, 0.14);
        tone(698, t + 0.1, 0.2);
        break;
      case 'wrong':
        tone(311, t, 0.18, 0.04, 'triangle');
        tone(262, t + 0.13, 0.26, 0.04, 'triangle');
        break;
      case 'done':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.32, 0.045));
        break;
    }
  } catch {
    /* audio unavailable */
  }
}

export function feedback(kind: Exclude<Cue, 'tap' | 'ready'>): void {
  haptic(kind);
  chime(kind);
}
