// Real-time loop playback engine (spec sections 1-14, 41-44).
//
//   LOOP DATA (compiled PatternEvent[])
//     -> LOOP SCHEDULER (this file, Tone.Part on Tone.Transport's clock)
//     -> GUITAR VOICING ENGINE (../loops/voicing.ts)
//     -> GUITAR SOUND ENGINE (./AudioEngine.ts)
//     -> WEB AUDIO -> SPEAKERS
//
// Every note is scheduled against Tone's audio clock via Tone.Part/Transport
// — never setTimeout (spec section 8). Tempo changes go through
// Transport.bpm, which is tempo-elastic by construction: notes scheduled in
// ticks (see ../loops/../audio/scheduling.ts) automatically play faster or
// slower with zero pitch shift and zero rescheduling.

import * as Tone from 'tone';
import { getLoopById } from '../loops';
import { getChordVoicing } from '../loops/voicing';
import type { ChordVoicing } from '../loops/voicing';
import type { GuitarLoop, PatternEvent } from '../loops/types';
import { getAudioEngine } from './AudioEngine';
import { humanizeTimingSeconds, humanizeVelocity, renderEvent } from './eventRendering';
import { DEFAULT_PPQ, nextBarBoundaryTicks, ticksForSlot, ticksPerBar } from './scheduling';

export type LoopPlayerState = 'stopped' | 'counting-in' | 'playing' | 'paused';

export interface PlaybackPosition {
  bar: number;
  /** 0..1 progress through the whole loop. */
  progress: number;
  elapsedSeconds: number;
  totalSeconds: number;
}

export interface LoopPlayerListener {
  onStateChange?: (state: LoopPlayerState) => void;
  onEvent?: (event: PatternEvent, loop: GuitarLoop) => void;
  onPosition?: (position: PlaybackPosition) => void;
  onChordChange?: (symbol: string) => void;
  onLoopChange?: (loop: GuitarLoop) => void;
  onEnded?: () => void;
  onCountIn?: (beatsRemaining: number) => void;
}

export interface ChordProgressionStep {
  symbol: string;
  bars: number;
}

interface PartEventValue {
  time: string;
  event: PatternEvent;
}

const MIN_BPM = 30;
const MAX_BPM = 240;

/**
 * One loop player = one active musical performance: a loop, a chord (or
 * progression), a tempo, and transport state. Screens create one instance
 * and subscribe to it; see src/state/playerStore.ts for the React-facing
 * wrapper.
 */
export class LoopPlayer {
  private loop: GuitarLoop | null = null;
  private part: Tone.Part<PartEventValue> | null = null;
  private state: LoopPlayerState = 'stopped';

  private progression: ChordProgressionStep[] = [];
  private progressionIndex = 0;
  private activeChordSymbol = 'C';
  private pendingChordSymbol: string | null = null;

  private baseBpm = 90;
  private speedMultiplier = 1;
  private loopModeOn = true;
  private metronomeOn = false;
  private metronomeVolume = 0.5;
  private countInBars: 0 | 1 | 2 = 0;

  private listeners = new Set<LoopPlayerListener>();
  private rafHandle: number | null = null;
  private metronomeEventId: number | null = null;
  private endEventId: number | null = null;
  private countInEventIds: number[] = [];

  subscribe(listener: LoopPlayerListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit<K extends keyof LoopPlayerListener>(key: K, ...args: Parameters<NonNullable<LoopPlayerListener[K]>>): void {
    for (const listener of this.listeners) {
      const fn = listener[key] as ((...a: unknown[]) => void) | undefined;
      fn?.(...args);
    }
  }

  private setState(state: LoopPlayerState): void {
    this.state = state;
    this.emit('onStateChange', state);
  }

  get currentState(): LoopPlayerState {
    return this.state;
  }

  get currentLoop(): GuitarLoop | null {
    return this.loop;
  }

  get currentChord(): string {
    return this.activeChordSymbol;
  }

  get bpm(): number {
    return this.baseBpm;
  }

  get effectiveBpm(): number {
    return this.baseBpm * this.speedMultiplier;
  }

  get speed(): number {
    return this.speedMultiplier;
  }

  get isLoopOn(): boolean {
    return this.loopModeOn;
  }

  // --- Setup -----------------------------------------------------------

  /** Must run from a user gesture (spec section 19/41). Loads the guitar voice and resumes the audio context. */
  async init(): Promise<void> {
    const engine = getAudioEngine();
    await engine.resume();
    await engine.load('guitar');
  }

  /** Loads a loop by id. If already playing, the swap happens at the next bar boundary (spec sections 35/40) rather than mid-beat. */
  loadLoop(loopId: string, chordSymbol?: string): void {
    const loop = getLoopById(loopId);
    if (!loop) throw new Error(`Unknown loop id "${loopId}".`);
    if (chordSymbol) this.activeChordSymbol = chordSymbol;
    this.baseBpm = clamp(Math.round((loop.bpmMin + loop.bpmMax) / 2), MIN_BPM, MAX_BPM);

    if (this.state === 'playing' && this.loop) {
      this.scheduleBoundaryAlignedLoopSwap(loop);
    } else {
      this.applyLoop(loop);
    }
  }

  private scheduleBoundaryAlignedLoopSwap(nextLoop: GuitarLoop): void {
    const transport = Tone.getTransport();
    const boundary = nextBarBoundaryTicks(this.loop!, transport.ticks);
    transport.scheduleOnce(() => {
      this.applyLoop(nextLoop);
      if (this.state === 'playing') this.startPart();
    }, `${boundary}i`);
  }

  private applyLoop(loop: GuitarLoop): void {
    this.disposePart();
    this.loop = loop;
    this.emit('onLoopChange', loop);
  }

  // --- Chord control -----------------------------------------------------

  /** Changes the active chord. The SAME loop keeps playing; only the pitches change (spec section 4). Applied at the next bar boundary while playing. */
  setChord(symbol: string): void {
    if (this.state !== 'playing' || !this.loop) {
      this.activeChordSymbol = symbol;
      this.emit('onChordChange', symbol);
      return;
    }
    this.pendingChordSymbol = symbol;
    const transport = Tone.getTransport();
    const boundary = nextBarBoundaryTicks(this.loop, transport.ticks);
    transport.scheduleOnce(() => {
      if (this.pendingChordSymbol) {
        this.activeChordSymbol = this.pendingChordSymbol;
        this.pendingChordSymbol = null;
        this.emit('onChordChange', this.activeChordSymbol);
      }
    }, `${boundary}i`);
  }

  setProgression(steps: ChordProgressionStep[]): void {
    this.progression = steps;
    this.progressionIndex = 0;
    if (steps.length > 0) this.setChord(steps[0].symbol);
  }

  private advanceProgression(): void {
    if (this.progression.length === 0) return;
    this.progressionIndex = (this.progressionIndex + 1) % this.progression.length;
    this.setChord(this.progression[this.progressionIndex].symbol);
  }

  // --- Transport controls ------------------------------------------------

  async play(): Promise<void> {
    if (!this.loop) return;
    await this.init();

    if (this.countInBars > 0 && this.state === 'stopped') {
      await this.playCountIn();
    }
    this.startPart();
  }

  private startPart(): void {
    if (!this.loop) return;
    const transport = Tone.getTransport();
    if (!this.part) this.buildPart(this.loop);
    transport.bpm.value = this.effectiveBpm;
    if (transport.state !== 'started') transport.start();
    this.part!.start(0);
    this.setState('playing');
    this.startMetronomeIfNeeded();
    this.startPositionLoop();
  }

  private async playCountIn(): Promise<void> {
    return new Promise((resolve) => {
      const transport = Tone.getTransport();
      transport.bpm.value = this.effectiveBpm;
      const engine = getAudioEngine();
      const beatsPerBar = numeratorOf(this.loop!.timeSignature);
      const totalBeats = beatsPerBar * this.countInBars;
      this.setState('counting-in');

      // Quarter-note-spaced clicks scheduled as absolute transport seconds
      // (Tone's "4n" strings resolve relative to bpm, so this stays
      // tempo-elastic even though we compute the offsets ourselves).
      const quarterSeconds = Tone.Time('4n').toSeconds();
      const startAt = transport.seconds;
      this.countInEventIds = [];
      for (let i = 0; i < totalBeats; i++) {
        const id = transport.scheduleOnce((time) => {
          engine.triggerClick(time, i % beatsPerBar === 0, this.metronomeVolume);
          Tone.getDraw().schedule(() => this.emit('onCountIn', totalBeats - i), time);
        }, startAt + i * quarterSeconds);
        this.countInEventIds.push(id);
      }
      transport.scheduleOnce(() => resolve(), startAt + totalBeats * quarterSeconds);
    });
  }

  pause(): void {
    Tone.getTransport().pause();
    this.stopPositionLoop();
    this.setState('paused');
  }

  stop(): void {
    const transport = Tone.getTransport();
    transport.stop();
    transport.cancel();
    this.part?.stop(0);
    this.countInEventIds = [];
    this.stopPositionLoop();
    this.setState('stopped');
  }

  restart(): void {
    this.stop();
    void this.play();
  }

  setLoopMode(on: boolean): void {
    this.loopModeOn = on;
    if (this.part) this.part.loop = on;
  }

  setSpeed(multiplier: number): void {
    this.speedMultiplier = clamp(multiplier, 0.25, 2);
    Tone.getTransport().bpm.value = this.effectiveBpm;
  }

  setBpm(bpm: number): void {
    this.baseBpm = clamp(Math.round(bpm), MIN_BPM, MAX_BPM);
    Tone.getTransport().bpm.value = this.effectiveBpm;
  }

  setMetronome(on: boolean, volume = this.metronomeVolume): void {
    this.metronomeOn = on;
    this.metronomeVolume = volume;
    if (on) this.startMetronomeIfNeeded();
    else this.stopMetronome();
  }

  setCountIn(bars: 0 | 1 | 2): void {
    this.countInBars = bars;
  }

  setVolumeDb(db: number): void {
    getAudioEngine().setVolumeDb(db);
  }

  setMuted(muted: boolean): void {
    getAudioEngine().setUserMuted(muted);
  }

  /** Seeks within the current loop; clamps to [0, loop end). */
  seekToProgress(progress: number): void {
    if (!this.loop) return;
    const totalTicks = ticksPerBar(this.loop) * this.loop.loopLengthBars;
    const target = Math.max(0, Math.min(totalTicks - 1, Math.round(progress * totalTicks)));
    Tone.getTransport().ticks = target;
  }

  // --- Part construction ---------------------------------------------------

  private buildPart(loop: GuitarLoop): void {
    const engine = getAudioEngine();
    const events: PartEventValue[] = loop.events.map((event) => ({ time: `${ticksForSlot(loop, event.slot)}i`, event }));

    this.part = new Tone.Part<PartEventValue>((time, value) => {
      const voicing = this.resolveActiveVoicing();
      const rendered = renderEvent(value.event, voicing);
      const jitterSeconds = humanizeTimingSeconds(loop.humanizeTimingMs);
      const scheduledTime = Math.max(time, time + jitterSeconds);

      if (rendered.kind === 'strum') {
        engine.triggerNotes(rendered.notes, scheduledTime, {
          duration: rendered.duration,
          velocity: humanizeVelocity(rendered.velocity, loop.humanizeVelocityPct),
          staggerSeconds: 0.016,
        });
      } else if (rendered.kind === 'pluck') {
        engine.triggerNotes(rendered.notes, scheduledTime, {
          duration: rendered.duration,
          velocity: humanizeVelocity(rendered.velocity, loop.humanizeVelocityPct),
          staggerSeconds: 0,
        });
      } else if (rendered.kind === 'mute') {
        engine.triggerMute(scheduledTime, rendered.velocity);
      }

      Tone.getDraw().schedule(() => this.emit('onEvent', value.event, loop), time);

      // Advance the chord progression once per bar, on the downbeat.
      if (value.event.beat === 1 && this.progression.length > 0) {
        Tone.getDraw().schedule(() => this.maybeAdvanceProgressionForBar(value.event.bar), time);
      }
    }, events);

    this.part.loop = this.loopModeOn;
    this.part.loopEnd = `${ticksPerBar(loop) * loop.loopLengthBars}i`;

    if (!this.loopModeOn) {
      this.endEventId = Tone.getTransport().scheduleOnce(() => {
        Tone.getDraw().schedule(() => {
          this.stop();
          this.emit('onEnded');
        }, Tone.getTransport().seconds);
      }, `${ticksPerBar(loop) * loop.loopLengthBars}i`);
    }
  }

  private barsElapsedSinceStart = 0;

  private maybeAdvanceProgressionForBar(_bar: number): void {
    this.barsElapsedSinceStart += 1;
    const step = this.progression[this.progressionIndex];
    if (!step) return;
    if (this.barsElapsedSinceStart % step.bars === 0) this.advanceProgression();
  }

  private resolveActiveVoicing(): ChordVoicing {
    return getChordVoicing(this.activeChordSymbol);
  }

  private disposePart(): void {
    if (this.endEventId !== null) {
      Tone.getTransport().clear(this.endEventId);
      this.endEventId = null;
    }
    this.part?.dispose();
    this.part = null;
    this.barsElapsedSinceStart = 0;
  }

  // --- Metronome -----------------------------------------------------------

  private startMetronomeIfNeeded(): void {
    if (!this.metronomeOn || !this.loop || this.metronomeEventId !== null) return;
    const engine = getAudioEngine();
    const beatsPerBar = numeratorOf(this.loop.timeSignature);
    let beatCounter = 0;
    this.metronomeEventId = Tone.getTransport().scheduleRepeat((time) => {
      engine.triggerClick(time, beatCounter % beatsPerBar === 0, this.metronomeVolume);
      beatCounter += 1;
    }, '4n');
  }

  private stopMetronome(): void {
    if (this.metronomeEventId !== null) {
      Tone.getTransport().clear(this.metronomeEventId);
      this.metronomeEventId = null;
    }
  }

  // --- Position / seeking UI loop -------------------------------------------

  private startPositionLoop(): void {
    this.stopPositionLoop();
    const tick = () => {
      if (this.loop && this.state === 'playing') {
        const transport = Tone.getTransport();
        const totalTicks = ticksPerBar(this.loop) * this.loop.loopLengthBars;
        const currentTicks = ((transport.ticks % totalTicks) + totalTicks) % totalTicks;
        const bar = Math.floor(currentTicks / ticksPerBar(this.loop)) + 1;
        const totalSeconds = (totalTicks / DEFAULT_PPQ) * (60 / this.effectiveBpm);
        const elapsedSeconds = (currentTicks / DEFAULT_PPQ) * (60 / this.effectiveBpm);
        this.emit('onPosition', { bar, progress: currentTicks / totalTicks, elapsedSeconds, totalSeconds });
      }
      this.rafHandle = requestAnimationFrame(tick);
    };
    this.rafHandle = requestAnimationFrame(tick);
  }

  private stopPositionLoop(): void {
    if (this.rafHandle !== null) {
      cancelAnimationFrame(this.rafHandle);
      this.rafHandle = null;
    }
  }

  dispose(): void {
    this.stop();
    this.disposePart();
    this.stopMetronome();
    this.stopPositionLoop();
    this.listeners.clear();
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function numeratorOf(timeSignature: GuitarLoop['timeSignature']): number {
  return Number(timeSignature.split('/')[0]);
}

let singleton: LoopPlayer | null = null;
export function getLoopPlayer(): LoopPlayer {
  singleton ??= new LoopPlayer();
  return singleton;
}
