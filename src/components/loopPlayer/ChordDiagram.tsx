import { getChordVoicing } from '../../loops/voicing';

/** A small, honest fretboard diagram — 6 strings x 4 frets — driven by the same voicing data the audio engine plays. */
export function ChordDiagram({ symbol, size = 96 }: { symbol: string; size?: number }) {
  const voicing = getChordVoicing(symbol);
  const frettedNumbers = voicing.frets.filter((f): f is number => f !== null && f > 0);
  const minFret = frettedNumbers.length > 0 ? Math.min(...frettedNumbers) : 0;
  const baseFret = minFret > 2 ? minFret : 0;
  const fretCount = 4;

  const stringX = (stringIndex: number) => (size * (stringIndex + 0.5)) / 6;
  const fretY = (fret: number) => (size * 0.18) + (fret * (size * 0.68)) / fretCount;

  return (
    <svg width={size} height={size * 1.1} viewBox={`0 0 ${size} ${size * 1.1}`} role="img" aria-label={`Chord diagram for ${symbol}`}>
      {baseFret > 0 && (
        <text x={size + 2} y={fretY(0.5)} fontSize={size * 0.09} fill="currentColor" className="fill-airband-text-muted">
          {baseFret + 1}fr
        </text>
      )}
      {/* nut / top fret */}
      <rect x={stringX(0)} y={fretY(0)} width={stringX(5) - stringX(0)} height={baseFret > 0 ? 1.5 : 3} className="fill-airband-text" />
      {/* frets */}
      {Array.from({ length: fretCount }, (_, i) => i + 1).map((f) => (
        <line key={f} x1={stringX(0)} x2={stringX(5)} y1={fretY(f)} y2={fretY(f)} className="stroke-airband-text-muted" strokeWidth={1} />
      ))}
      {/* strings */}
      {Array.from({ length: 6 }, (_, i) => i).map((i) => (
        <line key={i} x1={stringX(i)} x2={stringX(i)} y1={fretY(0)} y2={fretY(fretCount)} className="stroke-airband-text-muted" strokeWidth={1} />
      ))}
      {/* markers, string index 0 = string 6 (low E), rendered left to right low->high like a guitarist's view */}
      {voicing.frets.map((fret, i) => {
        const x = stringX(i);
        if (fret === null) {
          return (
            <text key={i} x={x} y={fretY(0) - size * 0.05} textAnchor="middle" fontSize={size * 0.12} className="fill-airband-text-muted">
              ×
            </text>
          );
        }
        if (fret === 0) {
          return (
            <circle key={i} cx={x} cy={fretY(0) - size * 0.08} r={size * 0.035} className="fill-none stroke-airband-text" strokeWidth={1.5} />
          );
        }
        const relativeFret = fret - baseFret;
        return <circle key={i} cx={x} cy={fretY(relativeFret - 0.5)} r={size * 0.05} className="fill-airband-primary" />;
      })}
    </svg>
  );
}
