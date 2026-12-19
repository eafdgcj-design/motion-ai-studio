import { AbsoluteFill, useCurrentFrame } from 'remotion';

const NOISE_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/></filter><rect width='140' height='140' filter='url(#n)'/></svg>",
)}`;

export const GrainOverlay: React.FC<{ amount: number }> = ({ amount }) => {
  const frame = useCurrentFrame();
  if (amount <= 0.01) return null;
  const shift = (frame * 3) % 140;
  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        opacity: Math.min(0.32, amount * 0.3),
        mixBlendMode: 'overlay',
        backgroundImage: `url("${NOISE_URL}")`,
        backgroundSize: '140px 140px',
        backgroundPosition: `${shift}px ${-shift}px`,
      }}
    />
  );
};
