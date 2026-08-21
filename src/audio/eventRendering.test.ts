import { describe, expect, it } from 'vitest';
import { ACOUSTIC_GUITAR_LOOP_LIBRARY, getLoopById } from '../loops';
import { getChordVoicing } from '../loops/voicing';
import { humanizeTimingSeconds, humanizeVelocity, renderEvent } from './eventRendering';

describe('renderEvent — strums', () => {
  it('a DOWN event strums low-to-high through the sounding strings', () => {
    const voicing = getChordVoicing('C'); // x 3 2 0 1 0 -> C3 E3 G3 C4 E4 low to high
    const event = { bar: 1, beat: 1, slot: 0, type: 'DOWN' as const, accent: false, velocity: 0.6 };
    const rendered = renderEvent(event, voicing);
    expect(rendered).toMatchObject({ kind: 'strum', notes: ['C3', 'E3', 'G3', 'C4', 'E4'] });
  });

  it('an UP event strums the same strings in reverse', () => {
    const voicing = getChordVoicing('C');
    const event = { bar: 1, beat: 1.5, slot: 1, type: 'UP' as const, accent: false, velocity: 0.6 };
    const rendered = renderEvent(event, voicing);
    expect(rendered).toMatchObject({ kind: 'strum', notes: ['E4', 'C4', 'G3', 'E3', 'C3'] });
  });

  it('ghost strokes use a shorter duration than full strums but the same note set', () => {
    const voicing = getChordVoicing('G');
    const down = renderEvent({ bar: 1, beat: 1, slot: 0, type: 'DOWN', accent: false, velocity: 0.6 }, voicing);
    const ghost = renderEvent({ bar: 1, beat: 1, slot: 0, type: 'GHOST_DOWN', accent: false, velocity: 0.3 }, voicing);
    expect(down.kind).toBe('strum');
    expect(ghost.kind).toBe('strum');
    if (down.kind === 'strum' && ghost.kind === 'strum') {
      expect(ghost.duration).not.toBe(down.duration);
      expect(ghost.notes).toEqual(down.notes);
    }
  });
});

describe('renderEvent — bass, finger, string', () => {
  it('a BASS event with no explicit string uses the voicing\'s lowest sounding string', () => {
    const voicing = getChordVoicing('G'); // lowest sounding string is 6 (low E, root G)
    const rendered = renderEvent({ bar: 1, beat: 1, slot: 0, type: 'BASS', accent: false, velocity: 0.6 }, voicing);
    expect(rendered).toEqual({ kind: 'pluck', notes: ['G2'], duration: '4n', velocity: 0.6 });
  });

  it('a FINGER event with an explicit string resolves through the voicing', () => {
    const voicing = getChordVoicing('Am'); // x 0 2 2 1 0
    const rendered = renderEvent({ bar: 1, beat: 1, slot: 0, type: 'FINGER', finger: 'I', string: 3, accent: false, velocity: 0.6 }, voicing);
    expect(rendered).toEqual({ kind: 'pluck', notes: ['A3'], duration: '4n', velocity: 0.6 });
  });

  it('a FINGER event without an explicit string falls back to a sensible string per digit', () => {
    const voicing = getChordVoicing('Am');
    const thumb = renderEvent({ bar: 1, beat: 1, slot: 0, type: 'FINGER', finger: 'P', accent: false, velocity: 0.6 }, voicing);
    const ring = renderEvent({ bar: 1, beat: 1, slot: 0, type: 'FINGER', finger: 'A', accent: false, velocity: 0.6 }, voicing);
    expect(thumb.kind).toBe('pluck');
    expect(ring.kind).toBe('pluck');
  });

  it('a STRING (arpeggio) event resolves the given string number', () => {
    const voicing = getChordVoicing('C');
    const rendered = renderEvent({ bar: 1, beat: 1, slot: 0, type: 'STRING', string: 5, accent: false, velocity: 0.6 }, voicing);
    expect(rendered).toEqual({ kind: 'pluck', notes: ['C3'], duration: '4n', velocity: 0.6 });
  });

  it('resolves to silent when the requested string is muted in this voicing', () => {
    const voicing = getChordVoicing('C'); // string 6 is muted (x)
    const rendered = renderEvent({ bar: 1, beat: 1, slot: 0, type: 'STRING', string: 6, accent: false, velocity: 0.6 }, voicing);
    expect(rendered.kind).toBe('silent');
  });
});

describe('renderEvent — mute, hold, rest', () => {
  it('a MUTE event renders as percussive, not pitched', () => {
    const voicing = getChordVoicing('C');
    expect(renderEvent({ bar: 1, beat: 1, slot: 0, type: 'MUTE', accent: false, velocity: 0.5 }, voicing)).toEqual({
      kind: 'mute',
      velocity: 0.5,
    });
  });

  it('HOLD and REST render as silent (nothing scheduled)', () => {
    const voicing = getChordVoicing('C');
    expect(renderEvent({ bar: 1, beat: 1, slot: 0, type: 'HOLD', accent: false, velocity: 0 }, voicing).kind).toBe('silent');
    expect(renderEvent({ bar: 1, beat: 1, slot: 0, type: 'REST', accent: false, velocity: 0 }, voicing).kind).toBe('silent');
  });
});

describe('renderEvent — every event of every loop over every offered chord renders without throwing', () => {
  const sampleChords = ['C', 'Cm', 'G', 'Am', 'F', 'F#m', 'B7'];
  it('produces a valid RenderedEvent for the full library x sample chords', () => {
    for (const loop of ACOUSTIC_GUITAR_LOOP_LIBRARY) {
      for (const chord of sampleChords) {
        const voicing = getChordVoicing(chord);
        for (const event of loop.events) {
          const rendered = renderEvent(event, voicing);
          expect(['strum', 'pluck', 'mute', 'silent']).toContain(rendered.kind);
        }
      }
    }
  });

  it('the same loop pattern renders different real notes over different chords (chord-agnostic pattern, chord-specific pitch)', () => {
    const loop = getLoopById('ARPEGGIO_006')!; // Classic Broken Chord: 5 3 2 3 1 3 2 3
    const overC = loop.events.map((e) => renderEvent(e, getChordVoicing('C')));
    const overG = loop.events.map((e) => renderEvent(e, getChordVoicing('G')));
    expect(overC).not.toEqual(overG);
    expect(overC.length).toBe(overG.length);
  });
});

describe('humanization helpers', () => {
  it('velocity jitter stays within 0..1 and respects the percent bound with a deterministic RNG', () => {
    const up = humanizeVelocity(0.9, 10, () => 1); // max positive jitter
    const down = humanizeVelocity(0.2, 10, () => 0); // max negative jitter
    expect(up).toBeCloseTo(0.99, 5);
    expect(down).toBeCloseTo(0.18, 5);
    expect(up).toBeLessThanOrEqual(1);
    expect(down).toBeGreaterThanOrEqual(0);
  });

  it('timing jitter stays within +/- humanizeTimingMs', () => {
    expect(humanizeTimingSeconds(15, () => 1)).toBeCloseTo(0.015, 6);
    expect(humanizeTimingSeconds(15, () => 0)).toBeCloseTo(-0.015, 6);
    expect(humanizeTimingSeconds(15, () => 0.5)).toBeCloseTo(0, 6);
  });
});
