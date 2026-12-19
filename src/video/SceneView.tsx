import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { svgToDataUrl } from '../lib/svg';
import type { Direction, Scene } from '../types/video';
import { enterStyle, sceneFade } from './motion';
import { PhotoView } from './PhotoView';

interface Props {
  scene: Scene;
  direction: Direction;
  photos: string[];
  durationInFrames: number;
  isFirst?: boolean;
}

function withEmphasis(text: string, emphasis: string | undefined, color: string) {
  if (!emphasis) return text;
  const at = text.indexOf(emphasis);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <span style={{ color }}>{emphasis}</span>
      {text.slice(at + emphasis.length)}
    </>
  );
}

export const SceneView: React.FC<Props> = ({ scene, direction, photos, durationInFrames, isFirst = false }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const unit = Math.min(width, height);
  const pad = unit * 0.08;
  const isWide = width > height;
  const { palette } = direction;
  const headingFamily = `"${direction.headingFont}", "IBM Plex Sans Arabic", sans-serif`;
  const bodyFamily = `"${direction.bodyFont}", "IBM Plex Sans Arabic", sans-serif`;

  const progress = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 1], {
    extrapolateRight: 'clamp',
  });
  const scale = interpolate(progress, [0, 1], [scene.camera.scaleFrom, scene.camera.scaleTo]);
  const moveX = interpolate(progress, [0, 1], [scene.camera.xFrom, scene.camera.xTo]);
  const moveY = interpolate(progress, [0, 1], [scene.camera.yFrom, scene.camera.yTo]);
  const rotate = interpolate(progress, [0, 1], [-scene.camera.rotate, scene.camera.rotate]);
  const fade = sceneFade(frame, durationInFrames, fps, isFirst);

  const photoSrc = scene.photoIndex !== null && scene.photoIndex !== undefined ? photos[scene.photoIndex] : undefined;
  const photoVariant = scene.photoFrame ?? 'clean';
  const isPhotoScene = scene.kind === 'photo' && !!photoSrc && photoVariant === 'full';

  const enter = (delay: number) => enterStyle(frame, fps, scene.motion, delay, unit);
  const softEnter = (delay: number) => enterStyle(frame, fps, 'drift', delay, unit);

  const headlineSize =
    scene.kind === 'hook'
      ? unit * 0.092
      : scene.kind === 'quote'
        ? unit * 0.06
        : scene.kind === 'cta'
          ? unit * 0.082
          : scene.kind === 'photo'
            ? unit * 0.062
            : unit * 0.074;

  const headlineStyle: React.CSSProperties = {
    margin: 0,
    fontFamily: headingFamily,
    fontWeight: 800,
    fontSize: headlineSize,
    lineHeight: 1.24,
    letterSpacing: '-0.015em',
    color: palette.ink,
    textWrap: 'balance' as React.CSSProperties['textWrap'],
  };

  const sublineStyle: React.CSSProperties = {
    margin: 0,
    fontFamily: bodyFamily,
    fontWeight: 400,
    fontSize: unit * 0.032,
    lineHeight: 1.65,
    color: palette.ink,
    opacity: 0.82,
    maxWidth: '92%',
  };

  const kickerStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: unit * 0.014,
    fontFamily: bodyFamily,
    fontSize: unit * 0.022,
    fontWeight: 600,
    letterSpacing: '0.16em',
    color: palette.accent,
  };

  const art = scene.svgArt;
  const artUrl = art ? svgToDataUrl(art.svg) : null;

  const artLayer = (() => {
    if (!artUrl || !art) return null;
    if (isPhotoScene) return null;
    const base: React.CSSProperties = {
      position: 'absolute',
      opacity: art.opacity,
      pointerEvents: 'none',
    };
    if (art.placement === 'backdrop') {
      return (
        <img
          src={artUrl}
          alt=""
          style={{
            ...base,
            inset: '-8%',
            width: '116%',
            height: '116%',
            objectFit: 'contain',
            transform: 'rotate(-4deg) scale(1.05)',
          }}
        />
      );
    }
    if (art.placement === 'side') {
      return (
        <img
          src={artUrl}
          alt=""
          style={{ ...base, top: '10%', right: '-12%', width: unit * 0.46, height: unit * 0.46 }}
        />
      );
    }
    if (art.placement === 'badge') {
      return (
        <img
          src={artUrl}
          alt=""
          style={{ ...base, top: pad * 0.4, right: pad * 0.2, width: unit * 0.16, height: unit * 0.16 }}
        />
      );
    }
    return (
      <img
        src={artUrl}
        alt=""
        style={{
          ...base,
          bottom: '-6%',
          left: '-8%',
          width: unit * 0.52,
          height: unit * 0.52,
          transform: 'rotate(-8deg)',
        }}
      />
    );
  })();

  const headlineBlock = (delay: number, align: 'right' | 'center' = 'right') => (
    <div style={{ ...enter(delay), width: '100%' }}>
      <h1 style={{ ...headlineStyle, textAlign: align }}>{withEmphasis(scene.headline, scene.emphasis, palette.accent)}</h1>
    </div>
  );

  const sublineBlock = (delay: number, align: 'right' | 'center' = 'right') =>
    scene.subline ? (
      <div style={{ ...softEnter(delay), width: '100%' }}>
        <p style={{ ...sublineStyle, textAlign: align, marginInline: align === 'center' ? 'auto' : 0 }}>
          {scene.subline}
        </p>
      </div>
    ) : null;

  const kickerBlock = (delay: number, align: 'right' | 'center' = 'right') =>
    scene.kicker ? (
      <div style={{ ...enter(delay), display: 'flex', justifyContent: align === 'center' ? 'center' : 'flex-start' }}>
        <span style={kickerStyle}>
          <span style={{ width: unit * 0.045, height: 2, background: palette.accent, display: 'inline-block' }} />
          {scene.kicker}
        </span>
      </div>
    ) : null;

  const photoBox = (() => {
    if (!photoSrc) return null;
    const availableH = (height - pad * 2) * (isWide ? 0.82 : 0.52);
    const availableW = (width - pad * 2) * (isWide ? 0.42 : 0.92);
    const ratio = photoVariant === 'phone' ? 9 / 19.5 : 4 / 3;
    let boxH = availableH;
    let boxW = boxH * ratio;
    if (boxW > availableW) {
      boxW = availableW;
      boxH = boxW / ratio;
    }
    return <PhotoView src={photoSrc} variant={photoVariant} width={boxW} height={boxH} unit={unit} accent={palette.accent} />;
  })();

  const content = (() => {
    switch (scene.kind) {
      case 'hook':
        return (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              gap: unit * 0.036,
              position: 'relative',
              zIndex: 1,
            }}
          >
            {kickerBlock(0, 'center')}
            {headlineBlock(2, 'center')}
            {sublineBlock(9, 'center')}
          </div>
        );

      case 'statement':
        return (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: unit * 0.028, zIndex: 1 }}>
            <div
              style={{
                borderRight: `${Math.max(4, unit * 0.008)}px solid ${palette.accent}`,
                paddingRight: unit * 0.04,
                display: 'flex',
                flexDirection: 'column',
                gap: unit * 0.024,
              }}
            >
              {headlineBlock(1)}
              {sublineBlock(9)}
            </div>
          </div>
        );

      case 'feature':
        if (isWide) {
          return (
            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                gap: unit * 0.045,
                zIndex: 1,
                minHeight: 0,
              }}
            >
              <div style={{ flex: '1 1 54%', display: 'flex', flexDirection: 'column', gap: unit * 0.026, justifyContent: 'center' }}>
                {kickerBlock(0)}
                {headlineBlock(2)}
                {sublineBlock(10)}
              </div>
              {photoBox ? (
                <div style={{ flex: '0 0 40%', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                  {photoBox}
                </div>
              ) : null}
            </div>
          );
        }
        return (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: unit * 0.03, zIndex: 1, minHeight: 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: unit * 0.018 }}>
              {kickerBlock(0)}
              {headlineBlock(2)}
            </div>
            {photoBox ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 0 }}>
                {photoBox}
              </div>
            ) : (
              <div style={{ flex: 1 }} />
            )}
            {sublineBlock(12)}
          </div>
        );

      case 'list':
        return (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: unit * 0.034, zIndex: 1 }}>
            {kickerBlock(0)}
            {headlineBlock(2)}
            <div style={{ display: 'flex', flexDirection: 'column', gap: unit * 0.022, marginTop: unit * 0.012 }}>
              {(scene.items ?? []).map((item, i) => (
                <div key={i} style={{ ...enter(10 + i * 4), display: 'flex', alignItems: 'center', gap: unit * 0.02 }}>
                  <span
                    style={{
                      width: unit * 0.048,
                      height: unit * 0.048,
                      borderRadius: 999,
                      background: i % 2 === 0 ? palette.accent : palette.accent2,
                      color: palette.bg,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: bodyFamily,
                      fontWeight: 700,
                      fontSize: unit * 0.022,
                      flexShrink: 0,
                    }}
                  >
                    {i + 1}
                  </span>
                  <span
                    style={{
                      fontFamily: bodyFamily,
                      fontSize: unit * 0.034,
                      color: palette.ink,
                      opacity: 0.92,
                      lineHeight: 1.4,
                    }}
                  >
                    {item}
                  </span>
                </div>
              ))}
            </div>
            {sublineBlock(18)}
          </div>
        );

      case 'quote':
        return (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              gap: unit * 0.026,
              zIndex: 1,
            }}
          >
            <div style={{ ...enter(0), display: 'flex', alignItems: 'center', gap: unit * 0.012 }}>
              <span
                style={{
                  display: 'inline-block',
                  width: unit * 0.085,
                  height: Math.max(3, unit * 0.006),
                  borderRadius: 999,
                  background: palette.accent,
                }}
              />
              <span
                style={{
                  display: 'inline-block',
                  width: unit * 0.022,
                  height: Math.max(3, unit * 0.006),
                  borderRadius: 999,
                  background: palette.accent2,
                }}
              />
            </div>
            {headlineBlock(3, 'center')}
            {scene.subline ? (
              <div style={{ ...softEnter(12), display: 'flex', alignItems: 'center', gap: unit * 0.016 }}>
                <span style={{ width: unit * 0.05, height: 2, background: palette.accent, display: 'inline-block' }} />
                <span style={{ fontFamily: bodyFamily, fontSize: unit * 0.026, color: palette.ink, opacity: 0.75 }}>
                  {scene.subline}
                </span>
              </div>
            ) : null}
          </div>
        );

      case 'photo':
        return (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              gap: unit * 0.022,
              zIndex: 1,
            }}
          >
            {photoSrc && !isPhotoScene ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 0 }}>
                {photoBox}
              </div>
            ) : null}
            {headlineBlock(2)}
            {sublineBlock(10)}
          </div>
        );

      case 'cta':
      default:
        return (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              gap: unit * 0.03,
              zIndex: 1,
            }}
          >
            {scene.kicker ? (
              <div style={{ ...enter(0) }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: `${unit * 0.014}px ${unit * 0.032}px`,
                    borderRadius: 999,
                    background: palette.accent,
                    color: palette.bg,
                    fontFamily: bodyFamily,
                    fontSize: unit * 0.024,
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                  }}
                >
                  {scene.kicker}
                </span>
              </div>
            ) : null}
            {headlineBlock(3, 'center')}
            {sublineBlock(11, 'center')}
          </div>
        );
    }
  })();

  return (
    <AbsoluteFill style={{ opacity: fade }}>
      <AbsoluteFill
        style={{
          transform: `scale(${scale}) translate(${moveX}%, ${moveY}%) rotate(${rotate}deg)`,
          transformOrigin: '50% 50%',
        }}
      >
        {isPhotoScene && photoSrc ? (
          <PhotoView src={photoSrc} variant="full" width={width} height={height} unit={unit} accent={palette.accent} />
        ) : null}
        {artLayer}
        <AbsoluteFill
          style={{
            padding: pad,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          {content}
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
