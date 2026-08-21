// Offline rendering + WAV export (spec section 35).
//
// Bounces a loop (optionally over a chord progression) to a real audio
// buffer using Tone.Offline — the same OfflineAudioContext-backed renderer
// Tone.js uses internally — then encodes it as a 16-bit PCM WAV file and
// triggers a real browser download. This is the production app running in
// a real browser tab, not a sandboxed preview, so a plain download link
// works normally.
//
// No commercial/copyrighted recordings are involved: everything here is
// the app's own synthesized instrument voice, rendered fresh per export.

import * as Tone from 'tone';
import { getChordVoicing } from '../loops/voicing';
import type { GuitarLoop } from '../loops/types';
import { buildNoiseVoice, buildVoice } from './AudioEngine';
import { renderEvent } from './eventRendering';
import { secondsForSlot, secondsPerBar } from './scheduling';

export interface ChordProgressionStep {
  symbol: string;
  bars: number;
}

export interface RenderRequest {
  loop: GuitarLoop;
  bpm: number;
  /** Total bars to render; the loop's own pattern repeats to fill this length. */
  totalBars: number;
  /** A chord progression to cycle through; falls back to `chord` for every bar if omitted. */
  progression?: ChordProgressionStep[];
  chord?: string;
}

function chordForEachBar(request: RenderRequest): string[] {
  const bars: string[] = [];
  if (request.progression && request.progression.length > 0) {
    let i = 0;
    while (bars.length < request.totalBars) {
      const step = request.progression[i % request.progression.length];
      for (let b = 0; b < step.bars && bars.length < request.totalBars; b++) bars.push(step.symbol);
      i += 1;
    }
  } else {
    for (let b = 0; b < request.totalBars; b++) bars.push(request.chord ?? 'C');
  }
  return bars;
}

/** Renders the given loop/progression to an in-memory audio buffer. Pure Tone.Offline — no effect on live playback. */
export async function renderPerformanceToBuffer(request: RenderRequest): Promise<Tone.ToneAudioBuffer> {
  const { loop, bpm, totalBars } = request;
  const barSeconds = secondsPerBar(loop.timeSignature, bpm);
  const tailSeconds = 1.5; // let the last chord's release ring out
  const duration = totalBars * barSeconds + tailSeconds;
  const chordPerBar = chordForEachBar(request);

  return Tone.Offline(() => {
    const voice = buildVoice('guitar').toDestination();
    const noise = buildNoiseVoice().toDestination();

    let repeatIndex = 0;
    let barsRendered = 0;
    while (barsRendered < totalBars) {
      for (const event of loop.events) {
        const absoluteBar = repeatIndex * loop.loopLengthBars + (event.bar - 1);
        if (absoluteBar >= totalBars) continue;
        const time = repeatIndex * loop.loopLengthBars * barSeconds + secondsForSlot(loop, event.slot, bpm);
        const voicing = getChordVoicing(chordPerBar[absoluteBar] ?? chordPerBar[chordPerBar.length - 1]);
        const rendered = renderEvent(event, voicing);

        if (rendered.kind === 'strum') {
          rendered.notes.forEach((note, i) => {
            voice.triggerAttackRelease(note, rendered.duration, time + i * 0.016, rendered.velocity);
          });
        } else if (rendered.kind === 'pluck') {
          rendered.notes.forEach((note) => voice.triggerAttackRelease(note, rendered.duration, time, rendered.velocity));
        } else if (rendered.kind === 'mute') {
          noise.triggerAttackRelease('16n', time, rendered.velocity);
        }
      }
      repeatIndex += 1;
      barsRendered += loop.loopLengthBars;
    }
  }, duration);
}

/** Encodes a Tone.ToneAudioBuffer as a 16-bit PCM WAV Blob. */
export function encodeWav(buffer: Tone.ToneAudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const channelData: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) channelData.push(buffer.getChannelData(c));
  const frameCount = channelData[0]?.length ?? 0;

  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = frameCount * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true); // byte rate
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < frameCount; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channelData[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}

/** Renders and immediately triggers a browser download — the full "Export" flow. */
export async function exportLoopAsWav(request: RenderRequest, filename: string): Promise<void> {
  const buffer = await renderPerformanceToBuffer(request);
  const blob = encodeWav(buffer);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.wav') ? filename : `${filename}.wav`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
