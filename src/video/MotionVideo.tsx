import { AbsoluteFill, Sequence, useVideoConfig } from 'remotion';
import type { VideoSpec } from '../types/video';
import { Background } from './Background';
import { GrainOverlay } from './Grain';
import { SceneView } from './SceneView';

export interface MotionVideoProps {
  spec: VideoSpec;
  photos: string[];
}

/** The preview engine: one continuous world, scenes cut on a shared camera rhythm. */
export const MotionVideo: React.FC<MotionVideoProps> = ({ spec, photos }) => {
  const { fps } = useVideoConfig();
  const { direction } = spec;

  let cursor = 0;
  const scenes = direction.scenes.map((scene, index) => {
    const durationInFrames = Math.max(1, Math.round(scene.seconds * fps));
    const from = cursor;
    cursor += durationInFrames;
    return { scene, index, from, durationInFrames };
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: direction.palette.bg,
        direction: 'rtl',
        fontFamily: `"${direction.bodyFont}", "IBM Plex Sans Arabic", sans-serif`,
        overflow: 'hidden',
      }}
    >
      <Background direction={direction} />
      {scenes.map(({ scene, index, from, durationInFrames }) => (
        <Sequence key={index} from={from} durationInFrames={durationInFrames} name={`مشهد ${index + 1}`}>
          <SceneView
            scene={scene}
            direction={direction}
            photos={photos}
            durationInFrames={durationInFrames}
            isFirst={index === 0}
          />
        </Sequence>
      ))}
      <GrainOverlay amount={direction.grain} />
    </AbsoluteFill>
  );
};
