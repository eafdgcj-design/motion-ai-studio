import { AbsoluteFill } from 'remotion';
import type { PhotoFrame } from '../types/video';

interface Props {
  src: string;
  variant: PhotoFrame;
  width: number;
  height: number;
  unit: number;
  accent: string;
}

/** Photos always land inside a designed frame, never raw on the canvas. */
export const PhotoView: React.FC<Props> = ({ src, variant, width, height, unit, accent }) => {
  if (variant === 'full') {
    return (
      <AbsoluteFill>
        <img
          src={src}
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
        <AbsoluteFill
          style={{
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.12) 45%, rgba(0,0,0,0.72) 100%)',
          }}
        />
      </AbsoluteFill>
    );
  }

  const radius = unit * (variant === 'phone' ? 0.052 : variant === 'glass' ? 0.04 : 0.03);
  const bezel = unit * 0.012;

  if (variant === 'phone') {
    const w = height * (9 / 19.5);
    return (
      <div
        style={{
          width: w,
          height,
          borderRadius: radius,
          background: '#0b1116',
          padding: bezel,
          boxSizing: 'border-box',
          boxShadow: `0 ${unit * 0.03}px ${unit * 0.07}px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.08)`,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: bezel * 0.9,
            left: '50%',
            transform: 'translateX(-50%)',
            width: w * 0.3,
            height: bezel * 0.85,
            borderRadius: 999,
            background: '#0b1116',
            zIndex: 2,
          }}
        />
        <img
          src={src}
          alt=""
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            borderRadius: radius - bezel,
            display: 'block',
          }}
        />
      </div>
    );
  }

  if (variant === 'circle') {
    const size = Math.min(width, height);
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          overflow: 'hidden',
          border: `${unit * 0.006}px solid ${accent}66`,
          boxShadow: `0 ${unit * 0.02}px ${unit * 0.05}px rgba(0,0,0,0.35)`,
        }}
      >
        <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </div>
    );
  }

  if (variant === 'glass') {
    return (
      <div
        style={{
          width,
          height,
          borderRadius: radius,
          padding: bezel,
          boxSizing: 'border-box',
          background: 'rgba(255,255,255,0.14)',
          border: '1px solid rgba(255,255,255,0.3)',
          boxShadow: `0 ${unit * 0.03}px ${unit * 0.08}px rgba(0,0,0,0.35)`,
          backdropFilter: 'blur(16px)',
        }}
      >
        <img
          src={src}
          alt=""
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            borderRadius: radius - bezel,
            display: 'block',
          }}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        width,
        height,
        borderRadius: radius,
        overflow: 'hidden',
        boxShadow: `0 ${unit * 0.028}px ${unit * 0.07}px rgba(0,0,0,0.4)`,
        border: '1px solid rgba(255,255,255,0.14)',
      }}
    >
      <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
    </div>
  );
};
