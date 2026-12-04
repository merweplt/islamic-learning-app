import { goBack } from './app-ui';
import GratitudeJar from './gratitude-jar';

/** One destination for writing gratitude notes and revisiting the same collection. */
export default function GratitudeScreen() {
  return <GratitudeJar visible embedded onClose={goBack} />;
}
