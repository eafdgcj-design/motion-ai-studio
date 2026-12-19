import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Direction } from '../types/video';

function wavePath(index: number, seconds: number): string {
  const points: string[] = [];
  const baseY = 26 + index * 22;
  const amp = 7 - index * 1.4;
  const phase = seconds * (0.5 + index * 0.22) + index;
  for (let x = 0; x <= 100; x += 4) {
    const y =
      baseY +
      Math.sin((x / 100) * Math.PI * 2.2 + phase) * amp +
      Math.cos((x / 100) * Math.PI * 1.1 - phase) * 2.2;
    points.push(`${x === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return points.join(' ');
}

/** The moving world behind the text. Its shape language comes from the art director's palette. */
export const Background: React.FC<{ direction: Direction }> = ({ direction }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const seconds = frame / fps;
  const { palette, background } = direction;

  const blobs = [
    { color: palette.accent, x: 22, y: 26, speed: 0.32, opacity: 0.5 },
    { color: palette.accent2, x: 76, y: 64, speed: 0.24, opacity: 0.42 },
    { color: palette.bg2, x: 58, y: 12, speed: 0.4, opacity: 0.55 },
  ];

  return (
    <AbsoluteFill style={{ backgroundColor: palette.bg }}>
      <AbsoluteFill
        style={{ background: `linear-gradient(160deg, ${palette.bg} 0%, ${palette.bg2} 100%)` }}
      />

      {background === 'mesh' &&
        blobs.map((blob, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${blob.x + Math.sin(seconds * blob.speed + i * 1.7) * 9}%`,
              top: `${blob.y + Math.cos(seconds * blob.speed * 0.8 + i) * 7}%`,
              width: '85%',
              aspectRatio: '1',
              transform: 'translate(-50%, -50%)',
              background: `radial-gradient(circle at 50% 50%, ${blob.color} 0%, transparent 62%)`,
              opacity: blob.opacity,
              filter: 'blur(40px)',
            }}
          />
        ))}

      {background === 'waves' && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        >
          {[0, 1, 2, 3].map((i) => (
            <path
              key={i}
              d={wavePath(i, seconds)}
              fill="none"
              stroke={i % 2 === 0 ? palette.accent : palette.accent2}
              strokeWidth={0.4}
              strokeLinecap="round"
              opacity={0.5 - i * 0.09}
            />
          ))}
        </svg>
      )}

      {background === 'rays' && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '48%',
            width: '220%',
            aspectRatio: '1',
            transform: `translate(-50%, -50%) rotate(${seconds * 5}deg)`,
            background: `conic-gradient(from 0deg, ${palette.accent}30 0deg 10deg, transparent 10deg 26deg, ${palette.accent2}26 26deg 36deg, transparent 36deg 54deg)`,
            opacity: 0.75,
            filter: 'blur(2px)',
          }}
        />
      )}

      {background === 'aurora' && (
        <>
          <div
            style={{
              position: 'absolute',
              inset: '-20%',
              background: `linear-gradient(${100 + Math.sin(seconds * 0.3) * 30}deg, transparent 20%, ${palette.accent}55 45%, transparent 62%)`,
              filter: 'blur(60px)',
              transform: `translateY(${Math.sin(seconds * 0.25) * 6}%)`,
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: '-20%',
              background: `linear-gradient(${260 + Math.cos(seconds * 0.22) * 25}deg, transparent 30%, ${palette.accent2}45 55%, transparent 72%)`,
              filter: 'blur(70px)',
            }}
          />
        </>
      )}

      {background === 'grid' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `linear-gradient(${palette.ink}14 1px, transparent 1px), linear-gradient(90deg, ${palette.ink}14 1px, transparent 1px)`,
            backgroundSize: '6% 6%',
            backgroundPosition: `${seconds * 8}px ${seconds * 5}px`,
            maskImage: 'radial-gradient(circle at 50% 45%, black 20%, transparent 78%)',
            WebkitMaskImage: 'radial-gradient(circle at 50% 45%, black 20%, transparent 78%)',
          }}
        />
      )}

      {background === 'grain' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(circle at ${50 + Math.sin(seconds * 0.2) * 12}% ${45 + Math.cos(seconds * 0.16) * 10}%, ${palette.accent}22 0%, transparent 55%)`,
          }}
        />
      )}

      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 42%, transparent 30%, ${palette.bg}cc 100%)`,
          pointerEvents: 'none',
        }}
      />
    </AbsoluteFill>
  );
};
