import { Composition, continueRender, delayRender, registerRoot } from 'remotion';
import { MotionVideo } from '../src/video/MotionVideo';
import { fixtureSpec, PHOTO_URL } from './fixture';

const handle = delayRender('fonts');
const link = document.createElement('link');
link.rel = 'stylesheet';
link.href =
  'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Cairo:wght@300..900&family=Tajawal:wght@300;400;500;700;800&family=Amiri:wght@400;700&display=swap';
link.onload = () => {
  document.fonts.ready.then(() => continueRender(handle)).catch(() => continueRender(handle));
};
link.onerror = () => continueRender(handle);
document.head.appendChild(link);

const Root: React.FC = () => (
  <>
    <Composition
      id="Fixture"
      component={MotionVideo}
      durationInFrames={900}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ spec: fixtureSpec, photos: [PHOTO_URL] }}
    />
    <Composition
      id="FixtureWide"
      component={MotionVideo}
      durationInFrames={900}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{ spec: { ...fixtureSpec, aspect: '16:9' as const, width: 1920, height: 1080 }, photos: [PHOTO_URL] }}
    />
  </>
);

registerRoot(Root);
